"""Spatial/momentum grid generation, initial wave packet, and scattering potentials."""

from __future__ import annotations

import numpy as np

from src.config import PotentialType, SimulationConfig

_POTENTIAL_ALIASES: dict[str, PotentialType] = {
    "step": "step",
    "rectangular_step": "step",
    "finite_barrier": "finite_barrier",
    "barrier": "finite_barrier",
    "rectangular_barrier": "finite_barrier",
    "gaussian": "gaussian",
    "smooth_gaussian": "gaussian",
    "double_barrier": "double_barrier",
}


def make_grid(cfg: SimulationConfig) -> tuple[np.ndarray, np.ndarray, float]:
    """Generate spatial grid x, FFT momentum grid k, and spacing dx."""
    dx = cfg.dx
    x = np.linspace(cfg.x_min, cfg.x_max, cfg.N, endpoint=False, dtype=np.float64)
    k = 2.0 * np.pi * np.fft.fftfreq(cfg.N, d=dx)
    return x, k, dx


def gaussian_wave_packet(
    x: np.ndarray,
    cfg: SimulationConfig,
) -> np.ndarray:
    """Build normalized initial Gaussian wave packet psi(x, 0).

    Uses the envelope exp(-(x - x0)^2 / (2 * sigma0^2)) so that
    |psi|^2 ~ exp(-(x - x0)^2 / sigma0^2) and <T> = 0.5 * (k0^2 + 1 / (2 * sigma0^2))
    in natural units (hbar = 1, m = 1).
    """
    dx = cfg.dx
    prefactor = (np.pi * cfg.sigma0**2) ** (-0.25)
    shifted = x - cfg.x0
    envelope = np.exp(-(shifted**2) / (2.0 * cfg.sigma0**2))
    phase = np.exp(1j * cfg.k0 * shifted)
    psi = (prefactor * envelope * phase).astype(np.complex128)

    norm = np.sqrt(np.sum(np.abs(psi) ** 2) * dx)
    psi /= norm
    return psi


def build_potential(
    x: np.ndarray,
    cfg: SimulationConfig,
    potential_type: str | None = None,
) -> np.ndarray:
    """Construct the selected 1D scattering potential V(x)."""
    raw_name = (potential_type or cfg.potential_type).strip().lower()
    if raw_name not in _POTENTIAL_ALIASES:
        valid = ", ".join(sorted(set(_POTENTIAL_ALIASES.values())))
        raise ValueError(f"Unknown potential_type {raw_name!r}. Expected one of: {valid}")
    kind = _POTENTIAL_ALIASES[raw_name]

    V = np.zeros_like(x, dtype=np.float64)
    x0 = cfg.x_start
    L = cfg.barrier_width
    V0 = cfg.V0

    if kind == "step":
        V[x >= x0] = V0
    elif kind == "finite_barrier":
        V[(x >= x0) & (x <= x0 + L)] = V0
    elif kind == "gaussian":
        center = x0 + 0.5 * L
        sigma_v = cfg.gaussian_width if cfg.gaussian_width is not None else 0.5 * L
        V = V0 * np.exp(-((x - center) ** 2) / (2.0 * sigma_v**2))
    elif kind == "double_barrier":
        well = cfg.well_width
        in_first = (x >= x0) & (x <= x0 + L)
        in_second = (x >= x0 + L + well) & (x <= x0 + 2.0 * L + well)
        V[in_first | in_second] = V0

    return V
