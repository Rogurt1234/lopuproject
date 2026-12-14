import itertools
from datetime import date, datetime, timedelta

import numpy as np
import pytest

from src.evaluation import admission, window_hit_rate
from src.features import (
    PRICE_FEATURES,
    TALLINN,
    UTC,
    FeatureBuilder,
    PriceBook,
    Samples,
    WeatherRun,
    day_hours,
    eligible_weather,
)
from src.training import training_masks


def make_book():
    values, available = {"EE": {}}, {"EE": {}}
    for day in (date(2026, 3, 10) + timedelta(days=i) for i in range(45)):
        published = datetime.combine(
            day - timedelta(days=1), datetime.min.time(), UTC
        ) + timedelta(hours=14)
        for at in day_hours(day):
            values["EE"][at] = float(at.astimezone(TALLINN).hour - 5)
            available["EE"][at] = published
    return PriceBook(
        values,
        available,
        sorted({x.astimezone(TALLINN).date() for x in values["EE"]}),
        "test",
    )


def test_dst_days_keep_both_fold_hours_and_elapsed_time():
    spring, autumn = day_hours(date(2026, 3, 29)), day_hours(date(2026, 10, 25))
    assert len(spring) == 23 and len(autumn) == 25
    assert all((b - a).total_seconds() == 3600 for a, b in itertools.pairwise(autumn))
    repeated = [x for x in autumn if x.astimezone(TALLINN).hour == 3]
    assert [x.astimezone(TALLINN).fold for x in repeated] == [0, 1]


def test_future_price_and_its_replacement_cannot_leak_into_features():
    book = make_book()
    origin = datetime(2026, 3, 20, 8, tzinfo=UTC)
    target = day_hours(date(2026, 3, 24))[12]
    before = FeatureBuilder(book).build(origin, target, 4)
    for at in book.values["EE"]:
        if book.availability["EE"][at] > origin:
            book.values["EE"][at] = 99999
    after = FeatureBuilder(book).build(origin, target, 4)
    np.testing.assert_equal(before[0], after[0])
    assert before[1:] == after[1:]
    assert before[1] == target.astimezone(TALLINN).hour - 5


def test_weather_requires_original_run_with_conservative_availability():
    origin = datetime(2026, 4, 5, 8, tzinfo=UTC)
    target = datetime(2026, 4, 6, 12, tzinfo=UTC)
    row = {
        "kind": "weather-forecast",
        "provenance": "as-issued",
        "validAt": target.isoformat(),
        "issuedAt": "2026-04-05T00:00:00+00:00",
        "availableAt": origin.isoformat(),
    }
    assert eligible_weather([row], target, origin) == [row]
    for altered in (
        {**row, "provenance": "reanalysis"},
        {**row, "provenance": "hindcast"},
        {**row, "issuedAt": "2026-04-05T06:00:00+00:00"},
        {**row, "availableAt": "2026-04-05T08:01:00+00:00"},
    ):
        assert not eligible_weather([altered], target, origin)


def test_weather_features_select_only_a_known_original_run():
    book = make_book()
    origin = datetime(2026, 4, 10, 8, tzinfo=UTC)
    target = day_hours(date(2026, 4, 12))[12]
    book.weather[("tallinn", target)] = [
        WeatherRun(origin - timedelta(hours=8), origin, (1.0, 2.0, 3.0, 4.0)),
        WeatherRun(
            origin - timedelta(hours=2),
            origin - timedelta(hours=1),
            (999.0, 999.0, 999.0, 999.0),
        ),
    ]
    features, _, _ = FeatureBuilder(book).build(origin, target, 2)
    assert features[PRICE_FEATURES : PRICE_FEATURES + 5] == [1.0, 2.0, 3.0, 4.0, 8.0]
    assert np.isnan(features[PRICE_FEATURES + 5])
    legacy, _, _ = FeatureBuilder(book, weather_enabled=False).build(origin, target, 2)
    np.testing.assert_equal(legacy, features[:PRICE_FEATURES])


def test_training_labels_and_calibration_are_strictly_prior():
    cutoff = datetime(2026, 5, 1, 8, tzinfo=UTC)
    n = 4
    origins = np.array(
        [(cutoff - timedelta(days=d)).timestamp() for d in (90, 40, 20, 1)]
    )
    available = np.array(
        [(cutoff - timedelta(days=d)).timestamp() for d in (80, 30, 10, -1)]
    )
    samples = Samples(
        np.zeros((n, 1)),
        np.zeros(n),
        np.zeros(n),
        np.zeros(n),
        origins,
        np.zeros(n),
        available,
        np.ones(n),
    )
    fit, calibration = training_masks(samples, cutoff)
    assert fit.tolist() == [True, False, False, False]
    assert calibration.tolist() == [False, False, True, False]


@pytest.mark.parametrize("day", [date(2026, 3, 29), date(2026, 10, 25)])
def test_window_metrics_accept_complete_dst_days(day):
    times = np.array([at.timestamp() for at in day_hours(day)])
    y = np.arange(len(times), dtype=float)
    hit, n = window_hit_rate(times, y, y)
    assert hit == 1 and n == 1
    assert window_hit_rate(times[:-1], y[:-1], y[:-1]) == (None, 0)


def test_model_admission_rejects_baseline_and_incumbent_regressions():
    metrics = [
        {
            "horizon": h,
            "beatsBothBaselines": h != 2,
            "cheapest3hHitRate": 0.2,
            "yesterday": {"cheapest3hHitRate": 0.1},
            "lastWeek": {"cheapest3hHitRate": 0.1},
        }
        for h in range(1, 8)
    ]
    recent = [
        {
            "horizon": h,
            "samples": 700,
            "mae": 10,
            "rmse": 20,
            "yesterday": {"mae": 15, "rmse": 25},
            "lastWeek": {"mae": 16, "rmse": 26},
        }
        for h in range(1, 8)
    ]
    old = [
        {"horizon": h, "mae": 9 if h == 3 else 11, "rmse": 19 if h == 3 else 21}
        for h in range(1, 8)
    ]
    allowed, reasons = admission(metrics, recent, old)
    assert allowed == [1, 4, 5, 6, 7]
    assert reasons == {
        "2": "DOES_NOT_BEAT_BOTH_BASELINES",
        "3": "RECENT_INCUMBENT_REGRESSION",
    }


def test_window_regression_rejects_an_otherwise_admitted_horizon():
    metrics = [
        {
            "horizon": h,
            "beatsBothBaselines": True,
            "cheapest3hHitRate": 0.1,
            "yesterday": {"cheapest3hHitRate": 0.2},
            "lastWeek": {"cheapest3hHitRate": 0.1},
        }
        for h in range(1, 8)
    ]
    recent = [
        {
            "horizon": h,
            "samples": 700,
            "mae": 1,
            "rmse": 2,
            "yesterday": {"mae": 2, "rmse": 3},
            "lastWeek": {"mae": 2, "rmse": 3},
        }
        for h in range(1, 8)
    ]
    assert admission(metrics, recent)[0] == []


def test_naive_datetimes_and_invalid_horizons_are_rejected():
    with pytest.raises(ValueError):
        FeatureBuilder(make_book()).build(datetime(2026, 3, 1), datetime(2026, 3, 2), 1)
