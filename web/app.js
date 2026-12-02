import { PRESETS, QuantumSimulation } from "./physics.js";
import {
  SYLLABUS_UNITS,
  evaluateFiniteWellState,
  evaluateFreeParticle,
  evaluateHarmonicOscillator,
  evaluateInfiniteWell,
  solveFiniteWellBoundStates,
} from "./module4.js";

const appState = {
  activeUnit: "unit19",
  running: false,
  stepsPerFrame: 5,
  zoomHalf: 75,
  showReal: true,
  showImag: false,
  phaseColor: false,
  showEnergy: true,
  hoverX: null,
  dragTarget: null,

  // Unit 16 state
  u16: {
    t: 0,
    mode: "packet",
    k0: 2.0,
    sigma0: 3.0,
    x0: -25.0,
  },

  // Unit 17 state
  u17: {
    t: 0,
    width: 4.0,
    n1: 1,
    n2: 2,
    mixDeg: 0,
    xExpectHistory: [],
  },

  // Unit 18 state
  u18: {
    V0: 4.0,
    a: 2.0,
    selectedN: 1,
    boundData: null,
  },

  // Unit 19 state (TDSE)
  u19: {
    presetKey: "tunneling",
    params: { ...PRESETS.tunneling },
    solver: "split-operator",
    pythonOverlay: null,
  },

  // Unit 20 state
  u20: {
    t: 0,
    omega: 1.0,
    n: 0,
    superposition: false,
    showClassical: true,
  },
};

const sim19 = new QuantumSimulation(appState.u19.params);
let spectrum19Cache = sim19.computeTransmissionSpectrum(6.0, 150);

// Shared DOM references
const unitTabs = document.querySelectorAll(".unit-tab");
const mainCanvas = document.getElementById("mainCanvas");
const leftChartCanvas = document.getElementById("leftChartCanvas");
const rightChartCanvas = document.getElementById("rightChartCanvas");

const mainCanvasTitle = document.getElementById("mainCanvasTitle");
const mainCanvasHint = document.getElementById("mainCanvasHint");
const hoverReadout = document.getElementById("hoverReadout");
const regimeBadge = document.getElementById("regimeBadge");
const verifyPythonBtn = document.getElementById("verifyPythonBtn");
const verifyBanner = document.getElementById("verifyBanner");

const transportBar = document.getElementById("transportBar");
const playPauseBtn = document.getElementById("playPauseBtn");
const stepBtn = document.getElementById("stepBtn");
const resetBtn = document.getElementById("resetBtn");
const speedSlider = document.getElementById("speedSlider");
const speedVal = document.getElementById("speedVal");
const speedWrap = document.getElementById("speedWrap");
const zoomWrap = document.getElementById("zoomWrap");
const zoomSelect = document.getElementById("zoomSelect");

const leftChartTitle = document.getElementById("leftChartTitle");
const leftChartHint = document.getElementById("leftChartHint");
const rightChartTitle = document.getElementById("rightChartTitle");
const rightChartHint = document.getElementById("rightChartHint");

const studyTitle = document.getElementById("studyTitle");
const studyMeta = document.getElementById("studyMeta");
const studySummary = document.getElementById("studySummary");
const studyFormulas = document.getElementById("studyFormulas");
const studyTryPrompt = document.getElementById("studyTryPrompt");

const kpiLabels = [0, 1, 2, 3, 4, 5].map((i) => document.getElementById(`kpiL${i}`));
const kpiVals = [0, 1, 2, 3, 4, 5].map((i) => document.getElementById(`kpiV${i}`));

// Visual layer toggles
const toggleReal = document.getElementById("toggleReal");
const toggleImag = document.getElementById("toggleImag");
const togglePhase = document.getElementById("togglePhase");
const toggleEnergy = document.getElementById("toggleEnergy");
const phaseToggleRow = document.getElementById("phaseToggleRow");
const energyToggleRow = document.getElementById("energyToggleRow");

// Unit 16 DOM
const u16ModeSelect = document.getElementById("u16ModeSelect");
const u16K0Slider = document.getElementById("u16K0Slider");
const u16SigmaSlider = document.getElementById("u16SigmaSlider");
const u16X0Slider = document.getElementById("u16X0Slider");
const u16K0Val = document.getElementById("u16K0Val");
const u16SigmaVal = document.getElementById("u16SigmaVal");
const u16X0Val = document.getElementById("u16X0Val");

// Unit 17 DOM
const u17WidthSlider = document.getElementById("u17WidthSlider");
const u17N1Slider = document.getElementById("u17N1Slider");
const u17N2Slider = document.getElementById("u17N2Slider");
const u17MixSlider = document.getElementById("u17MixSlider");
const u17WidthVal = document.getElementById("u17WidthVal");
const u17N1Val = document.getElementById("u17N1Val");
const u17N2Val = document.getElementById("u17N2Val");
const u17MixVal = document.getElementById("u17MixVal");

// Unit 18 DOM
const u18V0Slider = document.getElementById("u18V0Slider");
const u18ASlider = document.getElementById("u18ASlider");
const u18V0Val = document.getElementById("u18V0Val");
const u18AVal = document.getElementById("u18AVal");
const u18StateButtons = document.getElementById("u18StateButtons");

// Unit 19 DOM
const presetButtons = document.getElementById("presetButtons");
const presetDesc = document.getElementById("presetDesc");
const solverSelect = document.getElementById("solverSelect");
const potentialSelect = document.getElementById("potentialSelect");
const gridSelect = document.getElementById("gridSelect");
const dtSelect = document.getElementById("dtSelect");
const v0Slider = document.getElementById("v0Slider");
const widthSlider = document.getElementById("widthSlider");
const xStartSlider = document.getElementById("xStartSlider");
const wellSlider = document.getElementById("wellSlider");
const k0Slider = document.getElementById("k0Slider");
const sigma0Slider = document.getElementById("sigma0Slider");
const x0Slider = document.getElementById("x0Slider");
const v0Val = document.getElementById("v0Val");
const widthVal = document.getElementById("widthVal");
const xStartVal = document.getElementById("xStartVal");
const wellVal = document.getElementById("wellVal");
const k0Val = document.getElementById("k0Val");
const sigma0Val = document.getElementById("sigma0Val");
const x0Val = document.getElementById("x0Val");
const widthField = document.getElementById("widthField");
const wellField = document.getElementById("wellField");

// Unit 20 DOM
const u20OmegaSlider = document.getElementById("u20OmegaSlider");
const u20NSlider = document.getElementById("u20NSlider");
const u20OmegaVal = document.getElementById("u20OmegaVal");
const u20NVal = document.getElementById("u20NVal");
const u20SuperCheck = document.getElementById("u20SuperCheck");
const u20ClassicCheck = document.getElementById("u20ClassicCheck");

