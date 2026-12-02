/**
 * Exact analytical & numerical physics helpers for University of Kerala
 * UK5DSCPHY301 (Quantum Mechanics I) — Module IV:
 *   Unit 16: Free Particle (Plane wave vs Gaussian wave packet dispersion)
 *   Unit 17: Infinite Square Well (Energy levels & superposition beats)
 *   Unit 18: Finite Square Well (Even/Odd transcendental roots & evanescent tails)
 *   Unit 20: Harmonic Oscillator (Hermite-Gaussian states & classical comparison)
 */

export const SYLLABUS_UNITS = {
  unit16: {
    id: "unit16",
    unitNo: "Unit 16",
    title: "Free Particle",
    hours: "2 Hrs",
    ref: "Griffiths Ch. 2.4 | Aruldhas Ch. 4",
    summary:
      "A single plane wave e^{i(kx - wt)} is non-normalizable. Superposing momenta forms a localized wave packet that travels at group velocity v_g = dk/dw_inv = k0 while its phase ripples move at v_p = k0 / 2 and its width spreads over time.",
    formulas: [
      "E = k² / 2  (ħ = 1, m = 1)",
      "v_g = dω/dk = k₀,   v_p = ω/k₀ = k₀ / 2",
      "σ(t) = σ₀ √(1 + (t / σ₀²)²)",
    ],
    tryPrompt:
      "Decrease σ₀ to make the packet narrow in position—watch how fast it spreads because narrower position means wider momentum uncertainty Δp!",
  },
  unit17: {
    id: "unit17",
    unitNo: "Unit 17",
    title: "Infinite Square Well",
    hours: "3 Hrs",
    ref: "Griffiths Ch. 2.2 | Aruldhas Ch. 4",
    summary:
      "Impenetrable walls at x = 0 and x = a force ψ = 0 outside, quantizing momentum into standing waves with (n - 1) interior nodes and energies proportional to n².",
    formulas: [
      "Eₙ = n² π² / (2 a²)",
      "ψₙ(x) = √(2 / a) sin(n π x / a)",
      "Zero-point energy: E₁ > 0 (Uncertainty Principle)",
    ],
    tryPrompt:
      "Mix two states (e.g. n₁ = 1 and n₂ = 2) with the superposition slider and press Play to see probability density oscillate while pure eigenstates stay stationary.",
  },
  unit18: {
    id: "unit18",
    unitNo: "Unit 18",
    title: "Finite Square Well",
    hours: "4 Hrs",
    ref: "Griffiths Ch. 2.6 | Aruldhas Ch. 4",
    summary:
      "When barrier walls have finite height V₀, bound states (E < V₀) are found from transcendental intersections of tan(z) and -cot(z) with √((z₀/z)² - 1). Unlike the infinite box, ψ penetrates exponentially into |x| > a.",
    formulas: [
      "z = a√(2E),   z₀ = a√(2V₀)",
      "Even: tan(z) = √((z₀/z)² - 1)",
      "Odd: -cot(z) = √((z₀/z)² - 1)",
    ],
    tryPrompt:
      "Lower V₀ toward 0.2 and watch higher bound states vanish one by one, while the ground state n = 1 always survives with long evanescent tails!",
  },
  unit19: {
    id: "unit19",
    unitNo: "Unit 19",
    title: "Finite Square Barrier & Tunnelling",
    hours: "2 Hrs",
    ref: "Griffiths Ch. 2.5 | Aruldhas Ch. 4",
    summary:
      "A wave packet with mean energy <E> < V₀ encounters a finite barrier. Classically 100% reflects; quantum mechanically an evanescent wave e^{-κx} bridges the barrier so a transmitted wave emerges on the right.",
    formulas: [
      "κ = √(2(V₀ - E))",
      "T(E) ≈ [1 + V₀² sinh²(κL) / (4E(V₀ - E))]⁻¹",
      "R(t) + B(t) + T(t) = 1 (Unitary evolution)",
    ],
    tryPrompt:
      "Drag the barrier handle directly on the graph or test the Double Barrier preset to see resonant peaks where T(E) → 1!",
  },
  unit20: {
    id: "unit20",
    unitNo: "Unit 20",
    title: "Harmonic Oscillator",
    hours: "1 Hr",
    ref: "Griffiths Ch. 2.3 | Aruldhas Ch. 4",
    summary:
      "A parabolic restoring potential V(x) = ½ω²x² produces equally spaced energy levels Eₙ = (n + ½)ω. Quantum states leak past classical turning points ±x_max and approach the classical probability envelope at high n.",
    formulas: [
      "V(x) = ½ ω² x²,   Eₙ = (n + ½) ω",
      "Classical turning point: x_max = √((2n + 1) / ω)",
      "Zero-point energy: E₀ = ½ ω",
    ],
    tryPrompt:
      "Increase n from 0 to 12 and toggle Classical Envelope to see the Correspondence Principle emerge at high quantum numbers!",
  },
};

