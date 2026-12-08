// Автономний процедурний звуковий рушій на Web Audio API (без зовнішніх аудіофайлів)

const MUTE_STORAGE_KEY = 'astat_sound_muted_v1';

class TacticalSoundEngine {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private geigerTimer: ReturnType<typeof setInterval> | null = null;
  private currentRadIntensity: number = 0;

  constructor() {
    try {
      this.isMuted = localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      this.isMuted = false;
    }
  }

  private getContext(): AudioContext | null {
    if (this.isMuted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  public unlock() {
    this.getContext();
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
    } catch {}

    if (muted) {
      this.stopGeiger();
    } else {
      this.getContext();
      this.playClick();
      if (this.currentRadIntensity > 0.12) {
        this.startGeigerLoop();
      }
    }
  }

  // 1. Глухий тактичний клік інтерфейсу
  public playClick() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.035);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.04);
  }

  // 2. Короткий імпульс радара при виборі цілі на мапі
  public playRadarPing() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.09);

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.19);
  }

  // 3. Звук знайденого луту або виконаного протоколу
  public playLootSuccess() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.065;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.19);
    });
  }

  // 4. Містичний сигнал при знаходженні лор-зачіпки або розшифровці координат
  public playLoreDiscovery() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880]; // A4 -> C#5 -> E5 -> A5

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.09;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  // 5. Тривожний сигнал (пастка, кровотеча, критичний стан)
  public playDangerAlert() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [0, 0.14].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + offset;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, start);
      osc.frequency.linearRampToValueAtTime(135, start + 0.11);

      gain.gain.setValueAtTime(0.1, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.13);
    });
  }

  // 6. Короткий статичний шум рації при передачі/прийомі в ефірі
  public playRadioStatic() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.16);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.25;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.setValueAtTime(2.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(now);
    noise.stop(now + 0.16);
  }

  // 7. Теплий потріскуючий звук вогнища під час відпочинку в таборі
  public playCampfireRest() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const start = now + i * 0.11 + Math.random() * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(900 + Math.random() * 1400, start);

      gain.gain.setValueAtTime(0.04, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.025);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.03);
    }
  }

  // 8. Одиничне клацання лічильника Гейгера
  private playGeigerTick() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(1800 + Math.random() * 900, now);

    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.012);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.015);
  }

  // Керування фоновим тріском лічильника Гейгера (intensity: 0..1)
  public setRadiationLevel(intensity: number) {
    this.currentRadIntensity = Math.max(0, Math.min(1, intensity));

    if (this.currentRadIntensity <= 0.12 || this.isMuted) {
      this.stopGeiger();
      return;
    }

    if (!this.geigerTimer) {
      this.startGeigerLoop();
    }
  }

  private startGeigerLoop() {
    this.stopGeiger();
    this.geigerTimer = setInterval(() => {
      if (this.isMuted || this.currentRadIntensity <= 0.12) return;
      // Імовірність клацання пропорційна рівню радіації
      if (Math.random() < this.currentRadIntensity * 0.85) {
        this.playGeigerTick();
        // Подвійний імпульс при високому фоні
        if (this.currentRadIntensity > 0.45 && Math.random() < 0.4) {
          setTimeout(() => this.playGeigerTick(), 45);
        }
      }
    }, 280);
  }

  public stopGeiger() {
    if (this.geigerTimer) {
      clearInterval(this.geigerTimer);
      this.geigerTimer = null;
    }
  }
}

export const soundEngine = new TacticalSoundEngine();