// Автономний процедурний звуковий рушій на Web Audio API зі стабільною гучністю та очищенням вузлів

const MUTE_STORAGE_KEY = 'astat_sound_muted_v1';

class TacticalSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isMuted: boolean = false;
  private lastClickAt: number = 0;

  constructor() {
    try {
      this.isMuted = localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      this.isMuted = false;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.isMuted || typeof window === 'undefined') return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;
      this.masterGain.connect(this.ctx.destination);
    }

    return this.ctx;
  }

  private withReadyContext(fn: (ctx: AudioContext, dest: AudioNode) => void) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const dest = this.masterGain;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (!this.isMuted) fn(ctx, dest);
        })
        .catch(() => {});
      return;
    }

    fn(ctx, dest);
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
    } catch {}

    if (!muted) {
      this.unlock();
      this.playClick();
    }
  }

  // 1. Стабільний чіткий тактичний клік без затухання при серії натискань
  public playClick() {
    const nowPerf = performance.now();
    if (nowPerf - this.lastClickAt < 35) return; // анти-брязкіт подвійних подій
    this.lastClickAt = nowPerf;

    this.withReadyContext((ctx, dest) => {
      const now = ctx.currentTime + 0.002;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(720, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.036);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.038);

      osc.connect(gain);
      gain.connect(dest);

      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };

      osc.start(now);
      osc.stop(now + 0.04);
    });
  }

  // 2. Короткий імпульс радара при виборі цілі на мапі
  public playRadarPing() {
    this.withReadyContext((ctx, dest) => {
      const now = ctx.currentTime + 0.002;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.09);

      gain.gain.setValueAtTime(0.09, now);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.16);

      osc.connect(gain);
      gain.connect(dest);

      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };

      osc.start(now);
      osc.stop(now + 0.17);
    });
  }

  // 3. Звук знайденого луту або виконаного протоколу
  public playLootSuccess() {
    this.withReadyContext((ctx, dest) => {
      const now = ctx.currentTime + 0.002;
      const notes = [523.25, 659.25, 783.99];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.065;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.12, start);
        gain.gain.linearRampToValueAtTime(0.0001, start + 0.18);

        osc.connect(gain);
        gain.connect(dest);

        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };

        osc.start(start);
        osc.stop(start + 0.19);
      });
    });
  }

  // 4. Сигнал при знаходженні лор-зачіпки або прибутті на секретні координати
  public playLoreDiscovery() {
    this.withReadyContext((ctx, dest) => {
      const now = ctx.currentTime + 0.002;
      const notes = [440, 554.37, 659.25, 880];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.09;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.13, start);
        gain.gain.linearRampToValueAtTime(0.0001, start + 0.34);

        osc.connect(gain);
        gain.connect(dest);

        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };

        osc.start(start);
        osc.stop(start + 0.35);
      });
    });
  }

  // 5. Тривожний сигнал (пастка, кровотеча, критичний стан)
  public playDangerAlert() {
    this.withReadyContext((ctx, dest) => {
      const now = ctx.currentTime + 0.002;
      [0, 0.14].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + offset;

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(210, start);
        osc.frequency.linearRampToValueAtTime(135, start + 0.11);

        gain.gain.setValueAtTime(0.11, start);
        gain.gain.linearRampToValueAtTime(0.0001, start + 0.12);

        osc.connect(gain);
        gain.connect(dest);

        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };

        osc.start(start);
        osc.stop(start + 0.13);
      });
    });
  }

  // 6. Короткий статичний шум рації
  public playRadioStatic() {
    this.withReadyContext((ctx, dest) => {
      const now = ctx.currentTime + 0.002;
      const bufferSize = Math.floor(ctx.sampleRate * 0.14);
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
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.14);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      noise.onended = () => {
        noise.disconnect();
        filter.disconnect();
        gain.disconnect();
      };

      noise.start(now);
      noise.stop(now + 0.14);
    });
  }
}

export const soundEngine = new TacticalSoundEngine();