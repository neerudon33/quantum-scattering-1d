/**
 * Client-side 1D Quantum Scattering Physics Engine (hbar = 1, m = 1)
 * Implements exact Split-Operator FFT and Crank-Nicolson (Thomas tridiagonal)
 * solvers, scattering observables, and transfer-matrix T(E) spectrum.
 */

export const PRESETS = {
  tunneling: {
    label: "Default Quantum Tunneling",
    description:
      "Classic sub-barrier tunneling where mean packet energy <E> = 2.03 lies below V0 = 2.50 (~10% tunnels through).",
    potential_type: "finite_barrier",
    N: 2048,
    dt: 0.05,
    x0: -30,
    sigma0: 3.0,
    k0: 2.0,
    x_start: 0.0,
    barrier_width: 2.0,
    V0: 2.5,
    well_width: 4.0,
  },
  evanescent: {
    label: "Deep Exponential Decay",
    description:
      "Higher and wider barrier (V0 = 4.0, L = 3.2) strongly suppresses tunneling through exponential decay exp(-kappa * L).",
    potential_type: "finite_barrier",
    N: 2048,
    dt: 0.05,
    x0: -30,
    sigma0: 3.0,
    k0: 2.0,
    x_start: 0.0,
    barrier_width: 3.2,
    V0: 4.0,
    well_width: 4.0,
  },
  resonant: {
    label: "Resonant Tunneling (Double Barrier)",
    description:
      "Two barriers form a quantum well. Constructive interference at a quasi-bound resonance dramatically boosts transmission.",
    potential_type: "double_barrier",
    N: 2048,
    dt: 0.05,
    x0: -35,
    sigma0: 4.5,
    k0: 1.72,
    x_start: 0.0,
    barrier_width: 1.2,
    V0: 3.0,
    well_width: 3.2,
  },
  above_barrier: {
    label: "Over-Barrier Quantum Reflection",
    description:
      "Even with <E> > V0 (k0 = 2.5, E ~ 3.15 > V0 = 2.5), wave interference at the barrier edges causes partial quantum reflection.",
    potential_type: "finite_barrier",
    N: 2048,
    dt: 0.05,
    x0: -30,
    sigma0: 3.0,
    k0: 2.5,
    x_start: 0.0,
    barrier_width: 2.0,
    V0: 2.5,
    well_width: 4.0,
  },
  gaussian_smooth: {
    label: "Smooth Gaussian Barrier",
    description:
      "Replacing sharp corners with a smooth Gaussian profile reduces high-k reflection above the barrier.",
    potential_type: "gaussian",
    N: 2048,
    dt: 0.05,
    x0: -30,
    sigma0: 3.0,
    k0: 2.1,
    x_start: 0.0,
    barrier_width: 2.5,
    V0: 2.5,
    well_width: 4.0,
  },
  step: {
    label: "Potential Step Discontinuity",
    description:
      "Infinite step V(x >= x_start) = V0. Sub-barrier energy reflects completely after probing an evanescent tail.",
    potential_type: "step",
    N: 2048,
    dt: 0.05,
    x0: -30,
    sigma0: 3.0,
    k0: 2.0,
    x_start: 0.0,
    barrier_width: 2.0,
    V0: 2.5,
    well_width: 4.0,
  },
};

class FFTPlanner {
  constructor(n) {
    this.n = n;
    this.bitRev = new Uint32Array(n);
    const bits = Math.round(Math.log2(n));
    for (let i = 0; i < n; i++) {
      let x = i;
      let y = 0;
      for (let b = 0; b < bits; b++) {
        y = (y << 1) | (x & 1);
        x >>= 1;
      }
      this.bitRev[i] = y;
    }

    this.cosFwd = new Float64Array(n / 2);
    this.sinFwd = new Float64Array(n / 2);
    for (let k = 0; k < n / 2; k++) {
      const angle = (-2.0 * Math.PI * k) / n;
      this.cosFwd[k] = Math.cos(angle);
      this.sinFwd[k] = Math.sin(angle);
    }
  }

  transform(re, im, inverse = false) {
    const n = this.n;
    const bitRev = this.bitRev;
    for (let i = 0; i < n; i++) {
      const j = bitRev[i];
      if (j > i) {
        const tr = re[i];
        re[i] = re[j];
        re[j] = tr;
        const ti = im[i];
        im[i] = im[j];
        im[j] = ti;
      }
    }

    const sign = inverse ? -1.0 : 1.0;
    const cosTbl = this.cosFwd;
    const sinTbl = this.sinFwd;

    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const step = n / size;
      for (let i = 0; i < n; i += size) {
        for (let k = 0; k < half; k++) {
          const idx = k * step;
          const wr = cosTbl[idx];
          const wi = sign * sinTbl[idx];
          const even = i + k;
          const odd = even + half;

          const or = re[odd];
          const oi = im[odd];
          const tr = wr * or - wi * oi;
          const ti = wr * oi + wi * or;

          re[odd] = re[even] - tr;
          im[odd] = im[even] - ti;
          re[even] += tr;
          im[even] += ti;
        }
      }
    }

