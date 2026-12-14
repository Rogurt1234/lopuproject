"""Point-in-time price/calendar features. Future observed weather is never used."""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

import holidays
import numpy as np
import pandas as pd

TALLINN = ZoneInfo("Europe/Tallinn")
HOUR = timedelta(hours=1)
AREAS = ("EE", "FI", "LV", "LT", "SE1", "SE3")
PRICE_FEATURES = 14 + len(AREAS) * 28
WEATHER_POINTS = (
    "tallinn",
    "saaremaa",
    "tartu",
    "narva",
    "helsinki",
    "turku",
    "oulu",
    "vaasa",
    "riga",
    "vilnius",
)
FEATURE_VERSION = "price-calendar-original-weather-v2"


@lru_cache(maxsize=4096)
def day_hours(day: date) -> tuple[datetime, ...]:
    start = datetime.combine(day, time(), TALLINN).astimezone(UTC)
    end = datetime.combine(day + timedelta(days=1), time(), TALLINN).astimezone(UTC)
    return tuple(
        start + i * HOUR for i in range(int((end - start).total_seconds() // 3600))
    )


def eligible_weather(
    rows: list[dict], valid_at: datetime, origin: datetime
) -> list[dict]:
    """Only a documented original run available by the decision cutoff may enter."""
    return [
        row
        for row in rows
        if row.get("provenance") == "as-issued"
        and row.get("kind") == "weather-forecast"
        and datetime.fromisoformat(row["validAt"]) == valid_at
        and datetime.fromisoformat(row["availableAt"]) <= origin
        and datetime.fromisoformat(row["issuedAt"]) + timedelta(hours=8) <= origin
    ]


@dataclass
class PriceBook:
    values: dict[str, dict[datetime, float]]
    availability: dict[str, dict[datetime, datetime]]
    days: list[date]
    dataset_id: str
    weather: dict[tuple[str, datetime], list[WeatherRun]] = field(default_factory=dict)

    def price(self, area: str, at: datetime, origin: datetime) -> float:
        if (
            self.availability.get(area, {}).get(at, datetime.max.replace(tzinfo=UTC))
            > origin
        ):
            return float("nan")
        return self.values.get(area, {}).get(at, float("nan"))

    def local_match(
        self, area: str, day: date, target: datetime, origin: datetime
    ) -> float:
        local = target.astimezone(TALLINN)
        candidate = datetime.combine(day, time(local.hour), TALLINN)
        matches = list(
            dict.fromkeys(
                candidate.replace(fold=fold).astimezone(UTC)
                for fold in (local.fold, 1 - local.fold)
            )
        )
        matches = [
            at
            for at in matches
            if at.astimezone(TALLINN).date() == day
            and at.astimezone(TALLINN).hour == local.hour
        ]
        if len(matches) > 1:
            matches.sort(key=lambda at: at.astimezone(TALLINN).fold != local.fold)
        for at in matches:
            value = self.price(area, at, origin)
            if np.isfinite(value):
                return value
        return float("nan")

    def profile(self, area: str, day: date, origin: datetime) -> np.ndarray:
        return np.array(
            [self.price(area, at, origin) for at in day_hours(day)], dtype=np.float64
        )


@dataclass(frozen=True, slots=True)
class WeatherRun:
    issued: datetime
    available: datetime
    values: tuple[float, float, float, float]


def load_prices(path: Path) -> PriceBook:
    # Verify the content-addressed shared file before using it as training data.
    digest = hashlib.sha256()
    records: list[tuple] = []
    weather: dict[tuple[str, datetime], list[WeatherRun]] = {}
    stamps: dict[str, datetime] = {}

    def stamp(text: str) -> datetime:
        if text not in stamps:
            parsed = datetime.fromisoformat(text)
            if parsed.tzinfo is None:
                raise ValueError("Naive provenance timestamp")
            stamps[text] = parsed.astimezone(UTC)
        return stamps[text]

    with path.open("rb") as source:
        for line in source:
            digest.update(line)
            row = json.loads(line)
            if (
                row.get("kind") == "weather-forecast"
                and row.get("pointId") in WEATHER_POINTS
                and row.get("issuedAt")
            ):
                valid = stamp(row["from"])
                issued = stamp(row["issuedAt"])
                available = stamp(row["availableAt"])
                metadata = {
                    "kind": row["kind"],
                    "provenance": row.get("provenance"),
                    "validAt": row["from"],
                    "issuedAt": row["issuedAt"],
                    "availableAt": row["availableAt"],
                }
                if issued < datetime(2026, 4, 3, tzinfo=UTC) or not eligible_weather(
                    [metadata], valid, available
                ):
                    continue
                vector = tuple(
                    float(row["values"][key])
                    if row["values"].get(key) is not None
                    else float("nan")
                    for key in (
                        "temperature",
                        "wind100m",
                        "solarRadiation",
                        "cloudCover",
                    )
                )
                weather.setdefault((row["pointId"], valid), []).append(
                    WeatherRun(issued, available, vector)
                )
                continue
            if (
                row.get("kind") != "price"
                or row.get("provenance") != "historical-final"
            ):
                continue
            value = row.get("values", {}).get("price")
            if value is None or not np.isfinite(value):
                continue
            start = datetime.fromisoformat(row["from"]).astimezone(UTC)
            end = datetime.fromisoformat(row["to"]).astimezone(UTC)
            duration = (end - start).total_seconds()
            if duration not in (900, 1800, 3600) or start.minute % 15:
                raise ValueError("Invalid market interval in dataset")
            records.append(
                (
                    row["area"],
                    start.replace(minute=0, second=0, microsecond=0),
                    float(value) * duration,
                    duration,
                    datetime.fromisoformat(row["availableAt"]),
                )
            )
    if path.stem != digest.hexdigest():
        raise ValueError("Dataset checksum mismatch")
    if not records:
        raise ValueError("No real market observations")
    frame = pd.DataFrame(
        records, columns=["area", "time", "weighted", "seconds", "available"]
    )
    grouped = frame.groupby(["area", "time"], sort=True).agg(
        weighted=("weighted", "sum"),
        seconds=("seconds", "sum"),
        available=("available", "max"),
    )
    grouped = grouped[grouped.seconds == 3600]
    values: dict[str, dict] = {area: {} for area in AREAS}
    available: dict[str, dict] = {area: {} for area in AREAS}
    for (area, at), row in grouped.iterrows():
        if area in values:
            stamp = at.to_pydatetime()
            values[area][stamp] = row.weighted / row.seconds
            available[area][stamp] = row.available.to_pydatetime()
    days = sorted({at.astimezone(TALLINN).date() for at in values["EE"]})
    for versions in weather.values():
        versions.sort(key=lambda run: run.available)
    return PriceBook(values, available, days, path.stem, weather)


def _stats(values: np.ndarray) -> list[float]:
    finite = values[np.isfinite(values)]
    if not len(finite):
        return [float("nan")] * 7
    return [
        float(np.mean(finite)),
        float(np.std(finite)),
        float(np.min(finite)),
        float(np.max(finite)),
        float(np.median(finite)),
        float(np.mean(finite < 0)),
        float(np.mean(finite >= 200)),
    ]


class FeatureBuilder:
    def __init__(self, book: PriceBook, weather_enabled: bool = True):
        self.book = book
        self.weather_enabled = weather_enabled
        years = range(min(book.days).year, max(book.days).year + 3)
        self.ee_holidays = holidays.Estonia(years=years)
        self.fi_holidays = holidays.Finland(years=years)
        self._day_cache: dict[tuple, list[float]] = {}

    def build(
        self, origin: datetime, target: datetime, horizon: int
    ) -> tuple[list[float], float, float]:
        if (
            origin.tzinfo is None
            or target.tzinfo is None
            or target <= origin
            or not 1 <= horizon <= 7
        ):
            raise ValueError("A timezone-aware future target and horizon are required")
        local, day = target.astimezone(TALLINN), origin.astimezone(TALLINN).date()
        x = [
            float(horizon),
            local.hour,
            local.weekday(),
            local.month,
            local.timetuple().tm_yday,
            float(local.date() in self.ee_holidays),
            float(local.date() in self.fi_holidays),
            float(bool(local.dst())),
            float(local.fold),
            len(day_hours(local.date())),
            np.sin(local.hour * np.pi / 12),
            np.cos(local.hour * np.pi / 12),
            np.sin(local.timetuple().tm_yday * np.pi / 183),
            np.cos(local.timetuple().tm_yday * np.pi / 183),
        ]
        yesterday = self.book.local_match("EE", day, target, origin)
        week = self.book.local_match(
            "EE", local.date() - timedelta(days=7), target, origin
        )
        for area in AREAS:
            for lag in (7, 14, 21, 28):
                x.append(
                    self.book.local_match(
                        area, local.date() - timedelta(days=lag), target, origin
                    )
                )
            for lag in (0, 1, 2):
                x.append(
                    self.book.local_match(
                        area, day - timedelta(days=lag), target, origin
                    )
                )
            key = (area, origin)
            if key not in self._day_cache:
                profiles = [
                    self.book.profile(area, day - timedelta(days=lag), origin)
                    for lag in range(7)
                ]
                self._day_cache[key] = (
                    _stats(profiles[0])
                    + _stats(profiles[1])
                    + _stats(np.concatenate(profiles))
                )
            x.extend(self._day_cache[key])
        # A spring gap has no matching local hour. Use older published matches only.
        if not np.isfinite(yesterday):
            older = [
                self.book.local_match("EE", day - timedelta(days=lag), target, origin)
                for lag in range(1, 15)
            ]
            yesterday = next((v for v in older if np.isfinite(v)), float("nan"))
        if not np.isfinite(week):
            week = yesterday
        if self.weather_enabled:
            for point in WEATHER_POINTS:
                known = next(
                    (
                        run
                        for run in reversed(self.book.weather.get((point, target), []))
                        if run.available <= origin
                        and run.issued + timedelta(hours=8) <= origin
                    ),
                    None,
                )
                x.extend(
                    [*known.values, (origin - known.issued).total_seconds() / 3600]
                    if known
                    else [float("nan")] * 5
                )
        return x, yesterday, week


@dataclass
class Samples:
    x: np.ndarray
    y: np.ndarray
    yesterday: np.ndarray
    week: np.ndarray
    origins: np.ndarray
    targets: np.ndarray
    available: np.ndarray
    horizons: np.ndarray


def make_samples(book: PriceBook, weather_enabled: bool = True) -> Samples:
    builder = FeatureBuilder(book, weather_enabled)
    capacity = len(book.days) * 7 * 25
    x = np.empty(
        (
            capacity,
            PRICE_FEATURES + (5 * len(WEATHER_POINTS) if weather_enabled else 0),
        ),
        dtype=np.float32,
    )
    y, yesterday, week, origins, targets, available = (
        np.empty(capacity) for _ in range(6)
    )
    horizons = np.empty(capacity, dtype=np.int8)
    count = 0
    for day in book.days[35:]:
        origin = datetime.combine(day, time(8), UTC)
        for horizon in range(1, 8):
            for target in day_hours(day + timedelta(days=horizon)):
                actual = book.values["EE"].get(target)
                if actual is None:
                    continue
                features, b1, b7 = builder.build(origin, target, horizon)
                if not np.isfinite(b1) or not np.isfinite(b7):
                    continue
                x[count] = features
                y[count] = actual
                yesterday[count] = b1
                week[count] = b7
                origins[count] = origin.timestamp()
                targets[count] = target.timestamp()
                available[count] = book.availability["EE"][target].timestamp()
                horizons[count] = horizon
                count += 1
    return Samples(
        x[:count],
        y[:count],
        yesterday[:count],
        week[:count],
        origins[:count],
        targets[:count],
        available[:count],
        horizons[:count],
    )
