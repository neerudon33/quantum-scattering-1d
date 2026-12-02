"""Main entry point for running 1D quantum scattering simulations and exports."""

from __future__ import annotations

import argparse
from pathlib import Path
import time

from src.config import SimulationConfig
from src.grid import build_potential, gaussian_wave_packet, make_grid
from src.observables import mean_kinetic_energy
from src.solvers import CrankNicolsonSolver, SplitOperatorSolver
from src.visualize import (
    export_animation,
    run_simulation_buffered,
    save_observables_plot,
    save_static_snapshots,
)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="1D Time-Dependent Schrodinger Scattering Simulator"
    )
    parser.add_argument(
        "--solver",
        type=str,
        default="split-operator",
        choices=["split-operator", "crank-nicolson"],
        help="Time-evolution solver backend.",
    )
    parser.add_argument(
        "--potential",
        type=str,
        default="finite_barrier",
        choices=["step", "finite_barrier", "gaussian", "double_barrier"],
        help="Scattering potential geometry.",
    )
    parser.add_argument("--N", type=int, default=2048, help="Spatial grid points.")
    parser.add_argument("--dt", type=float, default=0.05, help="Time step size.")
    parser.add_argument("--t-final", type=float, default=40.0, help="Total evolution time.")
    parser.add_argument("--stride", type=int, default=5, help="Snapshot stride in steps.")
    parser.add_argument("--fps", type=int, default=24, help="Animation frame rate.")
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path(__file__).resolve().parent / "outputs",
        help="Directory for generated plots and animations.",
    )
    args = parser.parse_args()

    cfg = SimulationConfig(
        N=args.N,
        dt=args.dt,
        t_final=args.t_final,
        potential_type=args.potential,  # type: ignore[arg-type]
    )
    x, k, dx = make_grid(cfg)
    V = build_potential(x, cfg)
    psi0 = gaussian_wave_packet(x, cfg)

    solver_cls = (
        SplitOperatorSolver
        if args.solver == "split-operator"
        else CrankNicolsonSolver
    )
    solver = solver_cls(x=x, V=V, dt=cfg.dt, hbar=cfg.hbar, mass=cfg.mass)

    t0 = time.perf_counter()
    history = run_simulation_buffered(solver, psi0, x, cfg, stride=args.stride)
    elapsed = time.perf_counter() - t0

    t_init = mean_kinetic_energy(psi0, k, dx, hbar=cfg.hbar, mass=cfg.mass)
    max_norm_drift = float(abs(history.norm - 1.0).max())

    print(f"Solver           : {solver.name}")
    print(f"Potential        : {cfg.potential_type} (V0={cfg.V0}, L={cfg.barrier_width})")
    print(f"Grid / Steps     : N={cfg.N}, dx={dx:.4f}, steps={cfg.n_steps}, frames={history.times.size}")
    print(f"Initial <T>      : {t_init:.6f} (expected {cfg.expected_kinetic_energy:.6f})")
    print(f"Physics Runtime  : {elapsed:.4f} s")
    print(f"Max Norm Drift   : {max_norm_drift:.3e}")
    print(
        f"Final R / B / T  : "
        f"{history.reflection[-1]:.4f} / "
        f"{history.barrier_dwell[-1]:.4f} / "
        f"{history.transmission[-1]:.4f}"
    )

    snapshot_path = save_static_snapshots(
        x=x,
        V=V,
        history=history,
        cfg=cfg,
        solver_name=solver.name,
        output_path=args.output_dir / "scattering_snapshots.png",
    )
    obs_path = save_observables_plot(
        history=history,
        cfg=cfg,
        solver_name=solver.name,
        output_path=args.output_dir / "observables_evolution.png",
    )
    media_paths = export_animation(
        x=x,
        V=V,
        history=history,
        cfg=cfg,
        solver_name=solver.name,
        output_dir=args.output_dir,
        fps=args.fps,
    )

    print("Saved outputs:")
    for path in [snapshot_path, obs_path, *media_paths]:
        print(f"  - {path}")


if __name__ == "__main__":
    main()
