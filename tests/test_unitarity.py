"""Phase 2 verification gate: unitarity over 2,000 time steps for both solvers."""

import numpy as np

from src.config import SimulationConfig
from src.grid import build_potential, gaussian_wave_packet, make_grid
from src.observables import total_norm
from src.solvers import CrankNicolsonSolver, SplitOperatorSolver


def test_unitarity_2000_steps() -> None:
    cfg = SimulationConfig()
    x, _, dx = make_grid(cfg)
    V = build_potential(x, cfg)
    psi0 = gaussian_wave_packet(x, cfg)

    solvers = [
        SplitOperatorSolver(x=x, V=V, dt=cfg.dt, hbar=cfg.hbar, mass=cfg.mass),
        CrankNicolsonSolver(x=x, V=V, dt=cfg.dt, hbar=cfg.hbar, mass=cfg.mass),
    ]

    n_steps = 2000
    for solver in solvers:
        psi = psi0.copy()
        max_drift = 0.0
        for _ in range(n_steps):
            psi = solver.step(psi)
            drift = abs(total_norm(psi, dx) - 1.0)
            if drift > max_drift:
                max_drift = drift
        assert max_drift < 1e-10, (
            f"{solver.name} exceeded norm drift threshold: {max_drift:.3e}"
        )


def test_solvers_converge_with_refinement() -> None:
    """Verify L2 discrepancy between FFT and Crank-Nicolson shrinks as N increases."""
    from src.observables import l2_wavefunction_diff, scattering_probabilities

    diffs: list[float] = []
    for n_grid in (1024, 2048):
        cfg = SimulationConfig(N=n_grid, t_final=30.0)
        x, _, dx = make_grid(cfg)
        V = build_potential(x, cfg)
        psi0 = gaussian_wave_packet(x, cfg)

        fft_solver = SplitOperatorSolver(x=x, V=V, dt=cfg.dt, hbar=cfg.hbar, mass=cfg.mass)
        cn_solver = CrankNicolsonSolver(x=x, V=V, dt=cfg.dt, hbar=cfg.hbar, mass=cfg.mass)

        psi_fft = psi0.copy()
        psi_cn = psi0.copy()
        for _ in range(cfg.n_steps):
            psi_fft = fft_solver.step(psi_fft)
            psi_cn = cn_solver.step(psi_cn)

        diffs.append(l2_wavefunction_diff(psi_fft, psi_cn, dx))
        if n_grid == 2048:
            m_fft = scattering_probabilities(psi_fft, x, cfg)
            m_cn = scattering_probabilities(psi_cn, x, cfg)
            assert abs(m_fft.reflection - m_cn.reflection) < 0.02
            assert abs(m_fft.transmission - m_cn.transmission) < 0.02

    assert diffs[1] < diffs[0] * 0.5
