"""Bounded exact quarter-hour scheduling with daily minima and runtime limits."""

from __future__ import annotations

import numpy as np
from pydantic import BaseModel, ConfigDict, Field, model_validator
from scipy.optimize import Bounds, LinearConstraint, milp
from scipy.sparse import lil_matrix


class PlanInput(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    prices: list[float] = Field(max_length=768)
    groups: list[int] = Field(max_length=768)
    contiguous: list[bool] = Field(max_length=768)
    minimum: dict[str, int] = Field(max_length=10)
    needed: int = Field(ge=0, le=768)
    maxRun: int = Field(ge=1, le=96)
    initialRun: int = Field(ge=0, le=96)

    @model_validator(mode="after")
    def valid_arrays(self):
        if len(self.prices) != len(self.groups) or len(self.prices) != len(
            self.contiguous
        ):
            raise ValueError("Slot array lengths must match")
        if any(group < 0 or group > 9 for group in self.groups) or any(
            not key.isdigit() or int(key) > 9 or value < 0 or value > 96
            for key, value in self.minimum.items()
        ):
            raise ValueError("Invalid daily group or minimum")
        return self


def selection_valid(body: PlanInput, selected: list[int]) -> bool:
    if (
        len(selected) != body.needed
        or len(set(selected)) != len(selected)
        or any(i < 0 or i >= len(body.prices) for i in selected)
    ):
        return False
    chosen = set(selected)
    run = body.initialRun
    for i in range(len(body.prices)):
        if i and not body.contiguous[i]:
            run = 0
        run = run + 1 if i in chosen else 0
        if run > body.maxRun:
            return False
    return all(
        sum(body.groups[i] == int(group) for i in selected) >= minimum
        for group, minimum in body.minimum.items()
    )


def optimize(body: PlanInput) -> dict:
    n = len(body.prices)
    if body.needed > n or sum(body.minimum.values()) > body.needed:
        return {
            "status": "infeasible",
            "selected": [],
            "objective": None,
            "reason": "CONSTRAINTS_INFEASIBLE",
        }
    if not n:
        return (
            {"status": "planned", "selected": [], "objective": 0.0, "reason": None}
            if body.needed == 0
            else {
                "status": "infeasible",
                "selected": [],
                "objective": None,
                "reason": "NO_SLOTS",
            }
        )
    rows = [(list(range(n)), body.needed, body.needed)]
    for group, minimum in body.minimum.items():
        indices = [i for i, value in enumerate(body.groups) if value == int(group)]
        if len(indices) < minimum:
            return {
                "status": "infeasible",
                "selected": [],
                "objective": None,
                "reason": "DAILY_MINIMUM_INFEASIBLE",
            }
        if minimum:
            rows.append((indices, minimum, np.inf))
    start = 0
    while start < n:
        end = start + 1
        while end < n and body.contiguous[end]:
            end += 1
        for i in range(start, end - body.maxRun):
            rows.append((list(range(i, i + body.maxRun + 1)), -np.inf, body.maxRun))
        if start == 0 and body.initialRun:
            size = max(1, body.maxRun - body.initialRun + 1)
            if size <= end:
                rows.append((list(range(size)), -np.inf, size - 1))
        start = end
    matrix = lil_matrix((len(rows), n))
    lower = []
    upper = []
    for i, (indices, low, high) in enumerate(rows):
        matrix[i, indices] = 1
        lower.append(low)
        upper.append(high)
    result = milp(
        np.array(body.prices),
        integrality=np.ones(n),
        bounds=Bounds(np.zeros(n), np.ones(n)),
        constraints=LinearConstraint(matrix.tocsc(), lower, upper),
        options={
            "time_limit": 2.0,
            "node_limit": 20000,
            "mip_rel_gap": 0.0,
            "presolve": True,
        },
    )
    if not result.success:
        return {
            "status": "infeasible" if result.status == 2 else "unavailable",
            "selected": [],
            "objective": None,
            "reason": "CONSTRAINTS_INFEASIBLE"
            if result.status == 2
            else "PLANNER_LIMIT_OR_ERROR",
        }
    selected = np.flatnonzero(result.x > 0.5).tolist()
    if not selection_valid(body, selected):
        return {
            "status": "unavailable",
            "selected": [],
            "objective": None,
            "reason": "INVALID_SOLVER_RESULT",
        }
    return {
        "status": "planned",
        "selected": selected,
        "objective": float(sum(body.prices[i] for i in selected)),
        "reason": None,
    }