    if (inverse) {
      const invN = 1.0 / n;
      for (let i = 0; i < n; i++) {
        re[i] *= invN;
        im[i] *= invN;
      }
    }
  }
}

export class QuantumSimulation {
  constructor(params) {
    this.xMin = -100.0;
    this.xMax = 100.0;
    this.params = { ...params };
    this.fftCache = new Map();
    this.rebuild(params);
  }

  _getFFT(n) {
    if (!this.fftCache.has(n)) {
      this.fftCache.set(n, new FFTPlanner(n));
    }
    return this.fftCache.get(n);
  }

  rebuild(params) {
    this.params = { ...params };
    const {
      N,
      dt,
      x0,
      sigma0,
      k0,
      x_start,
      barrier_width,
      V0,
      potential_type,
      well_width,
    } = this.params;

    this.N = N;
    this.dt = dt;
    this.dx = (this.xMax - this.xMin) / N;
    this.stepCount = 0;
    this.time = 0.0;

    this.x = new Float64Array(N);
    this.V = new Float64Array(N);
    this.psiRe = new Float64Array(N);
    this.psiIm = new Float64Array(N);

    for (let j = 0; j < N; j++) {
      this.x[j] = this.xMin + j * this.dx;
    }

    // Build potential V(x)
    const L = barrier_width;
    for (let j = 0; j < N; j++) {
      const xj = this.x[j];
      if (potential_type === "step") {
        this.V[j] = xj >= x_start ? V0 : 0.0;
      } else if (potential_type === "finite_barrier") {
        this.V[j] = xj >= x_start && xj <= x_start + L ? V0 : 0.0;
      } else if (potential_type === "gaussian") {
        const xc = x_start + 0.5 * L;
        const w = 0.5 * L;
        const d = xj - xc;
        this.V[j] = V0 * Math.exp(-(d * d) / (2.0 * w * w));
      } else if (potential_type === "double_barrier") {
        const in1 = xj >= x_start && xj <= x_start + L;
        const in2 =
          xj >= x_start + L + well_width && xj <= x_start + 2.0 * L + well_width;
        this.V[j] = in1 || in2 ? V0 : 0.0;
      }
    }

    // Build normalized Gaussian wave packet
    const pref = Math.pow(Math.PI * sigma0 * sigma0, -0.25);
    let normSq = 0.0;
    for (let j = 0; j < N; j++) {
      const s = this.x[j] - x0;
      const env = pref * Math.exp(-(s * s) / (2.0 * sigma0 * sigma0));
      const phase = k0 * s;
      const r = env * Math.cos(phase);
      const im = env * Math.sin(phase);
      this.psiRe[j] = r;
      this.psiIm[j] = im;
      normSq += (r * r + im * im) * this.dx;
    }
    const invNorm = 1.0 / Math.sqrt(normSq);
    for (let j = 0; j < N; j++) {
      this.psiRe[j] *= invNorm;
      this.psiIm[j] *= invNorm;
    }

    // Precompute Split-Operator FFT propagator arrays
    this.expVHalfRe = new Float64Array(N);
    this.expVHalfIm = new Float64Array(N);
    this.expTRe = new Float64Array(N);
    this.expTIm = new Float64Array(N);

    const twoPiOverLen = (2.0 * Math.PI) / (N * this.dx);
    for (let j = 0; j < N; j++) {
      const angleV = -0.5 * dt * this.V[j];
      this.expVHalfRe[j] = Math.cos(angleV);
      this.expVHalfIm[j] = Math.sin(angleV);

      const freqIdx = j < N / 2 ? j : j - N;
      const k = twoPiOverLen * freqIdx;
      const angleT = -0.5 * k * k * dt;
      this.expTRe[j] = Math.cos(angleT);
      this.expTIm[j] = Math.sin(angleT);
    }

    // Precompute Crank-Nicolson Thomas factorization arrays
    this._setupCrankNicolson();

    // Scratch arrays for history
    this.history = [];
    this.recordMetrics();
  }

