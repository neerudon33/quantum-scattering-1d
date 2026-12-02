"""Benchmark wall-clock speed, unitarity, and L2 agreement across grid sizes."""

from __future__ import annotations

import argparse
from dataclasses import asdict, dataclass
import json
from pathlib import Path
import sys
import time

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.config import SimulationConfig
from src.grid import build_potential, gaussian_wave_packet, make_grid
from src.observables import (
    l2_wavefunction_diff,
    scattering_probabilities,
    total_norm,
)
from src.solvers import CrankNicolsonSolver, SplitOperatorSolver, TimeEvolutionSolver


@dataclass(frozen=True)
class SolverBenchmarkResult:
    N: int
    solver_name: str
    setup_time_s: float
    evolve_time_s: float
    total_time_s: float
    max_norm_drift: float
    reflection: float
    barrier_dwell: float
    transmission: float


@dataclass(frozen=True)
class ResolutionComparison:
    N: int
    dx: float
    n_steps: int
    fft_result: SolverBenchmarkResult
    cn_result: SolverBenchmarkResult
    l2_diff: float


def _benchmark_single_solver(
    solver_cls: type[TimeEvolutionSolver],
    x: np.ndarray,
    V: np.ndarray,
    psi0: np.ndarray,
    cfg: SimulationConfig,
) -> tuple[SolverBenchmarkResult, np.ndarray]:
    dx = cfg.dx
    t0 = time.perf_counter()
    solver = solver_cls(x=x, V=V, dt=cfg.dt, hbar=cfg.hbar, mass=cfg.mass)
    t1 = time.perf_counter()

    psi = psi0.copy()
    max_drift = abs(total_norm(psi, dx) - 1.0)
    for _ in range(cfg.n_steps):
        psi = solver.step(psi)
        drift = abs(total_norm(psi, dx) - 1.0)
        if drift > max_drift:
            max_drift = drift
    t2 = time.perf_counter()

    metrics = scattering_probabilities(psi, x, cfg)
    result = SolverBenchmarkResult(
        N=cfg.N,
        solver_name=solver.name,
        setup_time_s=t1 - t0,
        evolve_time_s=t2 - t1,
        total_time_s=t2 - t0,
        max_norm_drift=max_drift,
        reflection=metrics.reflection,
        barrier_dwell=metrics.barrier_dwell,
        transmission=metrics.transmission,
    )
    return result, psi


def run_benchmarks(
    resolutions: tuple[int, ...] = (512, 1024, 2048),
    t_final: float = 40.0,
    potential_type: str = "finite_barrier",
) -> list[ResolutionComparison]:
    """Run Split-Operator FFT vs Crank-Nicolson across grid resolutions."""
    comparisons: list[ResolutionComparison] = []
    for n_grid in resolutions:
        cfg = SimulationConfig(
            N=n_grid,
            t_final=t_final,
            potential_type=potential_type,  # type: ignore[arg-type]
        )
        x, _, dx = make_grid(cfg)
        V = build_potential(x, cfg)
        psi0 = gaussian_wave_packet(x, cfg)

        fft_res, psi_fft = _benchmark_single_solver(SplitOperatorSolver, x, V, psi0, cfg)
        cn_res, psi_cn = _benchmark_single_solver(CrankNicolsonSolver, x, V, psi0, cfg)
        l2_diff = l2_wavefunction_diff(psi_fft, psi_cn, dx)

        comparisons.append(
            ResolutionComparison(
                N=n_grid,
                dx=dx,
                n_steps=cfg.n_steps,
                fft_result=fft_res,
                cn_result=cn_res,
                l2_diff=l2_diff,
            )
        )
    return comparisons


def print_benchmark_table(comparisons: list[ResolutionComparison]) -> None:
    """Pretty-print wall-clock timings, norm drift, and L2 error."""
    header = (
        f"{'N':>6} | {'dx':>7} | {'FFT Total(s)':>12} | {'CN Total(s)':>11} | "
        f"{'CN/FFT':>7} | {'L2 Diff':>10} | {'FFT Drift':>10} | {'CN Drift':>10}"
    )
    print(header)
    print("-" * len(header))
    for comp in comparisons:
        speedup = comp.cn_result.total_time_s / max(comp.fft_result.total_time_s, 1e-12)
        print(
            f"{comp.N:>6d} | {comp.dx:>7.4f} | "
            f"{comp.fft_result.total_time_s:>12.4f} | "
            f"{comp.cn_result.total_time_s:>11.4f} | "
            f"{speedup:>6.2f}x | "
            f"{comp.l2_diff:>10.3e} | "
            f"{comp.fft_result.max_norm_drift:>10.3e} | "
            f"{comp.cn_result.max_norm_drift:>10.3e}"
        )


def save_benchmark_artifacts(
    comparisons: list[ResolutionComparison],
    output_dir: Path,
) -> None:
    """Write benchmark JSON report and comparison plot to outputs/."""
    output_dir.mkdir(parents=True, exist_ok=True)
    json_path = output_dir / "benchmark_results.json"
    payload = [asdict(c) for c in comparisons]
    json_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    ns = [c.N for c in comparisons]
    fft_times = [c.fft_result.total_time_s for c in comparisons]
    cn_times = [c.cn_result.total_time_s for c in comparisons]
    l2_diffs = [c.l2_diff for c in comparisons]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 4.2), dpi=160)
    ax1.plot(ns, fft_times, "o-", linewidth=2, label="Split-Operator FFT")
    ax1.plot(ns, cn_times, "s-", linewidth=2, label="Crank-Nicolson (splu)")
    ax1.set_title("Wall-Clock Runtime vs. Grid Resolution")
    ax1.set_xlabel("Grid Points N")
    ax1.set_ylabel("Total Time (s)")
    ax1.set_xticks(ns)
    ax1.grid(True, alpha=0.3)
    ax1.legend(frameon=False)

    ax2.loglog(ns, l2_diffs, "d-", color="tab:purple", linewidth=2)
    ax2.set_title(r"Solver Convergence: $\|\psi_{\mathrm{FFT}} - \psi_{\mathrm{CN}}\|_2$")
    ax2.set_xlabel("Grid Points N")
    ax2.set_ylabel(r"$L_2$ Difference")
    ax2.set_xticks(ns)
    ax2.xaxis.set_major_formatter(matplotlib.ticker.ScalarFormatter())
    ax2.xaxis.set_minor_formatter(matplotlib.ticker.NullFormatter())
    ax2.grid(True, which="both", alpha=0.3)

    fig.tight_layout()
    fig.savefig(output_dir / "benchmark_comparison.png", dpi=160)
    plt.close(fig)


def main() -> None:
    parser = argparse.ArgumentParser(description="Benchmark Split-Operator FFT vs Crank-Nicolson.")
    parser.add_argument("--t-final", type=float, default=40.0)
    parser.add_argument(
        "--potential",
        type=str,
        default="finite_barrier",
        choices=["step", "finite_barrier", "gaussian", "double_barrier"],
    )
    parser.add_argument("--output-dir", type=Path, default=PROJECT_ROOT / "outputs")
    args = parser.parse_args()

    comparisons = run_benchmarks(
        resolutions=(512, 1024, 2048),
        t_final=args.t_final,
        potential_type=args.potential,
    )
    print_benchmark_table(comparisons)
    save_benchmark_artifacts(comparisons, args.output_dir)


if __name__ == "__main__":
    main()
