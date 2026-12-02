"""Local HTTP server serving the interactive web app and Python solver API."""

from __future__ import annotations

import argparse
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys
import time
from typing import Any
from urllib.parse import urlparse

import numpy as np

PROJECT_ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = Path(__file__).resolve().parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.config import SimulationConfig
from src.grid import build_potential, gaussian_wave_packet, make_grid
from src.observables import mean_kinetic_energy, scattering_probabilities
from src.solvers import CrankNicolsonSolver, SplitOperatorSolver


def _run_python_verification(payload: dict[str, Any]) -> dict[str, Any]:
    """Run the exact NumPy/SciPy backend solver and return summary + final profile."""
    n_grid = int(payload.get("N", 2048))
    if n_grid not in (512, 1024, 2048):
        raise ValueError("N must be one of 512, 1024, 2048.")

    dt = float(payload.get("dt", 0.05))
    t_final = float(payload.get("t_final", 40.0))
    if not (0.005 <= dt <= 0.2):
        raise ValueError("dt must be between 0.005 and 0.2.")
    if not (1.0 <= t_final <= 120.0):
        raise ValueError("t_final must be between 1.0 and 120.0.")

    solver_name = str(payload.get("solver", "split-operator")).lower()
    potential_type = str(payload.get("potential_type", "finite_barrier")).lower()

    cfg = SimulationConfig(
        N=n_grid,
        dt=dt,
        t_final=t_final,
        x0=float(payload.get("x0", -30.0)),
        sigma0=float(payload.get("sigma0", 3.0)),
        k0=float(payload.get("k0", 2.0)),
        x_start=float(payload.get("x_start", 0.0)),
        barrier_width=float(payload.get("barrier_width", 2.0)),
        V0=float(payload.get("V0", 2.5)),
        potential_type=potential_type,  # type: ignore[arg-type]
        gaussian_width=(
            float(payload["gaussian_width"])
            if payload.get("gaussian_width") is not None
            else None
        ),
        well_width=float(payload.get("well_width", 4.0)),
    )

    x, k, dx = make_grid(cfg)
    V = build_potential(x, cfg)
    psi = gaussian_wave_packet(x, cfg)
    t_init = mean_kinetic_energy(psi, k, dx, hbar=cfg.hbar, mass=cfg.mass)

    t0 = time.perf_counter()
    if solver_name in ("crank-nicolson", "crank_nicolson", "cn"):
        solver = CrankNicolsonSolver(x=x, V=V, dt=cfg.dt, hbar=cfg.hbar, mass=cfg.mass)
    else:
        solver = SplitOperatorSolver(x=x, V=V, dt=cfg.dt, hbar=cfg.hbar, mass=cfg.mass)

    for _ in range(cfg.n_steps):
        psi = solver.step(psi)
    elapsed_ms = (time.perf_counter() - t0) * 1000.0

    metrics = scattering_probabilities(psi, x, cfg)
    density = (np.abs(psi) ** 2).tolist()
    return {
        "solver": solver.name,
        "N": cfg.N,
        "n_steps": cfg.n_steps,
        "t_final": cfg.n_steps * cfg.dt,
        "runtime_ms": round(elapsed_ms, 2),
        "mean_kinetic_energy": t_init,
        "reflection": metrics.reflection,
        "barrier_dwell": metrics.barrier_dwell,
        "transmission": metrics.transmission,
        "norm": metrics.norm,
        "density": density,
    }


class QuantumWebHandler(SimpleHTTPRequestHandler):
    """Serve static assets from web/ and handle /api/simulate verification calls."""

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, directory=str(WEB_DIR), **kwargs)

    def log_message(self, format: str, *args: Any) -> None:
        return

    def _send_json(self, status: HTTPStatus, data: dict[str, Any]) -> None:
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            self._send_json(HTTPStatus.OK, {"status": "ok", "backend": "python-scipy"})
            return
        if parsed.path == "/":
            self.path = "/index.html"
        super().do_GET()

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path != "/api/simulate":
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Unknown endpoint"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            payload = json.loads(raw.decode("utf-8"))
            result = _run_python_verification(payload)
            self._send_json(HTTPStatus.OK, result)
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})


def main() -> None:
    parser = argparse.ArgumentParser(description="Serve the Quantum Tunneling Interactive Lab.")
    parser.add_argument("--host", type=str, default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()

    server = ThreadingHTTPServer((args.host, args.port), QuantumWebHandler)
    print(f"Quantum Tunneling Lab running at http://{args.host}:{args.port}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
