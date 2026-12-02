"""Preallocated history recording, static snapshots, and animation export."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import shutil

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.animation import FFMpegWriter, FuncAnimation, PillowWriter
import numpy as np

from src.config import SimulationConfig
from src.observables import scattering_probabilities
from src.solvers.base import TimeEvolutionSolver


@dataclass
class SimulationHistory:
    """Preallocated time-series buffer decoupled from Matplotlib rendering."""

    times: np.ndarray
    psi_frames: np.ndarray
    reflection: np.ndarray
    barrier_dwell: np.ndarray
    transmission: np.ndarray
    norm: np.ndarray
    step_indices: np.ndarray


def run_simulation_buffered(
    solver: TimeEvolutionSolver,
    psi0: np.ndarray,
    x: np.ndarray,
    cfg: SimulationConfig,
    stride: int = 4,
) -> SimulationHistory:
    """Integrate the TDSE and store snapshots every `stride` steps in preallocated arrays."""
    if stride < 1:
        raise ValueError("stride must be >= 1")

    n_steps = cfg.n_steps
    record_steps = list(range(0, n_steps + 1, stride))
    if record_steps[-1] != n_steps:
        record_steps.append(n_steps)
    num_frames = len(record_steps)
    step_to_frame = {step: idx for idx, step in enumerate(record_steps)}

    psi_frames = np.empty((num_frames, cfg.N), dtype=np.complex128)
    times = np.empty(num_frames, dtype=np.float64)
    reflection = np.empty(num_frames, dtype=np.float64)
    barrier_dwell = np.empty(num_frames, dtype=np.float64)
    transmission = np.empty(num_frames, dtype=np.float64)
    norm = np.empty(num_frames, dtype=np.float64)
    step_indices = np.asarray(record_steps, dtype=np.int64)

    psi = psi0.astype(np.complex128, copy=True)

    def _record(step_idx: int) -> None:
        frame_idx = step_to_frame[step_idx]
        metrics = scattering_probabilities(psi, x, cfg)
        psi_frames[frame_idx] = psi
        times[frame_idx] = step_idx * cfg.dt
        reflection[frame_idx] = metrics.reflection
        barrier_dwell[frame_idx] = metrics.barrier_dwell
        transmission[frame_idx] = metrics.transmission
        norm[frame_idx] = metrics.norm

    _record(0)
    for step_idx in range(1, n_steps + 1):
        psi = solver.step(psi)
        if step_idx in step_to_frame:
            _record(step_idx)

    return SimulationHistory(
        times=times,
        psi_frames=psi_frames,
        reflection=reflection,
        barrier_dwell=barrier_dwell,
        transmission=transmission,
        norm=norm,
        step_indices=step_indices,
    )


def _configure_style() -> None:
    plt.rcParams.update(
        {
            "font.size": 10,
            "axes.titlesize": 11,
            "axes.labelsize": 10,
            "axes.spines.top": False,
            "axes.spines.right": False,
            "legend.frameon": False,
        }
    )


def _scaled_potential(V: np.ndarray, target_height: float) -> np.ndarray:
    v_max = float(np.max(V))
    if v_max <= 0.0:
        return np.zeros_like(V)
    return V * (target_height / v_max)


def _find_impact_frame(history: SimulationHistory, cfg: SimulationConfig) -> int:
    """Identify the impact frame from peak barrier dwell or ballistic arrival time."""
    if float(np.max(history.barrier_dwell)) > 1e-4:
        return int(np.argmax(history.barrier_dwell))
    velocity = cfg.k0 / cfg.mass
    t_impact = abs(cfg.x_start - cfg.x0) / max(abs(velocity), 1e-6)
    return int(np.argmin(np.abs(history.times - t_impact)))


def save_static_snapshots(
    x: np.ndarray,
    V: np.ndarray,
    history: SimulationHistory,
    cfg: SimulationConfig,
    solver_name: str,
    output_path: Path,
    xlim: tuple[float, float] = (-75.0, 75.0),
) -> Path:
    """Export a 3-panel snapshot figure at t = 0, t = t_impact, and t = t_final."""
    _configure_style()
    output_path.parent.mkdir(parents=True, exist_ok=True)

    impact_idx = _find_impact_frame(history, cfg)
    frame_indices = [0, impact_idx, history.times.size - 1]
    labels = ["Initial State", "Barrier Impact", "Final Scattering"]

    max_density = float(np.max(np.abs(history.psi_frames) ** 2))
    max_real = float(np.max(np.abs(np.real(history.psi_frames))))
    y_upper = max(max_density, max_real) * 1.18
    y_lower = -max_real * 1.15
    V_scaled = _scaled_potential(V, target_height=0.80 * y_upper)

    fig, axes = plt.subplots(3, 1, figsize=(10.5, 8.2), sharex=True, dpi=200)
    for ax, idx, label in zip(axes, frame_indices, labels):
        psi = history.psi_frames[idx]
        density = np.abs(psi) ** 2
        real_part = np.real(psi)
        t_val = history.times[idx]

        ax.fill_between(x, 0.0, V_scaled, color="#94a3b8", alpha=0.28)
        ax.plot(
            x,
            V_scaled,
            color="#475569",
            linestyle="--",
            linewidth=1.2,
            label=rf"Scaled $V(x)$ ($V_0={cfg.V0:.2f}$)",
        )
        ax.plot(
            x,
            real_part,
            color="#0ea5e9",
            alpha=0.65,
            linewidth=1.0,
            label=r"$\mathrm{Re}[\psi(x,t)]$",
        )
        ax.plot(
            x,
            density,
            color="#1d4ed8",
            linewidth=1.8,
            label=r"$|\psi(x,t)|^2$",
        )
        ax.fill_between(x, 0.0, density, color="#1d4ed8", alpha=0.14)

        readout = (
            f"t = {t_val:.2f}\n"
            f"R = {history.reflection[idx]:.4f}\n"
            f"B = {history.barrier_dwell[idx]:.4f}\n"
            f"T = {history.transmission[idx]:.4f}\n"
            f"Norm = {history.norm[idx]:.8f}"
        )
        ax.text(
            0.015,
            0.94,
            readout,
            transform=ax.transAxes,
            va="top",
            ha="left",
            fontsize=8.5,
            family="monospace",
            bbox=dict(boxstyle="round,pad=0.35", facecolor="white", edgecolor="#cbd5e1", alpha=0.92),
        )
        ax.set_title(f"{label}  (t = {t_val:.2f})", loc="right", fontweight="bold")
        ax.set_ylim(y_lower, y_upper)
        ax.set_xlim(*xlim)
        ax.grid(True, alpha=0.22)

    axes[0].legend(loc="upper center", ncol=3, bbox_to_anchor=(0.5, 1.24))
    axes[1].set_ylabel("Amplitude / Density")
    axes[-1].set_xlabel(r"Position $x$ (natural units)")
    fig.suptitle(
        f"1D Quantum Scattering ({solver_name}, {cfg.potential_type.replace('_', ' ').title()})",
        fontsize=13,
        fontweight="bold",
        y=0.985,
    )
    fig.tight_layout(rect=(0.0, 0.0, 1.0, 0.96))
    fig.savefig(output_path, dpi=200)
    plt.close(fig)
    return output_path


def save_observables_plot(
    history: SimulationHistory,
    cfg: SimulationConfig,
    solver_name: str,
    output_path: Path,
) -> Path:
    """Save time evolution of R(t), B(t), T(t), and total norm."""
    _configure_style()
    output_path.parent.mkdir(parents=True, exist_ok=True)

    fig, ax = plt.subplots(figsize=(9.0, 4.2), dpi=180)
    ax.plot(history.times, history.reflection, color="#dc2626", linewidth=2.0, label="Reflection R(t)")
    ax.plot(history.times, history.barrier_dwell, color="#d97706", linewidth=1.8, label="Barrier Dwell B(t)")
    ax.plot(history.times, history.transmission, color="#16a34a", linewidth=2.0, label="Transmission T(t)")
    ax.plot(history.times, history.norm, color="#0f172a", linestyle=":", linewidth=1.5, label="Total Norm")

    ax.set_title(f"Time-Resolved Scattering Probabilities ({solver_name}, {cfg.potential_type})")
    ax.set_xlabel("Time t (natural units)")
    ax.set_ylabel("Probability")
    ax.set_ylim(-0.03, 1.05)
    ax.grid(True, alpha=0.25)
    ax.legend(loc="center right")

    fig.tight_layout()
    fig.savefig(output_path, dpi=180)
    plt.close(fig)
    return output_path


def _resolve_ffmpeg_executable() -> str | None:
    system_ffmpeg = shutil.which("ffmpeg")
    if system_ffmpeg:
        return system_ffmpeg
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


def export_animation(
    x: np.ndarray,
    V: np.ndarray,
    history: SimulationHistory,
    cfg: SimulationConfig,
    solver_name: str,
    output_dir: Path,
    fps: int = 24,
    xlim: tuple[float, float] = (-75.0, 75.0),
) -> list[Path]:
    """Render buffered frames to MP4 (if ffmpeg available) and GIF in output_dir."""
    _configure_style()
    output_dir.mkdir(parents=True, exist_ok=True)

    max_density = float(np.max(np.abs(history.psi_frames) ** 2))
    max_real = float(np.max(np.abs(np.real(history.psi_frames))))
    y_upper = max(max_density, max_real) * 1.18
    y_lower = -max_real * 1.15
    V_scaled = _scaled_potential(V, target_height=0.80 * y_upper)

    fig, ax = plt.subplots(figsize=(10.0, 5.2), dpi=150)
    ax.fill_between(x, 0.0, V_scaled, color="#94a3b8", alpha=0.28)
    ax.plot(
        x,
        V_scaled,
        color="#475569",
        linestyle="--",
        linewidth=1.3,
        label=rf"Scaled $V(x)$ ($V_0={cfg.V0:.2f}$)",
    )
    (line_real,) = ax.plot(
        x,
        np.real(history.psi_frames[0]),
        color="#0ea5e9",
        alpha=0.65,
        linewidth=1.0,
        label=r"$\mathrm{Re}[\psi(x,t)]$",
    )
    (line_prob,) = ax.plot(
        x,
        np.abs(history.psi_frames[0]) ** 2,
        color="#1d4ed8",
        linewidth=2.0,
        label=r"$|\psi(x,t)|^2$",
    )

    readout_text = ax.text(
        0.02,
        0.95,
        "",
        transform=ax.transAxes,
        va="top",
        ha="left",
        fontsize=9,
        family="monospace",
        bbox=dict(boxstyle="round,pad=0.35", facecolor="white", edgecolor="#cbd5e1", alpha=0.92),
    )

    ax.set_xlim(*xlim)
    ax.set_ylim(y_lower, y_upper)
    ax.set_xlabel(r"Position $x$ (natural units)")
    ax.set_ylabel("Amplitude / Density")
    ax.set_title(
        f"1D Quantum Tunneling & Scattering — {solver_name} ({cfg.potential_type.replace('_', ' ').title()})"
    )
    ax.grid(True, alpha=0.24)
    ax.legend(loc="upper right")
    fig.tight_layout()

    def _update(frame_idx: int):
        psi = history.psi_frames[frame_idx]
        line_real.set_ydata(np.real(psi))
        line_prob.set_ydata(np.abs(psi) ** 2)
        readout_text.set_text(
            f"t = {history.times[frame_idx]:6.2f}\n"
            f"R(t) = {history.reflection[frame_idx]:.4f}\n"
            f"B(t) = {history.barrier_dwell[frame_idx]:.4f}\n"
            f"T(t) = {history.transmission[frame_idx]:.4f}\n"
            f"Norm = {history.norm[frame_idx]:.8f}"
        )
        return line_real, line_prob, readout_text

    _update(0)
    anim = FuncAnimation(
        fig,
        _update,
        frames=history.times.size,
        interval=1000.0 / fps,
        blit=False,
    )

    exported: list[Path] = []
    gif_path = output_dir / "scattering.gif"
    anim.save(gif_path, writer=PillowWriter(fps=fps))
    exported.append(gif_path)

    ffmpeg_exe = _resolve_ffmpeg_executable()
    if ffmpeg_exe:
        plt.rcParams["animation.ffmpeg_path"] = ffmpeg_exe
        mp4_path = output_dir / "scattering.mp4"
        anim.save(
            mp4_path,
            writer=FFMpegWriter(fps=fps, codec="libx264", bitrate=1800),
        )
        exported.append(mp4_path)

    plt.close(fig)
    return exported
