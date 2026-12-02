"""Symmetric Strang Split-Operator FFT solver."""

from __future__ import annotations

import numpy as np

from src.solvers.base import TimeEvolutionSolver


class SplitOperatorSolver(TimeEvolutionSolver):
    """Unitary Split-Operator Fourier transform time-evolution solver."""

    name: str = "Split-Operator FFT"

    def __init__(
        self,
        x: np.ndarray,
        V: np.ndarray,
        dt: float,
        hbar: float = 1.0,
        mass: float = 1.0,
    ) -> None:
        super().__init__(x=x, V=V, dt=dt, hbar=hbar, mass=mass)
        k = 2.0 * np.pi * np.fft.fftfreq(self.x.size, d=self.dx)
        kinetic = (self.hbar * (k**2)) / (2.0 * self.mass)

        # Precompute half-step potential and full-step kinetic phase operators once.
        self._exp_v_half = np.exp(-1j * (self.V / self.hbar) * (0.5 * self.dt))
        self._exp_t = np.exp(-1j * kinetic * self.dt)

    def step(self, psi: np.ndarray) -> np.ndarray:
        psi_half = self._exp_v_half * psi
        psi_k = np.fft.fft(psi_half)
        psi_half = np.fft.ifft(self._exp_t * psi_k)
        return self._exp_v_half * psi_half