function resizeCanvasForDPR(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(10, Math.floor(rect.width * dpr));
  const h = Math.max(10, Math.floor(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width: rect.width, height: rect.height };
}

function setKPIs(items) {
  items.forEach(([label, value], idx) => {
    kpiLabels[idx].textContent = label;
    kpiVals[idx].textContent = value;
  });
}

function updateStudyCard(unitKey) {
  const info = SYLLABUS_UNITS[unitKey];
  studyTitle.textContent = `${info.unitNo}: ${info.title}`;
  studyMeta.textContent = `Syllabus: Module IV • ${info.hours} • ${info.ref}`;
  studySummary.textContent = info.summary;
  studyFormulas.innerHTML = "";
  for (const eq of info.formulas) {
    const li = document.createElement("li");
    li.textContent = eq;
    studyFormulas.appendChild(li);
  }
  studyTryPrompt.textContent = info.tryPrompt;
}

function switchUnit(unitKey) {
  appState.activeUnit = unitKey;
  appState.running = false;
  appState.hoverX = null;
  playPauseBtn.textContent = "Play";
  verifyBanner.classList.add("hidden");

  for (const tab of unitTabs) {
    tab.classList.toggle("active", tab.dataset.unit === unitKey);
  }

  for (const key of ["unit16", "unit17", "unit18", "unit19", "unit20"]) {
    document.getElementById(`controls-${key}`).classList.toggle("hidden", key !== unitKey);
  }

  const isU19 = unitKey === "unit19";
  const isU18 = unitKey === "unit18";
  verifyPythonBtn.classList.toggle("hidden", !isU19);
  zoomWrap.classList.toggle("hidden", !isU19);
  transportBar.classList.toggle("hidden", isU18);
  speedWrap.classList.toggle("hidden", !isU19);
  phaseToggleRow.classList.toggle("hidden", !isU19);
  energyToggleRow.classList.toggle("hidden", unitKey === "unit16");

  updateStudyCard(unitKey);

  if (unitKey === "unit16") {
    mainCanvasTitle.textContent = "Free Particle: Wave Packet Dispersion vs. Plane Wave";
    mainCanvasHint.textContent = "Notice the packet envelope moves at v_g = k0 while phase ripples move at v_p = k0 / 2";
    leftChartTitle.textContent = "Wave-Packet Spreading σ(t)";
    leftChartHint.textContent = "Width grows due to momentum spread Δk";
    rightChartTitle.textContent = "Momentum Distribution |φ(k)|²";
    rightChartHint.textContent = "Narrower σ₀ creates wider momentum spread";
  } else if (unitKey === "unit17") {
    mainCanvasTitle.textContent = "Infinite Square Well [0, a] Standing Waves";
    mainCanvasHint.textContent = "Impenetrable walls force ψ = 0 at boundaries; mix n₁ & n₂ to see time beats";
    leftChartTitle.textContent = "Quantized Energy Ladder Eₙ ∝ n²";
    leftChartHint.textContent = "Quadratic spacing between energy eigenvalues";
    rightChartTitle.textContent = "Expectation Position ⟨x⟩(t)";
    rightChartHint.textContent = "Constant for pure eigenstates; oscillates for superpositions";
  } else if (unitKey === "unit18") {
    mainCanvasTitle.textContent = "Finite Square Well [-a, a] Bound Eigenstates";
    mainCanvasHint.textContent = "Click any bound-state button on the right to inspect its evanescent tails";
    leftChartTitle.textContent = "Graphical Transcendental Solver";
    leftChartHint.textContent = "Intersections of tan(z) & -cot(z) with √((z₀/z)² - 1)";
    rightChartTitle.textContent = "Bound Energy Levels vs. Depth V₀";
    rightChartHint.textContent = "States vanish as V₀ shrinks, leaving n=1 ground state";
    refreshUnit18States();
  } else if (unitKey === "unit19") {
    mainCanvasTitle.textContent = "Finite Barrier & Quantum Tunnelling (TDSE)";
    mainCanvasHint.textContent = "Drag the barrier handle (top/left edge) to adjust V₀ & x_start, or drag packet at t = 0";
    leftChartTitle.textContent = "Time-Resolved R(t), B(t), T(t)";
    leftChartHint.textContent = "Probability conservation across regions";
    rightChartTitle.textContent = "Analytical Transmission Spectrum T(E)";
    rightChartHint.textContent = "Plane-wave spectrum vs. packet ⟨E⟩";
  } else if (unitKey === "unit20") {
    mainCanvasTitle.textContent = "Quantum Harmonic Oscillator: V(x) = ½ω²x²";
    mainCanvasHint.textContent = "Dashed vertical lines mark classical turning points ±x_max";
    leftChartTitle.textContent = "Equally Spaced Energy Ladder";
    leftChartHint.textContent = "Constant spacing ΔE = ħω";
    rightChartTitle.textContent = "Quantum vs. Classical Probability";
    rightChartHint.textContent = "Correspondence Principle at high quantum number n";
  }

  updateActiveKPIs();
  renderActiveUnit();
}

// ---------- UNIT 16 RENDERING ----------
function renderUnit16() {
  const { t, mode, k0, sigma0, x0 } = appState.u16;
  const xMin = -60, xMax = 60, N = 800;
  const dx = (xMax - xMin) / (N - 1);
  const xGrid = new Float64Array(N);
  for (let j = 0; j < N; j++) xGrid[j] = xMin + j * dx;

  const res = evaluateFreeParticle(xGrid, t, appState.u16);
  const { ctx, width, height } = resizeCanvasForDPR(mainCanvas);
  const pad = { left: 48, right: 18, top: 22, bottom: 32 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const yMin = -0.52, yMax = 0.56;
  const toX = (xv) => pad.left + ((xv - xMin) / (xMax - xMin)) * plotW;
  const toY = (yv) => pad.top + ((yMax - yv) / (yMax - yMin)) * plotH;

  ctx.clearRect(0, 0, width, height);
  drawSimpleAxes(ctx, width, height, pad, xMin, xMax, 20, [-0.4, -0.2, 0, 0.2, 0.4], toX, toY);

  ctx.save();
  ctx.beginPath();
  ctx.rect(pad.left, pad.top, plotW, plotH);
  ctx.clip();

  if (appState.showReal) plotLine(ctx, xGrid, res.re, toX, toY, "rgba(56, 189, 248, 0.6)", 1.2);
  if (appState.showImag) plotLine(ctx, xGrid, res.im, toX, toY, "rgba(167, 139, 250, 0.6)", 1.2);
  plotFilledCurve(ctx, xGrid, res.prob, toX, toY, toY(0), "#38bdf8", "rgba(56, 189, 248, 0.28)");

  if (mode === "packet") {
    const wrappedCenter = ((res.center - xMin) % (xMax - xMin) + (xMax - xMin)) % (xMax - xMin) + xMin;
    const cx = toX(wrappedCenter);
    ctx.strokeStyle = "#fbbf24";
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cx, pad.top);
    ctx.lineTo(cx, pad.top + plotH);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "11px Inter, sans-serif";
    ctx.fillText(`Group Center (v_g=${k0.toFixed(2)})`, Math.min(cx + 6, pad.left + plotW - 140), pad.top + 16);
  }
  ctx.restore();

  // Left chart: sigma(t) vs t
  {
    const { ctx: lctx, width: lw, height: lh } = resizeCanvasForDPR(leftChartCanvas);
    const lpad = { left: 42, right: 14, top: 16, bottom: 26 };
    const lW = lw - lpad.left - lpad.right;
    const lH = lh - lpad.top - lpad.bottom;
    lctx.clearRect(0, 0, lw, lh);
    const tMax = 20.0;
    const sigMax = sigma0 * Math.sqrt(1 + Math.pow(tMax / (sigma0 * sigma0), 2));
    const yTop = Math.max(sigMax * 1.1, sigma0 * 2.0);
    const lx = (tv) => lpad.left + (tv / tMax) * lW;
    const ly = (sv) => lpad.top + (1 - sv / yTop) * lH;

    lctx.strokeStyle = "rgba(148,163,184,0.14)";
    lctx.fillStyle = "#94a3b8";
    lctx.font = "10px monospace";
    for (let i = 0; i <= 4; i++) {
      const sv = (i / 4) * yTop;
      lctx.beginPath();
      lctx.moveTo(lpad.left, ly(sv));
      lctx.lineTo(lpad.left + lW, ly(sv));
      lctx.stroke();
      lctx.textAlign = "right";
      lctx.fillText(sv.toFixed(1), lpad.left - 5, ly(sv) + 3);
    }
    lctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const tv = (i / 100) * tMax;
      const sv = sigma0 * Math.sqrt(1 + Math.pow(tv / (sigma0 * sigma0), 2));
      if (i === 0) lctx.moveTo(lx(tv), ly(sv));
      else lctx.lineTo(lx(tv), ly(sv));
    }
    lctx.strokeStyle = "#38bdf8";
    lctx.lineWidth = 2;
    lctx.stroke();

    if (mode === "packet") {
      const curT = t % tMax;
      const curSig = sigma0 * Math.sqrt(1 + Math.pow(curT / (sigma0 * sigma0), 2));
      lctx.fillStyle = "#fbbf24";
      lctx.beginPath();
      lctx.arc(lx(curT), ly(curSig), 4.5, 0, Math.PI * 2);
      lctx.fill();
    }
  }

  // Right chart: momentum spectrum |phi(k)|^2
  {
    const { ctx: rctx, width: rw, height: rh } = resizeCanvasForDPR(rightChartCanvas);
    const rpad = { left: 42, right: 14, top: 16, bottom: 26 };
    const rW = rw - rpad.left - rpad.right;
    const rH = rh - rpad.top - rpad.bottom;
    rctx.clearRect(0, 0, rw, rh);
    const kMin = -1, kMax = 6;
    const rx = (kv) => rpad.left + ((kv - kMin) / (kMax - kMin)) * rW;
    const ry = (pv) => rpad.top + (1 - pv) * rH;

    rctx.strokeStyle = "rgba(148,163,184,0.14)";
    rctx.fillStyle = "#94a3b8";
    rctx.font = "10px monospace";
    for (let kv = 0; kv <= 6; kv += 1) {
      rctx.beginPath();
      rctx.moveTo(rx(kv), rpad.top);
      rctx.lineTo(rx(kv), rpad.top + rH);
      rctx.stroke();
      rctx.textAlign = "center";
      rctx.fillText(String(kv), rx(kv), rh - 8);
    }

    rctx.beginPath();
    for (let i = 0; i <= 160; i++) {
      const kv = kMin + (i / 160) * (kMax - kMin);
      const val = mode === "plane_wave"
        ? Math.exp(-Math.pow((kv - k0) / 0.05, 2))
        : Math.exp(-sigma0 * sigma0 * (kv - k0) * (kv - k0));
      if (i === 0) rctx.moveTo(rx(kv), ry(val));
      else rctx.lineTo(rx(kv), ry(val));
    }
    rctx.strokeStyle = "#34d399";
    rctx.lineWidth = 2;
    rctx.stroke();
  }
}

