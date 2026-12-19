import type { EquipmentPowerType } from '../../types/platform';

/**
 * SoundEngine v5 Pro — Síntesis de audio industrial reactivo 100% procedural con Web Audio API
 * (cero archivos externos).
 * Incluye motor continuo modulado por velocidad (eléctrico vs combustión), bomba hidráulica,
 * alarma de reversa, claxon, impacto metálico, acople de horquillas, arrastre metálico de
 * horquillas (fork scrape), alerta dual-pulso SIF, derrape de neumáticos en baja fricción
 * y esfuerzo/cavitación por falla oleohidráulica o sobrecarga.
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

  // Derrape de neumáticos en superficies de bajo μ (hielo/agua)
  private skidSource: AudioBufferSourceNode | null = null;
  private skidFilter: BiquadFilterNode | null = null;
  private skidGain: GainNode | null = null;

  // Esfuerzo / cavitación de bomba hidráulica en falla o sobrecarga
  private faultStrainOsc: OscillatorNode | null = null;
  private faultStrainLfo: OscillatorNode | null = null;
  private faultStrainGain: GainNode | null = null;

  // Buffer compartido de ruido blanco procedural
  private noiseBuffer: AudioBuffer | null = null;

  private lastReverseBeep = 0;
  private lastForkScrapeMs = 0;
  private lastSifAlertMs = 0;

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

  private getWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 1.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      channel[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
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
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.motorGain) {
      this.motorGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }
    if (this.hydroGain) {
      this.hydroGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
    if (this.skidGain) {
      this.skidGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
    if (this.faultStrainGain) {
      this.faultStrainGain.gain.setTargetAtTime(0.0001, now, 0.05);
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

  /** Fricción / chirrido sutil de neumáticos filtrada con alto Q durante derrape en piso húmedo o escarcha */
  updateTireSkid(slipRatio: number, paused: boolean): void {
    if (this.muted || !this.unlocked || !this.ctx || this.ctx.state !== 'running') return;

    if (!this.skidSource || !this.skidFilter || !this.skidGain) {
      const source = this.ctx.createBufferSource();
      source.buffer = this.getWhiteNoiseBuffer(this.ctx);
      source.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1050;
      filter.Q.value = 7.5;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.0001;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      source.start();

      this.skidSource = source;
      this.skidFilter = filter;
      this.skidGain = gain;
    }

    const now = this.ctx.currentTime;
    const clampedSlip = Math.max(0, Math.min(1.5, Number.isFinite(slipRatio) ? slipRatio : 0));

    if (paused || clampedSlip <= 0.08) {
      this.skidGain.gain.setTargetAtTime(0.0001, now, 0.05);
      return;
    }

    const targetFreq = 920 + clampedSlip * 620;
    const targetGain = Math.min(0.026, 0.004 + clampedSlip * 0.018);
    this.skidFilter.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.skidGain.gain.setTargetAtTime(targetGain, now, 0.05);
  }

  /** Quejido / pulsación modulada de presión hidráulica bajo caída de presión o sobrecarga */
  updateHydraulicFaultStrain(faultActive: boolean, paused: boolean): void {
    if (this.muted || !this.unlocked || !this.ctx || this.ctx.state !== 'running') return;

    if (!this.faultStrainOsc || !this.faultStrainLfo || !this.faultStrainGain) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 96;

      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 6.5;

      const lfoDepth = this.ctx.createGain();
      lfoDepth.gain.value = 16;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 310;
      filter.Q.value = 3.2;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.0001;

      lfo.connect(lfoDepth);
      lfoDepth.connect(osc.frequency);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      lfo.start();

      this.faultStrainOsc = osc;
      this.faultStrainLfo = lfo;
      this.faultStrainGain = gain;
    }

    const now = this.ctx.currentTime;
    this.faultStrainGain.gain.setTargetAtTime(
      faultActive && !paused ? 0.022 : 0.0001,
      now,
      0.06
    );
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

  /** Raspado metálico resonante cuando las horquillas arrastran contra el suelo o larguero de rack */
  playForkScrape(intensity = 1): void {
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowPerf - this.lastForkScrapeMs < 150) return;
    this.lastForkScrapeMs = nowPerf;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const clampedIntensity = Math.max(0.2, Math.min(1.6, intensity));
    const now = ctx.currentTime;

    // Capa 1: diente de sierra metálico filtrado en banda
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const oscGain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(410, now);
    osc.frequency.exponentialRampToValueAtTime(265, now + 0.18);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1420, now);
    bp.Q.setValueAtTime(5.2, now);

    oscGain.gain.setValueAtTime(0.045 * clampedIntensity, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

    osc.connect(bp);
    bp.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);

    // Capa 2: ráfaga corta de fricción rugosa filtrada
    const noise = ctx.createBufferSource();
    noise.buffer = this.getWhiteNoiseBuffer(ctx);
    const noiseFilter = ctx.createBiquadFilter();
    const noiseGain = ctx.createGain();

    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(1950, now);
    noiseFilter.Q.setValueAtTime(3.8, now);

    noiseGain.gain.setValueAtTime(0.032 * clampedIntensity, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.18);
  }

  /** Alarma preventiva SIF de doble pulso con limitador temporal */
  playSifPulseAlert(
    highSeverity = true,
    nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
  ): void {
    const minIntervalMs = highSeverity ? 520 : 920;
    if (nowMs - this.lastSifAlertMs < minIntervalMs) return;
    this.lastSifAlertMs = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const freqs = highSeverity ? [1320, 1580] : [880, 1040];
    const pulseVol = highSeverity ? 0.068 : 0.042;

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.095;

      osc.type = highSeverity ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(pulseVol, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.075);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.08);
    });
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