  _setupCrankNicolson() {
    const N = this.N;
    const dx = this.dx;
    const dt = this.dt;
    const kin = 0.5 / (dx * dx);
    const alpha = 0.5 * dt;

    // A = I + i * alpha * H; off-diagonal = -i * alpha * kin
    this.cnOffIm = -alpha * kin; // real part is 0
    this.cnBDiagIm = new Float64Array(N);
    this.cnCPrimeRe = new Float64Array(N);
    this.cnCPrimeIm = new Float64Array(N);
    this.cnInvDenRe = new Float64Array(N);
    this.cnInvDenIm = new Float64Array(N);
    this.cnRhsRe = new Float64Array(N);
    this.cnRhsIm = new Float64Array(N);

    for (let j = 0; j < N; j++) {
      this.cnBDiagIm[j] = -alpha * (2.0 * kin + this.V[j]);
    }

    // Forward-factorize tridiagonal A once
    const aOffIm = this.cnOffIm;
    for (let j = 0; j < N; j++) {
      let dRe = 1.0;
      let dIm = alpha * (2.0 * kin + this.V[j]);
      if (j > 0) {
        // Subtract a_j * c'_{j-1}; here a_j = (0, aOffIm)
        // (0 + i*aOffIm) * (cRe + i*cIm) = (-aOffIm * cIm) + i * (aOffIm * cRe)
        const cPrevRe = this.cnCPrimeRe[j - 1];
        const cPrevIm = this.cnCPrimeIm[j - 1];
        dRe -= -aOffIm * cPrevIm;
        dIm -= aOffIm * cPrevRe;
      }
      const denom = dRe * dRe + dIm * dIm;
      const invRe = dRe / denom;
      const invIm = -dIm / denom;
      this.cnInvDenRe[j] = invRe;
      this.cnInvDenIm[j] = invIm;

      if (j < N - 1) {
        // c'_j = c_j / d_j, where c_j = (0, aOffIm)
        this.cnCPrimeRe[j] = -aOffIm * invIm;
        this.cnCPrimeIm[j] = aOffIm * invRe;
      }
    }
  }

  stepSplitOperator() {
    const N = this.N;
    const re = this.psiRe;
    const im = this.psiIm;
    const evRe = this.expVHalfRe;
    const evIm = this.expVHalfIm;
    const etRe = this.expTRe;
    const etIm = this.expTIm;

    for (let j = 0; j < N; j++) {
      const r = re[j];
      const i = im[j];
      const vr = evRe[j];
      const vi = evIm[j];
      re[j] = r * vr - i * vi;
      im[j] = r * vi + i * vr;
    }

    const fft = this._getFFT(N);
    fft.transform(re, im, false);

    for (let j = 0; j < N; j++) {
      const r = re[j];
      const i = im[j];
      const tr = etRe[j];
      const ti = etIm[j];
      re[j] = r * tr - i * ti;
      im[j] = r * ti + i * tr;
    }

    fft.transform(re, im, true);

    for (let j = 0; j < N; j++) {
      const r = re[j];
      const i = im[j];
      const vr = evRe[j];
      const vi = evIm[j];
      re[j] = r * vr - i * vi;
      im[j] = r * vi + i * vr;
    }
  }

  stepCrankNicolson() {
    const N = this.N;
    const re = this.psiRe;
    const im = this.psiIm;
    const rhsRe = this.cnRhsRe;
    const rhsIm = this.cnRhsIm;
    const bOffIm = -this.cnOffIm; // +alpha * kin
    const bDiagIm = this.cnBDiagIm;

    // rhs = B @ psi
    for (let j = 0; j < N; j++) {
      const pRe = re[j];
      const pIm = im[j];
      const dIm = bDiagIm[j];
      // (1 + i * dIm) * (pRe + i * pIm)
      let rr = pRe - dIm * pIm;
      let ri = pIm + dIm * pRe;

      if (j > 0) {
        // + (i * bOffIm) * psi[j-1]
        rr -= bOffIm * im[j - 1];
        ri += bOffIm * re[j - 1];
      }
      if (j < N - 1) {
        rr -= bOffIm * im[j + 1];
        ri += bOffIm * re[j + 1];
      }
      rhsRe[j] = rr;
      rhsIm[j] = ri;
    }

    // Thomas forward sweep
    const aOffIm = this.cnOffIm;
    const invRe = this.cnInvDenRe;
    const invIm = this.cnInvDenIm;
    for (let j = 0; j < N; j++) {
      let yRe = rhsRe[j];
      let yIm = rhsIm[j];
      if (j > 0) {
        // y_j -= (i * aOffIm) * rhs_{j-1}
        yRe -= -aOffIm * rhsIm[j - 1];
        yIm -= aOffIm * rhsRe[j - 1];
      }
      const ir = invRe[j];
      const ii = invIm[j];
      rhsRe[j] = yRe * ir - yIm * ii;
      rhsIm[j] = yRe * ii + yIm * ir;
    }

    // Back substitution into psi
    const cRe = this.cnCPrimeRe;
    const cIm = this.cnCPrimeIm;
    re[N - 1] = rhsRe[N - 1];
    im[N - 1] = rhsIm[N - 1];
    for (let j = N - 2; j >= 0; j--) {
      const xr = re[j + 1];
      const xi = im[j + 1];
      const cr = cRe[j];
      const ci = cIm[j];
      re[j] = rhsRe[j] - (cr * xr - ci * xi);
      im[j] = rhsIm[j] - (cr * xi + ci * xr);
    }
  }

