"use client";

/**
 * Minimal, non-fatiguing Web Audio API foley engine for Samaroh.
 * Warm low-mid acoustic envelopes inspired by tactile desktop interfaces.
 * Zero external assets, zero dependencies.
 */

const MUTE_KEY = "aasan-sfx-muted";

let audioCtx: AudioContext | null = null;
let masterBus: GainNode | null = null;
let cachedMuted: boolean | null = null;
let lastPlayMs = 0;
let lastKind = "";
const muteListeners = new Set<() => void>();

function ensureGraph(): { ctx: AudioContext; out: AudioNode } | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();

    // Gentle warmth low-pass + soft master volume so sounds never fatigue the ear
    const warmth = audioCtx.createBiquadFilter();
    warmth.type = "lowpass";
    warmth.frequency.setValueAtTime(1900, audioCtx.currentTime);
    warmth.Q.setValueAtTime(0.5, audioCtx.currentTime);

    masterBus = audioCtx.createGain();
    masterBus.gain.setValueAtTime(0.84, audioCtx.currentTime);

    warmth.connect(masterBus);
    masterBus.connect(audioCtx.destination);
    return { ctx: audioCtx, out: warmth };
  }

  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }

  return masterBus ? { ctx: audioCtx, out: masterBus } : null;
}

function shouldSkip(kind: string, minGapMs = 30): boolean {
  const now = performance.now();
  // Prevent a generic button click from stacking on top of a panel open / save / slide sound
  if (kind === "click" && now - lastPlayMs < 80 && lastKind !== "click") {
    return true;
  }
  if (kind === lastKind && now - lastPlayMs < minGapMs) {
    return true;
  }
  lastPlayMs = now;
  lastKind = kind;
  return false;
}

export function subscribeSoundMuted(listener: () => void): () => void {
  muteListeners.add(listener);
  return () => {
    muteListeners.delete(listener);
  };
}

export function isSoundMuted(): boolean {
  if (cachedMuted !== null) return cachedMuted;
  if (typeof window === "undefined") return false;
  try {
    cachedMuted = window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    cachedMuted = false;
  }
  return cachedMuted;
}

export function setSoundMuted(muted: boolean): void {
  cachedMuted = muted;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  }
  for (const listener of muteListeners) {
    listener();
  }
}

function tone(params: {
  freqStart: number;
  freqEnd?: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
  delay?: number;
  cutoff?: number;
  pan?: number;
}) {
  if (isSoundMuted()) return;
  const graph = ensureGraph();
  if (!graph) return;
  const { ctx } = graph;

  const {
    freqStart,
    freqEnd = freqStart,
    duration,
    gain,
    type = "sine",
    delay = 0,
    cutoff = 1400,
    pan = 0,
  } = params;

  const now = ctx.currentTime + delay;

  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
  }

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(cutoff, now);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(gain, now + Math.min(0.005, duration * 0.2));
  env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(filter);
  filter.connect(env);

  if (typeof ctx.createStereoPanner === "function" && Math.abs(pan) > 0.01) {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    env.connect(panner);
    panner.connect(ctx.destination);
  } else {
    env.connect(ctx.destination);
  }

  osc.start(now);
  osc.stop(now + duration + 0.015);
}

/** Soft muted wood tap for standard/secondary buttons. */
export function playClick(): void {
  if (shouldSkip("click")) return;
  const j = 0.97 + Math.random() * 0.06;
  tone({
    freqStart: 240 * j,
    freqEnd: 125 * j,
    duration: 0.028,
    gain: 0.027,
    type: "sine",
    cutoff: 800,
  });
}

/** Warm tactile bump for primary CTA buttons. */
export function playPrimary(): void {
  if (shouldSkip("primary")) return;
  tone({
    freqStart: 310,
    freqEnd: 410,
    duration: 0.042,
    gain: 0.029,
    type: "sine",
    cutoff: 1100,
  });
}

/** Soft low muted thud for destructive / delete / clear actions. */
export function playDelete(): void {
  if (shouldSkip("delete")) return;
  tone({
    freqStart: 175,
    freqEnd: 92,
    duration: 0.06,
    gain: 0.031,
    type: "triangle",
    cutoff: 520,
  });
}

/** Gentle ceramic tick for toggles and switches. */
export function playToggle(on: boolean): void {
  if (shouldSkip("toggle")) return;
  tone({
    freqStart: on ? 320 : 400,
    freqEnd: on ? 460 : 270,
    duration: 0.036,
    gain: 0.025,
    type: "sine",
    cutoff: 1100,
  });
}

/** Distinct smooth glassy-whoosh + marimba glide for sliding pills & top tabs. */
export function playPillSlide(direction: -1 | 0 | 1 = 0): void {
  if (shouldSkip("slide", 30)) return;
  const pan = direction * 0.3;
  // Harmonic glide (distinctly brighter & smoother than wood-tap buttons)
  tone({
    freqStart: direction < 0 ? 620 : 460,
    freqEnd: direction < 0 ? 450 : 650,
    duration: 0.075,
    gain: 0.03,
    type: "triangle",
    cutoff: 1650,
    pan,
  });
  // Soft airy top shimmer at the landing point
  tone({
    freqStart: direction < 0 ? 900 : 1240,
    freqEnd: direction < 0 ? 780 : 1120,
    duration: 0.032,
    gain: 0.011,
    type: "sine",
    delay: 0.038,
    cutoff: 2000,
    pan,
  });
}

/** Single soft silky unfold for select & dropdown panels (no button click stacking). */
export function playPanelOpen(): void {
  if (shouldSkip("panel", 60)) return;
  tone({
    freqStart: 420,
    freqEnd: 480,
    duration: 0.06,
    gain: 0.021,
    type: "sine",
    cutoff: 1150,
  });
  tone({
    freqStart: 560,
    duration: 0.07,
    gain: 0.014,
    type: "sine",
    delay: 0.022,
    cutoff: 1200,
  });
}

/** Warm gentle two-note confirmation for cloud save & JSON export. */
export function playSave(): void {
  if (shouldSkip("save", 80)) return;
  tone({
    freqStart: 523.25,
    duration: 0.14,
    gain: 0.027,
    type: "sine",
    cutoff: 1400,
    pan: -0.1,
  });
  tone({
    freqStart: 783.99,
    duration: 0.18,
    gain: 0.022,
    type: "sine",
    delay: 0.06,
    cutoff: 1500,
    pan: 0.12,
  });
}

/** Muted double-pulse for errors or blocked actions. */
export function playError(): void {
  if (shouldSkip("error", 80)) return;
  tone({ freqStart: 190, freqEnd: 150, duration: 0.065, gain: 0.028, type: "triangle", cutoff: 500 });
  tone({
    freqStart: 165,
    freqEnd: 130,
    duration: 0.08,
    gain: 0.024,
    type: "triangle",
    delay: 0.07,
    cutoff: 460,
  });
}
