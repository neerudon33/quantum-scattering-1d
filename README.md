# 1D Quantum Scattering & UK5DSCPHY301 Module IV Interactive Lab

A Python numerical simulator and interactive web laboratory for 1D quantum mechanics, covering **University of Kerala FYUGP Quantum Mechanics I (`UK5DSCPHY301`) — Module IV (One Dimensional Energy Eigenvalue Problems)** alongside dual unitary time-evolution solvers.

## Features

### 1. Python Numerical Engine (`src/`, `benchmarks/`, `main.py`)
- **Dimensionless Natural Units** ($\hbar = 1, m = 1$) configured via `@dataclass` in `src/config.py`.
- **Dual Unitary Solvers** (`src/solvers/`):
  - **Split-Operator FFT** (`SplitOperatorSolver`) with precomputed half-step potential and full-step kinetic phases.
  - **Crank-Nicolson** (`CrankNicolsonSolver`) using sparse `csc_matrix` operators and pre-factorized `scipy.sparse.linalg.splu(A)`.
- **Selectable Potentials** (`src/grid.py`): `step`, `finite_barrier`, `gaussian`, and `double_barrier`.
- **Scattering Observables & Benchmarks** (`src/observables.py`, `benchmarks/compare_solvers.py`): Time-resolved reflection $R(t)$, barrier dwell $B(t)$, transmission $T(t)$, norm conservation, and resolution scaling ($N = 512, 1024, 2048$).
- **Decoupled Visualization** (`src/visualize.py`): Preallocated NumPy history buffers exported to static multi-panel figures (`outputs/scattering_snapshots.png`), observables traces, GIF, and MP4.

### 2. Interactive Syllabus-Oriented Web Lab (`web/`)
Run locally to explore all five units of **Module IV**:
- **Unit 16 — Free Particle**: Plane wave vs. Gaussian wave-packet dispersion, group velocity $v_g = k_0$, phase velocity $v_p = k_0/2$, and momentum spread.
- **Unit 17 — Infinite Square Well**: Quantized standing waves, $E_n \propto n^2$ energy ladder, and time-evolving state superpositions.
- **Unit 18 — Finite Square Well**: Live graphical transcendental solver ($\tan z$, $-\cot z$, and $\sqrt{(z_0/z)^2 - 1}$), bound energy levels, and evanescent tails.
- **Unit 19 — Finite Square Barrier & Tunnelling**: Real-time 60 FPS Split-Operator FFT & Crank-Nicolson simulation, draggable barrier/packet handles, analytical $T(E)$ spectrum, and a **Verify with Python SciPy** button calling `/api/simulate`.
- **Unit 20 — Harmonic Oscillator**: Hermite-Gaussian eigenstates, equally spaced $E_n = (n + \tfrac{1}{2})\omega$ ladder, classical turning points, and correspondence-principle comparison.

## Quick Start

```powershell
# 1. Create and activate virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# 2. Run verification tests (normalization, kinetic energy, 2000-step unitarity, API)
pytest -v

# 3. Run solver benchmarks & CLI simulation export
python -m benchmarks.compare_solvers
python main.py --solver split-operator --potential finite_barrier

# 4. Launch the interactive Module IV web lab
python -m web.server --port 8765
# Open http://127.0.0.1:8765/
```