  step(solverType = "split-operator") {
    if (solverType === "crank-nicolson") {
      this.stepCrankNicolson();
    } else {
      this.stepSplitOperator();
    }
    this.stepCount += 1;
    this.time = this.stepCount * this.dt;
  }

  computeMetrics() {
    const N = this.N;
    const dx = this.dx;
    const { x_start, barrier_width, potential_type, well_width } = this.params;
    const span =
      potential_type === "double_barrier"
        ? 2.0 * barrier_width + well_width
        : barrier_width;
    const xEnd = x_start + span;

    let R = 0.0;
    let B = 0.0;
    let T = 0.0;

    for (let j = 0; j < N; j++) {
      const p =
        (this.psiRe[j] * this.psiRe[j] + this.psiIm[j] * this.psiIm[j]) * dx;
      const xj = this.x[j];
      if (potential_type === "step") {
        if (xj < x_start) R += p;
        else T += p;
      } else {
        if (xj < x_start) R += p;
        else if (xj <= xEnd) B += p;
        else T += p;
      }
    }

    return {
      time: this.time,
      reflection: R,
      barrierDwell: B,
      transmission: T,
      norm: R + B + T,
    };
  }

  recordMetrics() {
    const m = this.computeMetrics();
    this.history.push(m);
    if (this.history.length > 1600) {
      this.history.shift();
    }
    return m;
  }

  meanKineticEnergy() {
    const { k0, sigma0 } = this.params;
    return 0.5 * (k0 * k0 + 1.0 / (2.0 * sigma0 * sigma0));
  }

  /**
   * Compute plane-wave transmission spectrum T(E) via 2x2 transfer matrix
   * across the active potential support for all 4 potential types.
   */
  computeTransmissionSpectrum(maxEnergy = 6.0, numPoints = 140) {
    const { potential_type, V0, x_start, barrier_width, well_width } = this.params;
    const energies = new Float64Array(numPoints);
    const trans = new Float64Array(numPoints);

    // Find support region where V > 0
    let jStart = 0;
    let jEnd = this.N - 1;
    if (potential_type !== "step") {
      while (jStart < this.N && this.V[jStart] < 1e-5) jStart++;
      while (jEnd > jStart && this.V[jEnd] < 1e-5) jEnd--;
    }

    for (let s = 0; s < numPoints; s++) {
      const E = 0.04 + (s / (numPoints - 1)) * (maxEnergy - 0.04);
      energies[s] = E;

      if (potential_type === "step") {
        if (E <= V0) {
          trans[s] = 0.0;
        } else {
          const kL = Math.sqrt(2.0 * E);
          const kR = Math.sqrt(2.0 * (E - V0));
          trans[s] = (4.0 * kL * kR) / Math.pow(kL + kR, 2);
        }
        continue;
      }

      if (V0 <= 1e-8) {
        trans[s] = 1.0;
        continue;
      }

      // Accumulate 2x2 transfer matrix M across [jStart .. jEnd]
      let m00 = 1.0,
        m01 = 0.0,
        m10 = 0.0,
        m11 = 1.0;
      const dx = this.dx;

      for (let j = jStart; j <= jEnd; j++) {
        const diff = E - this.V[j];
        let s00, s01, s10, s11;
        if (Math.abs(diff) < 1e-8) {
          s00 = 1.0;
          s01 = dx;
          s10 = 0.0;
          s11 = 1.0;
        } else if (diff > 0) {
          const k = Math.sqrt(2.0 * diff);
          const kd = k * dx;
          s00 = Math.cos(kd);
          s01 = Math.sin(kd) / k;
          s10 = -k * Math.sin(kd);
          s11 = s00;
        } else {
          const kappa = Math.sqrt(-2.0 * diff);
          const kd = Math.min(kappa * dx, 25.0);
          s00 = Math.cosh(kd);
          s01 = Math.sinh(kd) / kappa;
          s10 = kappa * Math.sinh(kd);
          s11 = s00;
        }
        const n00 = s00 * m00 + s01 * m10;
        const n01 = s00 * m01 + s01 * m11;
        const n10 = s10 * m00 + s11 * m10;
        const n11 = s10 * m01 + s11 * m11;
        m00 = n00;
        m01 = n01;
        m10 = n10;
        m11 = n11;
      }

      const k = Math.sqrt(2.0 * E);
      const reDen = m11 + m00;
      const imDen = -(k * m01 - m10 / k);
      const tVal = 4.0 / (reDen * reDen + imDen * imDen);
      trans[s] = Math.min(1.0, Math.max(0.0, tVal));
    }

    return { energies, transmission: trans };
  }
}
