import type { EquipmentPowerType } from '../../types/platform';

/**
 * SoundEngine v2 Elite — Síntesis de audio industrial reactivo 100% gratuita con Web Audio API.
 * Incluye motor continuo modulado por velocidad (eléctrico vs combustión), bomba hidráulica,
 * alarma de reversa, claxon, impacto metálico de colisión y acople mecánico de horquillas.
 */
class IndustrialSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;

  // Claxon
  private hornOsc: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;

  // Motor continuo
  private motorOsc: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;

  // Bomba hidráulica continua
  private hydroOsc: OscillatorNode | null = null;
  private hydroGain: GainNode | null = null;

  private lastReverseBeep = 0;

  /** Desbloquea el AudioContext en el primer evento de usuario sin warnings de navegador */
  unlock(): void {
    this.unlocked = true;
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && this.unlocked) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopHorn();
      this.stopContinuousLoops();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  stopContinuousLoops(): void {
    if (this.motorGain && this.ctx) {
      this.motorGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
    if (this.hydroGain && this.ctx) {
      this.hydroGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
    }
  }

  /** Modula zumbido eléctrico o ronroneo de motor térmico según velocidad real */
  updateMotor(speedMs: number, powerType: EquipmentPowerType, paused: boolean): void {
    if (this.muted || !this.unlocked || !this.ctx || this.ctx.state !== 'running') return;

    if (!this.motorOsc || !this.motorGain) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      gain.gain.value = 0.0001;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();

      this.motorOsc = osc;
      this.motorGain = gain;
    }

    const now = this.ctx.currentTime;
    const absSpeed = Math.abs(speedMs);

    if (paused) {
      this.motorGain.gain.setTargetAtTime(0.0001, now, 0.06);
      return;
    }

    if (powerType === 'electric') {
      this.motorOsc.type = 'triangle';
      const targetFreq = 115 + absSpeed * 78;
      const targetGain = absSpeed > 0.05 ? Math.min(0.032, 0.006 + absSpeed * 0.008) : 0.0001;
      this.motorOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
      this.motorGain.gain.setTargetAtTime(targetGain, now, 0.08);
    } else {
      this.motorOsc.type = 'sawtooth';
      const targetFreq = 52 + absSpeed * 26;
      const targetGain = Math.min(0.036, 0.01 + absSpeed * 0.007);
      this.motorOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
      this.motorGain.gain.setTargetAtTime(targetGain, now, 0.08);
    }
  }

  /** Sonido continuo de bomba oleohidráulica al elevar, inclinar o desplazar lateralmente */
  updateHydraulics(active: boolean, paused: boolean): void {
    if (this.muted || !this.unlocked || !this.ctx || this.ctx.state !== 'running') return;

    if (!this.hydroOsc || !this.hydroGain) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 210;
      filter.type = 'bandpass';
      filter.frequency.value = 480;
      gain.gain.value = 0.0001;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();

      this.hydroOsc = osc;
      this.hydroGain = gain;
    }

    const now = this.ctx.currentTime;
    this.hydroGain.gain.setTargetAtTime(active && !paused ? 0.028 : 0.0001, now, 0.05);
  }

  startHorn(): void {
    this.unlock();
    const ctx = this.ensureContext();
    if (!ctx || this.hornOsc) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, ctx.currentTime);

    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + 0.03);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();

    this.hornOsc = osc;
    this.hornGain = gain;
  }

  stopHorn(): void {
    if (this.hornOsc && this.hornGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.hornGain.gain.cancelScheduledValues(now);
      this.hornGain.gain.setValueAtTime(Math.max(0.001, this.hornGain.gain.value), now);
      this.hornGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
      const oscRef = this.hornOsc;
      setTimeout(() => {
        try {
          oscRef.stop();
          oscRef.disconnect();
        } catch {
          // ignore
        }
      }, 60);
    }
    this.hornOsc = null;
    this.hornGain = null;
  }

  playReverseBeep(nowMs: number): void {
    if (nowMs - this.lastReverseBeep < 680) return;
    this.lastReverseBeep = nowMs;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1180, ctx.currentTime);

    gain.gain.setValueAtTime(0.042, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  }

  playSeatbeltClick(fastened: boolean): void {
    this.unlock();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(fastened ? 620 : 410, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(fastened ? 980 : 240, ctx.currentTime + 0.09);

    gain.gain.setValueAtTime(0.085, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.11);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  }

  /** Golpe metálico grave al impactar rack, pared, bolardo o viga aérea */
  playImpact(intensity = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.22);

    const vol = Math.min(0.18, 0.09 * intensity);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  }

  /** Sonido mecánico firme al acoplar o depositar una tarima */
  playPalletLock(locked: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(locked ? 220 : 180, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(locked ? 330 : 110, ctx.currentTime + 0.12);

    gain.gain.setValueAtTime(0.075, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  }

  /** Acorde limpio de éxito al completar una misión */
  playSuccessChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.08;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.07, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  playOshaAlert(critical: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(critical ? 780 : 540, ctx.currentTime);
    osc.frequency.setValueAtTime(critical ? 520 : 440, ctx.currentTime + 0.12);

    gain.gain.setValueAtTime(0.085, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  }
}

export const soundEngine = new IndustrialSoundEngine();
