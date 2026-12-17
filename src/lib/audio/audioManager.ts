const AUDIO_PREFS_KEY = "dumbzone:audio:v1";
const MAX_BGM_GAIN = 0.45;

export type BgmTrackId = "cozy-2000" | "off";

export interface AudioState {
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  bgmVolume: number;
  sfxVolume: number;
  bgmTrack: BgmTrackId;
}

const DEFAULT_AUDIO_STATE: AudioState = {
  bgmEnabled: true,
  sfxEnabled: true,
  bgmVolume: 0.4,
  sfxVolume: 0.8,
  bgmTrack: "cozy-2000",
};

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, Math.round(value * 100) / 100));
}

function readStoredPrefs(): AudioState {
  if (!isBrowser()) return DEFAULT_AUDIO_STATE;
  try {
    const raw = window.localStorage.getItem(AUDIO_PREFS_KEY);
    if (!raw) return DEFAULT_AUDIO_STATE;
    const parsed = JSON.parse(raw) as Partial<AudioState>;
    return {
      bgmEnabled:
        typeof parsed.bgmEnabled === "boolean"
          ? parsed.bgmEnabled
          : DEFAULT_AUDIO_STATE.bgmEnabled,
      sfxEnabled:
        typeof parsed.sfxEnabled === "boolean"
          ? parsed.sfxEnabled
          : DEFAULT_AUDIO_STATE.sfxEnabled,
      bgmVolume:
        typeof parsed.bgmVolume === "number"
          ? clamp01(parsed.bgmVolume)
          : DEFAULT_AUDIO_STATE.bgmVolume,
      sfxVolume:
        typeof parsed.sfxVolume === "number"
          ? clamp01(parsed.sfxVolume)
          : DEFAULT_AUDIO_STATE.sfxVolume,
      bgmTrack:
        parsed.bgmTrack === "cozy-2000" || parsed.bgmTrack === "off"
          ? parsed.bgmTrack
          : DEFAULT_AUDIO_STATE.bgmTrack,
    };
  } catch {
    return DEFAULT_AUDIO_STATE;
  }
}

class AudioManager {
  private state: AudioState | null = null;
  private listeners = new Set<() => void>();

  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmBufferCache = new Map<string, AudioBuffer | null>();
  private noiseBuffer: AudioBuffer | null = null;
  private loadingUrl: string | null = null;
  private currentBgmUrl: string | null = null;
  private poweredOff = false;
  private unlocked = false;
  private gestureAttached = false;
  private visibilityAttached = false;

  constructor() {
    if (isBrowser()) {
      this.attachGlobalListeners();
    }
  }

  private ensureState(): AudioState {
    if (this.state === null) {
      this.state = readStoredPrefs();
    }
    return this.state;
  }

  private getEffectiveBgmGain(state = this.ensureState()): number {
    if (this.poweredOff || !state.bgmEnabled || state.bgmTrack === "off") {
      return 0;
    }
    return clamp01(state.bgmVolume) * MAX_BGM_GAIN;
  }

  private canPlayBgm(state = this.ensureState()): boolean {
    return (
      !this.poweredOff &&
      state.bgmEnabled &&
      state.bgmTrack !== "off" &&
      state.bgmVolume > 0 &&
      Boolean(this.currentBgmUrl)
    );
  }

  getState = (): AudioState => {
    if (!isBrowser()) return DEFAULT_AUDIO_STATE;
    return this.ensureState();
  };

  getServerSnapshot = (): AudioState => DEFAULT_AUDIO_STATE;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private persistState(next: AudioState): void {
    this.state = next;
    if (this.bgmGain) {
      this.bgmGain.gain.value = this.getEffectiveBgmGain(next);
    }
    if (isBrowser()) {
      try {
        window.localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    }
    this.emit();
  }

  private attachGlobalListeners(): void {
    if (!this.gestureAttached) {
      this.gestureAttached = true;
      const unlockHandler = () => {
        void this.unlockAudioContext();
      };
      window.addEventListener("pointerdown", unlockHandler, { passive: true });
      window.addEventListener("keydown", unlockHandler, { passive: true });
    }

    if (!this.visibilityAttached && typeof document !== "undefined") {
      this.visibilityAttached = true;
      document.addEventListener("visibilitychange", () => {
        if (!this.ctx) return;
        if (document.hidden) {
          void this.ctx.suspend().catch(() => undefined);
        } else if (this.canPlayBgm()) {
          void this.ctx.resume().catch(() => undefined);
        }
      });
    }
  }

  private getOrCreateContext(): AudioContext | null {
    if (!isBrowser()) return null;
    if (this.ctx) return this.ctx;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      this.ctx = new AudioCtx();
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.getEffectiveBgmGain();
      this.bgmGain.connect(this.ctx.destination);
      return this.ctx;
    } catch {
      return null;
    }
  }