/** Unit 16: Exact analytical free-particle Gaussian wave packet at time t */
export function evaluateFreeParticle(xGrid, t, { x0, sigma0, k0, mode }) {
  const N = xGrid.length;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const prob = new Float64Array(N);

  if (mode === "plane_wave") {
    const omega = 0.5 * k0 * k0;
    const amp = 0.35;
    for (let j = 0; j < N; j++) {
      const phase = k0 * xGrid[j] - omega * t;
      re[j] = amp * Math.cos(phase);
      im[j] = amp * Math.sin(phase);
      prob[j] = amp * amp;
    }
    return {
      re,
      im,
      prob,
      center: x0 + 0.5 * k0 * t,
      phaseFront: (0.5 * k0 * t),
      sigmaT: Infinity,
      vg: k0,
      vp: 0.5 * k0,
    };
  }

  const tau = t / (sigma0 * sigma0);
  const denomSq = 1.0 + tau * tau;
  const sigmaT = sigma0 * Math.sqrt(denomSq);
  const xc = x0 + k0 * t;

  // 1 / sqrt(1 + i * tau) = r^(-1/2) * exp(-i * theta / 2)
  const modFactor = Math.pow(denomSq, -0.25);
  const thetaHalf = -0.5 * Math.atan(tau);
  const basePref = Math.pow(Math.PI * sigma0 * sigma0, -0.25) * modFactor;

  for (let j = 0; j < N; j++) {
    const dx = xGrid[j] - xc;
    const gaussExp = -(dx * dx) / (2.0 * sigma0 * sigma0 * denomSq);
    const amp = basePref * Math.exp(gaussExp);
    const chirp = (tau * dx * dx) / (2.0 * sigma0 * sigma0 * denomSq);
    const carrier = k0 * (xGrid[j] - x0 - 0.5 * k0 * t);
    const totalPhase = thetaHalf + chirp + carrier;
    const r = amp * Math.cos(totalPhase);
    const i = amp * Math.sin(totalPhase);
    re[j] = r;
    im[j] = i;
    prob[j] = r * r + i * i;
  }

  return {
    re,
    im,
    prob,
    center: xc,
    phaseFront: x0 + 0.5 * k0 * t,
    sigmaT,
    vg: k0,
    vp: 0.5 * k0,
  };
}

/** Unit 17: Infinite Square Well eigenstates & time-dependent superposition */
export function evaluateInfiniteWell(xGrid, t, { width, n1, n2, mixAngle }) {
  const N = xGrid.length;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const prob = new Float64Array(N);

  const E1 = (n1 * n1 * Math.PI * Math.PI) / (2.0 * width * width);
  const E2 = (n2 * n2 * Math.PI * Math.PI) / (2.0 * width * width);
  const c1 = Math.cos(mixAngle);
  const c2 = Math.sin(mixAngle);
  const normA = Math.sqrt(2.0 / width);

  const cos1 = Math.cos(-E1 * t);
  const sin1 = Math.sin(-E1 * t);
  const cos2 = Math.cos(-E2 * t);
  const sin2 = Math.sin(-E2 * t);

  for (let j = 0; j < N; j++) {
    const x = xGrid[j];
    if (x < 0.0 || x > width) continue;
    const phi1 = normA * Math.sin((n1 * Math.PI * x) / width);
    const phi2 = normA * Math.sin((n2 * Math.PI * x) / width);
    const r = c1 * phi1 * cos1 + c2 * phi2 * cos2;
    const i = c1 * phi1 * sin1 + c2 * phi2 * sin2;
    re[j] = r;
    im[j] = i;
    prob[j] = r * r + i * i;
  }

  const levels = [];
  for (let n = 1; n <= 6; n++) {
    levels.push({
      n,
      E: (n * n * Math.PI * Math.PI) / (2.0 * width * width),
    });
  }

  return {
    re,
    im,
    prob,
    E1,
    E2,
    meanEnergy: c1 * c1 * E1 + c2 * c2 * E2,
    levels,
  };
}

