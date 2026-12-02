"""Abstract base class defining the common 1D quantum solver interface."""

from __future__ import annotations

from abc import ABC, abstractmethod
import numpy as np


class TimeEvolutionSolver(ABC):
    """Common interface for single-step 1D Schrodinger time-evolution engines."""

    name: str = "base"

    def __init__(
        self,
        x: np.ndarray,
        V: np.ndarray,
        dt: float,
        hbar: float = 1.0,
        mass: float = 1.0,
    ) -> None:
        if x.ndim != 1 or V.ndim != 1 or x.shape != V.shape:
            raise ValueError("x and V must be 1D arrays with identical shapes.")
        if x.size < 3:
            raise ValueError("Grid must contain at least 3 points.")
        if dt <= 0.0:
            raise ValueError("Time step dt must be positive.")

        self.x = np.asarray(x, dtype=np.float64)
        self.V = np.asarray(V, dtype=np.float64)
        self.dt = float(dt)
        self.hbar = float(hbar)
        self.mass = float(mass)
        self.dx = float(self.x[1] - self.x[0])

    @abstractmethod
    def step(self, psi: np.ndarray) -> np.ndarray:
        """Advance wavefunction psi by one time step dt."""