  async unlockAudioContext(): Promise<void> {
    const ctx = this.getOrCreateContext();
    if (!ctx) return;

    try {
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      if (!this.unlocked) {
        // Silent 1-sample buffer tick to satisfy iOS Safari audio unlock
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        this.unlocked = true;
      }
      if (this.canPlayBgm() && this.currentBgmUrl && !this.bgmSource) {
        void this.startBgmIfAvailable(this.currentBgmUrl);
      }
    } catch {
      // Ignore unlock failures
    }
  }

  setBgmUrl(url: string | null): void {
    if (this.currentBgmUrl === url) return;
    this.stopBgm();
    this.currentBgmUrl = url;
    if (url && this.canPlayBgm() && this.unlocked) {
      void this.startBgmIfAvailable(url);
    }
  }

  setBgmVolume(volume: number): void {
    const current = this.ensureState();
    const clamped = clamp01(volume);
    const next: AudioState = {
      ...current,
      bgmVolume: clamped,
      bgmEnabled: clamped > 0 ? true : current.bgmEnabled,
    };
    this.persistState(next);

    if (this.canPlayBgm(next) && this.currentBgmUrl && !this.bgmSource) {
      void this.unlockAudioContext().then(() => {
        if (this.currentBgmUrl && this.canPlayBgm()) {
          void this.startBgmIfAvailable(this.currentBgmUrl);
        }
      });
    } else if (!this.canPlayBgm(next)) {
      this.stopBgm();
    }
  }

  setSfxVolume(volume: number): void {
    const current = this.ensureState();
    const clamped = clamp01(volume);
    const next: AudioState = {
      ...current,
      sfxVolume: clamped,
      sfxEnabled: clamped > 0 ? true : current.sfxEnabled,
    };
    this.persistState(next);
  }

  setBgmTrack(track: BgmTrackId): void {
    const current = this.ensureState();
    const next: AudioState = {
      ...current,
      bgmTrack: track,
      bgmEnabled: track === "off" ? current.bgmEnabled : true,
    };
    this.persistState(next);

    if (track === "off") {
      this.stopBgm();
    } else if (this.canPlayBgm(next) && this.currentBgmUrl) {
      void this.unlockAudioContext().then(() => {
        if (this.currentBgmUrl && this.canPlayBgm()) {
          void this.startBgmIfAvailable(this.currentBgmUrl);
        }
      });
    }
  }

  setPoweredOff(poweredOff: boolean): void {
    this.poweredOff = poweredOff;
    if (poweredOff) {
      this.stopBgm();
    } else if (this.canPlayBgm() && this.currentBgmUrl) {
      void this.unlockAudioContext().then(() => {
        if (this.currentBgmUrl && this.canPlayBgm()) {
          void this.startBgmIfAvailable(this.currentBgmUrl);
        }
      });
    }
  }

  toggleBgm(): boolean {
    const current = this.ensureState();
    const nextBgm = !current.bgmEnabled;
    const next: AudioState = { ...current, bgmEnabled: nextBgm };
    this.persistState(next);

    if (this.canPlayBgm(next)) {
      void this.unlockAudioContext().then(() => {
        if (this.currentBgmUrl && this.canPlayBgm()) {
          void this.startBgmIfAvailable(this.currentBgmUrl);
        }
      });
    } else {
      this.stopBgm();
    }
    return nextBgm;
  }

