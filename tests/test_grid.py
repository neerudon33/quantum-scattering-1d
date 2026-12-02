"""Phase 1 verification tests: grid normalization, kinetic energy, and potentials."""

import numpy as np

from src.config import SimulationConfig
from src.grid import build_potential, gaussian_wave_packet, make_grid
from src.observables import mean_kinetic_energy, total_norm


def test_initial_wave_packet_normalization_and_kinetic_energy() -> None:
    cfg = SimulationConfig()
    x, k, dx = make_grid(cfg)
    psi0 = gaussian_wave_packet(x, cfg)

    norm = total_norm(psi0, dx)
    assert abs(norm - 1.0) < 1e-12

    kinetic = mean_kinetic_energy(psi0, k, dx, hbar=cfg.hbar, mass=cfg.mass)
    expected = cfg.expected_kinetic_energy
    assert np.isclose(kinetic, expected, rtol=1e-10, atol=1e-10)


def test_selectable_potentials_shapes_and_bounds() -> None:
    cfg = SimulationConfig()
    x, _, _ = make_grid(cfg)

    for ptype in ("step", "finite_barrier", "gaussian", "double_barrier"):
        V = build_potential(x, cfg, potential_type=ptype)
        assert V.shape == x.shape
        assert np.all(np.isfinite(V))
        assert np.max(V) <= cfg.V0 + 1e-12
        assert np.min(V) >= 0.0