// ---------- UNIT 17 RENDERING ----------
function renderUnit17() {
  const { t, width: a, n1, n2, mixDeg } = appState.u17;
  const mixAngle = (mixDeg * Math.PI) / 180;
  const xMin = -0.8, xMax = a + 0.8, N = 700;
  const dx = (xMax - xMin) / (N - 1);
  const xGrid = new Float64Array(N);
  for (let j = 0; j < N; j++) xGrid[j] = xMin + j * dx;

  const res = evaluateInfiniteWell(xGrid, t, { width: a, n1, n2, mixAngle });
  const { ctx, width, height } = resizeCanvasForDPR(mainCanvas);
  const pad = { left: 48, right: 18, top: 22, bottom: 32 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxProb = Math.max(0.8, (2.2 / a) * 1.4);
  const yMin = -Math.sqrt(2 / a) * 1.25;
  const yMax = maxProb;
  const toX = (xv) => pad.left + ((xv - xMin) / (xMax - xMin)) * plotW;
  const toY = (yv) => pad.top + ((yMax - yv) / (yMax - yMin)) * plotH;

  ctx.clearRect(0, 0, width, height);
  drawSimpleAxes(ctx, width, height, pad, xMin, xMax, 1, [0, 0.5, 1.0], toX, toY);

  // Draw impenetrable infinite walls
  ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
  ctx.fillRect(pad.left, pad.top, toX(0) - pad.left, plotH);
  ctx.fillRect(toX(a), pad.top, pad.left + plotW - toX(a), plotH);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(toX(0), pad.top);
  ctx.lineTo(toX(0), pad.top + plotH);
  ctx.moveTo(toX(a), pad.top);
  ctx.lineTo(toX(a), pad.top + plotH);
  ctx.stroke();

  if (appState.showReal) plotLine(ctx, xGrid, res.re, toX, toY, "rgba(56, 189, 248, 0.6)", 1.3);
  if (appState.showImag) plotLine(ctx, xGrid, res.im, toX, toY, "rgba(167, 139, 250, 0.6)", 1.3);
  plotFilledCurve(ctx, xGrid, res.prob, toX, toY, toY(0), "#38bdf8", "rgba(56, 189, 248, 0.28)");

  // Left chart: Energy ladder E_n = n^2 E1
  {
    const { ctx: lctx, width: lw, height: lh } = resizeCanvasForDPR(leftChartCanvas);
    const lpad = { left: 48, right: 20, top: 16, bottom: 26 };
    const lW = lw - lpad.left - lpad.right;
    const lH = lh - lpad.top - lpad.bottom;
    lctx.clearRect(0, 0, lw, lh);
    const maxE = res.levels[res.levels.length - 1].E * 1.1;
    const ly = (ev) => lpad.top + (1 - ev / maxE) * lH;

    lctx.font = "11px monospace";
    for (const lvl of res.levels) {
      const y = ly(lvl.E);
      const isSelected = lvl.n === n1 || (mixDeg > 0 && lvl.n === n2);
      lctx.strokeStyle = isSelected ? "#fbbf24" : "rgba(148,163,184,0.4)";
      lctx.lineWidth = isSelected ? 2.6 : 1.3;
      lctx.beginPath();
      lctx.moveTo(lpad.left + 20, y);
      lctx.lineTo(lpad.left + lW - 20, y);
      lctx.stroke();
      lctx.fillStyle = isSelected ? "#fbbf24" : "#94a3b8";
      lctx.textAlign = "left";
      lctx.fillText(`n=${lvl.n} (E=${lvl.E.toFixed(2)})`, lpad.left + 24, y - 4);
    }
  }

  // Right chart: <x>(t) expectation trace
  {
    const { ctx: rctx, width: rw, height: rh } = resizeCanvasForDPR(rightChartCanvas);
    const rpad = { left: 42, right: 14, top: 16, bottom: 26 };
    const rW = rw - rpad.left - rpad.right;
    const rH = rh - rpad.top - rpad.bottom;
    rctx.clearRect(0, 0, rw, rh);
    const hist = appState.u17.xExpectHistory;
    const tMax = Math.max(8.0, hist.length > 0 ? hist[hist.length - 1].t : 8.0);
    const rx = (tv) => rpad.left + (tv / tMax) * rW;
    const ry = (xv) => rpad.top + (1 - xv / a) * rH;

    rctx.strokeStyle = "rgba(148,163,184,0.18)";
    rctx.beginPath();
    rctx.moveTo(rpad.left, ry(0.5 * a));
    rctx.lineTo(rpad.left + rW, ry(0.5 * a));
    rctx.stroke();

    if (hist.length > 1) {
      rctx.beginPath();
      for (let i = 0; i < hist.length; i++) {
        if (i === 0) rctx.moveTo(rx(hist[i].t), ry(hist[i].x));
        else rctx.lineTo(rx(hist[i].t), ry(hist[i].x));
      }
      rctx.strokeStyle = "#34d399";
      rctx.lineWidth = 2;
      rctx.stroke();
    }
    rctx.fillStyle = "#94a3b8";
    rctx.font = "10px monospace";
    rctx.fillText(`Center a/2 = ${(0.5 * a).toFixed(2)}`, rpad.left + 6, ry(0.5 * a) - 5);
  }
}

// ---------- UNIT 18 RENDERING ----------
function refreshUnit18States() {
  const { a, V0 } = appState.u18;
  const boundData = solveFiniteWellBoundStates(a, V0);
  appState.u18.boundData = boundData;
  if (appState.u18.selectedN > boundData.states.length) {
    appState.u18.selectedN = Math.max(1, boundData.states.length);
  }

  u18StateButtons.innerHTML = "";
  for (const st of boundData.states) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `state-pill-btn ${st.n === appState.u18.selectedN ? "active" : ""}`;
    btn.textContent = `n=${st.n} (${st.parity}, E=${st.E.toFixed(2)})`;
    btn.addEventListener("click", () => {
      appState.u18.selectedN = st.n;
      refreshUnit18States();
      updateActiveKPIs();
      renderActiveUnit();
    });
    u18StateButtons.appendChild(btn);
  }
}

