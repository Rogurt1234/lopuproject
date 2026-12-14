import itertools
import random

from src.optimizer import PlanInput, optimize, selection_valid


def test_optimizer_fixture_and_daily_minimum_runtime_constraints():
    body = PlanInput(
        prices=[10, 5, 8, 2],
        groups=[0, 0, 1, 1],
        contiguous=[False, True, True, True],
        minimum={"0": 1, "1": 1},
        needed=2,
        maxRun=1,
        initialRun=0,
    )
    assert optimize(body) == {
        "status": "planned",
        "selected": [1, 3],
        "objective": 7.0,
        "reason": None,
    }
    body = body.model_copy(update={"initialRun": 1, "prices": [-100, 5, 8, 2]})
    assert 0 not in optimize(body)["selected"]


def test_exact_solver_matches_brute_force_for_negative_prices_and_gaps():
    rng = random.Random(301)
    for _ in range(25):
        body = PlanInput(
            prices=[rng.randint(-20, 30) for _ in range(8)],
            groups=[0] * 4 + [1] * 4,
            contiguous=[False, True, True, True, False, True, True, True],
            minimum={"0": 1, "1": 1},
            needed=4,
            maxRun=2,
            initialRun=0,
        )
        possible = [
            sum(body.prices[i] for i in indices)
            for indices in itertools.combinations(range(8), 4)
            if selection_valid(body, list(indices))
        ]
        result = optimize(body)
        assert result["status"] == "planned" and result["objective"] == min(possible)


def test_impossible_minima_and_full_week_bounds_are_honest():
    impossible = PlanInput(
        prices=[1, 2],
        groups=[0, 0],
        contiguous=[False, True],
        minimum={"0": 2},
        needed=2,
        maxRun=1,
        initialRun=0,
    )
    assert optimize(impossible)["status"] == "infeasible"
    week = PlanInput(
        prices=[float(i % 96) for i in range(672)],
        groups=[i // 96 for i in range(672)],
        contiguous=[False] + [True] * 671,
        minimum={str(i): 2 for i in range(7)},
        needed=24,
        maxRun=8,
        initialRun=0,
    )
    result = optimize(week)
    assert result["status"] == "planned" and selection_valid(week, result["selected"])