  toggleSfx(): boolean {
    const current = this.ensureState();
    const nextSfx = !current.sfxEnabled;
    if (!nextSfx && current.sfxEnabled && current.sfxVolume > 0) {
      const scaled = 0.09 * current.sfxVolume;
      void this.unlockAudioContext().then(() => {
        this.playRawTone(640, 260, 0.055, "square", scaled, 0);
      });
    }
    this.persistState({ ...current, sfxEnabled: nextSfx });
    if (nextSfx) {
      void this.unlockAudioContext().then(() => {
        this.playClick();
      });
    }
    return nextSfx;
  }

  private stopBgm(): void {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
        this.bgmSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.bgmSource = null;
    }
  }

  private async startBgmIfAvailable(url: string): Promise<void> {
    if (!isBrowser() || !this.canPlayBgm()) return;
    if (typeof document !== "undefined" && document.hidden) return;

    const ctx = this.getOrCreateContext();
    if (!ctx || !this.bgmGain) return;

    if (this.bgmBufferCache.has(url)) {
      const cached = this.bgmBufferCache.get(url) ?? null;
      if (cached) {
        this.playLoopingBuffer(cached);
      }
      return;
    }

    if (this.loadingUrl === url) return;
    this.loadingUrl = url;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        this.bgmBufferCache.set(url, null);
        return;
      }
      const arrayBuffer = await response.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuffer);
      this.bgmBufferCache.set(url, decoded);
      if (
        this.currentBgmUrl === url &&
        this.canPlayBgm() &&
        !this.bgmSource
      ) {
        this.playLoopingBuffer(decoded);
      }
    } catch {
      // Fail silently if BGM mp3 is missing (404) or unplayable
      this.bgmBufferCache.set(url, null);
    } finally {
      if (this.loadingUrl === url) {
        this.loadingUrl = null;
      }
    }
  }

  private playLoopingBuffer(buffer: AudioBuffer): void {
    const ctx = this.ctx;
    const gain = this.bgmGain;
    if (!ctx || !gain) return;

    this.stopBgm();
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = this.getEffectiveBgmGain();
      source.connect(gain);
      source.start(0);
      this.bgmSource = source;
    } catch {
      this.bgmSource = null;
    }
  }

  private playRawTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    peakGain: number,
    delaySec: number
  ): void {
    if (peakGain <= 0.0005) return;
    const ctx = this.getOrCreateContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }

    try {
      const start = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, start);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, freqEnd),
          start + durationSec
        );
      }

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peakGain, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + durationSec + 0.01);
    } catch {
      // Ignore synth failure
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    basePeakGain = 0.14,
    delaySec = 0
  ): void {
    const state = this.ensureState();
    if (!state.sfxEnabled || state.sfxVolume <= 0) return;
    this.playRawTone(
      freqStart,
      freqEnd,
      durationSec,
      type,
      basePeakGain * state.sfxVolume,
      delaySec
    );
  }

  playClick(): void {
    this.playTone(640, 260, 0.055, "square", 0.09);
  }

  playPop(): void {
    this.playTone(360, 620, 0.075, "triangle", 0.14);
  }

  playUndo(): void {
    this.playTone(480, 230, 0.09, "square", 0.08);
  }

  playClear(): void {
    this.playTone(520, 140, 0.16, "sawtooth", 0.07);
  }

  playSave(): void {
    this.playTone(523.25, 523.25, 0.09, "square", 0.09, 0);
    this.playTone(659.25, 659.25, 0.09, "square", 0.09, 0.08);
    this.playTone(783.99, 783.99, 0.09, "square", 0.09, 0.16);
    this.playTone(1046.5, 1046.5, 0.22, "triangle", 0.13, 0.24);
  }

  playLocked(): void {
    this.playTone(190, 140, 0.08, "sawtooth", 0.09, 0);
    this.playTone(145, 105, 0.11, "sawtooth", 0.09, 0.085);
  }

  playPowerOff(): void {
    this.playTone(560, 90, 0.26, "sawtooth", 0.1, 0);
  }

  playPowerOn(): void {
    this.playTone(260, 320, 0.07, "square", 0.09, 0);
    this.playTone(520, 520, 0.07, "square", 0.09, 0.07);
    this.playTone(780, 780, 0.14, "triangle", 0.12, 0.14);
  }

  private getOrCreateNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.noiseBuffer) return this.noiseBuffer;
    try {
      const length = Math.floor(ctx.sampleRate * 0.4);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
      return buffer;
    } catch {
      return null;
    }
  }

  private playNoiseBurst(
    durationSec: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    basePeakGain: number,
    delaySec = 0
  ): void {
    const state = this.ensureState();
    if (!state.sfxEnabled || state.sfxVolume <= 0) return;
    const peakGain = basePeakGain * state.sfxVolume;
    if (peakGain <= 0.0005) return;

    const ctx = this.getOrCreateContext();
    if (!ctx) return;
    const buffer = this.getOrCreateNoiseBuffer(ctx);
    if (!buffer) return;

    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }

    try {
      const start = ctx.currentTime + delaySec;
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freqStart, start);
      if (freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(40, freqEnd),
          start + durationSec
        );
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peakGain, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      src.start(start);
      src.stop(start + durationSec + 0.015);
    } catch {
      // Ignore synth failure
    }
  }

  playThrow(): void {
    this.playNoiseBurst(0.11, "bandpass", 620, 1450, 0.14, 0);
  }

  playSwish(): void {
    this.playNoiseBurst(0.12, "highpass", 1800, 3200, 0.11, 0);
    this.playTone(659.25, 659.25, 0.09, "square", 0.09, 0.02);
    this.playTone(987.77, 987.77, 0.16, "triangle", 0.13, 0.1);
  }

  playBonk(): void {
    this.playTone(320, 210, 0.08, "triangle", 0.15, 0);
    this.playTone(540, 390, 0.07, "square", 0.07, 0);
  }

  playMiss(): void {
    this.playTone(150, 68, 0.11, "triangle", 0.13, 0);
    this.playNoiseBurst(0.07, "lowpass", 520, 200, 0.08, 0);
  }

  playUnfold(): void {
    this.playNoiseBurst(0.09, "highpass", 2200, 3600, 0.1, 0);
    this.playNoiseBurst(0.1, "bandpass", 1600, 2800, 0.09, 0.08);
    this.playTone(523.25, 523.25, 0.09, "square", 0.08, 0.12);
    this.playTone(659.25, 659.25, 0.09, "square", 0.08, 0.21);
    this.playTone(783.99, 783.99, 0.09, "square", 0.08, 0.3);
    this.playTone(1046.5, 1046.5, 0.24, "triangle", 0.13, 0.39);
  }

  playPaperPick(): void {
    this.playNoiseBurst(0.065, "highpass", 1700, 3200, 0.09, 0);
  }

  playStamp(): void {
    // Corkboard wall thump + crisp paper slap
    this.playTone(185, 62, 0.095, "triangle", 0.18, 0);
    this.playTone(125, 55, 0.08, "square", 0.07, 0);
    this.playNoiseBurst(0.055, "bandpass", 950, 520, 0.14, 0.005);
  }

  playStretch(): void {
    this.playTone(170, 260, 0.045, "triangle", 0.05, 0);
  }

  playSlap(): void {
    this.playNoiseBurst(0.065, "bandpass", 1300, 620, 0.18, 0);
    this.playTone(230, 95, 0.07, "square", 0.1, 0);
  }

  playReelIn(): void {
    this.playTone(392, 587, 0.085, "triangle", 0.12, 0);
    this.playTone(784, 988, 0.11, "square", 0.08, 0.075);
  }

  playSpill(): void {
    this.playNoiseBurst(0.18, "bandpass", 1100, 320, 0.16, 0);
    this.playTone(420, 190, 0.11, "sawtooth", 0.07, 0.02);
    this.playTone(280, 140, 0.1, "square", 0.06, 0.09);
  }

  playCatHiss(): void {
    this.playTone(760, 420, 0.09, "sawtooth", 0.09, 0);
    this.playNoiseBurst(0.14, "highpass", 2400, 4200, 0.14, 0.03);
  }

  playTicketPrint(): void {
    this.playNoiseBurst(0.055, "bandpass", 1400, 2200, 0.11, 0);
    this.playTone(523.25, 523.25, 0.08, "square", 0.08, 0.06);
    this.playTone(659.25, 659.25, 0.08, "square", 0.08, 0.14);
    this.playTone(783.99, 783.99, 0.08, "square", 0.08, 0.22);
    this.playTone(1046.5, 1046.5, 0.22, "triangle", 0.13, 0.3);
  }
}

export const audioManager = new AudioManager();
