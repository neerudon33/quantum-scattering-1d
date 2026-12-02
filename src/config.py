"""Physics, grid, and simulation configuration in dimensionless natural units."""

from dataclasses import dataclass
from typing import Literal

PotentialType = Literal[
    "step",
    "finite_barrier",
    "gaussian",
    "double_barrier",
]


@dataclass(frozen=True)
class SimulationConfig:
    """Configuration for 1D time-dependent Schrodinger equation scattering.

    Uses dimensionless natural units (hbar = 1, m = 1).
    """

    # Natural units
    hbar: float = 1.0
    mass: float = 1.0

    # Spatial grid
    x_min: float = -100.0
    x_max: float = 100.0
    N: int = 2048

    # Time integration
    dt: float = 0.05
    t_final: float = 40.0

    # Initial Gaussian wave packet
    x0: float = -30.0
    sigma0: float = 3.0
    k0: float = 2.0

    # Barrier / potential geometry
    x_start: float = 0.0
    barrier_width: float = 2.0  # L
    V0: float = 2.5
    potential_type: PotentialType = "finite_barrier"
    gaussian_width: float | None = None
    well_width: float = 4.0

    @property
    def dx(self) -> float:
        """Uniform spatial step size on a periodic grid."""
        return (self.x_max - self.x_min) / self.N

    @property
    def n_steps(self) -> int:
        """Number of discrete time steps to reach t_final."""
        return int(round(self.t_final / self.dt))

    @property
    def expected_kinetic_energy(self) -> float:
        """Analytical mean kinetic energy <T> = 0.5 * (k0^2 + 1 / (2 * sigma0^2))."""
        return (self.hbar**2 / (2.0 * self.mass)) * (
            self.k0**2 + 1.0 / (2.0 * self.sigma0**2)
        )

    @property
    def effective_barrier_span(self) -> float:
        """Total spatial width of the barrier region used for R(t)/B(t)/T(t)."""
        if self.potential_type == "double_barrier":
            return 2.0 * self.barrier_width + self.well_width
        return self.barrier_width