/** Unit 18: Find all bound states of Finite Square Well [-a, a] with depth V0 */
export function solveFiniteWellBoundStates(a, V0) {
  const z0 = a * Math.sqrt(2.0 * Math.max(V0, 1e-9));
  const states = [];
  const halfPi = 0.5 * Math.PI;
  const maxBranch = Math.floor(z0 / halfPi);

  for (let m = 0; m <= maxBranch; m++) {
    const parity = m % 2 === 0 ? "even" : "odd";
    const loStart = m * halfPi + 1e-7;
    const hiEnd = Math.min(z0 - 1e-7, (m + 1) * halfPi - 1e-7);
    if (hiEnd <= loStart) continue;

    const f = (z) => {
      const rhs = Math.sqrt(Math.max(0.0, (z0 / z) * (z0 / z) - 1.0));
      const lhs = parity === "even" ? Math.tan(z) : -1.0 / Math.tan(z);
      return lhs - rhs;
    };

    const fLo = f(loStart);
    const fHi = f(hiEnd);
    if (fLo * fHi > 0) continue;

    let lo = loStart;
    let hi = hiEnd;
    for (let iter = 0; iter < 55; iter++) {
      const mid = 0.5 * (lo + hi);
      if (f(lo) * f(mid) <= 0) hi = mid;
      else lo = mid;
    }
    const zRoot = 0.5 * (lo + hi);
    const E = (zRoot * zRoot) / (2.0 * a * a);
    const k = zRoot / a;
    const kappa = Math.sqrt(Math.max(0.0, 2.0 * (V0 - E)));
    states.push({
      n: m + 1,
      parity,
      z: zRoot,
      E,
      k,
      kappa,
    });
  }

  return { z0, states };
}

export function evaluateFiniteWellState(xGrid, a, state) {
  const N = xGrid.length;
  const psi = new Float64Array(N);
  const prob = new Float64Array(N);
  const { parity, k, kappa } = state;
  const norm = 1.0 / Math.sqrt(a + 1.0 / Math.max(kappa, 1e-9));
  const edgeVal = parity === "even" ? Math.cos(k * a) : Math.sin(k * a);

  let tailProb = 0.0;
  const dx = xGrid[1] - xGrid[0];
  for (let j = 0; j < N; j++) {
    const x = xGrid[j];
    let val = 0.0;
    if (Math.abs(x) <= a) {
      val = norm * (parity === "even" ? Math.cos(k * x) : Math.sin(k * x));
    } else {
      const sign = parity === "odd" && x < 0 ? -1.0 : 1.0;
      val = norm * sign * edgeVal * Math.exp(-kappa * (Math.abs(x) - a));
      tailProb += val * val * dx;
    }
    psi[j] = val;
    prob[j] = val * val;
  }

  return { psi, prob, forbiddenProb: tailProb };
}

/** Unit 20: Quantum Harmonic Oscillator Hermite-Gaussian eigenstates */
export function evaluateHarmonicOscillator(xGrid, t, { omega, n, superposition }) {
  const N = xGrid.length;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const prob = new Float64Array(N);

  const sqrtOmega = Math.sqrt(omega);
  const c0 = Math.pow(omega / Math.PI, 0.25);

  const evalHermiteState = (targetN, x) => {
    const xi = sqrtOmega * x;
    let pPrev = c0 * Math.exp(-0.5 * xi * xi);
    if (targetN === 0) return pPrev;
    let pCurr = Math.SQRT2 * xi * pPrev;
    if (targetN === 1) return pCurr;
    for (let k = 1; k < targetN; k++) {
      const pNext =
        Math.sqrt(2.0 / (k + 1)) * xi * pCurr - Math.sqrt(k / (k + 1)) * pPrev;
      pPrev = pCurr;
      pCurr = pNext;
    }
    return pCurr;
  };

  const En = (n + 0.5) * omega;
  const E0 = 0.5 * omega;
  const E1 = 1.5 * omega;
  const dx = xGrid[1] - xGrid[0];
  const xMaxClassic = Math.sqrt((2.0 * n + 1.0) / omega);
  let forbiddenProb = 0.0;

  if (superposition) {
    const invSqrt2 = Math.SQRT1_2;
    const cos0 = Math.cos(-E0 * t);
    const sin0 = Math.sin(-E0 * t);
    const cos1 = Math.cos(-E1 * t);
    const sin1 = Math.sin(-E1 * t);
    for (let j = 0; j < N; j++) {
      const x = xGrid[j];
      const phi0 = evalHermiteState(0, x);
      const phi1 = evalHermiteState(1, x);
      const r = invSqrt2 * (phi0 * cos0 + phi1 * cos1);
      const i = invSqrt2 * (phi0 * sin0 + phi1 * sin1);
      re[j] = r;
      im[j] = i;
      prob[j] = r * r + i * i;
    }
  } else {
    const cosN = Math.cos(-En * t);
    const sinN = Math.sin(-En * t);
    for (let j = 0; j < N; j++) {
      const x = xGrid[j];
      const phiN = evalHermiteState(n, x);
      re[j] = phiN * cosN;
      im[j] = phiN * sinN;
      prob[j] = phiN * phiN;
      if (Math.abs(x) > xMaxClassic) {
        forbiddenProb += prob[j] * dx;
      }
    }
  }

  return {
    re,
    im,
    prob,
    En,
    xMaxClassic,
    forbiddenProb,
  };
}
