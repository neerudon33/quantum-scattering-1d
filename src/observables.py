"""Scattering observables, expectation values, and wavefunction error metrics."""

from __future__ import annotations

from dataclasses import dataclass
import numpy as np

from src.config import SimulationConfig


@dataclass(frozen=True)
class ScatteringMetrics:
    """Probability partitioning across reflected, barrier, and transmitted regions."""

    reflection: float
    barrier_dwell: float
    transmission: float
    norm: float


def total_norm(psi: np.ndarray, dx: float) -> float:
    """Compute discrete probability norm sum(|psi|^2) * dx."""
    return float(np.sum(np.abs(psi) ** 2) * dx)


def mean_kinetic_energy(
    psi: np.ndarray,
    k: np.ndarray,
    dx: float,
    hbar: float = 1.0,
    mass: float = 1.0,
) -> float:
    """Compute expectation value <T> = <psi | p^2 / (2m) | psi> via FFT."""
    psi_k = np.fft.fft(psi)
    kinetic_k = (hbar**2 * (k**2)) / (2.0 * mass)
    return float(np.sum(kinetic_k * (np.abs(psi_k) ** 2)) * (dx / psi.size))


def mean_potential_energy(psi: np.ndarray, V: np.ndarray, dx: float) -> float:
    """Compute expectation value <V> = sum(V * |psi|^2) * dx."""
    return float(np.sum(V * (np.abs(psi) ** 2)) * dx)


def scattering_probabilities(
    psi: np.ndarray,
    x: np.ndarray,
    cfg: SimulationConfig,
) -> ScatteringMetrics:
    """Compute reflection R(t), barrier dwell B(t), transmission T(t), and norm."""
    dx = cfg.dx
    prob = (np.abs(psi) ** 2) * dx
    x_start = cfg.x_start

    if cfg.potential_type == "step":
        r_mask = x < x_start
        b_mask = np.zeros_like(x, dtype=bool)
        t_mask = x >= x_start
    else:
        x_end = x_start + cfg.effective_barrier_span
        r_mask = x < x_start
        b_mask = (x >= x_start) & (x <= x_end)
        t_mask = x > x_end

    reflection = float(np.sum(prob[r_mask]))
    barrier_dwell = float(np.sum(prob[b_mask]))
    transmission = float(np.sum(prob[t_mask]))
    return ScatteringMetrics(
        reflection=reflection,
        barrier_dwell=barrier_dwell,
        transmission=transmission,
        norm=reflection + barrier_dwell + transmission,
    )


def l2_wavefunction_diff(
    psi_a: np.ndarray,
    psi_b: np.ndarray,
    dx: float,
) -> float:
    """Compute grid-weighted L2 wavefunction difference ||psi_a - psi_b||_2."""
    return float(np.sqrt(np.sum(np.abs(psi_a - psi_b) ** 2) * dx))
