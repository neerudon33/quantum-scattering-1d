"""Sparse Crank-Nicolson implicit finite-difference solver."""

from __future__ import annotations

import numpy as np
from scipy import sparse
from scipy.sparse import linalg as spla

from src.solvers.base import TimeEvolutionSolver


class CrankNicolsonSolver(TimeEvolutionSolver):
    """Unitary Crank-Nicolson solver using pre-factorized sparse LU."""

    name: str = "Crank-Nicolson"

    def __init__(
        self,
        x: np.ndarray,
        V: np.ndarray,
        dt: float,
        hbar: float = 1.0,
        mass: float = 1.0,
    ) -> None:
        super().__init__(x=x, V=V, dt=dt, hbar=hbar, mass=mass)
        n = self.x.size
        kin_coeff = (self.hbar**2) / (2.0 * self.mass * self.dx**2)

        main_diag = 2.0 * kin_coeff + self.V
        off_diag = np.full(n - 1, -kin_coeff, dtype=np.float64)

        H = sparse.diags(
            diagonals=[off_diag, main_diag, off_diag],
            offsets=[-1, 0, 1],
            shape=(n, n),
            format="csc",
            dtype=np.complex128,
        )
        identity = sparse.eye(n, format="csc", dtype=np.complex128)
        factor = 1j * self.dt / (2.0 * self.hbar)

        A = (identity + factor * H).tocsc()
        self._B = (identity - factor * H).tocsc()
        self._lu = spla.splu(A)

    def step(self, psi: np.ndarray) -> np.ndarray:
        rhs = self._B @ psi
        return self._lu.solve(rhs)
