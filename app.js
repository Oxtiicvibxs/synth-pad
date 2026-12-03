(() => {
  const STEPS = 16;

  const TRACKS = [
    { id: "leadHi",  name: "Lead C5",  type: "synth", freq: 523.25, color: "#22d3ee" },
    { id: "leadMid", name: "Lead A4",  type: "synth", freq: 440.00, color: "#38bdf8" },
    { id: "leadLow", name: "Lead G4",  type: "synth", freq: 392.00, color: "#60a5fa" },
    { id: "bass",    name: "Sub Bass", type: "bass",  freq: 130.81, color: "#a78bfa" },
    { id: "hat",     name: "Hi-Hat",   type: "hat",   freq: 0,      color: "#fbbf24" },
    { id: "clap",    name: "Clap",     type: "clap",  freq: 0,      color: "#fb923c" },
    { id: "snare",   name: "Snare",    type: "snare", freq: 0,      color: "#fb7185" },
    { id: "kick",    name: "Kick",     type: "kick",  freq: 0,      color: "#34d399" }
  ];

  const PRESETS = {
    cyber: {
      bpm: 118,
      wave: "square",
      rows: [
        "1000001000100000",
        "0010000000001000",
        "0000100010000010",
        "1000100010010010",
        "1010101010101110",
        "0000100000001000",
        "0000100000001001",
        "1000001010000010"
      ]
    },
    boss: {
      bpm: 146,
      wave: "sawtooth",
      rows: [
        "1010001010100100",
        "0000100000001010",
        "0100010001000001",
        "1010101010101010",
        "1111111111111111",
        "0000100000001000",
        "0010001000100010",
        "1001001010010010"
      ]
    },
    chill: {
      bpm: 88,
      wave: "triangle",
      rows: [
        "0000001000000010",
        "1000000000100000",
        "0001000010000000",
        "1000000010000000",
        "1010101010101010",
        "0000000000001000",
        "0000100000001000",
        "1000000100100000"
      ]
    }
  };

  const state = {
    bpm: 118,
    wave: "square",
    isPlaying: false,
    currentStep: 0,
    timerId: null,
    pattern: TRACKS.map(() => new Array(STEPS).fill(false)),
    muted: TRACKS.map(() => false),
    isPointerDown: false,
    paintValue: true
  };

  let audioCtx = null;
  let analyser = null;
  let masterGain = null;
  let noiseBuffer = null;

  const btnPlay = document.getElementById("btn-play");
  const bpmSlider = document.getElementById("bpm-slider");
  const bpmValue = document.getElementById("bpm-value");
  const waveSelect = document.getElementById("wave-select");
  const presetSelect = document.getElementById("preset-select");
  const btnRandom = document.getElementById("btn-random");
  const btnClear = document.getElementById("btn-clear");
  const btnShare = document.getElementById("btn-share");
  const statusMsg = document.getElementById("status-msg");
  const stepNumbersEl = document.getElementById("step-numbers");
  const gridRowsEl = document.getElementById("grid-rows");
  const vizCanvas = document.getElementById("viz-canvas");
  const vizCtx = vizCanvas.getContext("2d");

  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextCtor();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.72;
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      masterGain.connect(analyser);
      analyser.connect(audioCtx.destination);

      const length = audioCtx.sampleRate * 0.5;
      noiseBuffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playKick(time) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(155, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.14);
    gain.gain.setValueAtTime(0.95, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(time);
    osc.stop(time + 0.19);
  }

  function playSnare(time) {
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 950;
    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(0.55, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(masterGain);
    noise.start(time);
    noise.stop(time + 0.15);

    const osc = audioCtx.createOscillator();
    const oGain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(195, time);
    osc.frequency.exponentialRampToValueAtTime(105, time + 0.08);
    oGain.gain.setValueAtTime(0.45, time);
    oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
    osc.connect(oGain);
    oGain.connect(masterGain);
    osc.start(time);
    osc.stop(time + 0.11);
  }

  function playHat(time) {
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 6500;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.28, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    noise.start(time);
    noise.stop(time + 0.06);
  }

  function playClap(time) {
    for (let burst = 0; burst < 3; burst++) {
      const start = time + burst * 0.012;
      const noise = audioCtx.createBufferSource();
      noise.buffer = noiseBuffer;
      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1400;
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.32, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      noise.start(start);
      noise.stop(start + 0.1);
    }
  }

  function playSynth(time, freq, isBass) {
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    osc.type = isBass ? "triangle" : state.wave;
    osc.frequency.setValueAtTime(freq, time);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(isBass ? 420 : 2400, time);
    filter.frequency.exponentialRampToValueAtTime(isBass ? 180 : 900, time + 0.16);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(isBass ? 0.52 : 0.24, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + (isBass ? 0.22 : 0.18));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  function triggerTrack(track, time) {
    if (track.type === "kick") playKick(time);
    else if (track.type === "snare") playSnare(time);
    else if (track.type === "hat") playHat(time);
    else if (track.type === "clap") playClap(time);
    else if (track.type === "bass") playSynth(time, track.freq, true);
    else playSynth(time, track.freq, false);
  }

  function buildGrid() {
    stepNumbersEl.innerHTML = "";
    for (let s = 0; s < STEPS; s++) {
      const num = document.createElement("div");
      num.className = "step-num" + (s % 4 === 0 ? " beat" : "");
      num.textContent = String(s + 1);
      num.dataset.step = String(s);
      stepNumbersEl.appendChild(num);
    }

    gridRowsEl.innerHTML = "";
    TRACKS.forEach((track, rIdx) => {
      const row = document.createElement("div");
      row.className = "track-row";
      row.style.setProperty("--track-color", track.color);
      row.dataset.row = String(rIdx);

      const info = document.createElement("div");
      info.className = "track-info";

      const label = document.createElement("span");
      label.className = "track-name";
      label.textContent = track.name;

      const muteBtn = document.createElement("button");
      muteBtn.className = "mute-btn";
      muteBtn.textContent = "M";
      muteBtn.title = `Mute ${track.name}`;
      muteBtn.addEventListener("click", () => {
        state.muted[rIdx] = !state.muted[rIdx];
        muteBtn.classList.toggle("muted", state.muted[rIdx]);
        row.classList.toggle("muted", state.muted[rIdx]);
      });

      info.appendChild(label);
      info.appendChild(muteBtn);

      const cells = document.createElement("div");
      cells.className = "cells";

      for (let s = 0; s < STEPS; s++) {
        const cell = document.createElement("button");
        cell.className = "cell" + (s % 4 === 0 ? " beat-start" : "");
        cell.dataset.row = String(rIdx);
        cell.dataset.step = String(s);
        cell.setAttribute("aria-label", `${track.name} step ${s + 1}`);

        cell.addEventListener("pointerdown", () => {
          ensureAudio();
          state.isPointerDown = true;
          state.paintValue = !state.pattern[rIdx][s];
          setCell(rIdx, s, state.paintValue);
          if (state.paintValue && !state.isPlaying) {
            triggerTrack(track, audioCtx.currentTime);
          }
        });

        cell.addEventListener("pointerenter", () => {
          if (state.isPointerDown) {
            setCell(rIdx, s, state.paintValue);
          }
        });

        cells.appendChild(cell);
      }

      row.appendChild(info);
      row.appendChild(cells);
      gridRowsEl.appendChild(row);
    });
  }

  function setCell(rIdx, step, val) {
    state.pattern[rIdx][step] = val;
    const cell = gridRowsEl.querySelector(`.cell[data-row="${rIdx}"][data-step="${step}"]`);
    if (cell) cell.classList.toggle("active", val);
  }

  function syncGridUI() {
    TRACKS.forEach((_, rIdx) => {
      for (let s = 0; s < STEPS; s++) {
        setCell(rIdx, s, state.pattern[rIdx][s]);
      }
    });
  }

  function highlightStep(step) {
    stepNumbersEl.querySelectorAll(".step-num").forEach((el, idx) => {
      el.classList.toggle("current", state.isPlaying && idx === step);
    });
    gridRowsEl.querySelectorAll(".cell.playhead").forEach((el) => {
      el.classList.remove("playhead");
    });
    if (state.isPlaying) {
      gridRowsEl.querySelectorAll(`.cell[data-step="${step}"]`).forEach((el) => {
        el.classList.add("playhead");
      });
    }
  }

  function stepTick() {
    const step = state.currentStep;
    const now = audioCtx.currentTime;
    TRACKS.forEach((track, rIdx) => {
      if (state.pattern[rIdx][step] && !state.muted[rIdx]) {
        triggerTrack(track, now);
      }
    });
    highlightStep(step);
    state.currentStep = (step + 1) % STEPS;
  }

  function startPlayback() {
    ensureAudio();
    stopPlayback(false);
    state.isPlaying = true;
    btnPlay.textContent = "Stop";
    btnPlay.classList.add("playing");
    statusMsg.textContent = `Playing at ${state.bpm} BPM (${state.wave})`;
    const stepMs = (60 / state.bpm / 4) * 1000;
    stepTick();
    state.timerId = setInterval(stepTick, stepMs);
  }

  function stopPlayback(resetStep = true) {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    state.isPlaying = false;
    if (resetStep) state.currentStep = 0;
    btnPlay.textContent = "Play";
    btnPlay.classList.remove("playing");
    highlightStep(-1);
    if (resetStep) statusMsg.textContent = "Stopped — Press Play or Spacebar";
  }

  function loadPreset(key) {
    const preset = PRESETS[key];
    if (!preset) return;
    state.bpm = preset.bpm;
    state.wave = preset.wave;
    bpmSlider.value = String(preset.bpm);
    bpmValue.textContent = String(preset.bpm);
    waveSelect.value = preset.wave;

    preset.rows.forEach((rowStr, rIdx) => {
      for (let s = 0; s < STEPS; s++) {
        state.pattern[rIdx][s] = rowStr[s] === "1";
      }
    });
    syncGridUI();
    if (state.isPlaying) startPlayback();
  }

  function randomizePattern() {
    TRACKS.forEach((track, rIdx) => {
      for (let s = 0; s < STEPS; s++) {
        let chance = 0.22;
        if (track.type === "kick") chance = s % 4 === 0 ? 0.85 : 0.16;
        else if (track.type === "snare") chance = s === 4 || s === 12 ? 0.92 : 0.1;
        else if (track.type === "hat") chance = s % 2 === 0 ? 0.78 : 0.3;
        else if (track.type === "clap") chance = s === 4 || s === 12 ? 0.55 : 0.08;
        else if (track.type === "bass") chance = s % 2 === 0 ? 0.5 : 0.15;
        state.pattern[rIdx][s] = Math.random() < chance;
      }
    });
    syncGridUI();
    statusMsg.textContent = "Generated fresh randomized groove";
  }

  function encodeHash() {
    const bits = state.pattern
      .map((row) => parseInt(row.map((v) => (v ? "1" : "0")).join(""), 2).toString(16).padStart(4, "0"))
      .join("");
    return `#${state.bpm}-${state.wave}-${bits}`;
  }

  function tryLoadFromHash() {
    const hash = window.location.hash.slice(1);
    if (!hash) return false;
    const parts = hash.split("-");
    if (parts.length !== 3) return false;
    const bpm = Number(parts[0]);
    const wave = parts[1];
    const hex = parts[2];
    if (Number.isNaN(bpm) || hex.length !== TRACKS.length * 4) return false;

    state.bpm = Math.max(70, Math.min(170, bpm));
    bpmSlider.value = String(state.bpm);
    bpmValue.textContent = String(state.bpm);
    if (["square", "sawtooth", "triangle", "sine"].includes(wave)) {
      state.wave = wave;
      waveSelect.value = wave;
    }

    for (let r = 0; r < TRACKS.length; r++) {
      const bin = parseInt(hex.slice(r * 4, r * 4 + 4), 16).toString(2).padStart(STEPS, "0");
      for (let s = 0; s < STEPS; s++) {
        state.pattern[r][s] = bin[s] === "1";
      }
    }
    syncGridUI();
    statusMsg.textContent = "Loaded shared beat from link";
    return true;
  }

  function drawVisualizer() {
    const w = vizCanvas.width;
    const h = vizCanvas.height;
    vizCtx.fillStyle = "#080c11";
    vizCtx.fillRect(0, 0, w, h);

    if (analyser && state.isPlaying) {
      const bins = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(bins);
      const barW = w / bins.length;

      for (let i = 0; i < bins.length; i++) {
        const val = bins[i] / 255;
        const barH = Math.max(4, val * (h - 14));
        const hue = 170 + (i / bins.length) * 110;
        vizCtx.fillStyle = `hsl(${hue}, 88%, 58%)`;
        vizCtx.fillRect(i * barW + 2, h - barH, barW - 4, barH);
      }
    } else {
      vizCtx.strokeStyle = "#1e293b";
      vizCtx.lineWidth = 2;
      vizCtx.beginPath();
      vizCtx.moveTo(0, h / 2);
      vizCtx.lineTo(w, h / 2);
      vizCtx.stroke();
    }
    requestAnimationFrame(drawVisualizer);
  }

  window.addEventListener("pointerup", () => {
    state.isPointerDown = false;
  });

  btnPlay.addEventListener("click", () => {
    if (state.isPlaying) stopPlayback();
    else startPlayback();
  });

  bpmSlider.addEventListener("input", (evt) => {
    state.bpm = Number(evt.target.value);
    bpmValue.textContent = String(state.bpm);
    if (state.isPlaying) startPlayback();
  });

  waveSelect.addEventListener("change", (evt) => {
    state.wave = evt.target.value;
    if (state.isPlaying) {
      statusMsg.textContent = `Playing at ${state.bpm} BPM (${state.wave})`;
    }
  });

  presetSelect.addEventListener("change", (evt) => loadPreset(evt.target.value));
  btnRandom.addEventListener("click", randomizePattern);

  btnClear.addEventListener("click", () => {
    state.pattern = TRACKS.map(() => new Array(STEPS).fill(false));
    syncGridUI();
    statusMsg.textContent = "Cleared all steps";
  });

  btnShare.addEventListener("click", async () => {
    const hash = encodeHash();
    window.history.replaceState(null, "", hash);
    const fullUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(fullUrl);
      statusMsg.textContent = "Shareable beat link copied to clipboard!";
    } catch {
      statusMsg.textContent = "Beat saved in URL bar — copy the link to share!";
    }
  });

  window.addEventListener("keydown", (evt) => {
    if (evt.target.tagName === "INPUT" || evt.target.tagName === "SELECT") return;
    if (evt.code === "Space") {
      evt.preventDefault();
      btnPlay.click();
    }
  });

  buildGrid();
  if (!tryLoadFromHash()) {
    loadPreset("cyber");
  }
  requestAnimationFrame(drawVisualizer);
})();
