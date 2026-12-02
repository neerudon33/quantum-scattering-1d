"""Tests for the interactive web backend simulation API."""

from web.server import _run_python_verification


def test_python_verification_endpoint_payload() -> None:
    res = _run_python_verification(
        {
            "solver": "split-operator",
            "potential_type": "finite_barrier",
            "N": 1024,
            "dt": 0.05,
            "t_final": 40.0,
            "V0": 2.5,
            "barrier_width": 2.0,
            "k0": 2.0,
            "sigma0": 3.0,
            "x0": -30.0,
        }
    )
    assert res["N"] == 1024
    assert len(res["density"]) == 1024
    assert abs(res["norm"] - 1.0) < 1e-10
    assert 0.05 < res["transmission"] < 0.2
    assert 0.8 < res["reflection"] < 0.95