function renderUnit18() {
  const { a, V0, selectedN, boundData } = appState.u18;
  const states = boundData ? boundData.states : [];
  const activeState = states.find((s) => s.n === selectedN) || states[0];

  const xMin = -3.2 * a, xMax = 3.2 * a, N = 800;
  const dx = (xMax - xMin) / (N - 1);
  const xGrid = new Float64Array(N);
  for (let j = 0; j < N; j++) xGrid[j] = xMin + j * dx;

  const { ctx, width, height } = resizeCanvasForDPR(mainCanvas);
  const pad = { left: 48, right: 18, top: 22, bottom: 32 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const yMin = -0.8, yMax = Math.max(1.2, V0 * 1.15);
  const toX = (xv) => pad.left + ((xv - xMin) / (xMax - xMin)) * plotW;
  const toY = (yv) => pad.top + ((yMax - yv) / (yMax - yMin)) * plotH;

  ctx.clearRect(0, 0, width, height);
  drawSimpleAxes(ctx, width, height, pad, xMin, xMax, Math.max(1, Math.round(a)), [0, V0 / 2, V0], toX, toY);

  // Well geometry V(x)
  ctx.fillStyle = "rgba(148, 163, 184, 0.18)";
  ctx.fillRect(pad.left, toY(V0), toX(-a) - pad.left, toY(0) - toY(V0));
  ctx.fillRect(toX(a), toY(V0), pad.left + plotW - toX(a), toY(0) - toY(V0));

  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(pad.left, toY(V0));
  ctx.lineTo(toX(-a), toY(V0));
  ctx.lineTo(toX(-a), toY(0));
  ctx.lineTo(toX(a), toY(0));
  ctx.lineTo(toX(a), toY(V0));
  ctx.lineTo(pad.left + plotW, toY(V0));
  ctx.stroke();

  // Draw all bound energy levels
  for (const st of states) {
    const ey = toY(st.E);
    const isSel = activeState && st.n === activeState.n;
    ctx.strokeStyle = isSel ? "#fbbf24" : "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = isSel ? 2.0 : 1.0;
    ctx.setLineDash(isSel ? [] : [4, 4]);
    ctx.beginPath();
    ctx.moveTo(toX(-a), ey);
    ctx.lineTo(toX(a), ey);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (activeState) {
    const evalState = evaluateFiniteWellState(xGrid, a, activeState);
    const scaleAmp = Math.max(0.45, V0 * 0.25);
    const shiftedPsi = new Float64Array(N);
    const shiftedProb = new Float64Array(N);
    for (let j = 0; j < N; j++) {
      shiftedPsi[j] = activeState.E + evalState.psi[j] * scaleAmp;
      shiftedProb[j] = activeState.E + evalState.prob[j] * scaleAmp;
    }

    if (appState.showReal) {
      plotLine(ctx, xGrid, shiftedPsi, toX, toY, "rgba(56, 189, 248, 0.7)", 1.3);
    }
    plotFilledCurve(
      ctx,
      xGrid,
      shiftedProb,
      toX,
      toY,
      toY(activeState.E),
      "#38bdf8",
      "rgba(56, 189, 248, 0.30)"
    );
  }

  // Left chart: Graphical transcendental intersections
  {
    const { ctx: lctx, width: lw, height: lh } = resizeCanvasForDPR(leftChartCanvas);
    const lpad = { left: 40, right: 14, top: 16, bottom: 26 };
    const lW = lw - lpad.left - lpad.right;
    const lH = lh - lpad.top - lpad.bottom;
    lctx.clearRect(0, 0, lw, lh);

    const z0 = boundData ? boundData.z0 : 1;
    const zMax = Math.max(Math.PI, z0 * 1.12);
    const yCap = Math.min(8, Math.max(4, z0));
    const lx = (zv) => lpad.left + (zv / zMax) * lW;
    const ly = (yv) => lpad.top + (1 - yv / yCap) * lH;

    lctx.save();
    lctx.beginPath();
    lctx.rect(lpad.left, lpad.top, lW, lH);
    lctx.clip();

    const drawBranchCurve = (fn, color) => {
      lctx.beginPath();
      let prevY = null;
      for (let i = 1; i < 320; i++) {
        const z = (i / 320) * zMax;
        const val = fn(z);
        if (!Number.isFinite(val) || val < 0 || val > yCap || (prevY !== null && Math.abs(val - prevY) > 2.5)) {
          prevY = null;
          continue;
        }
        if (prevY === null) lctx.moveTo(lx(z), ly(val));
        else lctx.lineTo(lx(z), ly(val));
        prevY = val;
      }
      lctx.strokeStyle = color;
      lctx.lineWidth = 1.6;
      lctx.stroke();
    };

    drawBranchCurve((z) => Math.tan(z), "#38bdf8");
    drawBranchCurve((z) => -1 / Math.tan(z), "#a78bfa");

    // Radial circle curve sqrt((z0/z)^2 - 1)
    lctx.beginPath();
    let started = false;
    for (let i = 1; i <= 200; i++) {
      const z = (i / 200) * z0;
      const val = Math.sqrt(Math.max(0, (z0 / z) * (z0 / z) - 1));
      if (val > yCap) continue;
      if (!started) {
        lctx.moveTo(lx(z), ly(val));
        started = true;
      } else {
        lctx.lineTo(lx(z), ly(val));
      }
    }
    lctx.strokeStyle = "#fbbf24";
    lctx.lineWidth = 2.0;
    lctx.stroke();

    for (const st of states) {
      const val = Math.sqrt(Math.max(0, (z0 / st.z) * (z0 / st.z) - 1));
      lctx.fillStyle = activeState && st.n === activeState.n ? "#34d399" : "#f8fafc";
      lctx.beginPath();
      lctx.arc(lx(st.z), ly(val), activeState && st.n === activeState.n ? 5.5 : 3.5, 0, Math.PI * 2);
      lctx.fill();
    }
    lctx.restore();

    lctx.font = "10px Inter, sans-serif";
    lctx.fillStyle = "#38bdf8";
    lctx.fillText("tan(z) Even", lpad.left + 8, lpad.top + 12);
    lctx.fillStyle = "#a78bfa";
    lctx.fillText("-cot(z) Odd", lpad.left + 82, lpad.top + 12);
    lctx.fillStyle = "#fbbf24";
    lctx.fillText("√((z₀/z)²-1)", lpad.left + 158, lpad.top + 12);
  }

  // Right chart: Energy eigenvalues bar chart
  {
    const { ctx: rctx, width: rw, height: rh } = resizeCanvasForDPR(rightChartCanvas);
    const rpad = { left: 42, right: 14, top: 18, bottom: 26 };
    const rW = rw - rpad.left - rpad.right;
    const rH = rh - rpad.top - rpad.bottom;
    rctx.clearRect(0, 0, rw, rh);
    const ry = (ev) => rpad.top + (1 - ev / Math.max(V0, 0.5)) * rH;

    rctx.strokeStyle = "#94a3b8";
    rctx.setLineDash([4, 3]);
    rctx.beginPath();
    rctx.moveTo(rpad.left, ry(V0));
    rctx.lineTo(rpad.left + rW, ry(V0));
    rctx.stroke();
    rctx.setLineDash([]);
    rctx.fillStyle = "#cbd5e1";
    rctx.font = "10px monospace";
    rctx.fillText(`Continuum Threshold V₀ = ${V0.toFixed(2)}`, rpad.left + 6, ry(V0) + 12);

    const count = Math.max(1, states.length);
    const barW = Math.min(42, (rW - 20) / count - 8);
    states.forEach((st, idx) => {
      const bx = rpad.left + 14 + idx * (barW + 8);
      const topY = ry(st.E);
      const isSel = activeState && st.n === activeState.n;
      rctx.fillStyle = isSel ? "#38bdf8" : "rgba(56, 189, 248, 0.35)";
      rctx.fillRect(bx, topY, barW, rpad.top + rH - topY);
      rctx.fillStyle = "#e2e8f0";
      rctx.textAlign = "center";
      rctx.fillText(`n=${st.n}`, bx + barW / 2, rh - 8);
    });
  }
}

// ---------- UNIT 19 RENDERING (TDSE Tunneling) ----------
function renderUnit19() {
  const { ctx, width, height } = resizeCanvasForDPR(mainCanvas);
  const pad = { left: 48, right: 18, top: 20, bottom: 32 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  ctx.clearRect(0, 0, width, height);

  const xMinView = -appState.zoomHalf;
  const xMaxView = appState.zoomHalf;
  const yMin = -0.52;
  const yMax = 0.58;
  const toX = (xv) => pad.left + ((xv - xMinView) / (xMaxView - xMinView)) * plotW;
  const toY = (yv) => pad.top + ((yMax - yv) / (yMax - yMin)) * plotH;

  drawSimpleAxes(ctx, width, height, pad, xMinView, xMaxView, appState.zoomHalf <= 50 ? 10 : 25, [-0.4, -0.2, 0, 0.2, 0.4], toX, toY);

  const zeroY = toY(0.0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad.left, pad.top, plotW, plotH);
  ctx.clip();

  const eScale = 0.48 / 6.0;
  const N = sim19.N;

  // Potential fill
  ctx.beginPath();
  ctx.moveTo(toX(sim19.x[0]), zeroY);
  for (let j = 0; j < N; j++) {
    const xj = sim19.x[j];
    if (xj < xMinView - 1 || xj > xMaxView + 1) continue;
    ctx.lineTo(toX(xj), toY(sim19.V[j] * eScale));
  }
  ctx.lineTo(toX(sim19.x[N - 1]), zeroY);
  ctx.closePath();
  ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
  ctx.fill();

  ctx.beginPath();
  let startedV = false;
  for (let j = 0; j < N; j++) {
    const xj = sim19.x[j];
    if (xj < xMinView - 1 || xj > xMaxView + 1) continue;
    const px = toX(xj);
    const py = toY(sim19.V[j] * eScale);
    if (!startedV) {
      ctx.moveTo(px, py);
      startedV = true;
    } else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  if (appState.showEnergy) {
    const ey = toY(sim19.meanKineticEnergy() * eScale);
    ctx.strokeStyle = "rgba(251, 191, 36, 0.78)";
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.left, ey);
    ctx.lineTo(pad.left + plotW, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "11px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`<E>=${sim19.meanKineticEnergy().toFixed(2)}`, pad.left + plotW - 6, ey - 5);
  }

  if (appState.showReal) {
    plotClippedArray(ctx, sim19.x, sim19.psiRe, xMinView, xMaxView, toX, toY, "rgba(56, 189, 248, 0.55)", 1.1);
  }
  if (appState.showImag) {
    plotClippedArray(ctx, sim19.x, sim19.psiIm, xMinView, xMaxView, toX, toY, "rgba(167, 139, 250, 0.55)", 1.1);
  }

  // |psi|^2
  if (appState.phaseColor) {
    for (let j = 1; j < N; j++) {
      const xj = sim19.x[j];
      if (xj < xMinView || xj > xMaxView) continue;
      const prob = sim19.psiRe[j] * sim19.psiRe[j] + sim19.psiIm[j] * sim19.psiIm[j];
      if (prob < 1e-4) continue;
      const phase = Math.atan2(sim19.psiIm[j], sim19.psiRe[j]);
      const hue = ((phase + Math.PI) / (2 * Math.PI)) * 360;
      ctx.fillStyle = `hsla(${hue.toFixed(0)}, 88%, 62%, 0.72)`;
      ctx.fillRect(toX(sim19.x[j - 1]), toY(prob), Math.max(1.2, toX(xj) - toX(sim19.x[j - 1]) + 0.5), zeroY - toY(prob));
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(toX(xMinView), zeroY);
    for (let j = 0; j < N; j++) {
      const xj = sim19.x[j];
      if (xj < xMinView || xj > xMaxView) continue;
      const prob = sim19.psiRe[j] * sim19.psiRe[j] + sim19.psiIm[j] * sim19.psiIm[j];
      ctx.lineTo(toX(xj), toY(prob));
    }
    ctx.lineTo(toX(xMaxView), zeroY);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, pad.top, 0, zeroY);
    grad.addColorStop(0, "rgba(56, 189, 248, 0.52)");
    grad.addColorStop(1, "rgba(56, 189, 248, 0.04)");
    ctx.fillStyle = grad;
    ctx.fill();
  }

  ctx.beginPath();
  let startedP = false;
  for (let j = 0; j < N; j++) {
    const xj = sim19.x[j];
    if (xj < xMinView || xj > xMaxView) continue;
    const prob = sim19.psiRe[j] * sim19.psiRe[j] + sim19.psiIm[j] * sim19.psiIm[j];
    if (!startedP) {
      ctx.moveTo(toX(xj), toY(prob));
      startedP = true;
    } else ctx.lineTo(toX(xj), toY(prob));
  }
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2.0;
  ctx.stroke();

  if (appState.u19.pythonOverlay && appState.u19.pythonOverlay.length === N) {
    plotClippedArray(ctx, sim19.x, appState.u19.pythonOverlay, xMinView, xMaxView, toX, toY, "#34d399", 1.8, [4, 3]);
  }

  // Barrier drag handle
  const bx = toX(appState.u19.params.x_start);
  const by = toY(appState.u19.params.V0 * eScale);
  ctx.fillStyle = "#f8fafc";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (appState.hoverX !== null && appState.hoverX >= xMinView && appState.hoverX <= xMaxView) {
    const hx = toX(appState.hoverX);
    ctx.strokeStyle = "rgba(226, 232, 240, 0.25)";
    ctx.beginPath();
    ctx.moveTo(hx, pad.top);
    ctx.lineTo(hx, pad.top + plotH);
    ctx.stroke();
  }
  ctx.restore();

  // Left chart: R(t), B(t), T(t)
  {
    const { ctx: lctx, width: lw, height: lh } = resizeCanvasForDPR(leftChartCanvas);
    const lpad = { left: 42, right: 14, top: 16, bottom: 26 };
    const lW = lw - lpad.left - lpad.right;
    const lH = lh - lpad.top - lpad.bottom;
    lctx.clearRect(0, 0, lw, lh);
    const hist = sim19.history;
    const tMax = Math.max(40.0, hist[hist.length - 1].time);
    const lx = (t) => lpad.left + (t / tMax) * lW;
    const ly = (v) => lpad.top + (1 - v) * lH;

    lctx.strokeStyle = "rgba(148,163,184,0.14)";
    lctx.fillStyle = "#94a3b8";
    lctx.font = "10px monospace";
    for (const yv of [0, 0.5, 1.0]) {
      lctx.beginPath();
      lctx.moveTo(lpad.left, ly(yv));
      lctx.lineTo(lpad.left + lW, ly(yv));
      lctx.stroke();
      lctx.textAlign = "right";
      lctx.fillText(yv.toFixed(1), lpad.left - 5, ly(yv) + 3);
    }

    const drawTrace = (key, color, dashed = false) => {
      lctx.beginPath();
      for (let i = 0; i < hist.length; i++) {
        if (i === 0) lctx.moveTo(lx(hist[i].time), ly(hist[i][key]));
        else lctx.lineTo(lx(hist[i].time), ly(hist[i][key]));
      }
      lctx.strokeStyle = color;
      lctx.lineWidth = 1.8;
      if (dashed) lctx.setLineDash([3, 3]);
      lctx.stroke();
      lctx.setLineDash([]);
    };

    drawTrace("norm", "#cbd5e1", true);
    drawTrace("reflection", "#f87171");
    drawTrace("barrierDwell", "#fbbf24");
    drawTrace("transmission", "#34d399");
  }

  // Right chart: T(E) spectrum
  {
    const { ctx: rctx, width: rw, height: rh } = resizeCanvasForDPR(rightChartCanvas);
    const rpad = { left: 42, right: 14, top: 16, bottom: 26 };
    const rW = rw - rpad.left - rpad.right;
    const rH = rh - rpad.top - rpad.bottom;
    rctx.clearRect(0, 0, rw, rh);
    const eMax = 6.0;
    const rx = (e) => rpad.left + (e / eMax) * rW;
    const ry = (v) => rpad.top + (1 - v) * rH;

    rctx.strokeStyle = "rgba(148,163,184,0.14)";
    rctx.fillStyle = "#94a3b8";
    rctx.font = "10px monospace";
    for (const yv of [0, 0.5, 1.0]) {
      rctx.beginPath();
      rctx.moveTo(rpad.left, ry(yv));
      rctx.lineTo(rpad.left + rW, ry(yv));
      rctx.stroke();
      rctx.textAlign = "right";
      rctx.fillText(yv.toFixed(1), rpad.left - 5, ry(yv) + 3);
    }

    const { energies, transmission } = spectrum19Cache;
    rctx.beginPath();
    for (let i = 0; i < energies.length; i++) {
      if (i === 0) rctx.moveTo(rx(energies[i]), ry(transmission[i]));
      else rctx.lineTo(rx(energies[i]), ry(transmission[i]));
    }
    rctx.strokeStyle = "#38bdf8";
    rctx.lineWidth = 2.0;
    rctx.stroke();

    const curE = sim19.meanKineticEnergy();
    if (curE <= eMax) {
      const ex = rx(curE);
      rctx.strokeStyle = "#fbbf24";
      rctx.lineWidth = 1.6;
      rctx.beginPath();
      rctx.moveTo(ex, rpad.top);
      rctx.lineTo(ex, rpad.top + rH);
      rctx.stroke();
      rctx.fillStyle = "#fbbf24";
      rctx.textAlign = "right";
      rctx.fillText(`<E>=${curE.toFixed(2)}`, Math.max(ex - 4, rpad.left + 64), rpad.top + 16);
    }
  }
}

// ---------- UNIT 20 RENDERING (Harmonic Oscillator) ----------
function renderUnit20() {
  const { t, omega, n, superposition, showClassical } = appState.u20;
  const xTurn = Math.sqrt((2 * n + 1) / omega);
  const xSpan = Math.max(5.5, xTurn * 1.55);
  const xMin = -xSpan, xMax = xSpan, N = 800;
  const dx = (xMax - xMin) / (N - 1);
  const xGrid = new Float64Array(N);
  for (let j = 0; j < N; j++) xGrid[j] = xMin + j * dx;

  const res = evaluateHarmonicOscillator(xGrid, t, appState.u20);
  const { ctx, width, height } = resizeCanvasForDPR(mainCanvas);
  const pad = { left: 48, right: 18, top: 22, bottom: 32 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const yMax = Math.max(3.5, res.En * 1.45);
  const yMin = -0.6;
  const toX = (xv) => pad.left + ((xv - xMin) / (xMax - xMin)) * plotW;
  const toY = (yv) => pad.top + ((yMax - yv) / (yMax - yMin)) * plotH;

  ctx.clearRect(0, 0, width, height);
  drawSimpleAxes(ctx, width, height, pad, xMin, xMax, Math.max(1, Math.round(xSpan / 3)), [0, res.En], toX, toY);

  // Shaded forbidden regions |x| > xMaxClassic
  if (!superposition) {
    ctx.fillStyle = "rgba(248, 113, 113, 0.08)";
    ctx.fillRect(pad.left, pad.top, toX(-res.xMaxClassic) - pad.left, plotH);
    ctx.fillRect(toX(res.xMaxClassic), pad.top, pad.left + plotW - toX(res.xMaxClassic), plotH);
    ctx.strokeStyle = "rgba(248, 113, 113, 0.5)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(toX(-res.xMaxClassic), pad.top);
    ctx.lineTo(toX(-res.xMaxClassic), pad.top + plotH);
    ctx.moveTo(toX(res.xMaxClassic), pad.top);
    ctx.lineTo(toX(res.xMaxClassic), pad.top + plotH);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Parabola V(x) = 0.5 * omega^2 * x^2
  const vArr = new Float64Array(N);
  for (let j = 0; j < N; j++) vArr[j] = 0.5 * omega * omega * xGrid[j] * xGrid[j];
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad.left, pad.top, plotW, plotH);
  ctx.clip();
  plotLine(ctx, xGrid, vArr, toX, toY, "#94a3b8", 1.8);

  const baseE = superposition ? omega : res.En;
  const ampScale = Math.max(0.8, yMax * 0.35);
  const shiftedRe = new Float64Array(N);
  const shiftedProb = new Float64Array(N);
  for (let j = 0; j < N; j++) {
    shiftedRe[j] = baseE + res.re[j] * ampScale;
    shiftedProb[j] = baseE + res.prob[j] * ampScale;
  }

  if (appState.showReal) plotLine(ctx, xGrid, shiftedRe, toX, toY, "rgba(56, 189, 248, 0.65)", 1.3);
  plotFilledCurve(ctx, xGrid, shiftedProb, toX, toY, toY(baseE), "#38bdf8", "rgba(56, 189, 248, 0.28)");

  if (showClassical && !superposition) {
    ctx.beginPath();
    let started = false;
    for (let j = 0; j < N; j++) {
      const x = xGrid[j];
      if (Math.abs(x) >= res.xMaxClassic * 0.985) continue;
      const pCl = 1.0 / (Math.PI * Math.sqrt(res.xMaxClassic * res.xMaxClassic - x * x));
      const yVal = baseE + Math.min(pCl, 2.5) * ampScale;
      if (!started) {
        ctx.moveTo(toX(x), toY(yVal));
        started = true;
      } else ctx.lineTo(toX(x), toY(yVal));
    }
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Left chart: Equally spaced energy ladder
  {
    const { ctx: lctx, width: lw, height: lh } = resizeCanvasForDPR(leftChartCanvas);
    const lpad = { left: 42, right: 16, top: 14, bottom: 20 };
    const lW = lw - lpad.left - lpad.right;
    const lH = lh - lpad.top - lpad.bottom;
    lctx.clearRect(0, 0, lw, lh);
    const eTop = (14.5 + 0.5) * omega;
    const ly = (ev) => lpad.top + (1 - ev / eTop) * lH;

    lctx.font = "10px monospace";
    for (let lvl = 0; lvl <= 14; lvl++) {
      const E = (lvl + 0.5) * omega;
      const isSel = lvl === n;
      lctx.strokeStyle = isSel ? "#fbbf24" : "rgba(148,163,184,0.32)";
      lctx.lineWidth = isSel ? 2.4 : 1.0;
      lctx.beginPath();
      lctx.moveTo(lpad.left + 10, ly(E));
      lctx.lineTo(lpad.left + lW - 70, ly(E));
      lctx.stroke();
      if (isSel || lvl === 0 || lvl === 14) {
        lctx.fillStyle = isSel ? "#fbbf24" : "#94a3b8";
        lctx.fillText(`n=${lvl} (${E.toFixed(2)})`, lpad.left + lW - 64, ly(E) + 3);
      }
    }
  }

  // Right chart: Zoomed Quantum vs Classical probability
  {
    const { ctx: rctx, width: rw, height: rh } = resizeCanvasForDPR(rightChartCanvas);
    const rpad = { left: 42, right: 14, top: 16, bottom: 26 };
    const rW = rw - rpad.left - rpad.right;
    const rH = rh - rpad.top - rpad.bottom;
    rctx.clearRect(0, 0, rw, rh);
    const maxP = Math.max(0.5, ...res.prob) * 1.15;
    const rx = (xv) => rpad.left + ((xv - xMin) / (xMax - xMin)) * rW;
    const ry = (pv) => rpad.top + (1 - pv / maxP) * rH;

    plotFilledCurve(rctx, xGrid, res.prob, rx, ry, ry(0), "#38bdf8", "rgba(56, 189, 248, 0.24)");
    if (showClassical && !superposition) {
      rctx.beginPath();
      let started = false;
      for (let j = 0; j < N; j++) {
        const x = xGrid[j];
        if (Math.abs(x) >= res.xMaxClassic * 0.98) continue;
        const pCl = 1.0 / (Math.PI * Math.sqrt(res.xMaxClassic * res.xMaxClassic - x * x));
        if (!started) {
          rctx.moveTo(rx(x), ry(Math.min(pCl, maxP)));
          started = true;
        } else rctx.lineTo(rx(x), ry(Math.min(pCl, maxP)));
      }
      rctx.strokeStyle = "#fbbf24";
      rctx.lineWidth = 1.7;
      rctx.stroke();
    }
  }
}

// ---------- SHARED CANVAS HELPERS ----------
function drawSimpleAxes(ctx, width, height, pad, xMin, xMax, xStep, yTicks, toX, toY) {
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
  ctx.lineWidth = 1;
  ctx.font = "11px ui-monospace, monospace";
  ctx.fillStyle = "#94a3b8";

  for (let gx = Math.ceil(xMin / xStep) * xStep; gx <= xMax; gx += xStep) {
    const px = toX(gx);
    ctx.beginPath();
    ctx.moveTo(px, pad.top);
    ctx.lineTo(px, pad.top + plotH);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillText(String(Number(gx.toFixed(1))), px, height - 10);
  }
  for (const gy of yTicks) {
    const py = toY(gy);
    ctx.beginPath();
    ctx.moveTo(pad.left, py);
    ctx.lineTo(pad.left + plotW, py);
    ctx.stroke();
    ctx.textAlign = "right";
    ctx.fillText(gy.toFixed(1), pad.left - 6, py + 4);
  }
}

function plotLine(ctx, xArr, yArr, toX, toY, color, lw) {
  ctx.beginPath();
  for (let j = 0; j < xArr.length; j++) {
    if (j === 0) ctx.moveTo(toX(xArr[j]), toY(yArr[j]));
    else ctx.lineTo(toX(xArr[j]), toY(yArr[j]));
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
}

function plotClippedArray(ctx, xArr, yArr, xMinV, xMaxV, toX, toY, color, lw, dash = []) {
  ctx.beginPath();
  let started = false;
  for (let j = 0; j < xArr.length; j++) {
    const xj = xArr[j];
    if (xj < xMinV || xj > xMaxV) continue;
    if (!started) {
      ctx.moveTo(toX(xj), toY(yArr[j]));
      started = true;
    } else ctx.lineTo(toX(xj), toY(yArr[j]));
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function plotFilledCurve(ctx, xArr, yArr, toX, toY, basePx, strokeColor, fillColor) {
  ctx.beginPath();
  ctx.moveTo(toX(xArr[0]), basePx);
  for (let j = 0; j < xArr.length; j++) ctx.lineTo(toX(xArr[j]), toY(yArr[j]));
  ctx.lineTo(toX(xArr[xArr.length - 1]), basePx);
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
  plotLine(ctx, xArr, yArr, toX, toY, strokeColor, 2.0);
}

// ---------- KPI & STATE UPDATES ----------
function updateActiveKPIs() {
  const unit = appState.activeUnit;
  if (unit === "unit16") {
    const { t, mode, k0, sigma0 } = appState.u16;
    const sigT = mode === "plane_wave" ? "∞" : (sigma0 * Math.sqrt(1 + Math.pow(t / (sigma0 * sigma0), 2))).toFixed(3);
    const eVal = mode === "plane_wave" ? 0.5 * k0 * k0 : 0.5 * (k0 * k0 + 1 / (2 * sigma0 * sigma0));
    setKPIs([
      ["Time t", t.toFixed(2)],
      ["Group Vel. v_g", k0.toFixed(2)],
      ["Phase Vel. v_p", (0.5 * k0).toFixed(2)],
      ["Packet Width σ(t)", sigT],
      ["Norm", mode === "plane_wave" ? "Unbounded" : "1.000000"],
      ["Mean Energy ⟨E⟩", eVal.toFixed(4)],
    ]);
    regimeBadge.textContent = mode === "plane_wave" ? "Unit 16 • Plane Wave" : "Unit 16 • Free Packet";
    regimeBadge.className = "pill pill-tunnel";
  } else if (unit === "unit17") {
    const { t, width, n1, n2, mixDeg } = appState.u17;
    const E1 = (n1 * n1 * Math.PI * Math.PI) / (2 * width * width);
    const E2 = (n2 * n2 * Math.PI * Math.PI) / (2 * width * width);
    const ang = (mixDeg * Math.PI) / 180;
    const meanE = Math.cos(ang) ** 2 * E1 + Math.sin(ang) ** 2 * E2;
    setKPIs([
      ["Time t", t.toFixed(2)],
      ["State n₁", String(n1)],
      ["Energy E(n₁)", E1.toFixed(4)],
      ["Mix State n₂", mixDeg > 0 ? `${n2} (${mixDeg}°)` : "Pure"],
      ["Interior Nodes", String(n1 - 1)],
      ["Mean Energy ⟨E⟩", meanE.toFixed(4)],
    ]);
    regimeBadge.textContent = mixDeg > 0 ? "Unit 17 • Superposition Beats" : "Unit 17 • Stationary Eigenstate";
    regimeBadge.className = mixDeg > 0 ? "pill pill-above" : "pill pill-tunnel";
  } else if (unit === "unit18") {
    const { a, V0, selectedN, boundData } = appState.u18;
    const states = boundData ? boundData.states : [];
    const st = states.find((s) => s.n === selectedN) || states[0];
    let tailProb = 0;
    if (st) {
      const dummyX = new Float64Array(400);
      const dx = (6.4 * a) / 399;
      for (let j = 0; j < 400; j++) dummyX[j] = -3.2 * a + j * dx;
      tailProb = evaluateFiniteWellState(dummyX, a, st).forbiddenProb;
    }
    setKPIs([
      ["Bound States", String(states.length)],
      ["Selected State", st ? `n=${st.n} (${st.parity})` : "—"],
      ["Energy Eₙ", st ? st.E.toFixed(4) : "—"],
      ["Well Depth V₀", V0.toFixed(2)],
      ["Decay κ", st ? st.kappa.toFixed(3) : "—"],
      ["Tail Prob. (|x|>a)", `${(tailProb * 100).toFixed(2)}%`],
    ]);
    regimeBadge.textContent = `Unit 18 • ${states.length} Bound State${states.length === 1 ? "" : "s"}`;
    regimeBadge.className = "pill pill-tunnel";
  } else if (unit === "unit19") {
    const latest = sim19.history[sim19.history.length - 1];
    const energy = sim19.meanKineticEnergy();
    setKPIs([
      ["Time t", latest.time.toFixed(2)],
      ["Reflection R(t)", latest.reflection.toFixed(4)],
      ["Barrier Dwell B(t)", latest.barrierDwell.toFixed(4)],
      ["Transmission T(t)", latest.transmission.toFixed(4)],
      ["Total Norm", latest.norm.toFixed(8)],
      ["Mean Energy ⟨E⟩", energy.toFixed(4)],
    ]);
    if (appState.u19.params.V0 <= 1e-6 || energy > appState.u19.params.V0) {
      regimeBadge.textContent = `Unit 19 • Over-Barrier (<E>=${energy.toFixed(2)} > V₀=${appState.u19.params.V0.toFixed(2)})`;
      regimeBadge.className = "pill pill-above";
    } else {
      regimeBadge.textContent = `Unit 19 • Tunneling (<E>=${energy.toFixed(2)} < V₀=${appState.u19.params.V0.toFixed(2)})`;
      regimeBadge.className = "pill pill-tunnel";
    }
  } else if (unit === "unit20") {
    const { t, omega, n, superposition } = appState.u20;
    const xGrid = new Float64Array(400);
    const xTurn = Math.sqrt((2 * n + 1) / omega);
    const xSpan = Math.max(5.5, xTurn * 1.55);
    for (let j = 0; j < 400; j++) xGrid[j] = -xSpan + (j / 399) * 2 * xSpan;
    const res = evaluateHarmonicOscillator(xGrid, t, appState.u20);
    setKPIs([
      ["Time t", t.toFixed(2)],
      ["Quantum Number n", superposition ? "0 + 1" : String(n)],
      ["Energy Eₙ", (superposition ? omega : res.En).toFixed(4)],
      ["Turning Point ±x_max", xTurn.toFixed(3)],
      ["Forbidden Tail Prob.", superposition ? "—" : `${(res.forbiddenProb * 100).toFixed(2)}%`],
      ["Level Spacing ħω", omega.toFixed(2)],
    ]);
    regimeBadge.textContent = superposition ? "Unit 20 • Oscillating Mix" : `Unit 20 • Eigenstate n=${n}`;
    regimeBadge.className = "pill pill-tunnel";
  }
}

function renderActiveUnit() {
  const unit = appState.activeUnit;
  if (unit === "unit16") renderUnit16();
  else if (unit === "unit17") renderUnit17();
  else if (unit === "unit18") renderUnit18();
  else if (unit === "unit19") renderUnit19();
  else if (unit === "unit20") renderUnit20();
}

function advanceTimeStep(singleStep = false) {
  const unit = appState.activeUnit;
  if (unit === "unit16") {
    appState.u16.t += singleStep ? 0.1 : 0.08;
  } else if (unit === "unit17") {
    const dt = singleStep ? 0.05 : 0.03;
    appState.u17.t += dt;
    const { width: a, n1, n2, mixDeg, xExpectHistory } = appState.u17;
    const ang = (mixDeg * Math.PI) / 180;
    const dE = ((n2 * n2 - n1 * n1) * Math.PI * Math.PI) / (2 * a * a);
    let xExp = 0.5 * a;
    if ((n1 + n2) % 2 === 1 && mixDeg > 0) {
      const coupling = (8 * a * n1 * n2) / (Math.PI * Math.PI * Math.pow(n1 * n1 - n2 * n2, 2));
      xExp -= 2 * Math.cos(ang) * Math.sin(ang) * coupling * Math.cos(dE * appState.u17.t);
    }
    xExpectHistory.push({ t: appState.u17.t, x: xExp });
    if (xExpectHistory.length > 400) xExpectHistory.shift();
  } else if (unit === "unit19") {
    const steps = singleStep ? 1 : appState.stepsPerFrame;
    for (let s = 0; s < steps; s++) sim19.step(appState.u19.solver);
    sim19.recordMetrics();
  } else if (unit === "unit20") {
    appState.u20.t += singleStep ? 0.08 : 0.05;
  }
}

function animationLoop() {
  if (appState.running && appState.activeUnit !== "unit18") {
    advanceTimeStep(false);
    updateActiveKPIs();
    renderActiveUnit();
  }
  requestAnimationFrame(animationLoop);
}

// ---------- UNIT 19 PRESETS & POINTER DRAG ----------
function buildUnit19PresetsUI() {
  presetButtons.innerHTML = "";
  for (const [key, preset] of Object.entries(PRESETS)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `preset-btn ${key === appState.u19.presetKey ? "active" : ""}`;
    btn.textContent = preset.label;
    btn.dataset.preset = key;
    btn.addEventListener("click", () => {
      appState.u19.presetKey = key;
      appState.u19.params = { ...preset };
      appState.u19.pythonOverlay = null;
      verifyBanner.classList.add("hidden");
      for (const b of presetButtons.querySelectorAll(".preset-btn")) {
        b.classList.toggle("active", b.dataset.preset === key);
      }
      presetDesc.textContent = preset.description;
      syncUnit19Controls();
      resetUnit19();
    });
    presetButtons.appendChild(btn);
  }
  presetDesc.textContent = PRESETS[appState.u19.presetKey].description;
}

function syncUnit19Controls() {
  const p = appState.u19.params;
  potentialSelect.value = p.potential_type;
  gridSelect.value = String(p.N);
  dtSelect.value = String(p.dt);
  v0Slider.value = String(p.V0);
  widthSlider.value = String(p.barrier_width);
  xStartSlider.value = String(p.x_start);
  wellSlider.value = String(p.well_width);
  k0Slider.value = String(p.k0);
  sigma0Slider.value = String(p.sigma0);
  x0Slider.value = String(p.x0);

  v0Val.textContent = p.V0.toFixed(2);
  widthVal.textContent = p.barrier_width.toFixed(2);
  xStartVal.textContent = p.x_start.toFixed(1);
  wellVal.textContent = p.well_width.toFixed(2);
  k0Val.textContent = p.k0.toFixed(2);
  sigma0Val.textContent = p.sigma0.toFixed(2);
  x0Val.textContent = p.x0.toFixed(1);

  widthField.classList.toggle("hidden", p.potential_type === "step");
  wellField.classList.toggle("hidden", p.potential_type !== "double_barrier");
}

function resetUnit19() {
  appState.u19.pythonOverlay = null;
  sim19.rebuild(appState.u19.params);
  spectrum19Cache = sim19.computeTransmissionSpectrum(6.0, 150);
  updateActiveKPIs();
  renderActiveUnit();
}

function canvasToUnit19(evt) {
  const rect = mainCanvas.getBoundingClientRect();
  const pad = { left: 48, right: 18, top: 20, bottom: 32 };
  const plotW = rect.width - pad.left - pad.right;
  const plotH = rect.height - pad.top - pad.bottom;
  const mx = evt.clientX - rect.left;
  const my = evt.clientY - rect.top;
  const xMinView = -appState.zoomHalf;
  const xMaxView = appState.zoomHalf;
  const yMin = -0.52;
  const yMax = 0.58;
  return {
    xPhys: xMinView + ((mx - pad.left) / plotW) * (xMaxView - xMinView),
    yPhys: yMax - ((my - pad.top) / plotH) * (yMax - yMin),
  };
}

mainCanvas.addEventListener("pointerdown", (evt) => {
  if (appState.activeUnit !== "unit19") return;
  const { xPhys, yPhys } = canvasToUnit19(evt);
  const handleY = appState.u19.params.V0 * (0.48 / 6.0);
  if (Math.abs(xPhys - appState.u19.params.x_start) < 4.5 && Math.abs(yPhys - handleY) < 0.08) {
    appState.dragTarget = "barrier";
    mainCanvas.setPointerCapture(evt.pointerId);
  } else if (sim19.stepCount === 0 && Math.abs(xPhys - appState.u19.params.x0) < 6.0) {
    appState.dragTarget = "packet";
    mainCanvas.setPointerCapture(evt.pointerId);
  }
});

mainCanvas.addEventListener("pointermove", (evt) => {
  if (appState.activeUnit !== "unit19") return;
  const { xPhys, yPhys } = canvasToUnit19(evt);
  appState.hoverX = xPhys;
  if (appState.dragTarget === "barrier") {
    appState.u19.params.x_start = Math.max(-15, Math.min(35, Math.round(xPhys * 2) / 2));
    appState.u19.params.V0 = Math.max(0, Math.min(6.0, Math.round((yPhys / (0.48 / 6.0)) * 20) / 20));
    syncUnit19Controls();
    resetUnit19();
  } else if (appState.dragTarget === "packet") {
    appState.u19.params.x0 = Math.max(-70, Math.min(-10, Math.round(xPhys)));
    syncUnit19Controls();
    resetUnit19();
  } else {
    const idx = Math.max(0, Math.min(sim19.N - 1, Math.round((xPhys - sim19.xMin) / sim19.dx)));
    const pVal = sim19.psiRe[idx] * sim19.psiRe[idx] + sim19.psiIm[idx] * sim19.psiIm[idx];
    hoverReadout.textContent = `x: ${sim19.x[idx].toFixed(2)} | V(x): ${sim19.V[idx].toFixed(2)} | |ψ|²: ${pVal.toFixed(4)}`;
    renderUnit19();
  }
});

mainCanvas.addEventListener("pointerup", () => {
  appState.dragTarget = null;
});
mainCanvas.addEventListener("pointerleave", () => {
  appState.hoverX = null;
  hoverReadout.textContent = "x: — | V(x): — | |ψ|²: —";
  if (appState.activeUnit === "unit19") renderUnit19();
});

// ---------- EVENT WIRING ----------
unitTabs.forEach((tab) => {
  tab.addEventListener("click", () => switchUnit(tab.dataset.unit));
});

playPauseBtn.addEventListener("click", () => {
  appState.running = !appState.running;
  playPauseBtn.textContent = appState.running ? "Pause" : "Play";
});

stepBtn.addEventListener("click", () => {
  appState.running = false;
  playPauseBtn.textContent = "Play";
  advanceTimeStep(true);
  updateActiveKPIs();
  renderActiveUnit();
});

resetBtn.addEventListener("click", () => {
  appState.running = false;
  playPauseBtn.textContent = "Play";
  if (appState.activeUnit === "unit16") appState.u16.t = 0;
  else if (appState.activeUnit === "unit17") {
    appState.u17.t = 0;
    appState.u17.xExpectHistory = [];
  } else if (appState.activeUnit === "unit19") {
    resetUnit19();
    return;
  } else if (appState.activeUnit === "unit20") {
    appState.u20.t = 0;
  }
  updateActiveKPIs();
  renderActiveUnit();
});

speedSlider.addEventListener("input", () => {
  appState.stepsPerFrame = Number(speedSlider.value);
  speedVal.textContent = `${appState.stepsPerFrame}x`;
});

zoomSelect.addEventListener("change", () => {
  appState.zoomHalf = Number(zoomSelect.value);
  renderActiveUnit();
});

// Unit 16 bindings
u16ModeSelect.addEventListener("change", () => {
  appState.u16.mode = u16ModeSelect.value;
  updateActiveKPIs();
  renderActiveUnit();
});
[
  [u16K0Slider, "k0", 2, u16K0Val],
  [u16SigmaSlider, "sigma0", 2, u16SigmaVal],
  [u16X0Slider, "x0", 1, u16X0Val],
].forEach(([el, key, dec, lbl]) => {
  el.addEventListener("input", () => {
    appState.u16[key] = Number(el.value);
    lbl.textContent = appState.u16[key].toFixed(dec);
    appState.u16.t = 0;
    updateActiveKPIs();
    renderActiveUnit();
  });
});

// Unit 17 bindings
[
  [u17WidthSlider, "width", 2, u17WidthVal],
  [u17N1Slider, "n1", 0, u17N1Val],
  [u17N2Slider, "n2", 0, u17N2Val],
  [u17MixSlider, "mixDeg", 0, u17MixVal],
].forEach(([el, key, dec, lbl]) => {
  el.addEventListener("input", () => {
    const val = Number(el.value);
    appState.u17[key] = val;
    lbl.textContent = key === "mixDeg" ? (val === 0 ? "0° (Pure)" : `${val}°`) : val.toFixed(dec);
    appState.u17.t = 0;
    appState.u17.xExpectHistory = [];
    updateActiveKPIs();
    renderActiveUnit();
  });
});

// Unit 18 bindings
u18V0Slider.addEventListener("input", () => {
  appState.u18.V0 = Number(u18V0Slider.value);
  u18V0Val.textContent = appState.u18.V0.toFixed(2);
  refreshUnit18States();
  updateActiveKPIs();
  renderActiveUnit();
});
u18ASlider.addEventListener("input", () => {
  appState.u18.a = Number(u18ASlider.value);
  u18AVal.textContent = appState.u18.a.toFixed(2);
  refreshUnit18States();
  updateActiveKPIs();
  renderActiveUnit();
});

// Unit 19 bindings
solverSelect.addEventListener("change", () => {
  appState.u19.solver = solverSelect.value;
});
potentialSelect.addEventListener("change", () => {
  appState.u19.params.potential_type = potentialSelect.value;
  syncUnit19Controls();
  resetUnit19();
});
gridSelect.addEventListener("change", () => {
  appState.u19.params.N = Number(gridSelect.value);
  resetUnit19();
});
dtSelect.addEventListener("change", () => {
  appState.u19.params.dt = Number(dtSelect.value);
  resetUnit19();
});
[
  [v0Slider, "V0", 2, v0Val],
  [widthSlider, "barrier_width", 2, widthVal],
  [xStartSlider, "x_start", 1, xStartVal],
  [wellSlider, "well_width", 2, wellVal],
  [k0Slider, "k0", 2, k0Val],
  [sigma0Slider, "sigma0", 2, sigma0Val],
  [x0Slider, "x0", 1, x0Val],
].forEach(([el, key, dec, lbl]) => {
  el.addEventListener("input", () => {
    const val = Number(el.value);
    appState.u19.params[key] = val;
    lbl.textContent = val.toFixed(dec);
    resetUnit19();
  });
});

// Unit 20 bindings
u20OmegaSlider.addEventListener("input", () => {
  appState.u20.omega = Number(u20OmegaSlider.value);
  u20OmegaVal.textContent = appState.u20.omega.toFixed(2);
  updateActiveKPIs();
  renderActiveUnit();
});
u20NSlider.addEventListener("input", () => {
  appState.u20.n = Number(u20NSlider.value);
  u20NVal.textContent = String(appState.u20.n);
  updateActiveKPIs();
  renderActiveUnit();
});
u20SuperCheck.addEventListener("change", () => {
  appState.u20.superposition = u20SuperCheck.checked;
  updateActiveKPIs();
  renderActiveUnit();
});
u20ClassicCheck.addEventListener("change", () => {
  appState.u20.showClassical = u20ClassicCheck.checked;
  renderActiveUnit();
});

// Shared visual toggles
toggleReal.addEventListener("change", () => {
  appState.showReal = toggleReal.checked;
  renderActiveUnit();
});
toggleImag.addEventListener("change", () => {
  appState.showImag = toggleImag.checked;
  renderActiveUnit();
});
togglePhase.addEventListener("change", () => {
  appState.phaseColor = togglePhase.checked;
  renderActiveUnit();
});
toggleEnergy.addEventListener("change", () => {
  appState.showEnergy = toggleEnergy.checked;
  renderActiveUnit();
});

// Python SciPy verification button (Unit 19)
verifyPythonBtn.addEventListener("click", async () => {
  verifyPythonBtn.disabled = true;
  verifyPythonBtn.textContent = "Running SciPy...";
  verifyBanner.classList.remove("hidden", "error");
  verifyBanner.textContent = "Running Python backend verification...";

  const targetTime = Math.max(5.0, Math.min(80.0, sim19.time > 1.0 ? sim19.time : 40.0));
  const payload = {
    ...appState.u19.params,
    solver: appState.u19.solver,
    t_final: targetTime,
  };

  try {
    const resp = await fetch("/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || "Verification request failed");

    if (sim19.stepCount === 0) {
      for (let i = 0; i < data.n_steps; i++) {
        sim19.step(appState.u19.solver);
        if (i % 5 === 0 || i === data.n_steps - 1) sim19.recordMetrics();
      }
      updateActiveKPIs();
    }

    appState.u19.pythonOverlay = data.density;
    const jsMetrics = sim19.computeMetrics();
    const diffR = Math.abs(jsMetrics.reflection - data.reflection);
    const diffT = Math.abs(jsMetrics.transmission - data.transmission);

    verifyBanner.textContent =
      `Python Backend (${data.solver}, N=${data.N}, t=${data.t_final.toFixed(2)}) completed in ${data.runtime_ms} ms — ` +
      `R=${data.reflection.toFixed(4)}, B=${data.barrier_dwell.toFixed(4)}, T=${data.transmission.toFixed(4)}, ` +
      `Norm=${data.norm.toFixed(10)} (|ΔR|=${diffR.toExponential(2)}, |ΔT|=${diffT.toExponential(2)} vs. browser solver).`;
    renderActiveUnit();
  } catch (err) {
    verifyBanner.classList.add("error");
    verifyBanner.textContent = `Python verification unavailable: ${err.message}`;
  } finally {
    verifyPythonBtn.disabled = false;
    verifyPythonBtn.textContent = "Verify with Python SciPy";
  }
});

window.addEventListener("resize", renderActiveUnit);

// Init
buildUnit19PresetsUI();
syncUnit19Controls();
refreshUnit18States();
switchUnit("unit19");
requestAnimationFrame(animationLoop);
