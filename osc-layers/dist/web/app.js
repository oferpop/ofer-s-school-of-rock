(() => {
  "use strict";

  /* ------------------------------------------------------------------ *
   *  Constants
   * ------------------------------------------------------------------ */

  const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const NOTE_HE = ["דו", "דו♯", "רה", "רה♯", "מי", "פה", "פה♯", "סול", "סול♯", "לה", "לה♯", "סי"];

  const WAVES = [
    ["sine", "סינוס"],
    ["triangle", "משולש"],
    ["sawtooth", "מסור"],
    ["square", "ריבוע"]
  ];

  const WAVE_PATHS = {
    sine: '<path d="M1 8 C5 0 9 0 13 8 S21 16 25 8"/>',
    triangle: '<path d="M1 13 L7 3 L13 13 L19 3 L25 13"/>',
    sawtooth: '<path d="M1 13 L13 3 L13 13 L25 3"/>',
    square: '<path d="M1 13 L1 3 L13 3 L13 13 L25 13"/>'
  };

  const MULTS = [
    [0.5, "×½", "חצי תדר — אוקטבה למטה"],
    [1.5, "×1.5", "קווינטה מעל"],
    [2, "×2", "אוקטבה למעלה"],
    [3, "×3", "אוקטבה וקווינטה"],
    [4, "×4", "שתי אוקטבות למעלה"]
  ];

  const PALETTE = [
    "#e8b25f", "#71c7ec", "#a99bf5", "#f08a8a", "#8fdc9b", "#f0a6cf",
    "#e6d06f", "#6fe0cd", "#c0a2ff", "#f2a15f", "#8ec5ff", "#d9e07a"
  ];

  const STORAGE_KEY = "osc-layers-v1";
  const SESSION_KEY = "osc-layers-session-v1";
  const MIN_F = 20;
  const MAX_F = 20000;
  const MAX_LAYERS = 16;
  const REFS = [415, 432, 438, 440, 442, 443, 444];
  const SCOPE_MIN = 64;
  const SCOPE_MAX = 320;
  const SCOPE_STEP = 32;
  const SCALE_MIN = 0.55;
  const COMPACT_SCALE = 0.72;
  const SCALE_STEP = 0.06;

  const ICON_PLAY = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
  const ICON_PAUSE = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.6" y="5" width="3.8" height="14" rx="1.1" fill="currentColor"/><rect x="13.6" y="5" width="3.8" height="14" rx="1.1" fill="currentColor"/></svg>';
  const ICON_MUTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3l4.5 3.5v-12L7 9.5H4z"/><path d="M16 9.2a4 4 0 0 1 0 5.6"/></svg>';
  const ICON_DUP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/></svg>';
  const ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
  const ICON_MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21M8.5 21h7"/></svg>';
  const ICON_STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor"/></svg>';
  const ICON_CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  /* ------------------------------------------------------------------ *
   *  Tiny helpers
   * ------------------------------------------------------------------ */

  const $ = (sel, root = document) => root.querySelector(sel);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  let uidCounter = 1;
  const uid = () => "l" + (uidCounter++);

  function fmtCents(cents) {
    const v = Math.round(cents);
    if (v === 0) return "0¢";
    return (v > 0 ? "+" : "−") + Math.abs(v) + "¢";
  }

  function noteParts(note) {
    const mod = ((note % 12) + 12) % 12;
    return {
      name: NOTE_NAMES[mod],
      he: NOTE_HE[mod],
      oct: Math.floor(note / 12) - 1
    };
  }

  function panLabel(pan) {
    const v = Math.round(pan * 100);
    if (v === 0) return "C";
    return (v < 0 ? "L " : "R ") + Math.abs(v) + "%";
  }

  function setFill(input, percent) {
    input.style.setProperty("--p", clamp(percent, 0, 100).toFixed(2) + "%");
  }

  const tFromFreq = (f) => Math.log10(clamp(f, MIN_F, MAX_F) / MIN_F) / 3 * 1000;
  const freqFromT = (t) => MIN_F * Math.pow(10, clamp(t, 0, 1000) / 1000 * 3);

  function hexToRgba(hex, alpha) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ------------------------------------------------------------------ *
   *  State
   * ------------------------------------------------------------------ */

  const state = {
    ref: 440,
    master: 0.55,
    layers: [],
    scopeHeight: null,
    micScale: 1
  };

  function makeLayer(note, cents, wave, gain, pan, color) {
    return {
      id: uid(),
      note,
      cents,
      wave,
      gain,
      pan,
      muted: false,
      solo: false,
      color: color || PALETTE[0],
      scale: 1,
      gate: 0
    };
  }

  function defaultLayers() {
    return [
      makeLayer(45, 0, "sine", 0.36, -0.25, PALETTE[0]),   // A2
      makeLayer(57, 0, "sine", 0.30, 0.25, PALETTE[1]),    // A3
      makeLayer(64, 0, "triangle", 0.16, 0, PALETTE[2])    // E4
    ];
  }

  const freqFromMidi = (m) => state.ref * Math.pow(2, (m - 69) / 12);
  const freqOf = (layer) => freqFromMidi(layer.note + layer.cents / 100);

  function pitchFromFreq(f) {
    f = clamp(f, MIN_F, MAX_F);
    const mf = 69 + 12 * Math.log2(f / state.ref);
    const note = Math.round(mf);
    return { note, cents: clamp((mf - note) * 100, -50, 50) };
  }

  function isAudible(layer) {
    const anySolo = state.layers.some((l) => l.solo);
    return !layer.muted && (!anySolo || layer.solo);
  }

  function pickColor() {
    const used = new Set(state.layers.map((l) => l.color));
    for (const c of PALETTE) if (!used.has(c)) return c;
    return PALETTE[state.layers.length % PALETTE.length];
  }

  /* ------------------------------------------------------------------ *
   *  Audio engine
   * ------------------------------------------------------------------ */

  const audio = {
    ctx: null,
    masterGain: null,
    comp: null,
    analyser: null,
    freqData: null,
    voices: new Map(),
    running: false
  };

  /* Microphone pitch detection (YIN on a decimated copy of the signal). */
  const mic = {
    listening: false,
    busy: false,
    stream: null,
    source: null,
    analyser: null,
    timeData: null,
    specData: null,
    dec: null,
    factor: 1,
    decSampleRate: 16000,
    lagMin: 0,
    lagMax: 0,
    yinDiff: null,
    yinCmndf: null,
    rms: 0,
    f0: 0,
    shownF0: 0,
    lastF0: 0,
    autoUsed: false,
    stableF0: 0,
    stableSince: 0,
    notice: "",
    noticeUntil: 0,
    history: [],
    lastValid: 0,
    lastDetect: 0,
    error: "",
    ctxStalled: false,
    lastResumeTry: 0,
    key: "",
    harmKey: "",
    harmEls: [],
    frameS: -1,
    btnKey: "",
    hintText: "",
    statusKind: "",
    statusText: ""
  };

  const voiceGain = (layer) =>
    isAudible(layer) ? Math.pow(clamp(layer.gain, 0, 1), 1.5) * 0.9 : 0;

  const masterTarget = () => Math.pow(clamp(state.master, 0, 1), 1.25) * 0.8;

  function ensureAudio() {
    if (audio.ctx) return audio.ctx;

    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();

    const master = ctx.createGain();
    master.gain.value = 0;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 16;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.3;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 16384;
    analyser.smoothingTimeConstant = 0.82;

    master.connect(comp);
    comp.connect(analyser);
    analyser.connect(ctx.destination);

    audio.ctx = ctx;
    audio.masterGain = master;
    audio.comp = comp;
    audio.analyser = analyser;
    audio.freqData = new Uint8Array(analyser.frequencyBinCount);

    state.layers.forEach(createVoice);

    ctx.addEventListener("statechange", () => {
      if (ctx.state !== "running" && audio.running) {
        audio.running = false;
        paintTransport();
      }
    });

    return ctx;
  }

  function createVoice(layer) {
    const ctx = audio.ctx;
    if (!ctx || audio.voices.has(layer.id)) return;

    const osc = ctx.createOscillator();
    osc.type = layer.wave;
    osc.frequency.setValueAtTime(freqOf(layer), ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);

    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(clamp(layer.pan, -1, 1), ctx.currentTime);

    /* Isochronic layers: a slow sine LFO (0..1) gates the tone's amplitude. */
    let lfo = null;
    let lfoDepth = null;
    let gateGain = null;

    if (layer.gate > 0) {
      gateGain = ctx.createGain();
      gateGain.gain.setValueAtTime(0.5, ctx.currentTime);
      lfo = ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(layer.gate, ctx.currentTime);
      lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(0.5, ctx.currentTime);
      lfo.connect(lfoDepth);
      lfoDepth.connect(gateGain.gain);
      lfo.start();
      osc.connect(gateGain);
      gateGain.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(pan);
    pan.connect(audio.masterGain);

    osc.start();
    gain.gain.setTargetAtTime(voiceGain(layer), ctx.currentTime + 0.02, 0.05);

    audio.voices.set(layer.id, { osc, gain, pan, lfo, lfoDepth, gateGain });
  }

  function syncVoice(layer) {
    const ctx = audio.ctx;
    const v = audio.voices.get(layer.id);
    if (!ctx || !v) return;

    const t = ctx.currentTime;
    if (v.osc.type !== layer.wave) v.osc.type = layer.wave;
    v.osc.frequency.setTargetAtTime(freqOf(layer), t, 0.012);
    v.gain.gain.setTargetAtTime(voiceGain(layer), t, 0.03);
    v.pan.pan.setTargetAtTime(clamp(layer.pan, -1, 1), t, 0.02);
  }

  function syncAllVoices() {
    state.layers.forEach((layer) => {
      if (audio.ctx && !audio.voices.has(layer.id)) createVoice(layer);
      else syncVoice(layer);
    });
  }

  function removeVoice(id) {
    const ctx = audio.ctx;
    const v = audio.voices.get(id);
    if (!ctx || !v) return;

    audio.voices.delete(id);
    const t = ctx.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setTargetAtTime(0, t, 0.02);

    setTimeout(() => {
      try { v.osc.stop(); } catch (_) { /* already stopped */ }
      try { v.osc.disconnect(); } catch (_) { /* noop */ }
      try { v.gain.disconnect(); } catch (_) { /* noop */ }
      try { v.pan.disconnect(); } catch (_) { /* noop */ }
      if (v.lfo) {
        try { v.lfo.stop(); } catch (_) { /* noop */ }
        try { v.lfo.disconnect(); } catch (_) { /* noop */ }
      }
      if (v.lfoDepth) { try { v.lfoDepth.disconnect(); } catch (_) { /* noop */ } }
      if (v.gateGain) { try { v.gateGain.disconnect(); } catch (_) { /* noop */ } }
    }, 160);
  }

  let transportBusy = false;
  let fadeToken = 0;
  let fadeTimer = 0;

  async function toggleTransport() {
    if (transportBusy) return;
    transportBusy = true;
    fadeToken++;
    clearTimeout(fadeTimer);
    try {
      const ctx = ensureAudio();

      if (!audio.running) {
        await ctx.resume();
        audio.running = ctx.state === "running";
        if (audio.running) {
          audio.masterGain.gain.setTargetAtTime(masterTarget(), ctx.currentTime, 0.05);
        }
      } else {
        audio.running = false;
        audio.masterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      }
    } catch (err) {
      console.warn("Audio could not start:", err);
      audio.running = false;
    } finally {
      transportBusy = false;
      paintTransport();
    }
  }

  /* ------------------------------------------------------------------ *
   *  DOM references
   * ------------------------------------------------------------------ */

  const topbarEl = $(".topbar");
  const monitorDock = $("#monitorDock");
  const scopeTipEl = $("#scopeTip");
  const layersEl = $("#layers");
  const summaryEl = $("#summary");
  const layerCountEl = $("#layerCount");
  const refLabelEl = $("#refLabel");
  const liveEl = $("#live");
  const liveTextEl = $("#liveText");
  const scope = $("#scope");
  const sg = scope.getContext("2d");
  const scopeSmaller = $("#scopeSmaller");
  const scopeBigger = $("#scopeBigger");
  const scopeResize = $("#scopeResize");
  const addBtn = $("#add");
  const toggleAllBtn = $("#toggleAll");
  const saveSessionBtn = $("#saveSession");
  const sessionInfoEl = $("#sessionInfo");
  const presetsEl = $("#presets");
  const presetLabelEl = $("#presetLabel");
  const playBtn = $("#play");
  const masterInput = $("#master");
  const masterOut = $("#masterOut");
  const refSel = $("#ref");

  const micPanel = $("#micPanel");
  const micBtn = $("#micBtn");
  const micStatus = $("#micStatus");
  const micStatusText = $("#micStatusText");
  const micNote = $("#micNote");
  const micHe = $("#micHe");
  const micHz = $("#micHz");
  const micCents = $("#micCents");
  const micLevelFill = $("#micLevelFill");
  const micHint = $("#micHint");
  const micHarmWrap = $("#micHarmWrap");
  const micHarm = $("#micHarm");
  const micMetaDot = $("#micMetaDot");
  const micMetaLive = $("#micMetaLive");
  const micCollapseBtn = $("#micCollapse");
  const micBody = $("#micBody");
  const micBodyIn = $("#micBodyIn");
  const micResize = $("#micResize");
  const micUseBtn = $("#micUse");
  const micUseLabel = $("#micUseLabel");
  const mainBaseLabel = $("#mainBaseLabel");

  const openLibraryBtn = $("#openLibrary");
  const installAppBtn = $("#installApp");
  const installAppLabel = $("#installAppLabel");
  const libraryDialog = $("#libraryDialog");
  const libraryCloseBtn = $("#libraryClose");
  const libraryBody = $("#libraryBody");
  const libSolfeggioEl = $("#libSolfeggio");
  const libTuningEl = $("#libTuning");
  const libTopicsEl = $("#libTopics");
  const libNotAudioEl = $("#libNotAudio");
  const binModeBtns = Array.from(document.querySelectorAll(".bin-mode"));
  const binModeDescEl = $("#binModeDesc");
  const binCarrierLabel = $("#binCarrierLabel");
  const binBeatLabel = $("#binBeatLabel");
  const binWarnEl = $("#binWarn");
  const openCompareBtn = $("#openCompare");
  const compareDialog = $("#compareDialog");
  const compareCloseBtn = $("#compareClose");
  const cmpTabBtns = Array.from(document.querySelectorAll(".cmp-tab"));
  const cmpIntroEl = $("#cmpIntro");
  const cmpOptionsEl = $("#cmpOptions");
  const cmpStopBtn = $("#cmpStop");
  const cmpShuffleBtn = $("#cmpShuffle");
  const cmpStatusEl = $("#cmpStatus");
  const cmpVoteEl = $("#cmpVote");
  const cmpVoteQEl = $("#cmpVoteQ");
  const cmpVoteOptsEl = $("#cmpVoteOpts");
  const cmpRevealEl = $("#cmpReveal");
  const cmpWarnEl = $("#cmpWarn");
  const openLightBtn = $("#openLight");
  const lightDialog = $("#lightDialog");
  const lightCloseBtn = $("#lightClose");
  const lightGateEl = $("#lightGate");
  const lightAckEl = $("#lightAck");
  const lightStartBtn = $("#lightStart");
  const lightRestartBtn = $("#lightRestart");
  const lightControlsEl = $("#lightControls");
  const lightBaseInput = $("#lightBase");
  const lightMultEl = $("#lightMult");
  const lightRateEl = $("#lightRate");
  const lightBrightInput = $("#lightBright");
  const lightBrightOutEl = $("#lightBrightOut");
  const lightTouchHintEl = $("#lightTouchHint");
  const lightStopBtn = $("#lightStop");
  const lightUseBeatBtn = $("#lightUseBeat");
  const lightUseMainBtn = $("#lightUseMain");
  const lightHintEl = $("#lightHint");
  const lightFlashEl = $("#lightFlash");
  const lightFullscreenBtn = $("#lightFullscreenBtn");
  const lightBrowserHintEl = $("#lightBrowserHint");
  const timerChoicesEl = $("#timerChoices");
  const timerStartBtn = $("#timerStart");
  const timerCountEl = $("#timerCount");
  const timerCancelBtn = $("#timerCancel");
  const binCarrierInput = $("#binCarrier");
  const binBeatInput = $("#binBeat");
  const binPreviewEl = $("#binPreview");
  const binApplyBtn = $("#binApply");
  const binQuickEl = $("#binQuick");
  const toastEl = $("#toast");

  const parts = new Map();

  /* ------------------------------------------------------------------ *
   *  Rendering
   * ------------------------------------------------------------------ */

  function waveIcon(wave) {
    return '<svg viewBox="0 0 26 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      WAVE_PATHS[wave] + "</svg>";
  }

  function multButtonsHtml() {
    return MULTS.map(([ratio, label, title]) =>
      `<button type="button" data-mult="${ratio}" title="${title}" aria-label="${title}">${label}</button>`
    ).join("");
  }

  function ticksHtml() {
    const labels = [20, 100, 500, 1000, 5000, 10000, 20000];
    return labels.map((f) => {
      const x = Math.log10(f / MIN_F) / 3 * 100;
      const align = f === MIN_F ? "translateX(0)" : f === MAX_F ? "translateX(-100%)" : "translateX(-50%)";
      return `<span style="left:${x}%;transform:${align}">${f >= 1000 ? f / 1000 + "k" : f}</span>`;
    }).join("");
  }

  function buildLayer(layer, index) {
    const el = document.createElement("article");
    el.className = "layer";
    el.dataset.id = layer.id;
    el.style.setProperty("--c", layer.color);

    el.innerHTML = `
      <div class="l-head">
        <span class="idx">${String(index + 1).padStart(2, "0")}</span>

        <div class="waves" role="group" aria-label="צורת גל" title="צורת גל">
          ${WAVES.map(([w, label]) =>
            `<button type="button" class="wave" data-wave="${w}" title="${label}" aria-label="${label}" aria-pressed="false">${waveIcon(w)}</button>`
          ).join("")}
        </div>

        <div class="pitch">
          <span class="note-name">
            <span class="nn">${index === 0 ? '<span class="main-star" title="תדר ראשי" aria-label="תדר ראשי">★</span>' : ""}<span class="nn-txt"></span></span>
            <span class="nh"></span>
          </span>
          <span class="cents"></span>
          <button type="button" class="snap" title="יישר לתדר המדויק של התו">יישר</button>
        </div>

        <label class="hz">
          <input type="number" min="20" max="20000" step="0.01" inputmode="decimal" aria-label="תדר בהרץ" />
          <span>Hz</span>
        </label>

        <div class="acts">
          <button type="button" class="icon-btn mute" data-act="mute" title="השתקה" aria-label="השתקה" aria-pressed="false">${ICON_MUTE}</button>
          <button type="button" class="icon-btn solo" data-act="solo" title="סולו" aria-label="סולו" aria-pressed="false">S</button>
          <button type="button" class="icon-btn" data-act="dup" title="שכפול באוקטבה" aria-label="שכפול באוקטבה">${ICON_DUP}</button>
          <button type="button" class="icon-btn del" data-act="del" title="מחיקת שכבה" aria-label="מחיקת שכבה">${ICON_X}</button>
          <button type="button" class="icon-btn collapse" data-act="collapse" title="כווץ שכבה" aria-label="כווץ שכבה" aria-expanded="true">${ICON_CHEV}</button>
        </div>
      </div>

      <div class="l-body">
        <div class="l-body-in">
          <div class="fader">
            <div class="fader-top">
              <span>20 Hz</span>
              <span class="fader-cap">תדר</span>
              <span>20 kHz</span>
            </div>
            <input type="range" class="freq" min="0" max="1000" step="1" aria-label="תדר" />
            <div class="ticks" aria-hidden="true">${ticksHtml()}</div>
          </div>

          <div class="l-foot">
            <div class="grp">
              <span class="lbl">קפיצה בכפולות</span>
              <div class="mult">${multButtonsHtml()}</div>
            </div>

            <div class="grp">
              <span class="lbl">כוונון עדין</span>
              <div class="row">
                <input type="range" class="fine" min="-50" max="50" step="1" aria-label="כוונון עדין בסטים" />
                <output class="fine-out"></output>
              </div>
            </div>

            <div class="grp">
              <span class="lbl">עוצמה</span>
              <div class="row">
                <input type="range" class="vol" min="0" max="100" step="1" aria-label="עוצמת השכבה" />
                <output class="vol-out"></output>
              </div>
            </div>

            <div class="grp">
              <span class="lbl">פאן</span>
              <div class="row pan">
                <span>L</span>
                <input type="range" class="pan" min="-1" max="1" step="0.01" aria-label="פאן השכבה" title="פאן השכבה — קליק כפול ממרכז ל-C" />
                <span>R</span>
                <output class="pan-out"></output>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="l-resize" role="separator" aria-orientation="horizontal" aria-label="שינוי גודל השכבה" aria-valuemin="55" aria-valuemax="100" aria-valuenow="100" tabindex="0" title="גררו להקטנה/הגדלה של השכבה, לחיצה כפולה להרחבה מלאה"></div>
    `;

    const p = {
      el,
      nn: $(".nn-txt", el),
      nh: $(".nh", el),
      cents: $(".cents", el),
      snap: $(".snap", el),
      hz: $(".hz input", el),
      freq: $(".freq", el),
      fine: $(".fine", el),
      fineOut: $(".fine-out", el),
      vol: $(".vol", el),
      volOut: $(".vol-out", el),
      pan: $("input.pan", el),
      panOut: $(".pan-out", el),
      mute: $('[data-act="mute"]', el),
      solo: $('[data-act="solo"]', el),
      dup: $('[data-act="dup"]', el),
      del: $('[data-act="del"]', el),
      collapse: $('[data-act="collapse"]', el),
      body: $(".l-body", el),
      bodyIn: $(".l-body-in", el),
      resize: $(".l-resize", el),
      waveBtns: Array.from(el.querySelectorAll(".wave")),
      multBtns: Array.from(el.querySelectorAll(".mult button"))
    };

    parts.set(layer.id, p);

    /* --- wire events --- */

    p.waveBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (layer.wave === btn.dataset.wave) return;
        layer.wave = btn.dataset.wave;
        syncVoice(layer);
        refreshLayer(layer);
        save();
      });
    });

    p.snap.addEventListener("click", () => setCents(layer, 0));

    p.hz.addEventListener("change", () => {
      const v = parseFloat(p.hz.value);
      if (Number.isFinite(v)) setFreq(layer, v);
      else refreshLayer(layer);
    });

    p.hz.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        const dir = e.key === "ArrowUp" ? 1 : -1;
        const step = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
        setFreq(layer, freqOf(layer) + dir * step);
      } else if (e.key === "Enter") {
        p.hz.blur();
      }
    });

    p.freq.addEventListener("input", () => {
      setFreq(layer, freqFromT(+p.freq.value));
    });

    p.fine.addEventListener("input", () => {
      setCents(layer, +p.fine.value);
    });

    p.vol.addEventListener("input", () => {
      layer.gain = clamp(+p.vol.value / 100, 0, 1);
      syncVoice(layer);
      refreshLayer(layer);
      save();
    });

    p.pan.addEventListener("input", () => {
      layer.pan = clamp(+p.pan.value, -1, 1);
      syncVoice(layer);
      refreshLayer(layer);
      save();
    });

    /* Double-click / double-tap the pan control to return it to center (C). */
    const centerPan = () => {
      layer.pan = 0;
      p.pan.value = "0";
      syncVoice(layer);
      refreshLayer(layer);
      save();
    };

    const panRow = p.pan.closest(".row.pan");
    if (panRow) {
      panRow.addEventListener("dblclick", (e) => {
        e.preventDefault();
        centerPan();
      });
    }

    let panTapAt = 0;
    let panDown = null;
    p.pan.addEventListener("pointerdown", (e) => {
      panDown = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    });
    p.pan.addEventListener("pointermove", (e) => {
      if (panDown && Math.hypot(e.clientX - panDown.x, e.clientY - panDown.y) > 6) panDown.moved = true;
    });
    p.pan.addEventListener("pointerup", (e) => {
      if (!panDown) return;
      const d = panDown;
      panDown = null;
      if (d.moved || e.pointerType === "mouse") return; /* mouse is handled by dblclick */
      const now = performance.now();
      if (now - panTapAt < 380) {
        panTapAt = 0;
        centerPan();
      } else {
        panTapAt = now;
      }
    });
    p.pan.addEventListener("pointercancel", () => { panDown = null; });

    p.mute.addEventListener("click", () => {
      layer.muted = !layer.muted;
      if (layer.muted) layer.solo = false;
      syncAllVoices();
      refreshAllLayers();
      updateSummary();
      save();
    });

    p.solo.addEventListener("click", () => {
      layer.solo = !layer.solo;
      if (layer.solo) layer.muted = false;
      syncAllVoices();
      refreshAllLayers();
      updateSummary();
      save();
    });

    p.dup.addEventListener("click", () => duplicateLayer(index));
    p.del.addEventListener("click", () => deleteLayer(index));

    p.collapse.addEventListener("click", () => {
      layer.scale = (layer.scale || 1) >= 0.999 ? COMPACT_SCALE : 1;
      applyLayerFrame(layer);
      updateCollapseAllBtn();
      save();
    });

    /* Manual frame resize: drag the bottom edge to scale the whole body (faders stay visible). */
    let bodyDrag = null;

    p.resize.addEventListener("pointerdown", (e) => {
      if (e.button != null && e.button !== 0) return;
      bodyDrag = {
        startY: e.clientY,
        startH: Math.max(1, p.body.getBoundingClientRect().height),
        startS: layer.scale || 1
      };
      try { p.resize.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
      p.resize.classList.add("active");
      e.preventDefault();
    });

    p.resize.addEventListener("pointermove", (e) => {
      if (!bodyDrag) return;
      const dy = e.clientY - bodyDrag.startY;
      layer.scale = clamp(bodyDrag.startS * (bodyDrag.startH + dy) / bodyDrag.startH, SCALE_MIN, 1);
      applyLayerFrame(layer);
    });

    const endBodyDrag = () => {
      if (!bodyDrag) return;
      bodyDrag = null;
      p.resize.classList.remove("active");
      applyLayerFrame(layer);
      updateCollapseAllBtn();
      save();
    };

    p.resize.addEventListener("pointerup", endBodyDrag);
    p.resize.addEventListener("pointercancel", endBodyDrag);
    p.resize.addEventListener("lostpointercapture", endBodyDrag);

    p.resize.addEventListener("dblclick", () => {
      layer.scale = 1;
      applyLayerFrame(layer);
      updateCollapseAllBtn();
      save();
    });

    p.resize.addEventListener("keydown", (e) => {
      let dir = 0;
      if (e.key === "ArrowUp") dir = 1;
      else if (e.key === "ArrowDown") dir = -1;
      if (!dir) return;
      e.preventDefault();
      layer.scale = clamp(Math.round(((layer.scale || 1) + dir * SCALE_STEP) * 100) / 100, SCALE_MIN, 1);
      applyLayerFrame(layer);
      updateCollapseAllBtn();
      save();
    });

    p.multBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        setFreq(layer, freqOf(layer) * parseFloat(btn.dataset.mult));
      });
    });

    return el;
  }

  function refreshLayer(layer) {
    const p = parts.get(layer.id);
    if (!p) return;

    const np = noteParts(layer.note);
    p.nn.textContent = np.name + np.oct;
    p.nh.textContent = layer.gate > 0
      ? `${np.he} · איזוכרוני ${Math.round(layer.gate * 10) / 10}Hz`
      : np.he;

    const rounded = Math.round(layer.cents);
    p.cents.textContent = fmtCents(layer.cents);
    p.cents.className = "cents " + (Math.abs(rounded) <= 2 ? "ok" : Math.abs(rounded) <= 15 ? "warn" : "off");

    const f = freqOf(layer);
    p.hz.value = f.toFixed(2);

    const t = tFromFreq(f);
    p.freq.value = String(Math.round(t));
    setFill(p.freq, t / 10);

    p.fine.value = String(layer.cents);
    setFill(p.fine, (layer.cents + 50));
    p.fineOut.textContent = fmtCents(layer.cents);

    const volPct = Math.round(layer.gain * 100);
    p.vol.value = String(volPct);
    setFill(p.vol, volPct);
    p.volOut.textContent = volPct + "%";

    p.pan.value = String(layer.pan);
    setFill(p.pan, (layer.pan + 1) / 2 * 100);
    p.panOut.textContent = panLabel(layer.pan);

    p.waveBtns.forEach((btn) => {
      const on = btn.dataset.wave === layer.wave;
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-pressed", String(on));
    });

    p.multBtns.forEach((btn) => {
      const target = f * parseFloat(btn.dataset.mult);
      btn.disabled = target < MIN_F - 0.001 || target > MAX_F + 0.001;
    });

    p.mute.classList.toggle("on", layer.muted);
    p.mute.setAttribute("aria-pressed", String(layer.muted));
    p.solo.classList.toggle("on", layer.solo);
    p.solo.setAttribute("aria-pressed", String(layer.solo));
    p.el.classList.toggle("silent", !isAudible(layer));

    p.del.disabled = state.layers.length <= 1;

    applyLayerFrame(layer);
  }

  function refreshAllLayers() {
    state.layers.forEach(refreshLayer);
  }

  function syncLayerFrameHeight(layer) {
    const p = parts.get(layer.id);
    if (!p || !p.el.isConnected) return;

    const s = clamp(layer.scale || 1, SCALE_MIN, 1);
    if (s >= 0.999) {
      p.body.style.height = "";
      return;
    }

    const h = p.bodyIn.offsetHeight * s;
    if (h > 0) p.body.style.height = Math.round(h * 100) / 100 + "px";
  }

  function syncAllFrames() {
    state.layers.forEach(syncLayerFrameHeight);
    syncMicFrameHeight();
  }

  let frameSyncRaf = 0;
  function scheduleFrameSync() {
    if (frameSyncRaf) return;
    frameSyncRaf = requestAnimationFrame(() => {
      frameSyncRaf = 0;
      syncAllFrames();
    });
  }

  function applyLayerFrame(layer) {
    const p = parts.get(layer.id);
    if (!p) return;

    const s = clamp(layer.scale || 1, SCALE_MIN, 1);
    if (p.frameS === s) return;
    p.frameS = s;

    const compact = s < 0.999;

    p.el.classList.toggle("is-compact", compact);
    p.collapse.setAttribute("aria-expanded", String(!compact));
    p.collapse.title = compact ? "הגדל שכבה" : "כווץ שכבה";
    p.collapse.setAttribute("aria-label", compact ? "הגדל שכבה" : "כווץ שכבה");
    p.resize.setAttribute("aria-valuenow", String(Math.round(s * 100)));

    if (!compact) {
      p.bodyIn.style.width = "";
      p.bodyIn.style.transform = "";
      p.body.style.height = "";
    } else {
      p.bodyIn.style.width = (100 / s).toFixed(4) + "%";
      p.bodyIn.style.transform = `scale(${s})`;
      syncLayerFrameHeight(layer);
    }
  }

  function updateCollapseAllBtn() {
    const anyFull = state.layers.some((l) => (l.scale || 1) >= 0.999);
    toggleAllBtn.disabled = state.layers.length === 0;
    toggleAllBtn.classList.toggle("is-open", !anyFull);
    toggleAllBtn.innerHTML = ICON_CHEV + `<span>${anyFull ? "כווץ הכל" : "הגדל הכל"}</span>`;
    toggleAllBtn.setAttribute("aria-label", anyFull ? "כווץ את כל השכבות" : "הגדל את כל השכבות");
    toggleAllBtn.title = anyFull ? "כווץ את כל השכבות (הפיידרים נשארים גלויים)" : "הגדל את כל השכבות בחזרה";
  }

  /* Multiples of the main frequency (the first layer) — never of the live mic pitch. */
  function paintMultiples() {
    const main = state.layers[0];
    if (!main) return;

    const baseFreq = freqOf(main);
    const bpf = pitchFromFreq(baseFreq);
    const bnp = noteParts(bpf.note);
    mainBaseLabel.textContent = `${bnp.name}${bnp.oct} · ${baseFreq.toFixed(1)} Hz`;

    const maxed = state.layers.length >= MAX_LAYERS;
    const harmonics = [];

    for (let k = 1; k <= 8; k++) {
      const f = baseFreq * k;
      if (f > MAX_F) break;
      harmonics.push([k, f]);
    }

    /* Keep the chip elements stable so clicks are never lost while a fader moves. */
    const structKey = `${state.ref}|${maxed ? 1 : 0}|${harmonics.length}`;
    if (mic.harmKey !== structKey) {
      mic.harmKey = structKey;
      micHarm.innerHTML = harmonics.map(([k]) =>
        `<button type="button" class="harm${k === 1 ? " fund" : ""}" data-freq="0"${maxed ? " disabled" : ""}>` +
          `<span class="harm-top"><span class="harm-k">×${k}</span><span class="harm-note"></span><span class="harm-cents"></span></span>` +
          `<span class="harm-hz"></span>` +
        "</button>"
      ).join("");
      mic.harmEls = Array.from(micHarm.querySelectorAll(".harm")).map((el) => ({
        el,
        note: el.querySelector(".harm-note"),
        cents: el.querySelector(".harm-cents"),
        hz: el.querySelector(".harm-hz")
      }));
    }

    harmonics.forEach(([k, f], i) => {
      const item = mic.harmEls[i];
      if (!item) return;
      const hpf = pitchFromFreq(f);
      const hnp = noteParts(hpf.note);
      item.el.dataset.freq = f.toFixed(3);
      item.el.title = k === 1
        ? `הוסף שכבה בתדר הראשי ${f.toFixed(1)} Hz${maxed ? " (מגבלת השכבות מלאה)" : ""}`
        : `הוסף שכבה במכפלה ×${k} של התדר הראשי — ${f.toFixed(1)} Hz${maxed ? " (מגבלת השכבות מלאה)" : ""}`;
      item.note.textContent = hnp.name + hnp.oct;
      item.cents.textContent = fmtCents(hpf.cents);
      item.hz.textContent = f.toFixed(1) + " Hz";
    });
  }

  function updateSummary() {
    const sorted = [...state.layers].sort((a, b) => freqOf(a) - freqOf(b));

    summaryEl.innerHTML = sorted.map((layer) => {
      const np = noteParts(layer.note);
      const c = Math.round(layer.cents);
      const cents = c === 0 ? "" : ` <b>${fmtCents(c)}</b>`;
      const off = isAudible(layer) ? "" : " off";
      const f = freqOf(layer);
      const label = `${np.name}${np.oct} · ${f.toFixed(1)}Hz`;
      return `<button type="button" class="chip${off}" data-layer-id="${layer.id}" style="--c:${layer.color}" title="מעבר לשכבת ${label}" aria-label="מעבר לשכבת ${label}">${np.name}${np.oct}${cents}</button>`;
    }).join("");

    paintMultiples();
    updatePresetLabels();
  }

  function updateMeta() {
    const n = state.layers.length;
    layerCountEl.textContent = n === 1 ? "שכבה אחת" : `${n} שכבות`;
    refLabelEl.textContent = `A4 = ${state.ref} Hz`;
  }

  function render() {
    layersEl.innerHTML = "";
    parts.clear();

    state.layers.forEach((layer, index) => {
      const el = buildLayer(layer, index);
      layersEl.appendChild(el);
      refreshLayer(layer);
    });

    updateSummary();
    updateMeta();
    updateCollapseAllBtn();
    addBtn.disabled = state.layers.length >= MAX_LAYERS;
    scheduleFrameSync();
    save();
  }

  /* ------------------------------------------------------------------ *
   *  Pitch / layer operations
   * ------------------------------------------------------------------ */

  function setFreq(layer, f) {
    if (!Number.isFinite(f)) {
      refreshLayer(layer);
      return;
    }

    const pf = pitchFromFreq(f);
    layer.note = pf.note;
    layer.cents = pf.cents;

    syncVoice(layer);
    refreshLayer(layer);
    updateSummary();
    save();
  }

  function setCents(layer, cents) {
    if (!Number.isFinite(cents)) return;

    const base = freqFromMidi(layer.note);
    const lo = 1200 * Math.log2(MIN_F / base);
    const hi = 1200 * Math.log2(MAX_F / base);
    const minC = Math.max(-50, lo);
    const maxC = Math.min(50, hi);
    const c = clamp(cents, Math.min(minC, maxC), maxC);

    layer.cents = c;
    syncVoice(layer);
    refreshLayer(layer);
    updateSummary();
    save();
  }

  function addLayer() {
    if (state.layers.length >= MAX_LAYERS) return;

    const last = state.layers[state.layers.length - 1];
    let baseFreq = last ? freqOf(last) * 2 : 220;
    if (last && baseFreq > MAX_F) baseFreq = freqOf(last) / 2;
    if (baseFreq < MIN_F) baseFreq = MIN_F * 2;
    const pf = pitchFromFreq(baseFreq);

    const layer = makeLayer(
      pf.note,
      pf.cents,
      "sine",
      0.3,
      last ? clamp(-last.pan * 0.8, -1, 1) : 0,
      pickColor()
    );

    state.layers.push(layer);
    if (audio.ctx) createVoice(layer);
    render();
  }

  /* Add a layer at an exact frequency (used by the microphone harmonic chips). */
  function addLayerAtFreq(f, reveal) {
    if (state.layers.length >= MAX_LAYERS) return;

    const pf = pitchFromFreq(f);
    const layer = makeLayer(pf.note, pf.cents, "sine", 0.3, 0, pickColor());

    state.layers.push(layer);
    if (audio.ctx) createVoice(layer);
    render();

    if (!audio.running) toggleTransport();

    if (reveal) {
      const p = parts.get(layer.id);
      if (p) {
        try { p.el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" }); }
        catch (_) { p.el.scrollIntoView(); }
      }
    }
  }

  function duplicateLayer(index) {
    const src = state.layers[index];
    if (!src || state.layers.length >= MAX_LAYERS) return;

    const pf = pitchFromFreq(freqOf(src) * 2);
    const copy = makeLayer(
      pf.note,
      pf.cents,
      src.wave,
      clamp(src.gain * 0.75, 0.05, 1),
      clamp(-src.pan * 0.7, -1, 1),
      pickColor()
    );
    copy.scale = src.scale || 1;
    copy.gate = src.gate || 0;

    state.layers.splice(index + 1, 0, copy);
    if (audio.ctx) createVoice(copy);
    render();
  }

  function deleteLayer(index) {
    if (state.layers.length <= 1) return;
    const [removed] = state.layers.splice(index, 1);
    removeVoice(removed.id);
    /* deleting the only soloed layer must un-silence everyone else */
    syncAllVoices();
    render();
  }

  /* ------------------------------------------------------------------ *
   *  Presets
   * ------------------------------------------------------------------ */

  /* Every ratio preset is built from the current main frequency (first layer, ★):
     ratios are multiplied by that frequency, and the first layer is always ×1 so
     the chosen main frequency stays the root after loading a preset. */
  const PRESETS = [
    {
      name: "פתיחה",
      kind: "ratios",
      layers: [
        { ratio: 1, wave: "sine", gain: 0.36, pan: -0.25 },
        { ratio: 2, wave: "sine", gain: 0.30, pan: 0.25 },
        { ratio: 3, wave: "triangle", gain: 0.16, pan: 0 }
      ]
    },
    {
      name: "אוקטבות",
      kind: "ratios",
      layers: [
        { ratio: 1, wave: "sine", gain: 0.34, pan: -0.3 },
        { ratio: 2, wave: "sine", gain: 0.26, pan: 0.3 },
        { ratio: 4, wave: "sine", gain: 0.16, pan: 0 }
      ]
    },
    {
      name: "קווינטה",
      kind: "ratios",
      layers: [
        { ratio: 1, wave: "triangle", gain: 0.34, pan: -0.2 },
        { ratio: 1.5, wave: "sine", gain: 0.24, pan: 0.2 },
        { ratio: 2, wave: "sine", gain: 0.16, pan: 0 }
      ]
    },
    {
      name: "פעימות",
      kind: "ratios",
      layers: [
        { ratio: 1, wave: "sine", gain: 0.3, pan: -0.5 },
        { ratio: Math.pow(2, 7 / 1200), wave: "sine", gain: 0.3, pan: 0.5 }
      ]
    },
    {
      name: "דרון נמוך",
      kind: "ratios",
      layers: [
        { ratio: 1, wave: "sine", gain: 0.26, pan: 0.2 },
        { ratio: 0.5, wave: "sawtooth", gain: 0.26, pan: -0.2 },
        { ratio: 0.75, wave: "triangle", gain: 0.18, pan: 0 }
      ]
    },
    {
      name: "כיול 432",
      kind: "tuning",
      ref: 432
    }
  ];

  const PRESET_BTNS = [];

  function presetFrequencies(preset, rootFreq) {
    if (preset.kind !== "ratios") return [];
    return preset.layers.map((L) => clamp(rootFreq * L.ratio, MIN_F, MAX_F));
  }

  function noteLabelForFreq(f) {
    const pf = pitchFromFreq(f);
    const np = noteParts(pf.note);
    const c = Math.round(pf.cents);
    return np.name + np.oct + (c ? (c > 0 ? "+" : "−") + Math.abs(c) : "");
  }

  function updatePresetLabels() {
    const main = state.layers[0];
    if (!main) {
      presetLabelEl.textContent = "פריסטים מהתדר הראשי";
      return;
    }

    const root = freqOf(main);
    const mainNp = noteParts(main.note);
    const mainName = mainNp.name + mainNp.oct;
    presetLabelEl.textContent = `פריסטים מתוך ${mainName}`;

    PRESET_BTNS.forEach(({ btn, preset }) => {
      if (preset.kind === "ratios") {
        const names = presetFrequencies(preset, root).map(noteLabelForFreq);
        btn.title = `${preset.name}: ${names.join(" · ")} — פריסה של התדר הראשי ${mainName} (${root.toFixed(1)}Hz)`;
      } else {
        btn.title = `מעביר את הכיול ל-A4 = ${preset.ref}Hz בלי להחליף שכבות — התדר הראשי נשאר ${mainName} (בגובה מעט נמוך יותר)`;
      }
    });
  }

  function applyPreset(preset) {
    if (preset.kind === "tuning") {
      const main = state.layers[0];
      const mainName = main ? noteParts(main.note).name + noteParts(main.note).oct : "";
      state.ref = preset.ref;
      refSel.value = String(preset.ref);
      syncAllVoices();
      render();
      showToast(`הכיול הועבר ל-A4 = ${preset.ref}Hz${main ? ` · התדר הראשי נשאר ${mainName}` : ""}.`);
      return;
    }

    const main = state.layers[0];
    const root = main ? freqOf(main) : 220;

    state.layers.forEach((l) => removeVoice(l.id));

    state.layers = preset.layers.map((L, i) => {
      const pf = pitchFromFreq(clamp(root * L.ratio, MIN_F, MAX_F));
      return makeLayer(pf.note, pf.cents, L.wave, L.gain, L.pan, PALETTE[i % PALETTE.length]);
    });

    if (audio.ctx) state.layers.forEach(createVoice);
    render();
  }

  function buildPresets() {
    presetsEl.innerHTML = "";
    PRESET_BTNS.length = 0;

    PRESETS.forEach((preset) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset";
      btn.textContent = preset.name;
      btn.title = preset.name;
      btn.addEventListener("click", () => applyPreset(preset));
      presetsEl.appendChild(btn);
      PRESET_BTNS.push({ btn, preset });
    });
  }

  /* ------------------------------------------------------------------ *
   *  Research library — based on the attached studies summary (23.12.2026)
   * ------------------------------------------------------------------ */

  const SOLFEGGIO_LIB = [
    { hz: 174, note: "F3 −6¢", claim: "הקלה בכאב", finding: "עוברי דג זברה בלבד (Mehta 2026) — לא הזיק; אין מחקר בבני אדם." },
    { hz: 285, note: "C#4 +48¢", claim: "ריפוי רקמות", finding: "לא נמצא מחקר." },
    { hz: 396, note: "G4 +18¢", claim: "שחרור אשמה ופחד", finding: "לא נמצא מחקר." },
    { hz: 417, note: "G#4 +7¢", claim: "שינוי", finding: "לא נמצא מחקר." },
    { hz: 528, note: "C5 +16¢", claim: "תיקון DNA, \"אהבה\"", finding: "אין ראיה לתיקון DNA; מחקרים קטנים ומעורבים (Akimoto 2018; Bozok 2026; Ravikumar 2026)." },
    { hz: 639, note: "D#5 +46¢", claim: "מערכות יחסים", finding: "לא נמצא מחקר." },
    { hz: 741, note: "F#5 +2¢", claim: "אינטואיציה, ניקוי", finding: "לא נמצא מחקר (כמעט תו רגיל — מופיע ממילא בהמון מוזיקה)." },
    { hz: 852, note: "G#5 +44¢", claim: "סדר רוחני", finding: "לא נמצא מחקר." },
    { hz: 963, note: "B5 −44¢", claim: "הארה", finding: "לא נמצא מחקר." }
  ];

  const TUNING_LIB = [
    {
      id: "t432",
      title: "כיול 432 (A4 = 432Hz)",
      hz: 432,
      ref: 432,
      badge: "ראיות חלשות",
      badgeCls: "weak",
      text: "Hohneck 2025 (43 חולי סרטן, 432 מול 443): דופק −3 מול −1 (p=0.04), אבל בלי הבדל בלחץ דם, שונות דופק, תנגודת או נוקשות; מהירות גל הדופק ירדה יותר ב-432 אבל נקודת הפתיחה הייתה שונה (p=0.003). Aravena 2020 (42 מטופלי שיניים): חרדה ירדה ב-432 וב-440 באותה מידה, ואחרי תיקון לנקודת הפתיחה אין הבדל בקורטיזול (p=0.99). Calamassi 2022: חרדה ירדה בכל הקבוצות, גם בלי מוזיקה. בקטעים קצרים 432 דורג דווקא מעורר יותר, ובקיקבוקס 440 שיפר ביצועים יותר. ייתכן ש-432 מוריד דופק בפעימות בודדות — לא הוכח יתרון בריאותי, ולא ברור אם המספר 432 או עצם הנמכת הצליל.",
      sources: [
        { label: "Hohneck 2025", url: "https://doi.org/10.1186/s12906-025-04758-5" },
        { label: "Aravena 2020", url: "https://doi.org/10.1590/1678-7757-2019-0601" }
      ]
    },
    {
      id: "t440",
      title: "כיול 440 — בסיס ההשוואה",
      hz: 440,
      ref: 440,
      badge: "בסיס סטנדרטי",
      badgeCls: "none",
      text: "כיול התקן. במחקרים שהשוו ישירות ל-432 לא נמצא יתרון מובהק לאחד מהם; במחקר עם מתאגרפי קיקבוקס (28 משתתפים) 440 שיפר יותר את הביצועים (Jebabli 2025; יש תיקון שלא נבדק). במחקר על העדפת כיוונון, בשירים מוכרים אנשים העדיפו את הכיוונון הרגיל.",
      sources: [{ label: "Jebabli 2025", url: "https://doi.org/10.7717/peerj.19084" }]
    },
    {
      id: "t528",
      title: "תדר 528Hz (C5 +16¢)",
      hz: 528,
      ref: 440,
      badge: "ראיות חלשות מאוד",
      badgeCls: "weak",
      text: "אין ראיה ל\"תיקון DNA\". Akimoto 2018: 9 משתתפים, קורטיזול ירד — קטן מדי, והחוקרים עצמם כתבו שאין בסיס מדעי לייחוסי סולפג'יו. Bozok 2026: 162 סטודנטים, 528 מול 432 מול שקט — שינויים בחלק מסמני הרוק, בלי הבדל במבחן הקשב; לפי הטבלה BDNF דומה לשקט, ולא הייתה קבוצת 440. Ravikumar 2026: 100 משתתפים, 4 שבועות של קערות/גונג/528/מדיטציה — חרדה ולחץ דם ירדו, אבל הטיפול היה פנים אל פנים והביקורת ב-Google Meet; אי אפשר להפריד את תרומת ה-528. Bhoot 2025: \"אום\" ב-528 הוריד לחץ דם ב-10 מ\"מ כספית מול טיפול רגיל בלבד. תאי מוח בצלחת (Babayi 2017): ב-80 דציבל חיות גבוהה ב-20%, ב-100/120 דציבל לא נמצאה תועלת; זה לא טיפול באדם. הצליל כאן הוא 528.00Hz מדויק (C5 +16¢ בכיול 440).",
      sources: [
        { label: "Akimoto 2018", url: "https://doi.org/10.4236/health.2018.109088" },
        { label: "Bozok 2026", url: "https://doi.org/10.1002/brb3.71452" },
        { label: "Ravikumar 2026", url: "https://doi.org/10.7759/cureus.115693" }
      ]
    },
    {
      id: "t40",
      title: "צליל נמוך 40Hz",
      hz: 40,
      ref: 440,
      badge: "ראיות מעורבות",
      badgeCls: "mid",
      text: "ויברואקוסטי (צליל נמוך ורטט) נחקר בעיקר בכאב עם 40Hz, 20–45 דקות: רוב 20 המחקרים הצביעו על תועלת, אך היעילות לא הוכחה (Kantor 2022). ניסוי HOPE (2026, 663 חולים) בחן אור מהבהב + צליל 40Hz באלצהיימר ולא עמד ביעד הראשי; היה סימן לתועלת רק בתת-קבוצה של 395 חולים קלים, שדורש ניסוי נוסף. זהו מכשיר עם אור מהבהב — לא ביט בינאורלי, ואין להסיק ממנו על \"סרטוני 40Hz\" או על צליל 40Hz בלבד. כאן זה צליל סינוס נקי של 40Hz; רמקולים קטנים מתקשים להשמיע אותו, ואין זה מכשיר הטיפול.",
      sources: [
        { label: "Kantor 2022", url: "https://doi.org/10.1136/bmjopen-2020-046591" },
        { label: "HOPE 2026", url: "https://www.neurologylive.com/view/spectris-misses-primary-end-point-pivotal-hope-trial-alzheimer-disease" }
      ]
    }
  ];

  const TOPICS_LIB = [
    {
      title: "ריכוז וחשיבה",
      badge: "סותר / אולי מזיק",
      badgeCls: "claim",
      text: "Klichowski 2023 (כ-1,000 משתתפים, 920 נותחו): ציוני אינטליגנציה נזילה ירדו ב-5 עד 7 נקודות אחוז עם 5 או 15Hz; בשקט, מוזיקה וצליל טהור לא היה שינוי. Klichowski 2026 (טרום-פרסום, ~2,000): ירידה קטנה עם 15/20Hz. Robison 2022: ראיות חזקות למדי נגד שיפור בקשב מתמשך בבטא. Melnichuk 2025: שיפור בגמא עם נשא 340Hz (p=0.002), לא עם 400Hz ובטא. ייתכן שביטים בזמן משימה קשה מסיחים — כדאי לנסות לפני המשימה."
    },
    {
      title: "שינה",
      badge: "לא הוכח",
      badgeCls: "weak",
      text: "Shumov 2023: 221 משתתפים בבית — אין הבדל בזמן ההירדמות בין ביטים בינאורליים, מונאורליים ודמה (p=0.21). Bang 2019: אין יתרון מול אותה מוזיקה בלי ביטים. המחקרים החיוביים (Fan 2024, Jirakittayakorn 2018, Lee 2024) קטנים (10–24 משתתפים) והושוו לשקט."
    },
    {
      title: "הרדמה, דיכאון, טינטון, פרקינסון",
      badge: "מעורב / שלילי",
      badgeCls: "weak",
      text: "Kim 2026: מינון הרדמה נמוך יותר רק בתחילת ההרדמה, והביקורת קיבלה אוזניות בלי צליל. Kim 2025: אין הבדל בפרופופול, EEG או חרדה. Akkurt 2026: אין השפעה ברורה על חרדה בעקירת שן בינה. Daengruan 2021: 10Hz במוזיקה לא עדיף על טיפול רגיל בדיכאון. Bakhtarikia 2024: הוספת ביטים למוזיקה כמעט לא שינתה טינטון. פרקינסון: שינוי בזיכרון עבודה וברעד במנוחה, בלי שיפור מוטורי כללי."
    },
    {
      title: "נעילת גלי מוח (entrainment)",
      badge: "חלשה ולא עקבית",
      badgeCls: "claim",
      text: "Ingendoh 2023: 14 מחקרי EEG — 5 תומכים, 8 סותרים, 1 מעורב; שיטות שונות מאוד (מדגמים 4–47, נשא 100–900Hz, רק 4 ב-400Hz, רובם תטא, 12 מתוך 14 תוך-נבדקיים). Orozco Perez 2020: תגובה מוחית קיימת, וביט מונאורלי יצר תגובה חזקה יותר; מצב הרוח לא השתנה. Melnichuk 2025: נעילה נמצאה חזקה יותר בלי רעש לבן, אבל הביצועים השתפרו דווקא עם רעש לבן. תגובה חשמלית קיימת — לא הוכח שהיא גורמת להרגעה או לריכוז."
    },
    {
      title: "האם התדר המסוים משנה?",
      badge: "לרוב לא",
      badgeCls: "none",
      text: "Prakash 2025: 4, 6 ו-10Hz עזרו לטינטון באותה מידה. Cone 2026: אלפא מול תטא (74 איש, עם אור מהבהב) — אין הבדל. Corona-González 2021: תטא מול בטא — אין הבדל ב-EEG. חריגים בודדים (Beauchene 15Hz; Kim 2024 18Hz; Melnichuk גמא עם נשא מסוים) אינם מצביעים על תדר אחד."
    },
    {
      title: "432Hz — מה נבדק",
      badge: "ראיות חלשות",
      badgeCls: "weak",
      text: "Hohneck 2025 (43 חולי סרטן, 432 מול 443): דופק −3 מול −1 (p=0.04), בלי הבדל בלחץ דם, HRV, תנגודת או נוקשות. Aravena 2020: חרדה ירדה בשניהם; אחרי תיקון לנקודת הפתיחה אין הבדל בקורטיזול (p=0.99). Calamassi 2022: חרדה ירדה בכל הקבוצות, גם בלי מוזיקה. מחקרים אחרים: 432 דורג מעורר יותר; 440 שיפר ביצועים בקיקבוקס. מסקנה: אולי שינוי דופק קטן; אין הוכחה ליתרון בריאותי, ולא ברור אם המספר 432 או עצם הנמכת הצליל."
    }
  ];

  const NOT_AUDIO_LIB = [
    {
      title: "TTFields לגידול מוחי",
      badge: "לא אודיו · שדה חשמלי 200kHz",
      text: "שדה חשמלי 200 קילוהרץ; ניסוי אקראי חיובי: הישרדות 20.9 מול 16.0 חודשים (Stupp 2017).",
      appNote: "אין פונקציה כזאת באפליקציה — כאן מיוצר רק צליל, לא שדה חשמלי."
    },
    {
      title: "היסטוטריפסי",
      badge: "לא אודיו · אולטרסאונד ממוקד",
      text: "מפרק גידולי כבד בכוח מכני ממוקד; מאושר לשיווק בארה\"ב (2023). אינו \"תדר מרפא\" ואינו משהו שאוסילטור קולי יכול להפיק.",
      appNote: "אין פונקציה כזאת באפליקציה — לא מיוצר אולטרסאונד ממוקד."
    },
    {
      title: "TheraBionic P1",
      badge: "לא אודיו · גלי רדיו",
      text: "גל נושא 27.12MHz עם 194 תדרי אפנון; אישור הומניטרי בלבד (2023) לסרטן כבד מתקדם, בלי ניסוי אקראי (Costa 2011; Blackstock 2021).",
      appNote: "אין פונקציה כזאת באפליקציה — לא משודרים גלי רדיו."
    },
    {
      title: "ה\"הרמוניה ה-11\" (הולנד)",
      badge: "לא אודיו · שדות חשמליים",
      detail: "גנרטור גלי מרובעים ב-160kHz (טווח שנבדק: 156–162kHz) עם מחזור 50%, שאיפנן גל נושא של 27.12MHz במשדר RF (~300W); הפלט (~1000V) הוזן לאנטנת פלזמה (צינור הליום) במרחק 45 ס\"מ מצלחות התאים. לא הוזן שום תדר אודיו או שם תו — זה שדה חשמלי פועם.",
      text: "בניסוי (טרום-פרסום 2023, bioRxiv / Preprints.org) תאי לוקמיה לימפובלסטית חריפה במעבדה נחשפו 9 שעות ביום במשך 3 ימים; צמיחת התאים קטנה ב-38% בממוצע (24%–44%), בלי השוואה לתאים בריאים ובלי סמיה. השם \"הרמוניה ה-11\" נשאר מהרצאות ישנות (יחס של 11 בין שני תדרים) ואינו מתאר את הניסוי שפורסם.",
      appNote: "אין פונקציה כזאת באפליקציה: OSC Layers מייצרת רק גלי קול (עד 20kHz) ברמקול/אוזניות — לא שדות חשמליים, לא RF ולא פלזמה. לכן הפריט מופיע תחת \"מה אי אפשר להפיק מאוסילטור קולי\" ואין עליו כפתור טעינה."
    },
    {
      title: "מכונת רייף",
      badge: "ללא הוכחה",
      text: "לא נמצא ניסוי מבוקר בבני אדם; ה-FDA לא אישר את המכשיר, ו-Cancer Research UK כותב שהטענות מבוססות על עדויות אישיות.",
      appNote: "אין פונקציה כזאת באפליקציה — לא מיוצרים שדות או גלי רדיו; וגם אין הוכחה שהמכשיר עובד."
    }
  ];

  let toastTimer = 0;

  function showToast(text) {
    if (!text) return;
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3600);
  }

  function sourceLinks(sources) {
    if (!sources || !sources.length) return "";
    return sources.map((s) =>
      `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.label}</a>`
    ).join(" · ");
  }

  function buildLibrary() {
    libSolfeggioEl.innerHTML = SOLFEGGIO_LIB.map((t) =>
      `<article class="lib-card lib-card-sm">` +
        `<div class="lib-card-head">` +
          `<div class="lib-freq">${t.hz}<span>Hz</span></div>` +
          `<span class="ev ev-claim">ללא ביסוס</span>` +
        `</div>` +
        `<div class="lib-sol-note" dir="ltr">${t.note}</div>` +
        `<p><span class="lib-claim">טענה:</span> ${t.claim}<br><span class="lib-find">${t.finding}</span></p>` +
        `<div class="lib-card-foot">` +
          `<button type="button" class="lib-apply" data-sol="${t.hz}">טען לאוסילטורים</button>` +
        `</div>` +
      `</article>`
    ).join("");

    libTuningEl.innerHTML = TUNING_LIB.map((t) =>
      `<article class="lib-card">` +
        `<div class="lib-card-head">` +
          `<div class="lib-freq">${t.hz}<span>Hz</span></div>` +
          `<span class="ev ev-${t.badgeCls}">${t.badge}</span>` +
        `</div>` +
        `<h4>${t.title}</h4>` +
        `<p>${t.text}</p>` +
        `<div class="lib-card-foot">` +
          `<button type="button" class="lib-apply" data-tune="${t.id}">טען לאוסילטורים</button>` +
          `<span class="lib-src">${sourceLinks(t.sources)}</span>` +
        `</div>` +
      `</article>`
    ).join("");

    libTopicsEl.innerHTML = TOPICS_LIB.map((t) =>
      `<article class="lib-card">` +
        `<div class="lib-card-head">` +
          `<div class="lib-card-title">${t.title}</div>` +
          `<span class="ev ev-${t.badgeCls}">${t.badge}</span>` +
        `</div>` +
        `<p>${t.text}</p>` +
      `</article>`
    ).join("");

    libNotAudioEl.innerHTML = NOT_AUDIO_LIB.map((t) =>
      `<article class="lib-card">` +
        `<div class="lib-card-head">` +
          `<div class="lib-card-title">${t.title}</div>` +
          `<span class="ev ev-none">${t.badge}</span>` +
        `</div>` +
        (t.detail ? `<p class="lib-card-detail"><b>מה נכנס למכשיר:</b> ${t.detail}</p>` : "") +
        `<p>${t.text}</p>` +
        (t.appNote ? `<p class="lib-card-detail lib-card-appnote"><b>באפליקציה:</b> ${t.appNote}</p>` : "") +
      `</article>`
    ).join("");
  }

  /* ---------- beat builder (binaural / monaural / isochronic) ---------- */

  let binMode = "binaural";
  let lastBeatHz = 10;

  const BIN_MODE_INFO = {
    binaural: {
      desc: "שני תדרים נפרדים לכל אוזן (L/R). נשמע כפעימה \"בתוך הראש\" — דורש אוזניות. תדר נשא עד 1kHz, הפרש עד 30Hz.",
      carrier: "תדר נושא (Hz)",
      beat: "הפרש ביטים (Hz)",
      apply: "צור שכבות של ביטים",
      warn: "חובה אוזניות · לא להאזין בנהיגה · מתחילים בעוצמה נמוכה · משך אופייני במחקרים 10–30 דקות (יש טיימר בסרגל הכלים). שתי השכבות ממוקמות פאן מלא שמאל/ימין (L/R)."
    },
    monaural: {
      desc: "שני הצלילים מעורבבים במרכז — הפעימה אמיתית ונמצאת בגל הקול. לא דורש אוזניות.",
      carrier: "תדר נושא (Hz)",
      beat: "הפרש ביטים (Hz)",
      apply: "צור שכבות של ביטים",
      warn: "לא להאזין בנהיגה · מתחילים בעוצמה נמוכה · משך אופייני במחקרים 10–30 דקות (יש טיימר בסרגל הכלים). שתי השכבות ממוקמות במרכז (פאן C)."
    },
    isochronic: {
      desc: "צליל אחד שנדלק ונכבה בקצב (עמעום סינוסי חלק, בלי קליקים). לא דורש אוזניות.",
      carrier: "תדר הצליל (Hz)",
      beat: "קצב הבהוב (Hz)",
      apply: "צור שכבה איזוכרונית",
      warn: "לא להאזין בנהיגה · מתחילים בעוצמה נמוכה · משך אופייני במחקרים 10–30 דקות (יש טיימר בסרגל הכלים). השכבה היחידה מסומנת כאיזוכרונית."
    }
  };

  function setBinMode(mode) {
    if (!BIN_MODE_INFO[mode]) return;
    binMode = mode;
    binModeBtns.forEach((b) => b.classList.toggle("on", b.dataset.binmode === mode));
    const info = BIN_MODE_INFO[mode];
    binModeDescEl.textContent = info.desc;
    binCarrierLabel.textContent = info.carrier;
    binBeatLabel.textContent = info.beat;
    binApplyBtn.textContent = info.apply;
    binWarnEl.textContent = info.warn;
    updateBinPreview();
  }

  function updateBinPreview() {
    const carrier = clamp(parseFloat(binCarrierInput.value) || 200, 60, 1000);
    const beat = clamp(parseFloat(binBeatInput.value) || 10, 0.5, 30);
    if (binMode === "binaural") {
      binPreviewEl.textContent = `L ${carrier} Hz · R ${(carrier + beat).toFixed(1)} Hz · Δ ${beat} Hz`;
    } else if (binMode === "monaural") {
      binPreviewEl.textContent = `${carrier} + ${(carrier + beat).toFixed(1)} Hz (C) · Δ ${beat} Hz`;
    } else {
      binPreviewEl.textContent = `${carrier} Hz · pulse ${beat} Hz (isochronic)`;
    }
    binQuickEl.querySelectorAll(".bin-chip").forEach((ch) => {
      ch.classList.toggle("on", parseFloat(ch.dataset.beat) === beat);
    });
  }

  function closeLibrary() {
    if (libraryDialog.open && typeof libraryDialog.close === "function") libraryDialog.close();
    else libraryDialog.removeAttribute("open");
  }

  /* Replace the layer stack with a library preset (exact Hz values) and start audio. */
  function loadLibraryLayers(spec) {
    state.layers.forEach((l) => removeVoice(l.id));

    state.ref = spec.ref || 440;
    refSel.value = String(state.ref);

    state.layers = spec.layers.map((L, i) => {
      const pf = pitchFromFreq(clamp(L.hz, MIN_F, MAX_F));
      const layer = makeLayer(
        pf.note,
        pf.cents,
        L.wave || "sine",
        L.gain != null ? L.gain : 0.3,
        L.pan || 0,
        PALETTE[i % PALETTE.length]
      );
      if (L.gate > 0) layer.gate = clamp(L.gate, 0, 60);
      return layer;
    });

    if (audio.ctx) state.layers.forEach(createVoice);
    render();
    closeLibrary();
    if (!audio.running) toggleTransport();
    showToast(spec.toast);
  }

  function applyBinaural() {
    const carrier = clamp(parseFloat(binCarrierInput.value) || 200, 60, 1000);
    const beat = clamp(parseFloat(binBeatInput.value) || 10, 0.5, 30);
    binCarrierInput.value = String(carrier);
    binBeatInput.value = String(beat);
    lastBeatHz = beat;
    updateBinPreview();

    let layers;
    let toast;

    if (binMode === "binaural") {
      layers = [
        { hz: carrier, wave: "sine", gain: 0.28, pan: -1 },
        { hz: carrier + beat, wave: "sine", gain: 0.28, pan: 1 }
      ];
      toast = `נטענו ביטים בינאורליים ${beat}Hz (${carrier} / ${(carrier + beat).toFixed(1)} Hz) — חובה אוזניות, לא בנהיגה.`;
    } else if (binMode === "monaural") {
      layers = [
        { hz: carrier, wave: "sine", gain: 0.25, pan: 0 },
        { hz: carrier + beat, wave: "sine", gain: 0.25, pan: 0 }
      ];
      toast = `נטענו ביטים מונאורליים ${beat}Hz (${carrier} + ${(carrier + beat).toFixed(1)} Hz במרכז) — לא בנהיגה.`;
    } else {
      layers = [
        { hz: carrier, wave: "sine", gain: 0.28, pan: 0, gate: beat }
      ];
      toast = `נטען צליל איזוכרוני ${carrier}Hz בקצב ${beat}Hz — לא בנהיגה.`;
    }

    loadLibraryLayers({ ref: 440, layers, toast });
  }

  /* ---------- blind comparison mode ---------- */

  const cmp = {
    ctx: null,
    bus: null,
    variants: [],
    mapping: [],
    nodes: [],
    mode: "binaural",
    current: null
  };

  function compareParams() {
    return {
      carrier: clamp(parseFloat(binCarrierInput.value) || 200, 60, 1000),
      beat: clamp(parseFloat(binBeatInput.value) || 10, 0.5, 30)
    };
  }

  function disposeCompare() {
    const ctx = cmp.ctx;
    const oldNodes = cmp.nodes;
    const oldBus = cmp.bus;
    const oldVariants = cmp.variants;

    cmp.nodes = [];
    cmp.bus = null;
    cmp.variants = [];
    cmp.mapping = [];
    cmp.current = null;

    if (oldVariants.length && ctx) {
      const t = ctx.currentTime;
      oldVariants.forEach((v) => {
        try { v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, 0.015); } catch (_) { /* noop */ }
      });
    }

    if (oldNodes.length) {
      setTimeout(() => {
        oldNodes.forEach((n) => {
          try { if (typeof n.stop === "function") n.stop(); } catch (_) { /* noop */ }
          try { n.disconnect(); } catch (_) { /* noop */ }
        });
        if (oldBus) { try { oldBus.disconnect(); } catch (_) { /* noop */ } }
      }, 100);
    } else if (oldBus) {
      try { oldBus.disconnect(); } catch (_) { /* noop */ }
    }
  }

  function compareVariantDefs(mode, carrier, beat) {
    if (mode === "tuning") {
      return [
        { key: "440", label: "כיול 440Hz", desc: "A3·C#4·E4·A4 עם A4=440", notes: [57, 61, 64, 69], ref: 440, gains: [0.16, 0.14, 0.14, 0.16] },
        { key: "432", label: "כיול 432Hz", desc: "אותו צליל עם A4=432 (נמוך ב-31.77 סנט)", notes: [57, 61, 64, 69], ref: 432, gains: [0.16, 0.14, 0.14, 0.16] }
      ];
    }
    const mid = carrier + beat / 2;
    return [
      { key: "beat", label: "ביט בינאורלי", desc: `L ${carrier}Hz / R ${(carrier + beat).toFixed(1)}Hz · Δ ${beat}Hz` },
      { key: "control", label: "ביקורת בלי ביט", desc: `${mid.toFixed(1)}Hz בשתי האוזניים (ללא פעימה)` },
      { key: "monaural", label: "ביט מונאורלי", desc: `${carrier} + ${(carrier + beat).toFixed(1)}Hz במרכז` }
    ];
  }

  function buildCompareGraph() {
    disposeCompare();

    const ctx = ensureAudio();
    if (ctx.state === "suspended") {
      try { ctx.resume().catch(() => {}); } catch (_) { /* noop */ }
    }
    cmp.ctx = ctx;

    const bus = ctx.createGain();
    bus.gain.value = clamp(masterTarget() * 1.15, 0.16, 0.6);
    bus.connect(ctx.destination);
    cmp.bus = bus;

    const params = compareParams();
    const defs = compareVariantDefs(cmp.mode, params.carrier, params.beat);
    const nodes = [];
    const variants = [];

    const addTone = (vGain, hz, gainVal, panVal) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = hz;
      const g = ctx.createGain();
      g.gain.value = gainVal;
      osc.connect(g);
      let dest = g;
      if (panVal !== 0) {
        const pan = ctx.createStereoPanner();
        pan.pan.value = panVal;
        g.connect(pan);
        dest = pan;
        nodes.push(pan);
      }
      dest.connect(vGain);
      osc.start();
      nodes.push(osc, g);
    };

    defs.forEach((def) => {
      const vGain = ctx.createGain();
      vGain.gain.value = 0;
      vGain.connect(bus);
      nodes.push(vGain);

      if (cmp.mode === "tuning") {
        def.notes.forEach((m, i) => {
          addTone(vGain, def.ref * Math.pow(2, (m - 69) / 12), def.gains[i], 0);
        });
      } else {
        const c = params.carrier;
        const b = params.beat;
        const mid = c + b / 2;
        if (def.key === "beat") {
          addTone(vGain, c, 0.3, -1);
          addTone(vGain, c + b, 0.3, 1);
        } else if (def.key === "control") {
          addTone(vGain, mid, 0.3, -1);
          addTone(vGain, mid, 0.3, 1);
        } else {
          addTone(vGain, c, 0.25, 0);
          addTone(vGain, c + b, 0.25, 0);
        }
      }

      variants.push({ key: def.key, label: def.label, desc: def.desc, gain: vGain });
    });

    cmp.nodes = nodes;
    cmp.variants = variants;

    const letters = cmp.mode === "tuning" ? ["A", "B"] : ["A", "B", "C"];
    const order = [...variants];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    cmp.mapping = letters.map((letter, i) => ({ letter, variant: order[i] }));
    cmp.current = null;

    renderCompareOptions();
    resetCompareVote();
  }

  function renderCompareOptions() {
    cmpOptionsEl.innerHTML = cmp.mapping.map(({ letter }) =>
      `<button type="button" class="cmp-opt" data-letter="${letter}" aria-label="השמע אפשרות ${letter}">` +
        `<span class="cmp-letter">${letter}</span><span class="cmp-sub">לחצו להשמעה</span></button>`
    ).join("");
  }

  function resetCompareVote() {
    const letters = cmp.mapping.map((x) => x.letter);
    cmpVoteQEl.textContent = cmp.mode === "tuning"
      ? "איזו אפשרות נשמעה לך נעימה יותר?"
      : "איזו אפשרות הרגישה לך נעימה או מרגיעה יותר?";
    cmpVoteOptsEl.innerHTML =
      letters.map((l) => `<button type="button" class="cmp-vote-btn" data-vote="${l}">אפשרות ${l}</button>`).join("") +
      `<button type="button" class="cmp-vote-btn" data-vote="none">אין הבדל מורגש</button>`;
    cmpVoteEl.hidden = false;
    cmpRevealEl.hidden = true;
    cmpRevealEl.innerHTML = "";
    cmpStatusEl.textContent = "לא מתנגן";
  }

  function playCompare(letter) {
    if (!cmp.variants.length || !cmp.ctx) return;
    const entry = cmp.mapping.find((x) => x.letter === letter);
    if (!entry) return;

    const t = cmp.ctx.currentTime;
    cmp.variants.forEach((v) => {
      try {
        v.gain.gain.cancelScheduledValues(t);
        v.gain.gain.setTargetAtTime(v === entry.variant ? 1 : 0, t, 0.03);
      } catch (_) { /* noop */ }
    });

    cmp.current = letter;
    cmpOptionsEl.querySelectorAll(".cmp-opt").forEach((b) => {
      const on = b.dataset.letter === letter;
      b.classList.toggle("playing", on);
      const sub = b.querySelector(".cmp-sub");
      if (sub) sub.textContent = on ? "מתנגן…" : "לחצו להשמעה";
    });
    cmpStatusEl.textContent = `מתנגן: אפשרות ${letter}`;
  }

  function stopCompare() {
    if (cmp.ctx && cmp.variants.length) {
      const t = cmp.ctx.currentTime;
      cmp.variants.forEach((v) => {
        try {
          v.gain.gain.cancelScheduledValues(t);
          v.gain.gain.setTargetAtTime(0, t, 0.025);
        } catch (_) { /* noop */ }
      });
    }
    cmp.current = null;
    cmpOptionsEl.querySelectorAll(".cmp-opt").forEach((b) => {
      b.classList.remove("playing");
      const sub = b.querySelector(".cmp-sub");
      if (sub) sub.textContent = "לחצו להשמעה";
    });
    cmpStatusEl.textContent = "לא מתנגן";
  }

  function updateCompareIntro() {
    if (cmp.mode === "tuning") {
      cmpIntroEl.textContent = "שתי גרסאות של אותו צליל סינתטי (A3·C#4·E4·A4): האחת בכיול A4=440 והשנייה בכיול A4=432 — נמוכה ב-31.77 סנט, באותן עוצמות ובאותו טימבר. הסדר הוגרל. האזינו לכל אפשרות (בלי לדעת מה היא), הצביעו, ורק אז תיחשף ההתאמה.";
      cmpWarnEl.textContent = "השוואה זו על צליל אוסילטור סינתטי, לא על מוזיקה. במחקרים לא נמצא יתרון מובהק ל-432 על 440; זהו כלי לבדיקה עצמית, לא הוכחה מדעית.";
    } else {
      const { carrier, beat } = compareParams();
      const mid = (carrier + beat / 2).toFixed(1);
      cmpIntroEl.textContent = `שלוש אפשרויות נבנות מהערכים בבונה הביטים (נושא ${carrier}Hz, ביט ${beat}Hz): ביט בינאורלי (L ${carrier} / R ${(carrier + beat).toFixed(1)}Hz), ביקורת בלי ביט (${mid}Hz בשתי האוזניים), וביט מונאורלי (${carrier} + ${(carrier + beat).toFixed(1)}Hz במרכז). הסדר הוגרל. האזינו לכל אפשרות, הצביעו, ורק אז תיחשף ההתאמה.`;
      cmpWarnEl.textContent = "חובה אוזניות להשוואה הבינאורלית · לא בנהיגה · עוצמה נמוכה. בדיקה של אדם אחד אינה הוכחה מדעית; במחקרים ההשוואה נעשתה בקבוצות גדולות ומול מוזיקה שלמה.";
    }
  }

  function castCompareVote(vote) {
    cmpVoteOptsEl.querySelectorAll(".cmp-vote-btn").forEach((b) => {
      b.classList.toggle("chosen", b.dataset.vote === vote);
    });

    const rows = cmp.mapping.map(({ letter, variant }) =>
      `<div class="cmp-map">${letter} = ${variant.label} — ${variant.desc}</div>`
    ).join("");

    const votedText = vote === "none" ? "בחרת: אין הבדל מורגש." : `בחרת: אפשרות ${vote}.`;
    const extra = cmp.mode === "tuning"
      ? "ההשוואה כאן על צליל סינתטי באוסילטור, לא על מוזיקה. במחקרים 432 ו-440 הפחיתו חרדה באותה מידה, ולא נמצא יתרון מובהק לאף כיול; במבחן הוגן על מוזיקה שתי הגרסאות צריכות לעבור אותו אלגוריתם עיבוד ובאותה עוצמה (LUFS)."
      : "אם בחרת באפשרות שהיא הביט או המונאורלי — זו תצפית של אדם אחד, לא הוכחה. במחקרים ההשוואה החשובה היא מול אותה מוזיקה או צליל בדיוק בלי הביט, בקבוצות גדולות ובעיוורון; שם היתרון מעל מוזיקה היה קטן ולרוב לא מובהק. אין להשתמש בזה לאבחון.";

    cmpRevealEl.innerHTML = `<div>${votedText}</div>${rows}<div>${extra}</div>`;
    cmpRevealEl.hidden = false;
  }

  function openCompare(mode) {
    closeLibrary();
    if (audio.running) toggleTransport();
    cmp.mode = mode === "tuning" ? "tuning" : "binaural";
    cmpTabBtns.forEach((b) => b.classList.toggle("on", b.dataset.cmpMode === cmp.mode));
    updateCompareIntro();
    if (typeof compareDialog.showModal === "function") compareDialog.showModal();
    else compareDialog.setAttribute("open", "");
    buildCompareGraph();
  }

  function closeCompare() {
    stopCompare();
    disposeCompare();
    if (compareDialog.open && typeof compareDialog.close === "function") compareDialog.close();
    else compareDialog.removeAttribute("open");
  }

  /* ---------- screen light: flicker at base frequency × multiplier ---------- */

  const light = {
    running: false,
    raf: 0,
    startedAt: 0,
    rate: 10,
    base: 10,
    mult: 1,
    bright: 1,
    pseudoFs: false,
    hintTimer: 0
  };

  function syncLightBrightUI() {
    const v = clamp(parseFloat(lightBrightInput.value) || 100, 10, 100);
    light.bright = clamp(v / 100, 0.1, 1);
    if (lightBrightOutEl) lightBrightOutEl.textContent = `${Math.round(v)}%`;
    setFill(lightBrightInput, ((v - 10) / 90) * 100);
  }

  function mainFreqNow() {
    return state.layers.length ? freqOf(state.layers[0]) : 0;
  }

  /* Light base derived from the main frequency: itself when it is already in
     the 0.5–60Hz visual range, otherwise divided by powers of 2 until it fits
     (so the flicker stays an exact octave-related division of the chosen tone,
     e.g. 196Hz → 49Hz = ÷4, 440Hz → 55Hz = ÷8). */
  function lightBaseFromMain(mf) {
    if (!(mf > 0)) return { base: 10, div: 0, factor: 1 };
    if (mf <= 60.05) return { base: Math.min(60, Math.round(mf * 100) / 100), div: 0, factor: 1 };
    let b = mf;
    let k = 0;
    while (b > 60 && k < 12) {
      b /= 2;
      k++;
    }
    return { base: Math.round(b * 100) / 100, div: k, factor: Math.pow(2, k) };
  }

  function lightRelationText(rate, mf) {
    if (!(mf > 0) || !(rate > 0)) return "";
    const ratio = rate / mf;
    const mult = Math.round(ratio);
    if (mult >= 1 && mult <= 32 && Math.abs(ratio - mult) < 0.002 * Math.max(1, mult)) {
      return mult === 1 ? " · התדר הראשי" : ` · התדר הראשי × ${mult}`;
    }
    for (let k = 1; k <= 10; k++) {
      const r = ratio * Math.pow(2, k);
      if (Math.abs(r - 1) < 0.002) return ` · התדר הראשי ÷ ${Math.pow(2, k)}`;
    }
    return "";
  }

  function updateLightRateUI() {
    let base = parseFloat(lightBaseInput.value);
    if (!Number.isFinite(base)) base = 10;
    base = clamp(base, 0.5, 60);
    light.base = base;

    const allowed = (m) => base * m <= 60 + 1e-6;
    lightMultEl.querySelectorAll(".bin-chip").forEach((ch) => {
      ch.disabled = !allowed(parseFloat(ch.dataset.mult));
    });
    if (!allowed(light.mult)) light.mult = 1;
    lightMultEl.querySelectorAll(".bin-chip").forEach((ch) => {
      ch.classList.toggle("on", parseFloat(ch.dataset.mult) === light.mult);
    });

    light.rate = base * light.mult;
    const mf = mainFreqNow();
    const derived = lightBaseFromMain(mf);
    lightRateEl.textContent = `${base}Hz × ${light.mult} = ${Math.round(light.rate * 100) / 100}Hz` +
      lightRelationText(light.rate, mf) +
      (light.rate > 30 ? " · מעל ~30Hz תלוי ברענון המסך" : "");
    if (light.running) light.startedAt = performance.now();

    lightUseBeatBtn.textContent = `תדר הביט האחרון (${lastBeatHz}Hz)`;
    if (mf > 0) {
      lightUseMainBtn.disabled = false;
      if (derived.div === 0) {
        lightUseMainBtn.textContent = `תדר ראשי (${derived.base}Hz)`;
        lightHintEl.textContent = "";
      } else {
        lightUseMainBtn.textContent = `תדר ראשי (${derived.base}Hz = ÷${derived.factor})`;
        lightHintEl.textContent = `התדר הראשי ${mf.toFixed(1)}Hz מעל טווח ההבהוב (0.5–60Hz) — הומר אוטומטית לחלוקה שלו: ${derived.base}Hz (÷${derived.factor}). אפשר לבחור גם תדר בסיס אחר.`;
      }
    } else {
      lightUseMainBtn.disabled = true;
      lightUseMainBtn.textContent = "תדר ראשי";
      lightHintEl.textContent = "";
    }
  }

  function nativeFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function isLightFullscreen() {
    const el = nativeFullscreenElement();
    return !!el && (el === lightDialog || el === document.documentElement);
  }

  function isStandaloneApp() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true;
  }

  function isIosDevice() {
    const ua = navigator.userAgent || "";
    return /iphone|ipad|ipod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function enablePseudoFullscreen() {
    light.pseudoFs = true;
    lightDialog.classList.add("is-pseudo-fs");
    updateLightFullscreenBtn();
    if (isIosDevice() && !isStandaloneApp()) {
      showToast("מסך מלא בדפדפן אינו זמין באייפון — הוסיפו את האפליקציה למסך הבית לתצוגה מלאה.");
    } else {
      showToast("מצב מסך מלא הופעל.");
    }
  }

  function disablePseudoFullscreen() {
    light.pseudoFs = false;
    lightDialog.classList.remove("is-pseudo-fs");
  }

  function enterLightFullscreen() {
    if (isLightFullscreen() || light.pseudoFs) return;
    const targets = [lightDialog, document.documentElement];
    let i = 0;
    const next = () => {
      if (i >= targets.length) {
        enablePseudoFullscreen();
        return;
      }
      const el = targets[i++];
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (typeof req !== "function") {
        next();
        return;
      }
      try {
        const p = req.call(el);
        if (p && typeof p.then === "function") {
          p.catch(() => next());
        } else {
          /* legacy webkitRequestFullscreen: no promise */
          window.setTimeout(() => {
            if (!isLightFullscreen()) next();
          }, 300);
        }
      } catch (_) {
        next();
      }
    };
    next();
  }

  function exitLightFullscreen() {
    disablePseudoFullscreen();
    try {
      if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
        const p = document.exitFullscreen();
        if (p && typeof p.catch === "function") p.catch(() => {});
      } else if (document.webkitFullscreenElement && typeof document.webkitExitFullscreen === "function") {
        document.webkitExitFullscreen();
      }
    } catch (_) { /* noop */ }
    updateLightFullscreenBtn();
  }

  function isLightFsView() {
    return lightDialog.classList.contains("is-fs-view");
  }

  function hideLightTouchHint() {
    clearTimeout(light.hintTimer);
    light.hintTimer = 0;
    lightTouchHintEl.hidden = true;
  }

  function showLightTouchHint() {
    if (!isLightFsView() || !light.running || lightDialog.classList.contains("is-controls-open")) return;
    lightTouchHintEl.hidden = false;
    clearTimeout(light.hintTimer);
    light.hintTimer = setTimeout(() => { lightTouchHintEl.hidden = true; }, 4000);
  }

  function setLightControlsOpen(open) {
    lightDialog.classList.toggle("is-controls-open", open);
    if (open) hideLightTouchHint();
  }

  function updateLightFullscreenBtn() {
    const stick = isStandaloneApp() && isIosDevice();
    lightFullscreenBtn.hidden = stick; /* iPhone home-screen app is already full screen */
    const fs = isLightFullscreen() || light.pseudoFs;
    lightDialog.classList.toggle("is-fs-view", fs);
    if (!fs) {
      lightDialog.classList.remove("is-controls-open");
      hideLightTouchHint();
    } else if (!light.running) {
      setLightControlsOpen(true);
    } else if (!lightDialog.classList.contains("is-controls-open")) {
      showLightTouchHint();
    }
    lightFullscreenBtn.textContent = fs ? "יציאה ממסך מלא" : "מסך מלא";
    lightFullscreenBtn.setAttribute("aria-pressed", String(fs));
    lightFullscreenBtn.classList.toggle("on", fs);
  }

  function toggleLightFullscreen() {
    if (isLightFullscreen() || light.pseudoFs) exitLightFullscreen();
    else enterLightFullscreen();
  }

  function syncLightButtons() {
    lightRestartBtn.hidden = light.running;
    lightStopBtn.hidden = !light.running;
    lightDialog.classList.toggle("is-running", light.running);
  }

  function stopLightShowInternal() {
    light.running = false;
    cancelAnimationFrame(light.raf);
    light.raf = 0;
    lightFlashEl.style.opacity = "0";
    lightDialog.classList.remove("is-running");
    hideLightTouchHint();
  }

  function stopLightShow() {
    stopLightShowInternal();
    syncLightButtons();
    if (isLightFsView()) setLightControlsOpen(true);
  }

  function closeLightView() {
    stopLightShowInternal();
    lightDialog.hidden = true;
    document.body.classList.remove("light-open");
    document.documentElement.classList.remove("light-open");
    lightGateEl.hidden = false;
    lightControlsEl.hidden = true;
    exitLightFullscreen();
    updateLightFullscreenBtn();
    try { openLightBtn.focus({ preventScroll: true }); } catch (_) { /* noop */ }
  }

  function handleLightFullscreenChange() {
    updateLightFullscreenBtn();
  }

  function startLightShow() {
    if (!lightAckEl.checked && !lightGateEl.hidden) return;
    updateLightRateUI();
    syncLightBrightUI();
    light.running = true;
    light.startedAt = performance.now();
    cancelAnimationFrame(light.raf);
    lightFlashEl.style.opacity = "0";

    const loop = (now) => {
      if (!light.running) return;
      const period = 1000 / Math.max(0.5, light.rate);
      const phase = ((now - light.startedAt) % period) / period;
      /* 65% on / 35% off: still a clear flicker, but noticeably brighter than an even duty cycle */
      lightFlashEl.style.opacity = phase < 0.65 ? String(clamp(light.bright, 0.1, 1)) : "0";
      light.raf = requestAnimationFrame(loop);
    };

    light.raf = requestAnimationFrame(loop);
    syncLightButtons();
    if (isLightFsView()) {
      setLightControlsOpen(false);
      showLightTouchHint();
    }
  }

  function openLight() {
    stopLightShowInternal();
    disablePseudoFullscreen();
    const derived = lightBaseFromMain(mainFreqNow());
    lightBaseInput.value = String(derived.base);
    light.mult = 1;
    lightAckEl.checked = false;
    lightStartBtn.disabled = true;
    lightGateEl.hidden = false;
    lightControlsEl.hidden = true;
    lightBrightInput.value = String(Math.round(light.bright * 100));
    syncLightBrightUI();
    updateLightRateUI();
    syncLightButtons();
    updateLightFullscreenBtn();
    lightDialog.hidden = false;
    document.body.classList.add("light-open");
    document.documentElement.classList.add("light-open");
    try { lightDialog.focus({ preventScroll: true }); } catch (_) { /* noop */ }
  }

  function beginLight() {
    if (!lightAckEl.checked) return;
    lightGateEl.hidden = true;
    lightControlsEl.hidden = false;
    startLightShow();
  }

  /* ---------- session timer (10 / 20 / 30 min, gentle fade-out) ---------- */

  let timerMinutes = 20;
  const sessionTimer = { running: false, endAt: 0, interval: 0 };

  function formatTimer(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function paintTimer() {
    timerChoicesEl.hidden = sessionTimer.running;
    timerStartBtn.hidden = sessionTimer.running;
    timerCountEl.hidden = !sessionTimer.running;
    timerCancelBtn.hidden = !sessionTimer.running;
    if (sessionTimer.running) {
      timerCountEl.textContent = formatTimer(sessionTimer.endAt - performance.now());
    }
  }

  function stopSessionTimerUI() {
    sessionTimer.running = false;
    clearInterval(sessionTimer.interval);
    sessionTimer.interval = 0;
    paintTimer();
  }

  function finishSessionTimer() {
    stopSessionTimerUI();
    stopLightShow();

    if (audio.ctx && audio.running) {
      const token = ++fadeToken;
      const ctx = audio.ctx;
      audio.masterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.9);
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(() => {
        if (token !== fadeToken) return;
        if (audio.running) {
          audio.running = false;
          audio.masterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
          paintTransport();
        }
      }, 3200);
      showToast("הטיימר הסתיים — השמע מופעם בהדרגה. הסשן נשמר אוטומטית.");
    } else {
      showToast("הטיימר הסתיים.");
    }
  }

  function tickSessionTimer() {
    if (!sessionTimer.running) return;
    const left = sessionTimer.endAt - performance.now();
    if (left <= 0) {
      finishSessionTimer();
      return;
    }
    timerCountEl.textContent = formatTimer(left);
  }

  function startSessionTimer() {
    sessionTimer.running = true;
    sessionTimer.endAt = performance.now() + timerMinutes * 60000;
    clearInterval(sessionTimer.interval);
    sessionTimer.interval = setInterval(tickSessionTimer, 250);
    paintTimer();
    if (!audio.running) toggleTransport();
    showToast(`הטיימר הופעל ל-${timerMinutes} דקות — השמע ידעך בהדרגה בסוף.`);
  }

  function cancelSessionTimer() {
    if (!sessionTimer.running) return;
    stopSessionTimerUI();
    showToast("הטיימר בוטל.");
  }

  /* ------------------------------------------------------------------ *
   *  Transport paint
   * ------------------------------------------------------------------ */

  function paintTransport() {
    playBtn.classList.toggle("playing", audio.running);
    playBtn.setAttribute("aria-pressed", String(audio.running));
    playBtn.setAttribute("aria-label", audio.running ? "השהה שמע" : "הפעל שמע");
    playBtn.innerHTML = (audio.running ? ICON_PAUSE : ICON_PLAY) +
      `<span>${audio.running ? "השהה" : "הפעל שמע"}</span>`;

    liveEl.classList.toggle("on", audio.running);
    liveTextEl.textContent = audio.running ? "חי" : "מושהה";
  }

  /* ------------------------------------------------------------------ *
   *  Persistence
   * ------------------------------------------------------------------ */

  function payload() {
    return {
      ref: state.ref,
      master: state.master,
      scopeHeight: state.scopeHeight,
      micScale: state.micScale,
      layers: state.layers.map(({ note, cents, wave, gain, pan, muted, solo, color, scale, gate }) =>
        ({ note, cents, wave, gain, pan, muted, solo, color, scale, gate })
      )
    };
  }

  function persistNow() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload()));
    } catch (_) { /* storage may be unavailable */ }
  }

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistNow, 250);
  }

  function parseState(data) {
    if (!data || !Array.isArray(data.layers) || !data.layers.length) return null;

    const layers = [];

    for (const item of data.layers.slice(0, MAX_LAYERS)) {
      if (!item || typeof item !== "object") continue;

      const note = Number(item.note);
      if (!Number.isFinite(note)) continue;

      const wave = WAVES.some((w) => w[0] === item.wave) ? item.wave : "sine";
      const color = /^#[0-9a-f]{6}$/i.test(String(item.color))
        ? item.color
        : PALETTE[layers.length % PALETTE.length];
      const scale = Number.isFinite(+item.scale)
        ? clamp(Math.round(+item.scale * 1000) / 1000, SCALE_MIN, 1)
        : 1;

      layers.push({
        id: uid(),
        note: clamp(Math.round(note), 0, 140),
        cents: clamp(Number(item.cents) || 0, -50, 50),
        wave,
        gain: Number.isFinite(+item.gain) ? clamp(+item.gain, 0, 1) : 0.3,
        pan: clamp(Number(item.pan) || 0, -1, 1),
        muted: Boolean(item.muted),
        solo: Boolean(item.solo),
        color,
        scale,
        gate: Number.isFinite(+item.gate) ? clamp(+item.gate, 0, 60) : 0
      });
    }

    if (!layers.length) return null;

    const validScope = data.scopeHeight != null && Number.isFinite(+data.scopeHeight);

    return {
      ref: REFS.includes(+data.ref) ? +data.ref : 440,
      master: Number.isFinite(+data.master) ? clamp(+data.master, 0, 1) : 0.55,
      scopeHeight: validScope ? clamp(Math.round(+data.scopeHeight), SCOPE_MIN, SCOPE_MAX) : null,
      micScale: Number.isFinite(+data.micScale)
        ? clamp(Math.round(+data.micScale * 1000) / 1000, SCALE_MIN, 1)
        : 1,
      layers
    };
  }

  function readStored(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      return parseState(JSON.parse(raw));
    } catch (_) {
      return null;
    }
  }

  const loadState = () => readStored(STORAGE_KEY);
  const loadSavedSession = () => readStored(SESSION_KEY);

  let saveFeedbackTimer = 0;

  function saveSession() {
    const data = payload();
    data.savedAt = Date.now();

    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(data));
    } catch (_) { /* storage may be unavailable */ }

    persistNow();

    saveSessionBtn.classList.add("saved");
    saveSessionBtn.querySelector("span").textContent = "הסשן נשמר ✓";
    clearTimeout(saveFeedbackTimer);
    saveFeedbackTimer = setTimeout(() => {
      saveSessionBtn.classList.remove("saved");
      saveSessionBtn.querySelector("span").textContent = "שמור סשן";
    }, 2200);

    paintSessionInfo();
  }

  function paintSessionInfo() {
    const saved = loadSavedSession();

    if (!saved) {
      sessionInfoEl.hidden = true;
      sessionInfoEl.textContent = "";
      return;
    }

    const main = saved.layers[0];
    const np = noteParts(main.note);
    const f = saved.ref * Math.pow(2, (main.note + main.cents / 100 - 69) / 12);

    sessionInfoEl.hidden = false;
    sessionInfoEl.textContent = `סשן שמור: ${np.name}${np.oct} · ${f.toFixed(1)} Hz`;
    sessionInfoEl.title = "הסשן השמור נטען אוטומטית בפתיחה הבאה של האפליקציה";
  }

  /* ------------------------------------------------------------------ *
   *  Microphone: capture, pitch detection and harmonic readout
   * ------------------------------------------------------------------ */

  function median(values) {
    const s = [...values].sort((a, b) => a - b);
    const mid = s.length >> 1;
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  /* YIN pitch estimator with cumulative mean normalized difference. */
  function yinDetect(x, sr, lagMin, lagMax, diff, cmndf) {
    const n = x.length;
    const w = n - lagMax;
    if (w < 16) return null;

    diff[0] = 0;
    for (let tau = 1; tau <= lagMax; tau++) {
      let sum = 0;
      for (let i = 0; i < w; i++) {
        const d = x[i] - x[i + tau];
        sum += d * d;
      }
      diff[tau] = sum;
    }

    let running = 0;
    cmndf[0] = 1;
    for (let tau = 1; tau <= lagMax; tau++) {
      running += diff[tau];
      cmndf[tau] = running > 0 ? (diff[tau] * tau) / running : 1;
    }

    const threshold = 0.15;
    let tauEst = -1;

    for (let tau = lagMin; tau <= lagMax; tau++) {
      if (cmndf[tau] < threshold) {
        while (tau + 1 <= lagMax && cmndf[tau + 1] < cmndf[tau]) tau++;
        tauEst = tau;
        break;
      }
    }

    if (tauEst < 0) {
      let best = lagMin;
      for (let tau = lagMin + 1; tau <= lagMax; tau++) {
        if (cmndf[tau] < cmndf[best]) best = tau;
      }
      if (cmndf[best] < 0.3) tauEst = best;
      else return null;
    }

    let betterTau = tauEst;
    if (tauEst > 1 && tauEst < lagMax) {
      const s0 = cmndf[tauEst - 1];
      const s1 = cmndf[tauEst];
      const s2 = cmndf[tauEst + 1];
      const denom = 2 * (s0 - 2 * s1 + s2);
      if (Math.abs(denom) > 1e-9) {
        const shift = (s0 - s2) / denom;
        if (Math.abs(shift) <= 1) betterTau = tauEst + shift;
      }
    }

    const f0 = sr / betterTau;
    if (!(f0 >= sr / lagMax && f0 <= sr / lagMin)) return null;
    return { f0, confidence: 1 - cmndf[tauEst] };
  }

  function micErrorText(err) {
    const name = err && err.name;
    if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") {
      return "אין הרשאת מיקרופון. אשרו את בקשת הדפדפן, ואם מופיעה גם הרשאת מערכת ההפעלה אשרו גם אותה (הגדרות מערכת → פרטיות → מיקרופון). אם חסמתם את האתר: סמל המנעול ליד הכתובת → מיקרופון → אפשר.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "לא נמצא מיקרופון מחובר.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "המיקרופון תפוס על ידי אפליקציה אחרת. סגרו אותה ונסו שוב.";
    }
    return "לא ניתן להפעיל את המיקרופון. נסו שוב.";
  }

  function releaseMicStream() {
    if (mic.source) {
      try { mic.source.disconnect(); } catch (_) { /* noop */ }
      mic.source = null;
    }
    if (mic.analyser) {
      try { mic.analyser.disconnect(); } catch (_) { /* noop */ }
      mic.analyser = null;
    }
    if (mic.stream) {
      try { mic.stream.getTracks().forEach((t) => t.stop()); } catch (_) { /* noop */ }
      mic.stream = null;
    }
  }

  let micAttempt = 0;

  async function startMic() {
    if (mic.busy || mic.listening) return;

    mic.error = "";
    mic.ctxStalled = false;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      mic.error = "זיהוי מיקרופון דורש פתיחה דרך localhost או HTTPS. הריצו שרת מקומי ופתחו את הכתובת בדפדפן.";
      paintMic();
      return;
    }

    const attempt = ++micAttempt;
    mic.busy = true;
    paintMic();

    /* Create/resume the audio graph inside the click gesture, but never wait
       on resume(): in some browsers it can stay pending, and the microphone
       request below must not depend on it. */
    let ctx;
    try {
      ctx = ensureAudio();
      if (ctx.state !== "running") {
        const p = ctx.resume();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
    } catch (_) {
      mic.busy = false;
      mic.error = "לא ניתן להפעיל את מנוע השמע בדפדפן הזה.";
      paintMic();
      return;
    }

    /* Ask for the microphone right away — no await before this call, so
       browsers that require a direct user gesture still show the prompt. */
    let stream;
    let timer = 0;

    try {
      const request = navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error("timeout"), { name: "TimeoutError" })), 20000);
      });
      stream = await Promise.race([request, timeout]);
    } catch (err) {
      clearTimeout(timer);
      if (attempt !== micAttempt) return; /* cancelled or superseded */
      micAttempt++; /* ignore a late grant from this timed-out request */

      mic.busy = false;
      mic.error = err && err.name === "TimeoutError"
        ? "לא התקבלה תשובה לבקשת המיקרופון. אשרו את ההרשאה בחלון הדפדפן (ואם מופיעה גם בקשת הרשאה של מערכת ההפעלה — אשרו גם אותה), ואז לחצו שוב על 'האזן לקול'."
        : micErrorText(err);
      paintMic();
      return;
    }

    clearTimeout(timer);

    if (attempt !== micAttempt) {
      /* The user cancelled while the permission prompt was open. */
      try { stream.getTracks().forEach((t) => t.stop()); } catch (_) { /* noop */ }
      return;
    }

    mic.stream = stream;

    try {
      if (ctx.state !== "running") {
        const p = ctx.resume();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0.7;
      analyser.minDecibels = -90;
      analyser.maxDecibels = -20;
      source.connect(analyser);

      mic.source = source;
      mic.analyser = analyser;
      mic.timeData = new Float32Array(analyser.fftSize);
      mic.specData = new Uint8Array(analyser.frequencyBinCount);

      const sr = ctx.sampleRate;
      const factor = Math.max(1, Math.round(sr / 16000));
      mic.factor = factor;
      mic.decSampleRate = sr / factor;
      mic.dec = new Float32Array(Math.floor(analyser.fftSize / factor));
      mic.lagMin = Math.max(2, Math.floor(mic.decSampleRate / 2000));
      mic.lagMax = Math.min(Math.floor(mic.decSampleRate / 55), Math.floor(mic.dec.length / 2));
      mic.yinDiff = new Float32Array(mic.lagMax + 1);
      mic.yinCmndf = new Float32Array(mic.lagMax + 1);

      mic.history = [];
      mic.f0 = 0;
      mic.shownF0 = 0;
      mic.autoUsed = false;
      mic.stableF0 = 0;
      mic.stableSince = 0;
      mic.notice = "";
      mic.noticeUntil = 0;
      mic.rms = 0;
      mic.lastValid = 0;
      mic.lastDetect = 0;
      mic.ctxStalled = false;
      mic.lastResumeTry = 0;
      mic.listening = true;
      mic.error = "";
    } catch (err) {
      mic.error = micErrorText(err);
      releaseMicStream();
    } finally {
      mic.busy = false;
      paintMic();
    }
  }

  function stopMic() {
    micAttempt++; /* invalidate a pending permission request, if any */
    mic.busy = false;
    mic.listening = false;
    mic.ctxStalled = false;
    releaseMicStream();
    mic.history = [];
    mic.f0 = 0;
    mic.shownF0 = 0;
    mic.autoUsed = false;
    mic.stableF0 = 0;
    mic.stableSince = 0;
    mic.notice = "";
    mic.noticeUntil = 0;
    mic.rms = 0;
    mic.lastValid = 0;
    mic.lastDetect = 0;
    paintMic();
  }

  function toggleMic() {
    /* While waiting for the permission prompt the button cancels the request. */
    if (mic.busy || mic.listening) stopMic();
    else startMic();
  }

  function runMicDetection(ts) {
    if (!mic.listening || !mic.analyser) return;
    if (ts - mic.lastDetect < 55) return;
    mic.lastDetect = ts;

    /* Some browsers can leave the audio graph suspended after a permission
       prompt. Retry gently and tell the user instead of silently waiting. */
    if (audio.ctx && audio.ctx.state !== "running") {
      if (ts - mic.lastResumeTry > 1200) {
        mic.lastResumeTry = ts;
        try {
          const p = audio.ctx.resume();
          if (p && typeof p.catch === "function") p.catch(() => {});
        } catch (_) { /* noop */ }
      }
      if (!mic.ctxStalled) {
        mic.ctxStalled = true;
        mic.history.length = 0;
        mic.f0 = 0;
        mic.rms = 0;
        mic.key = "";
        paintMicLive();
      }
      return;
    }
    if (mic.ctxStalled) mic.ctxStalled = false;

    const src = mic.timeData;
    mic.analyser.getFloatTimeDomainData(src);

    let sum = 0;
    for (let i = 0; i < src.length; i++) sum += src[i] * src[i];
    mic.rms = Math.sqrt(sum / src.length);

    let f0 = 0;

    if (mic.rms >= 0.006) {
      const factor = mic.factor;
      const dec = mic.dec;

      if (factor === 1) {
        dec.set(src.subarray(0, dec.length));
      } else {
        for (let i = 0; i < dec.length; i++) {
          const base = i * factor;
          let s = 0;
          for (let j = 0; j < factor; j++) s += src[base + j];
          dec[i] = s / factor;
        }
      }

      const res = yinDetect(dec, mic.decSampleRate, mic.lagMin, mic.lagMax, mic.yinDiff, mic.yinCmndf);
      if (res) f0 = res.f0;
    }

    if (f0 > 0) {
      const h = mic.history;
      if (h.length) {
        const med = median(h);
        const ratio = f0 / med;
        if (ratio > 1.8 || ratio < 0.55) h.length = 0; // jump to a new pitch quickly
      }
      h.push(f0);
      if (h.length > 5) h.shift();
      mic.f0 = median(h);
      mic.lastF0 = mic.f0;
      mic.lastValid = ts;

      /* First stable pitch of a listening session becomes the main frequency
         automatically. Later notes need an explicit "קבע כתדר ראשי", so a
         wobble (or speaker bleed) can never move the base behind your back. */
      if (!mic.autoUsed) {
        if (mic.stableF0 > 0 && Math.abs(mic.f0 / mic.stableF0 - 1) < 0.012) {
          if (ts - mic.stableSince >= 700) {
            applyMainFromMic(mic.f0, true);
          }
        } else {
          mic.stableF0 = mic.f0;
          mic.stableSince = ts;
        }
      }
    } else if (mic.lastValid && ts - mic.lastValid > 280) {
      mic.history.length = 0;
      mic.f0 = 0;
      mic.lastValid = 0;
      mic.stableF0 = 0;
      mic.stableSince = 0;
    }

    paintMicLive();
  }

  function paintMic() {
    const listening = mic.listening;
    const busy = mic.busy;

    micPanel.classList.toggle("on", listening);
    micPanel.classList.toggle("err", Boolean(mic.error));
    micPanel.classList.toggle("detecting", mic.f0 > 0);

    micBtn.disabled = false;
    micBtn.classList.toggle("on", listening);
    micBtn.classList.toggle("busy", busy);
    micBtn.setAttribute("aria-pressed", String(listening));

    const btnKey = busy ? "busy" : listening ? "on" : "off";
    if (mic.btnKey !== btnKey) {
      mic.btnKey = btnKey;
      micBtn.innerHTML = (busy || listening ? ICON_STOP : ICON_MIC) +
        `<span>${busy ? "בטל בקשה" : listening ? "הפסק האזנה" : "האזן לקול"}</span>`;
      micBtn.setAttribute("aria-label", busy ? "בטל בקשת הרשאת מיקרופון" : listening ? "הפסק האזנה למיקרופון" : "האזן לקול מהמיקרופון");
    }

    micMetaLive.hidden = !listening;
    micMetaDot.hidden = !listening;

    mic.key = "";
    paintMicLive();
  }

  function paintMicLive() {
    const level = clamp(Math.sqrt(Math.max(mic.rms, 0) / 0.12), 0, 1);
    micLevelFill.style.width = (level * 100).toFixed(0) + "%";

    let statusText, statusKind;
    if (mic.busy) { statusText = "ממתין לאישור…"; statusKind = "wait"; }
    else if (mic.error) { statusText = "שגיאה"; statusKind = "err"; }
    else if (!mic.listening) { statusText = "כבוי"; statusKind = "off"; }
    else if (mic.ctxStalled) { statusText = "השמע חסום"; statusKind = "wait"; }
    else if (mic.f0 > 0) { statusText = "מזהה תדר"; statusKind = "live"; }
    else { statusText = "ממתין לקול…"; statusKind = "wait"; }

    if (mic.statusKind !== statusKind || mic.statusText !== statusText) {
      mic.statusKind = statusKind;
      mic.statusText = statusText;
      micStatus.className = "mic-status" + (statusKind === "off" ? "" : " " + statusKind);
      micStatusText.textContent = statusText;
    }

    let hint, isError = false;
    if (mic.error) { hint = mic.error; isError = true; }
    else if (mic.busy) hint = "אשרו את בקשת ההרשאה של הדפדפן. אם מופיעה גם בקשת הרשאה של מערכת ההפעלה — אשרו גם אותה. אפשר לבטל את הבקשה וללחוץ שוב.";
    else if (mic.listening && mic.ctxStalled) hint = "מנוע השמע עדיין מושהה על ידי הדפדפן. לחצו על 'הפעל שמע' (אפשר להשתמש מיד) והזיהוי יתחיל.";
    else if (mic.listening && mic.notice && performance.now() < mic.noticeUntil) hint = mic.notice + " אפשר לקבוע תדר אחר עם הכפתור.";
    else if (mic.listening) hint = 'שירו צליל יציב: אחרי רגע הצליל שזוהה הופך אוטומטית לתדר הראשי (★), והמכפלות שלמטה נגזרות ממנו. אפשר גם לקבוע ידנית עם הכפתור. טיפ: באוזניות המיקרופון יקלוט בעיקר את הקול.';
    else hint = 'לחצו "האזן לקול" ושרו צליל יציב — התדר שזוהה יהפוך אוטומטית לתדר הראשי (★), והמכפלות ייגזרו ממנו. אפשר גם לקבוע ידנית. הקול לא מושמע ברמקולים.';

    if (mic.hintText !== hint) {
      mic.hintText = hint;
      micHint.textContent = hint;
      micHint.classList.toggle("error", isError);
    }

    const live = mic.f0 > 0;
    const lastF0 = live ? mic.f0 : mic.lastF0;
    const key = live
      ? `${mic.f0.toFixed(2)}|${state.ref}`
      : (lastF0 > 0 ? `last:${lastF0.toFixed(2)}|${state.ref}` : "none");
    if (mic.key === key) {
      scheduleFrameSync();
      return;
    }
    mic.key = key;

    if (live) {
      mic.shownF0 = mic.f0;
      const pf = pitchFromFreq(mic.f0);
      const np = noteParts(pf.note);
      const c = Math.round(pf.cents);
      const noteName = np.name + np.oct;

      micNote.textContent = noteName;
      micHe.textContent = np.he;
      micHz.textContent = mic.f0.toFixed(2);
      micCents.textContent = fmtCents(c);
      micCents.className = "cents " + (Math.abs(c) <= 2 ? "ok" : Math.abs(c) <= 15 ? "warn" : "off");

      micUseBtn.disabled = false;
      micUseLabel.textContent = micUseButtonText(mic.f0);
      micUseBtn.title = `קבע את ${noteName} (${mic.f0.toFixed(2)} Hz) כתדר הראשי של האוסילטור — המכפלות ייגזרו ממנו`;
    } else {
      micNote.textContent = "—";
      micHe.textContent = "";
      micHz.textContent = "—";
      micCents.textContent = "0¢";
      micCents.className = "cents";

      if (lastF0 > 0) {
        /* Keep the button ready with the last pitch that was sung, even after silence. */
        mic.shownF0 = lastF0;
        const pf = pitchFromFreq(lastF0);
        const np = noteParts(pf.note);
        const noteName = np.name + np.oct;
        micUseBtn.disabled = false;
        micUseLabel.textContent = micUseButtonText(lastF0);
        micUseBtn.title = `קבע את ${noteName} (${lastF0.toFixed(2)} Hz) כתדר הראשי של האוסילטור — המכפלות ייגזרו ממנו`;
      } else {
        mic.shownF0 = 0;
        micUseBtn.disabled = true;
        micUseLabel.textContent = "קבע כתדר ראשי";
        micUseBtn.title = "קבע את התדר שזוהה כתדר הראשי של האוסילטור";
      }
    }

    scheduleFrameSync();
  }

  function micUseButtonText(f) {
    const pf = pitchFromFreq(f);
    const np = noteParts(pf.note);
    const noteName = np.name + np.oct;
    const hz = f.toFixed(2).replace(/\.?0+$/, "");
    return `קבע ${noteName} · ${hz}Hz כתדר ראשי`;
  }

  function syncMicFrameHeight() {
    const s = clamp(state.micScale || 1, SCALE_MIN, 1);
    if (s >= 0.999) {
      micBody.style.height = "";
      return;
    }
    const h = micBodyIn.offsetHeight * s;
    if (h > 0) micBody.style.height = Math.round(h * 100) / 100 + "px";
  }

  function applyMicFrame() {
    const s = clamp(state.micScale || 1, SCALE_MIN, 1);
    if (mic.frameS === s) return;
    mic.frameS = s;

    const compact = s < 0.999;

    micPanel.classList.toggle("is-compact", compact);
    micCollapseBtn.setAttribute("aria-expanded", String(!compact));
    micCollapseBtn.title = compact ? "הגדל פאנל מיקרופון" : "כווץ פאנל מיקרופון";
    micCollapseBtn.setAttribute("aria-label", compact ? "הגדל פאנל מיקרופון" : "כווץ פאנל מיקרופון");
    micResize.setAttribute("aria-valuenow", String(Math.round(s * 100)));

    if (!compact) {
      micBodyIn.style.width = "";
      micBodyIn.style.transform = "";
      micBody.style.height = "";
    } else {
      micBodyIn.style.width = (100 / s).toFixed(4) + "%";
      micBodyIn.style.transform = `scale(${s})`;
      syncMicFrameHeight();
    }
  }

  function flashLayerCard(layer) {
    if (!layer) return;
    const p = parts.get(layer.id);
    if (!p) return;
    p.el.classList.remove("flash");
    void p.el.offsetWidth; /* restart the animation */
    p.el.classList.add("flash");
    setTimeout(() => p.el.classList.remove("flash"), 950);
  }

  function flashMainLayer() {
    flashLayerCard(state.layers[0]);
  }

  /* Scroll a layer's card below the sticky monitor and flash it. */
  function focusLayerCard(layer) {
    if (!layer) return;
    const p = parts.get(layer.id);
    if (!p) return;
    const topbarH = topbarEl.getBoundingClientRect().height || 0;
    const dockH = monitorDock.getBoundingClientRect().height || 0;
    const cardTop = p.el.getBoundingClientRect().top + window.scrollY;
    const target = Math.max(0, cardTop - topbarH - dockH - 10);
    try {
      window.scrollTo({ top: target, behavior: "smooth" });
    } catch (_) {
      window.scrollTo(0, target);
    }
    flashLayerCard(layer);
  }

  /* Retune the first layer (the main oscillator, ★) to a pitch from the microphone. */
  function applyMainFromMic(freq, auto) {
    if (!(freq > 0) || !state.layers.length) return;

    const main = state.layers[0];
    mic.autoUsed = true;

    if (auto) {
      const centsOff = Math.abs(1200 * Math.log2(freq / freqOf(main)));
      if (centsOff < 1) return; /* already the main frequency */
    }

    setFreq(main, freq);
    flashMainLayer();

    const np = noteParts(pitchFromFreq(freq).note);
    const name = np.name + np.oct;
    mic.notice = auto
      ? `התדר הראשי עודכן אוטומטית ל-${name}. המכפלות שלמטה נגזרות ממנו.`
      : `התדר הראשי עודכן ל-${name}. המכפלות שלמטה נגזרות ממנו.`;
    mic.noticeUntil = performance.now() + 3200;
  }

  /* "קבע כתדר ראשי": always applies the exact pitch that is shown on the button. */
  function useDetectedAsMain() {
    if (!state.layers.length) return;
    const f = mic.shownF0 > 0 ? mic.shownF0 : mic.f0;
    if (!(f > 0)) return;
    applyMainFromMic(f, false);
  }

  /* ------------------------------------------------------------------ *
   *  Monitor (spectrum + note markers)
   * ------------------------------------------------------------------ */

  const GRID_LABELS = [20, 100, 1000, 10000, 20000];
  const GRID_ALL = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];

  let W = 0;
  let H = 0;

  const xOf = (f) => Math.log10(clamp(f, MIN_F, MAX_F) / MIN_F) / 3 * W;

  function defaultScopeHeight() {
    return window.innerWidth <= 700 ? 96 : 132;
  }

  function currentScopeHeight() {
    const h = scope.getBoundingClientRect().height;
    return h || state.scopeHeight || defaultScopeHeight();
  }

  function applyScopeHeight(h, persist) {
    const height = clamp(Math.round(h), SCOPE_MIN, SCOPE_MAX);
    scope.style.height = height + "px";
    scopeResize.setAttribute("aria-valuenow", String(height));
    scopeSmaller.disabled = height <= SCOPE_MIN;
    scopeBigger.disabled = height >= SCOPE_MAX;

    if (persist) {
      state.scopeHeight = height;
      save();
    }
    return height;
  }

  function stepScopeHeight(delta) {
    applyScopeHeight(currentScopeHeight() + delta, true);
    resizeScope();
  }

  function updateDockState() {
    const top = topbarEl.getBoundingClientRect().height || 0;
    const stuck = monitorDock.getBoundingClientRect().top <= top + 0.5;
    monitorDock.classList.toggle("stuck", stuck);
  }

  let dockRaf = 0;
  function requestDockUpdate() {
    if (dockRaf) return;
    dockRaf = requestAnimationFrame(() => {
      dockRaf = 0;
      updateDockState();
    });
  }

  function updateTopbarHeight() {
    document.documentElement.style.setProperty(
      "--topbar-h",
      Math.round(topbarEl.getBoundingClientRect().height) + "px"
    );
    updateDockState();
  }

  function resizeScope() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = scope.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    scope.width = Math.round(W * dpr);
    scope.height = Math.round(H * dpr);
    sg.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function freqAtX(x) {
    if (!W) return MIN_F;
    return clamp(freqFromT(clamp(x / W, 0, 1) * 1000), MIN_F, MAX_F);
  }

  /* Shared layout for drawn layer markers and pointer hit-testing. */
  function computeScopeMarkers() {
    if (!W || !H) return [];
    const compact = H < 92;
    const items = state.layers
      .map((layer) => ({ layer, x: xOf(freqOf(layer)) }))
      .sort((a, b) => a.x - b.x);

    let lastLabelX = -9999;
    let row = 0;

    for (const item of items) {
      item.hasLabel = false;
      if (compact) continue;
      const layer = item.layer;
      const np = noteParts(layer.note);
      const cents = Math.round(layer.cents);
      const label = np.name + np.oct + (cents ? (cents > 0 ? "+" : "−") + Math.abs(cents) : "");
      const lx = clamp(item.x, 26, W - 26);
      if (lx - lastLabelX < 54) {
        row++;
        if (row >= 3) {
          row = 2;
          continue;
        }
      } else {
        row = 0;
      }
      lastLabelX = lx;
      const ly = 13 + row * 15;
      sg.font = '600 10px ui-monospace, "SF Mono", Menlo, monospace';
      const tw = sg.measureText(label).width;
      item.hasLabel = true;
      item.label = label;
      item.labelX = lx;
      item.labelY = ly;
      item.labelBox = { x: lx - tw / 2 - 5, y: ly - 7, w: tw + 10, h: 14 };
    }
    return items;
  }

  function findScopeMarker(px, py) {
    const markers = computeScopeMarkers();
    if (!markers.length) return null;

    /* Labels first (generous touch padding), top-most drawn last. */
    for (let i = markers.length - 1; i >= 0; i--) {
      const m = markers[i];
      if (!m.hasLabel) continue;
      const b = m.labelBox;
      if (px >= b.x - 7 && px <= b.x + b.w + 7 && py >= b.y - 6 && py <= b.y + b.h + 6) return m;
    }

    /* Dots at the baseline. */
    let best = null;
    let bestDist = 17;
    for (const m of markers) {
      const dist = Math.hypot(px - m.x, py - (H - 18));
      if (dist <= bestDist) {
        best = m;
        bestDist = dist;
      }
    }
    if (best) return best;

    /* Or the vertical guide line of a layer. */
    bestDist = 9;
    for (const m of markers) {
      const dist = Math.abs(px - m.x);
      if (dist <= bestDist) {
        best = m;
        bestDist = dist;
      }
    }
    return best;
  }

  function showScopeTip(layer, f) {
    if (!layer || !W) return;
    const np = noteParts(pitchFromFreq(f).note);
    scopeTipEl.textContent = `${np.name}${np.oct} · ${f.toFixed(1)} Hz`;
    scopeTipEl.hidden = false;
    const mRect = monitorDock.querySelector(".monitor").getBoundingClientRect();
    const sRect = scope.getBoundingClientRect();
    const x = xOf(f);
    const left = clamp(sRect.left - mRect.left + x, 72, mRect.width - 72);
    const top = sRect.top - mRect.top + 6;
    scopeTipEl.style.left = left.toFixed(1) + "px";
    scopeTipEl.style.top = top.toFixed(1) + "px";
  }

  function hideScopeTip() {
    scopeTipEl.hidden = true;
  }

  let scopeMarkerDrag = null;

  let lastFrame = 0;

  function draw(ts) {
    requestAnimationFrame(draw);
    if (!W || !H) return;
    if (ts && ts - lastFrame < 30) return;
    lastFrame = ts || 0;

    const now = ts || performance.now();
    if (mic.listening) runMicDetection(now);

    const c = sg;
    c.clearRect(0, 0, W, H);
    const compact = H < 92;

    /* grid */
    c.lineWidth = 1;
    c.strokeStyle = "rgba(255, 255, 255, 0.055)";
    c.beginPath();
    for (const f of GRID_ALL) {
      const x = Math.round(xOf(f)) + 0.5;
      c.moveTo(x, 0);
      c.lineTo(x, H - 18);
    }
    c.stroke();

    c.fillStyle = "rgba(235, 232, 226, 0.3)";
    c.font = '10px ui-monospace, "SF Mono", Menlo, monospace';
    c.textBaseline = "middle";
    const labels = W < 520 ? [20, 100, 1000, 20000] : GRID_LABELS;
    for (const f of labels) {
      const x = xOf(f);
      c.textAlign = f === MIN_F ? "left" : f === MAX_F ? "right" : "center";
      const label = f >= 1000 ? f / 1000 + "k" : String(f);
      c.fillText(label, x + (f === MIN_F ? 2 : f === MAX_F ? -2 : 0), H - 8);
    }

    /* baseline */
    c.strokeStyle = "rgba(255, 255, 255, 0.09)";
    c.beginPath();
    c.moveTo(0, H - 17.5);
    c.lineTo(W, H - 17.5);
    c.stroke();

    /* spectra: layers (mint) and microphone (rose) */
    const drawSpectrum = (analyser, data, topColor, bottomColor, strokeColor) => {
      analyser.getByteFrequencyData(data);

      const nyquist = audio.ctx.sampleRate / 2;
      const bins = data.length;
      const path = new Path2D();
      path.moveTo(0, H - 18);

      for (let x = 0; x <= W; x += 2) {
        const f = MIN_F * Math.pow(1000, x / W);
        const pos = clamp(f / nyquist * bins, 0, bins - 1.001);
        const b0 = Math.floor(pos);
        const next = Math.min(b0 + 1, bins - 1);
        const v = data[b0] + (data[next] - data[b0]) * (pos - b0);
        const y = H - 18 - (v / 255) * (H - 34);
        path.lineTo(x, y);
      }

      path.lineTo(W, H - 18);
      path.closePath();

      const grad = c.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, topColor);
      grad.addColorStop(1, bottomColor);

      c.fillStyle = grad;
      c.fill(path);
      c.strokeStyle = strokeColor;
      c.lineWidth = 1.2;
      c.stroke(path);
    };

    if (audio.ctx) {
      if (audio.running && audio.analyser && audio.freqData) {
        drawSpectrum(audio.analyser, audio.freqData, "rgba(158, 227, 200, 0.46)", "rgba(158, 227, 200, 0.02)", "rgba(158, 227, 200, 0.55)");
      }
      if (mic.listening && mic.analyser && mic.specData) {
        drawSpectrum(mic.analyser, mic.specData, "rgba(255, 155, 176, 0.34)", "rgba(255, 155, 176, 0.015)", "rgba(255, 155, 176, 0.55)");
      }
    }

    /* microphone pitch + multiples (rose, labels sit just above the baseline) */
    if (mic.listening && mic.f0 > 0) {
      const baseY = H - 18;
      let lastHarmX = -9999;

      for (let k = 1; k <= 8; k++) {
        const f = mic.f0 * k;
        if (f > MAX_F) break;

        const x = xOf(f);
        const isFund = k === 1;

        c.strokeStyle = isFund ? "rgba(255, 155, 176, 0.7)" : "rgba(255, 155, 176, 0.26)";
        c.lineWidth = isFund ? 1.5 : 1;
        if (!isFund) c.setLineDash([2, 5]);
        c.beginPath();
        c.moveTo(x, isFund ? 0 : 4);
        c.lineTo(x, baseY);
        c.stroke();
        c.setLineDash([]);

        c.fillStyle = isFund ? "#ff9bb0" : "rgba(255, 155, 176, 0.7)";
        c.beginPath();
        c.arc(x, baseY, isFund ? 3.4 : 2, 0, Math.PI * 2);
        c.fill();

        if (compact && !isFund) continue;

        let label;
        if (isFund) {
          const pf = pitchFromFreq(mic.f0);
          const np = noteParts(pf.note);
          label = np.name + np.oct;
        } else {
          label = "×" + k;
        }

        c.font = isFund
          ? '700 10px ui-monospace, "SF Mono", Menlo, monospace'
          : '600 9.5px ui-monospace, "SF Mono", Menlo, monospace';
        const tw = c.measureText(label).width;
        const w = tw + (isFund ? 12 : 8);
        const lx = clamp(x, w / 2 + 2, W - w / 2 - 2);

        if (!isFund && lx - lastHarmX < 21) continue;
        lastHarmX = lx;

        const ly = compact ? 11 : H - 27;

        if (isFund) {
          c.fillStyle = "#ff9bb0";
          roundRect(c, lx - w / 2, ly - 6.5, w, 13, 4);
          c.fill();
          c.fillStyle = "#1d0b10";
        } else {
          c.fillStyle = "rgba(10, 13, 16, 0.86)";
          roundRect(c, lx - w / 2, ly - 6, w, 12, 4);
          c.fill();
          c.strokeStyle = "rgba(255, 155, 176, 0.35)";
          c.lineWidth = 1;
          roundRect(c, lx - w / 2, ly - 6, w, 12, 4);
          c.stroke();
          c.fillStyle = "rgba(255, 155, 176, 0.85)";
        }

        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(label, lx, ly + 0.5);
      }
    }

    /* layer markers */
    const markers = computeScopeMarkers();

    for (const item of markers) {
      const layer = item.layer;
      const x = item.x;
      const color = layer.color;
      const audible = isAudible(layer);
      const a = audible ? 1 : 0.42;
      const active = Boolean(scopeMarkerDrag && scopeMarkerDrag.layerId === layer.id);

      c.strokeStyle = hexToRgba(color, (active ? 0.68 : 0.32) * a);
      c.lineWidth = active ? 1.4 : 1;
      c.setLineDash([2, 4]);
      c.beginPath();
      c.moveTo(x, 6);
      c.lineTo(x, H - 18);
      c.stroke();
      c.setLineDash([]);

      c.fillStyle = hexToRgba(color, 0.26 * a);
      c.beginPath();
      c.arc(x, H - 18, 7, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = hexToRgba(color, a);
      c.beginPath();
      c.arc(x, H - 18, 3, 0, Math.PI * 2);
      c.fill();

      if (active) {
        c.strokeStyle = hexToRgba(color, 0.95);
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(x, H - 18, 10.5, 0, Math.PI * 2);
        c.stroke();
      }
    }

    for (const item of markers) {
      if (!item.hasLabel) continue; /* in the collapsed graph the chips above name the notes */
      const layer = item.layer;
      const color = layer.color;
      const audible = isAudible(layer);
      const a = audible ? 1 : 0.42;
      const active = Boolean(scopeMarkerDrag && scopeMarkerDrag.layerId === layer.id);
      const b = item.labelBox;

      c.fillStyle = active ? hexToRgba(color, 0.24) : "rgba(10, 13, 16, 0.84)";
      roundRect(c, b.x, b.y, b.w, b.h, 5);
      c.fill();
      c.strokeStyle = hexToRgba(color, (active ? 1 : 0.45) * a);
      c.lineWidth = active ? 1.4 : 1;
      roundRect(c, b.x, b.y, b.w, b.h, 5);
      c.stroke();

      c.fillStyle = hexToRgba(color, audible ? 1 : 0.55);
      c.font = '600 10px ui-monospace, "SF Mono", Menlo, monospace';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(item.label, item.labelX, item.labelY);
    }
  }

  /* ------------------------------------------------------------------ *
   *  Init
   * ------------------------------------------------------------------ */

  function setupPwa() {
    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (!manifestLink) return; /* single-file build: no manifest / service worker */

    const standalone =
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true;
    if (standalone) return;

    const isSecure = location.protocol === "https:" ||
      location.hostname === "localhost" || location.hostname === "127.0.0.1";
    if ("serviceWorker" in navigator && isSecure) {
      const register = () => {
        navigator.serviceWorker.register("./sw.js").catch(() => {});
      };
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register, { once: true });
    }

    let deferredPrompt = null;

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPrompt = e;
      installAppLabel.textContent = "התקנה למסך הבית";
      installAppBtn.hidden = false;
    });

    window.addEventListener("appinstalled", () => {
      deferredPrompt = null;
      installAppBtn.hidden = true;
      showToast("האפליקציה הותקנה על המסך הראשי.");
    });

    const ua = navigator.userAgent || "";
    const isIos = /iphone|ipad|ipod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isIos) {
      installAppLabel.textContent = "הוספה למסך הבית";
      installAppBtn.hidden = false;
    }

    installAppBtn.addEventListener("click", async () => {
      if (deferredPrompt) {
        const evt = deferredPrompt;
        deferredPrompt = null;
        installAppBtn.hidden = true;
        try {
          evt.prompt();
          await evt.userChoice;
        } catch (_) { /* noop */ }
      } else {
        showToast("להוספה למסך הבית: כפתור השיתוף בדפדפן ← \u201cהוסף למסך הבית\u201d");
      }
    });
  }

  function init() {
    setupPwa();
    if (lightBrowserHintEl && /SamsungBrowser/i.test(navigator.userAgent || "")) {
      lightBrowserHintEl.hidden = false;
    }
    /* An explicitly saved session (כפתור "שמור סשן") wins over the rolling autosave. */
    const saved = loadSavedSession() || loadState();

    if (saved) {
      state.ref = saved.ref;
      state.master = saved.master;
      state.scopeHeight = saved.scopeHeight;
      state.micScale = saved.micScale;
      state.layers = saved.layers;
    } else {
      state.ref = 440;
      state.master = 0.55;
      state.scopeHeight = null;
      state.micScale = 1;
      state.layers = defaultLayers();
    }

    refSel.value = String(state.ref);

    masterInput.value = String(Math.round(state.master * 100));
    masterOut.textContent = Math.round(state.master * 100) + "%";
    setFill(masterInput, state.master * 100);

    buildPresets();
    buildLibrary();
    setBinMode("binaural");
    paintTimer();
    render();
    paintTransport();
    paintMic();
    applyMicFrame();
    paintSessionInfo();

    updateTopbarHeight();
    applyScopeHeight(state.scopeHeight != null ? state.scopeHeight : defaultScopeHeight(), false);

    resizeScope();
    if ("ResizeObserver" in window) {
      new ResizeObserver(resizeScope).observe(scope);
      new ResizeObserver(updateTopbarHeight).observe(topbarEl);
    } else {
      window.addEventListener("resize", resizeScope);
    }

    requestAnimationFrame(draw);

    /* transport */
    playBtn.addEventListener("click", toggleTransport);

    document.addEventListener("keydown", (e) => {
      if (e.code !== "Space" || e.repeat) return;
      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || tag === "BUTTON") return;
      e.preventDefault();
      toggleTransport();
    });

    /* master */
    masterInput.addEventListener("input", () => {
      state.master = clamp(+masterInput.value / 100, 0, 1);
      masterOut.textContent = Math.round(state.master * 100) + "%";
      setFill(masterInput, state.master * 100);

      if (audio.ctx && audio.running) {
        audio.masterGain.gain.setTargetAtTime(masterTarget(), audio.ctx.currentTime, 0.03);
      }
      save();
    });

    /* reference pitch */
    refSel.addEventListener("change", () => {
      const value = +refSel.value;
      if (!REFS.includes(value)) return;

      state.ref = value;
      syncAllVoices();
      render();
    });

    addBtn.addEventListener("click", addLayer);
    window.addEventListener("beforeunload", persistNow);

    toggleAllBtn.addEventListener("click", () => {
      const anyFull = state.layers.some((l) => (l.scale || 1) >= 0.999);
      const target = anyFull ? COMPACT_SCALE : 1;

      state.layers.forEach((l) => {
        l.scale = target;
        applyLayerFrame(l);
      });

      updateCollapseAllBtn();
      save();
    });

    saveSessionBtn.addEventListener("click", saveSession);

    /* research library */
    openLibraryBtn.addEventListener("click", () => {
      if (typeof libraryDialog.showModal === "function") libraryDialog.showModal();
      else libraryDialog.setAttribute("open", "");
      libraryBody.scrollTop = 0;
    });

    libraryCloseBtn.addEventListener("click", closeLibrary);

    libraryDialog.addEventListener("click", (e) => {
      if (e.target === libraryDialog) {
        closeLibrary();
        return;
      }

      const sol = e.target.closest("[data-sol]");
      if (sol) {
        const hz = parseFloat(sol.dataset.sol);
        if (!Number.isFinite(hz)) return;
        loadLibraryLayers({
          ref: 440,
          layers: [{ hz, wave: "sine", gain: 0.3, pan: 0 }],
          toast: `נטען צליל ${hz} Hz · מרשימת \"סולפג'יו\" (ללא ביסוס מדעי)`
        });
        return;
      }

      const tune = e.target.closest("[data-tune]");
      if (tune) {
        const def = TUNING_LIB.find((t) => t.id === tune.dataset.tune);
        if (!def) return;
        loadLibraryLayers({
          ref: def.ref,
          layers: [{ hz: def.hz, wave: "sine", gain: def.id === "t40" ? 0.34 : 0.3, pan: 0 }],
          toast: `נטען: ${def.title}${def.id === "t40" ? " · צליל נמוך, התחילו בעוצמה נמוכה" : ""}`
        });
      }
    });

    binQuickEl.addEventListener("click", (e) => {
      const chip = e.target.closest(".bin-chip");
      if (!chip) return;
      binBeatInput.value = chip.dataset.beat;
      updateBinPreview();
    });

    binCarrierInput.addEventListener("input", updateBinPreview);
    binBeatInput.addEventListener("input", updateBinPreview);
    binApplyBtn.addEventListener("click", applyBinaural);

    binModeBtns.forEach((btn) => {
      btn.addEventListener("click", () => setBinMode(btn.dataset.binmode));
    });

    /* blind comparison */
    openCompareBtn.addEventListener("click", () => openCompare("binaural"));
    compareCloseBtn.addEventListener("click", closeCompare);

    compareDialog.addEventListener("close", () => {
      stopCompare();
      disposeCompare();
    });

    compareDialog.addEventListener("click", (e) => {
      if (e.target === compareDialog) closeCompare();
    });

    cmpTabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        cmp.mode = btn.dataset.cmpMode === "tuning" ? "tuning" : "binaural";
        cmpTabBtns.forEach((b) => b.classList.toggle("on", b === btn));
        updateCompareIntro();
        buildCompareGraph();
      });
    });

    cmpOptionsEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".cmp-opt");
      if (!btn) return;
      const letter = btn.dataset.letter;
      if (cmp.current === letter) stopCompare();
      else playCompare(letter);
    });

    cmpStopBtn.addEventListener("click", stopCompare);
    cmpShuffleBtn.addEventListener("click", () => {
      updateCompareIntro();
      buildCompareGraph();
    });

    cmpVoteOptsEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".cmp-vote-btn");
      if (!btn) return;
      castCompareVote(btn.dataset.vote);
    });

    /* screen light */
    openLightBtn.addEventListener("click", openLight);
    lightCloseBtn.addEventListener("click", closeLightView);

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (lightDialog.hidden) return;
      if (isLightFullscreen()) return; /* the browser exits fullscreen first */
      if (light.pseudoFs) {
        e.preventDefault();
        exitLightFullscreen();
        updateLightFullscreenBtn();
        return;
      }
      e.preventDefault();
      closeLightView();
    });

    document.addEventListener("fullscreenchange", handleLightFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleLightFullscreenChange);

    lightAckEl.addEventListener("change", () => {
      lightStartBtn.disabled = !lightAckEl.checked;
    });

    lightStartBtn.addEventListener("click", beginLight);
    lightRestartBtn.addEventListener("click", startLightShow);
    lightStopBtn.addEventListener("click", stopLightShow);
    lightFullscreenBtn.addEventListener("click", toggleLightFullscreen);

    lightFlashEl.addEventListener("click", () => {
      if (!isLightFsView()) return;
      const open = lightDialog.classList.contains("is-controls-open");
      if (open) {
        if (light.running) setLightControlsOpen(false);
      } else {
        setLightControlsOpen(true);
      }
    });

    lightBaseInput.addEventListener("input", updateLightRateUI);
    lightBaseInput.addEventListener("change", () => {
      updateLightRateUI();
      lightBaseInput.value = String(light.base);
    });

    lightMultEl.addEventListener("click", (e) => {
      const chip = e.target.closest(".bin-chip");
      if (!chip || chip.disabled) return;
      light.mult = parseFloat(chip.dataset.mult) || 1;
      updateLightRateUI();
    });

    lightBrightInput.addEventListener("input", syncLightBrightUI);

    lightUseBeatBtn.addEventListener("click", () => {
      lightBaseInput.value = String(clamp(lastBeatHz, 0.5, 60));
      updateLightRateUI();
    });

    lightUseMainBtn.addEventListener("click", () => {
      if (lightUseMainBtn.disabled) return;
      const derived = lightBaseFromMain(mainFreqNow());
      lightBaseInput.value = String(derived.base);
      updateLightRateUI();
    });

    /* session timer */
    timerChoicesEl.addEventListener("click", (e) => {
      const chip = e.target.closest(".timer-chip");
      if (!chip || sessionTimer.running) return;
      timerMinutes = clamp(parseInt(chip.dataset.min, 10) || 20, 1, 180);
      timerChoicesEl.querySelectorAll(".timer-chip").forEach((c) => c.classList.toggle("on", c === chip));
    });
    timerStartBtn.addEventListener("click", startSessionTimer);
    timerCancelBtn.addEventListener("click", cancelSessionTimer);

    /* microphone */
    micBtn.addEventListener("click", toggleMic);
    micUseBtn.addEventListener("click", useDetectedAsMain);

    micCollapseBtn.addEventListener("click", () => {
      state.micScale = (state.micScale || 1) >= 0.999 ? COMPACT_SCALE : 1;
      applyMicFrame();
      save();
    });

    /* Manual resize of the microphone panel: scales its content, nothing is hidden. */
    let micDrag = null;

    micResize.addEventListener("pointerdown", (e) => {
      if (e.button != null && e.button !== 0) return;
      micDrag = {
        startY: e.clientY,
        startH: Math.max(1, micBody.getBoundingClientRect().height),
        startS: state.micScale || 1
      };
      try { micResize.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
      micResize.classList.add("active");
      e.preventDefault();
    });

    micResize.addEventListener("pointermove", (e) => {
      if (!micDrag) return;
      const dy = e.clientY - micDrag.startY;
      state.micScale = clamp(micDrag.startS * (micDrag.startH + dy) / micDrag.startH, SCALE_MIN, 1);
      applyMicFrame();
    });

    const endMicDrag = () => {
      if (!micDrag) return;
      micDrag = null;
      micResize.classList.remove("active");
      applyMicFrame();
      save();
    };

    micResize.addEventListener("pointerup", endMicDrag);
    micResize.addEventListener("pointercancel", endMicDrag);
    micResize.addEventListener("lostpointercapture", endMicDrag);

    micResize.addEventListener("dblclick", () => {
      state.micScale = 1;
      applyMicFrame();
      save();
    });

    micResize.addEventListener("keydown", (e) => {
      let dir = 0;
      if (e.key === "ArrowUp") dir = 1;
      else if (e.key === "ArrowDown") dir = -1;
      if (!dir) return;
      e.preventDefault();
      state.micScale = clamp(Math.round(((state.micScale || 1) + dir * SCALE_STEP) * 100) / 100, SCALE_MIN, 1);
      applyMicFrame();
      save();
    });

    micHarm.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-freq]");
      if (!btn || btn.disabled) return;
      const f = parseFloat(btn.dataset.freq);
      if (!Number.isFinite(f)) return;
      btn.blur();
      addLayerAtFreq(f, true);
    });

    window.addEventListener("pagehide", () => {
      if (mic.listening || mic.busy) {
        mic.busy = false;
        stopMic();
      }
    });

    /* monitor: keep the graph in view, resize it with − / +, the handle or the keyboard */
    scopeSmaller.addEventListener("click", () => stepScopeHeight(-SCOPE_STEP));
    scopeBigger.addEventListener("click", () => stepScopeHeight(SCOPE_STEP));

    /* note chips in the monitor header jump to the matching layer card */
    summaryEl.addEventListener("click", (e) => {
      const chip = e.target.closest("button.chip[data-layer-id]");
      if (!chip) return;
      const layer = state.layers.find((l) => l.id === chip.dataset.layerId);
      if (layer) focusLayerCard(layer);
    });

    /* drag layer markers on the spectrum to retune them; tap a note badge to jump to the layer */
    const scopePoint = (e) => {
      const rect = scope.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (W / Math.max(1, rect.width)),
        y: (e.clientY - rect.top) * (H / Math.max(1, rect.height))
      };
    };

    scope.addEventListener("pointerdown", (e) => {
      if (e.button != null && e.button !== 0) return;
      const pt = scopePoint(e);
      const hit = findScopeMarker(pt.x, pt.y);
      if (!hit) return;
      scopeMarkerDrag = {
        pointerId: e.pointerId,
        layerId: hit.layer.id,
        offsetX: hit.x - pt.x,
        startX: pt.x,
        startY: pt.y,
        moved: false
      };
      try { scope.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
      scope.classList.add("dragging");
      e.preventDefault();
    });

    scope.addEventListener("pointermove", (e) => {
      const pt = scopePoint(e);
      if (!scopeMarkerDrag) {
        if (e.pointerType === "mouse") {
          scope.style.cursor = findScopeMarker(pt.x, pt.y) ? "grab" : "";
        }
        return;
      }
      if (e.pointerId !== scopeMarkerDrag.pointerId) return;
      if (!scopeMarkerDrag.moved) {
        if (Math.hypot(pt.x - scopeMarkerDrag.startX, pt.y - scopeMarkerDrag.startY) < 4) return;
        scopeMarkerDrag.moved = true;
      }
      const layer = state.layers.find((l) => l.id === scopeMarkerDrag.layerId);
      if (!layer) return;
      const nx = clamp(pt.x + scopeMarkerDrag.offsetX, 0, W);
      const f = freqAtX(nx);
      setFreq(layer, f);
      showScopeTip(layer, f);
      e.preventDefault();
    });

    const endMarkerDrag = (e) => {
      if (!scopeMarkerDrag) return;
      if (e && e.pointerId != null && e.pointerId !== scopeMarkerDrag.pointerId) return;
      const d = scopeMarkerDrag;
      scopeMarkerDrag = null;
      scope.classList.remove("dragging");
      scope.style.cursor = "";
      hideScopeTip();
      try {
        if (e && scope.hasPointerCapture(e.pointerId)) scope.releasePointerCapture(e.pointerId);
      } catch (_) { /* noop */ }
      if (!d.moved) {
        const layer = state.layers.find((l) => l.id === d.layerId);
        if (layer) focusLayerCard(layer);
      }
    };

    scope.addEventListener("pointerup", endMarkerDrag);
    scope.addEventListener("pointercancel", endMarkerDrag);
    scope.addEventListener("lostpointercapture", endMarkerDrag);
    scope.addEventListener("pointerleave", () => {
      if (!scopeMarkerDrag) scope.style.cursor = "";
    });

    let scopeDrag = null;

    scopeResize.addEventListener("pointerdown", (e) => {
      if (e.button != null && e.button !== 0) return;
      scopeDrag = { startY: e.clientY, startH: currentScopeHeight() };
      try { scopeResize.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
      scopeResize.classList.add("active");
      e.preventDefault();
    });

    scopeResize.addEventListener("pointermove", (e) => {
      if (!scopeDrag) return;
      applyScopeHeight(scopeDrag.startH + (e.clientY - scopeDrag.startY), false);
    });

    const endScopeDrag = () => {
      if (!scopeDrag) return;
      scopeDrag = null;
      scopeResize.classList.remove("active");
      state.scopeHeight = Math.round(currentScopeHeight());
      save();
    };

    scopeResize.addEventListener("pointerup", endScopeDrag);
    scopeResize.addEventListener("pointercancel", endScopeDrag);
    scopeResize.addEventListener("lostpointercapture", endScopeDrag);

    scopeResize.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" || e.key === "+" || e.key === "=") {
        e.preventDefault();
        stepScopeHeight(SCOPE_STEP);
      } else if (e.key === "ArrowDown" || e.key === "-" || e.key === "_") {
        e.preventDefault();
        stepScopeHeight(-SCOPE_STEP);
      }
    });

    scopeResize.addEventListener("dblclick", () => {
      applyScopeHeight(defaultScopeHeight(), true);
    });

    window.addEventListener("scroll", requestDockUpdate, { passive: true });
    window.addEventListener("resize", () => {
      updateTopbarHeight();
      if (state.scopeHeight == null) applyScopeHeight(defaultScopeHeight(), false);
      scheduleFrameSync();
    });
  }

  init();
})();
