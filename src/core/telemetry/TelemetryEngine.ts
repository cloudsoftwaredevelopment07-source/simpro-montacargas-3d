import type {
  DiagnosticKpiItem,
  FatalErrorCode,
  KpiSemaphoreStatus,
  LoadAssistState,
  OshaViolation,
  PillarScores,
  ReplayEventPin,
  ReplayEventPinType,
  SifRiskLevel,
  SpaghettiPoint,
  SurfaceType,
  TelemetryRawMetrics,
  TelemetrySessionRecord,
} from '../../types/platform';

export interface TelemetryStepSample {
  dt: number;
  tSec?: number;
  x?: number;
  y?: number;
  z?: number;
  position?: [number, number, number];
  yawRad?: number;
  speedMs?: number;
  speedKmh?: number;
  reversing?: boolean;
  braking?: boolean;
  forkHeightM?: number;
  mastTiltDeg?: number;
  sideShiftM?: number;
  hydraulicsActive?: boolean;
  hydraulicActive?: boolean;
  hasLoad?: boolean;
  loadWeightKg?: number;
  palletSlipM?: number;
  stabilityMarginPercent?: number;
  marginPercent?: number;
  zmpMarginM?: number;
  ltr?: number;
  longitudinalAccelMs2?: number;
  lateralAccelMs2?: number;
  sasEngaged?: boolean;
  curveAssistActive?: boolean;
  loadAssistState?: LoadAssistState;
  instantPowerKw?: number;
  powerKw?: number;
  energyDeltaWh?: number;
  cumulativeEnergyWh?: number;
  sifRiskLevel?: SifRiskLevel;
  minTtcSec?: number;
  ttcSec?: number;
  seatbeltFastened?: boolean;
  surfaceMu?: number;
  surfaceFrictionMu?: number;
  surfaceType?: SurfaceType;
  tireSlipRatio?: number;
  isLowMuSlipping?: boolean;
  wheelSlip?: boolean;
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export class TelemetryEngine {
  private activeMissionId = 'm2-rack-stowing';
  private durationSec = 0;

  private distanceForwardM = 0;
  private distanceReverseM = 0;
  private forwardMovingSec = 0;
  private reverseMovingSec = 0;
  private maxForwardSpeedKmh = 0;
  private maxReverseSpeedKmh = 0;

  private transitSampleSec = 0;
  private transitMastTiltAccum = 0;
  private transitForkHeightAccum = 0;

  private pickupCount = 0;
  private stowCount = 0;
  private pickupHorizErrorsCm: number[] = [];
  private pickupAngularErrorsDeg: number[] = [];
  private stowHorizErrorsCm: number[] = [];
  private stowAngularErrorsDeg: number[] = [];

  private impacts1GCount = 0;
  private impacts4GCount = 0;
  private impacts6GCount = 0;
  private peakImpactG = 0;

  private sifHighCount = 0;
  private sifMediumCount = 0;
  private sifLowCount = 0;
  private prevSifRiskLevel: SifRiskLevel = 'NONE';
  private minTtcSec = 99;

  private harshBrakingCount = 0;
  private harshCorneringCount = 0;
  private maxLateralG = 0;
  private maxLongitudinalG = 0;

  private minStabilityMarginPercent = 100;
  private minZmpMarginM = 0.55;
  private maxLtrAbs = 0;
  private maxPalletSlipM = 0;

  private energyWh = 0;
  private peakPowerKw = 0;
  private hydraulicActiveSec = 0;
  private idleSec = 0;

  private sasActivationCount = 0;
  private prevSasEngaged = false;
  private curveAssistInterventionSec = 0;

  private hornAtIntersectionCount = 0;
  private dockChockCompliance = true;

  private movingSec = 0;
  private movingWithSeatbeltSec = 0;
  private lastSeatbeltFastened = true;

  private lowMuSlipEvents = 0;
  private lowMuSlipCooldownSec = 0;

  private faultInjectedAtSec: number | null = null;
  private faultResponseSec: number | null = null;

  private proceduralErrorsCount = 0;
  private oshaViolationsCount = 0;
  private criticalViolationsCount = 0;
  private warningViolationsCount = 0;
  private seenViolationIds = new Set<string>();

  private hadFatalError = false;
  private fatalErrorCode: FatalErrorCode | null = null;
  private fatalErrorReason: string | null = null;

  private lastX = 0;
  private lastZ = 16.5;
  private prevForkHeightM: number | null = null;
  private prevMastTiltDeg: number | null = null;

  private spaghettiPath: SpaghettiPoint[] = [];
  private lastSpaghettiTSec = -999;
  private lastSpaghettiX = 0;
  private lastSpaghettiZ = 0;

  private internalEvents: ReplayEventPin[] = [];
  private eventSeq = 0;

  constructor() {
    this.reset();
  }

  reset(missionId?: string): void {
    if (missionId) {
      this.activeMissionId = missionId;
    }
    this.durationSec = 0;
    this.distanceForwardM = 0;
    this.distanceReverseM = 0;
    this.forwardMovingSec = 0;
    this.reverseMovingSec = 0;
    this.maxForwardSpeedKmh = 0;
    this.maxReverseSpeedKmh = 0;

    this.transitSampleSec = 0;
    this.transitMastTiltAccum = 0;
    this.transitForkHeightAccum = 0;

    this.pickupCount = 0;
    this.stowCount = 0;
    this.pickupHorizErrorsCm = [];
    this.pickupAngularErrorsDeg = [];
    this.stowHorizErrorsCm = [];
    this.stowAngularErrorsDeg = [];

    this.impacts1GCount = 0;
    this.impacts4GCount = 0;
    this.impacts6GCount = 0;
    this.peakImpactG = 0;

    this.sifHighCount = 0;
    this.sifMediumCount = 0;
    this.sifLowCount = 0;
    this.prevSifRiskLevel = 'NONE';
    this.minTtcSec = 99;

    this.harshBrakingCount = 0;
    this.harshCorneringCount = 0;
    this.maxLateralG = 0;
    this.maxLongitudinalG = 0;

    this.minStabilityMarginPercent = 100;
    this.minZmpMarginM = 0.55;
    this.maxLtrAbs = 0;
    this.maxPalletSlipM = 0;

    this.energyWh = 0;
    this.peakPowerKw = 0;
    this.hydraulicActiveSec = 0;
    this.idleSec = 0;

    this.sasActivationCount = 0;
    this.prevSasEngaged = false;
    this.curveAssistInterventionSec = 0;

    this.hornAtIntersectionCount = 0;
    this.dockChockCompliance = true;

    this.movingSec = 0;
    this.movingWithSeatbeltSec = 0;
    this.lastSeatbeltFastened = true;

    this.lowMuSlipEvents = 0;
    this.lowMuSlipCooldownSec = 0;

    this.faultInjectedAtSec = null;
    this.faultResponseSec = null;

    this.proceduralErrorsCount = 0;
    this.oshaViolationsCount = 0;
    this.criticalViolationsCount = 0;
    this.warningViolationsCount = 0;
    this.seenViolationIds.clear();

    this.hadFatalError = false;
    this.fatalErrorCode = null;
    this.fatalErrorReason = null;

    this.lastX = 0;
    this.lastZ = 16.5;
    this.prevForkHeightM = null;
    this.prevMastTiltDeg = null;

    this.spaghettiPath = [];
    this.lastSpaghettiTSec = -999;
    this.lastSpaghettiX = 0;
    this.lastSpaghettiZ = 0;

    this.internalEvents = [];
    this.eventSeq = 0;
  }

  getElapsedSec(): number {
    return this.durationSec;
  }

  hasFatalError(): boolean {
    return this.hadFatalError;
  }

  getFatalError(): { code: FatalErrorCode | null; reason: string | null } {
    return { code: this.fatalErrorCode, reason: this.fatalErrorReason };
  }

  private pushInternalPin(
    type: ReplayEventPinType,
    severity: ReplayEventPin['severity'],
    label: string,
    detail: string,
    x?: number,
    z?: number,
    tSec?: number
  ): void {
    this.eventSeq += 1;
    this.internalEvents.push({
      id: `telem-pin-${this.eventSeq}`,
      tSec: roundTo(tSec ?? this.durationSec, 2),
      x: roundTo(x ?? this.lastX, 2),
      z: roundTo(z ?? this.lastZ, 2),
      type,
      severity,
      label,
      detail,
    });
  }

  step(sample: TelemetryStepSample): void {
    const dt = Number.isFinite(sample.dt) ? Math.max(0, Math.min(sample.dt, 0.5)) : 0;
    if (dt <= 0) return;

    this.durationSec += dt;
    const tNow = sample.tSec !== undefined && Number.isFinite(sample.tSec) ? sample.tSec : this.durationSec;

    const x = sample.x ?? sample.position?.[0] ?? this.lastX;
    const z = sample.z ?? sample.position?.[2] ?? this.lastZ;
    this.lastX = x;
    this.lastZ = z;

    const rawSpeedMs =
      sample.speedMs !== undefined
        ? sample.speedMs
        : sample.speedKmh !== undefined
          ? (sample.reversing ? -Math.abs(sample.speedKmh) : sample.speedKmh) / 3.6
          : 0;
    const absSpeedMs = Math.abs(rawSpeedMs);
    const absSpeedKmh =
      sample.speedKmh !== undefined ? Math.abs(sample.speedKmh) : absSpeedMs * 3.6;
    const isReversing = sample.reversing !== undefined ? sample.reversing : rawSpeedMs < -0.03;

    if (absSpeedMs > 0.08) {
      const dist = absSpeedMs * dt;
      if (isReversing) {
        this.distanceReverseM += dist;
        this.reverseMovingSec += dt;
        if (absSpeedKmh > this.maxReverseSpeedKmh) {
          this.maxReverseSpeedKmh = absSpeedKmh;
        }
      } else {
        this.distanceForwardM += dist;
        this.forwardMovingSec += dt;
        if (absSpeedKmh > this.maxForwardSpeedKmh) {
          this.maxForwardSpeedKmh = absSpeedKmh;
        }
      }
    }

    const forkHeightM = sample.forkHeightM ?? 0.18;
    const mastTiltDeg = sample.mastTiltDeg ?? 3;

    const inferredHydraulics =
      (this.prevForkHeightM !== null && Math.abs(forkHeightM - this.prevForkHeightM) > 0.002) ||
      (this.prevMastTiltDeg !== null && Math.abs(mastTiltDeg - this.prevMastTiltDeg) > 0.04);
    this.prevForkHeightM = forkHeightM;
    this.prevMastTiltDeg = mastTiltDeg;

    const hydraulicsActive =
      sample.hydraulicsActive ?? sample.hydraulicActive ?? inferredHydraulics;

    if (hydraulicsActive) {
      this.hydraulicActiveSec += dt;
    } else if (absSpeedMs <= 0.08) {
      this.idleSec += dt;
    }

    // Transit posture accumulation while actively traveling (> 1.6 km/h)
    if (absSpeedKmh > 1.6) {
      this.transitSampleSec += dt;
      this.transitMastTiltAccum += mastTiltDeg * dt;
      this.transitForkHeightAccum += forkHeightM * dt;
    }

    // Stability, ZMP, LTR & Pallet Slip
    const stabMargin = sample.stabilityMarginPercent ?? sample.marginPercent ?? 100;
    if (stabMargin < this.minStabilityMarginPercent) {
      this.minStabilityMarginPercent = stabMargin;
    }

    if (sample.zmpMarginM !== undefined && sample.zmpMarginM < this.minZmpMarginM) {
      this.minZmpMarginM = sample.zmpMarginM;
    }

    if (sample.ltr !== undefined) {
      const absLtr = Math.abs(sample.ltr);
      if (absLtr > this.maxLtrAbs) {
        this.maxLtrAbs = absLtr;
      }
    }

    if (sample.palletSlipM !== undefined && sample.palletSlipM > this.maxPalletSlipM) {
      this.maxPalletSlipM = sample.palletSlipM;
    }

    if (sample.lateralAccelMs2 !== undefined) {
      const latG = Math.abs(sample.lateralAccelMs2) / 9.81;
      if (latG > this.maxLateralG) this.maxLateralG = latG;
    }

    if (sample.longitudinalAccelMs2 !== undefined) {
      const longG = Math.abs(sample.longitudinalAccelMs2) / 9.81;
      if (longG > this.maxLongitudinalG) this.maxLongitudinalG = longG;
    }

    // Energy & Peak Power
    const powerKw = Math.max(0, sample.instantPowerKw ?? sample.powerKw ?? 0);
    if (powerKw > this.peakPowerKw) {
      this.peakPowerKw = powerKw;
    }

    if (sample.energyDeltaWh !== undefined) {
      this.energyWh += Math.max(0, sample.energyDeltaWh);
    } else if (
      sample.cumulativeEnergyWh !== undefined &&
      sample.cumulativeEnergyWh > this.energyWh
    ) {
      this.energyWh = sample.cumulativeEnergyWh;
    } else {
      this.energyWh += (powerKw * dt) / 3.6;
    }

    // SAS & Curve Assist
    const sasEngaged = Boolean(sample.sasEngaged);
    if (sasEngaged && !this.prevSasEngaged) {
      this.sasActivationCount += 1;
    }
    this.prevSasEngaged = sasEngaged;

    if (sample.curveAssistActive) {
      this.curveAssistInterventionSec += dt;
    }

    // SIF edge-triggered counts & min TTC
    const sifLevel: SifRiskLevel = sample.sifRiskLevel ?? 'NONE';
    if (sifLevel !== this.prevSifRiskLevel) {
      if (sifLevel === 'HIGH') {
        this.sifHighCount += 1;
        this.pushInternalPin(
          'SIF_HIGH',
          'critical',
          'Cuasi-Accidente SIF Alto',
          'Proximidad o TTC crítico con peatón / tráfico industrial.',
          x,
          z,
          tNow
        );
      } else if (sifLevel === 'MEDIUM' && this.prevSifRiskLevel !== 'HIGH') {
        this.sifMediumCount += 1;
        this.pushInternalPin(
          'SIF_MEDIUM',
          'warning',
          'Riesgo SIF Medio',
          'Margen de separación reducido en pasillo compartido.',
          x,
          z,
          tNow
        );
      } else if (sifLevel === 'LOW' && this.prevSifRiskLevel === 'NONE') {
        this.sifLowCount += 1;
      }
      this.prevSifRiskLevel = sifLevel;
    }

    const ttc = sample.minTtcSec ?? sample.ttcSec;
    if (ttc !== undefined && ttc > 0 && ttc < this.minTtcSec) {
      this.minTtcSec = ttc;
    }

    // Seatbelt compliance ratio while moving
    if (sample.seatbeltFastened !== undefined) {
      this.lastSeatbeltFastened = sample.seatbeltFastened;
    }
    if (absSpeedMs > 0.12) {
      this.movingSec += dt;
      if (this.lastSeatbeltFastened) {
        this.movingWithSeatbeltSec += dt;
      }
    }

    // Low-mu tire slip edge-triggered counter
    const surfaceMu = sample.surfaceMu ?? sample.surfaceFrictionMu ?? 0.72;
    if (this.lowMuSlipCooldownSec > 0) {
      this.lowMuSlipCooldownSec = Math.max(0, this.lowMuSlipCooldownSec - dt);
    }
    const slippingNow =
      Boolean(sample.isLowMuSlipping) ||
      Boolean(sample.wheelSlip) ||
      (sample.tireSlipRatio !== undefined && sample.tireSlipRatio > 0.18) ||
      (surfaceMu <= 0.35 &&
        absSpeedMs > 1.1 &&
        sample.lateralAccelMs2 !== undefined &&
        Math.abs(sample.lateralAccelMs2) > surfaceMu * 9.81 * 0.78);

    if (slippingNow && this.lowMuSlipCooldownSec <= 0) {
      this.lowMuSlipEvents += 1;
      this.lowMuSlipCooldownSec = 1.5;
    }

    // Decimated Smart Spaghetti trajectory (~0.35 s or >= 0.4 m moved)
    const distFromLastSample = Math.hypot(x - this.lastSpaghettiX, z - this.lastSpaghettiZ);
    const timeFromLastSample = tNow - this.lastSpaghettiTSec;
    const shouldSamplePath =
      this.spaghettiPath.length === 0 ||
      distFromLastSample >= 0.4 ||
      (timeFromLastSample >= 0.35 && distFromLastSample >= 0.04);

    if (shouldSamplePath) {
      this.spaghettiPath.push({
        tSec: roundTo(tNow, 2),
        x: roundTo(x, 2),
        z: roundTo(z, 2),
        speedKmh: roundTo(absSpeedKmh, 1),
        stabilityMargin: Math.round(stabMargin),
        surfaceMu: roundTo(surfaceMu, 2),
      });
      this.lastSpaghettiTSec = tNow;
      this.lastSpaghettiX = x;
      this.lastSpaghettiZ = z;

      if (this.spaghettiPath.length > 2400) {
        this.spaghettiPath = this.spaghettiPath.filter((_, idx) => idx % 2 === 0);
      }
    }
  }

  recordPickup(
    horizErrorCm: number,
    angularErrorDeg: number,
    x?: number,
    z?: number,
    tSec?: number
  ): void {
    const cleanHoriz = Math.max(0, horizErrorCm);
    const cleanAng = Math.abs(angularErrorDeg);
    this.pickupCount += 1;
    this.pickupHorizErrorsCm.push(cleanHoriz);
    this.pickupAngularErrorsDeg.push(cleanAng);

    this.pushInternalPin(
      'PICKUP_METRIC',
      cleanHoriz <= 8 && cleanAng <= 4 ? 'info' : 'warning',
      `Acople #${this.pickupCount}`,
      `Desviación horiz.: ${cleanHoriz.toFixed(1)} cm · angular: ${cleanAng.toFixed(1)}°`,
      x,
      z,
      tSec
    );
  }

  recordStow(
    horizErrorCm: number,
    angularErrorDeg: number,
    x?: number,
    z?: number,
    tSec?: number
  ): void {
    const cleanHoriz = Math.max(0, horizErrorCm);
    const cleanAng = Math.abs(angularErrorDeg);
    this.stowCount += 1;
    this.stowHorizErrorsCm.push(cleanHoriz);
    this.stowAngularErrorsDeg.push(cleanAng);

    this.pushInternalPin(
      'STOW_METRIC',
      cleanHoriz <= 8 && cleanAng <= 4 ? 'info' : 'warning',
      `Estiba #${this.stowCount}`,
      `Precisión: ±${cleanHoriz.toFixed(1)} cm · ángulo: ${cleanAng.toFixed(1)}°`,
      x,
      z,
      tSec
    );
  }

  recordImpactG(gForce: number, x?: number, z?: number, tSec?: number): void {
    const g = Math.abs(gForce);
    if (!Number.isFinite(g) || g < 0.1) return;

    if (g > this.peakImpactG) {
      this.peakImpactG = g;
    }

    if (g >= 6) {
      this.impacts6GCount += 1;
      this.pushInternalPin(
        'IMPACT_6G',
        'critical',
        `Impacto Severo ${g.toFixed(1)}G`,
        'Supera umbral 6G: activa bloqueo de supervisor.',
        x,
        z,
        tSec
      );
    } else if (g >= 4) {
      this.impacts4GCount += 1;
      this.pushInternalPin(
        'IMPACT_4G',
        'critical',
        `Impacto Medio ${g.toFixed(1)}G`,
        'Golpe estructural entre 4G y 6G contra instalación.',
        x,
        z,
        tSec
      );
    } else if (g >= 1) {
      this.impacts1GCount += 1;
      this.pushInternalPin(
        'IMPACT_1G',
        'warning',
        `Roce Leve ${g.toFixed(1)}G`,
        'Contacto menor entre 1G y 4G.',
        x,
        z,
        tSec
      );
    }
  }

  recordHarshEvent(kind: 'braking' | 'cornering'): void {
    if (kind === 'braking') {
      this.harshBrakingCount += 1;
    } else {
      this.harshCorneringCount += 1;
    }
  }

  recordHornAtIntersection(): void {
    this.hornAtIntersectionCount += 1;
  }

  recordDockChockCompliance(compliant: boolean): void {
    this.dockChockCompliance = compliant;
    if (!compliant) {
      this.proceduralErrorsCount += 1;
    }
  }

  recordFaultInjected(tSec: number): void {
    this.faultInjectedAtSec = Math.max(0, tSec);
    this.faultResponseSec = null;
    this.pushInternalPin(
      'FAULT_INJECTED',
      'warning',
      'Falla Mecánica Activa',
      'Anomalía detectada: requiere detención segura y Tagout [I].',
      undefined,
      undefined,
      tSec
    );
  }

  recordFaultResolved(tSec: number): void {
    const resolvedAt = Math.max(0, tSec);
    if (this.faultInjectedAtSec !== null) {
      this.faultResponseSec = Math.max(0, roundTo(resolvedAt - this.faultInjectedAtSec, 1));
    } else {
      this.faultResponseSec = 0;
    }
    this.pushInternalPin(
      'FAULT_RESOLVED',
      'info',
      'Tagout Seguro Aplicado',
      `Falla bloqueada en ${this.faultResponseSec.toFixed(1)} s cumpliendo LOTO.`,
      undefined,
      undefined,
      resolvedAt
    );
  }

  recordViolation(v: OshaViolation): void {
    if (v.id && this.seenViolationIds.has(v.id)) {
      return;
    }
    if (v.id) {
      this.seenViolationIds.add(v.id);
    }

    this.oshaViolationsCount += 1;
    this.proceduralErrorsCount += 1;

    if (v.severity === 'fatal' || v.isFatal) {
      this.criticalViolationsCount += 1;
    } else if (v.severity === 'critical') {
      this.criticalViolationsCount += 1;
    } else {
      this.warningViolationsCount += 1;
    }

    this.pushInternalPin(
      'OSHA_VIOLATION',
      v.severity === 'fatal' ? 'fatal' : v.severity === 'critical' ? 'critical' : 'warning',
      v.title,
      `${v.detail} (${v.normReference})`,
      v.worldPos?.[0],
      v.worldPos?.[1],
      this.durationSec
    );
  }

  recordFatalError(code: FatalErrorCode, reason: string): void {
    this.hadFatalError = true;
    this.fatalErrorCode = code;
    this.fatalErrorReason = reason;
    this.pushInternalPin('FATAL_ERROR', 'fatal', `ERROR FATAL · ${code}`, reason);
  }

  private mergeEvents(externalEvents?: ReplayEventPin[]): ReplayEventPin[] {
    if (!externalEvents || externalEvents.length === 0) {
      return [...this.internalEvents];
    }
    const merged = [...externalEvents];
    for (const pin of this.internalEvents) {
      const duplicate = merged.some(
        (e) => e.type === pin.type && Math.abs(e.tSec - pin.tSec) < 0.35
      );
      if (!duplicate) {
        merged.push(pin);
      }
    }
    merged.sort((a, b) => a.tSec - b.tSec);
    return merged;
  }

  buildSessionSummary(params: {
    sessionUid?: string;
    missionId: string;
    missionCode: string;
    missionTitle: string;
    operatorName: string;
    operatorCode: string;
    events?: ReplayEventPin[];
  }): TelemetrySessionRecord {
    const avg = (arr: number[]): number =>
      arr.length > 0 ? arr.reduce((sum, n) => sum + n, 0) / arr.length : 0;

    const avgForwardSpeedKmh =
      this.forwardMovingSec > 0.1
        ? (this.distanceForwardM / this.forwardMovingSec) * 3.6
        : 0;
    const avgReverseSpeedKmh =
      this.reverseMovingSec > 0.1
        ? (this.distanceReverseM / this.reverseMovingSec) * 3.6
        : 0;

    const avgTransitMastTiltDeg =
      this.transitSampleSec > 0.2 ? this.transitMastTiltAccum / this.transitSampleSec : 3.5;
    const avgTransitForkHeightM =
      this.transitSampleSec > 0.2 ? this.transitForkHeightAccum / this.transitSampleSec : 0.18;

    const avgPickupHorizErrorCm = avg(this.pickupHorizErrorsCm);
    const avgPickupAngularErrorDeg = avg(this.pickupAngularErrorsDeg);
    const avgStackingHorizErrorCm = avg(this.stowHorizErrorsCm);
    const avgStackingAngularErrorDeg = avg(this.stowAngularErrorsDeg);
    const bestStackingErrorCm =
      this.stowHorizErrorsCm.length > 0 ? Math.min(...this.stowHorizErrorsCm) : 0;
    const worstStackingErrorCm =
      this.stowHorizErrorsCm.length > 0 ? Math.max(...this.stowHorizErrorsCm) : 0;

    const seatbeltComplianceRatio =
      this.movingSec > 0.3
        ? Math.max(0, Math.min(1, this.movingWithSeatbeltSec / this.movingSec))
        : this.lastSeatbeltFastened
          ? 1
          : 0;

    const palletsHandled = Math.max(1, this.stowCount || this.pickupCount || 1);
    const whPerPallet = this.energyWh / palletsHandled;

    const rawMetrics: TelemetryRawMetrics = {
      durationSec: roundTo(this.durationSec, 1),
      distanceForwardM: roundTo(this.distanceForwardM, 1),
      distanceReverseM: roundTo(this.distanceReverseM, 1),
      maxForwardSpeedKmh: roundTo(this.maxForwardSpeedKmh, 1),
      avgForwardSpeedKmh: roundTo(avgForwardSpeedKmh, 1),
      maxReverseSpeedKmh: roundTo(this.maxReverseSpeedKmh, 1),
      avgReverseSpeedKmh: roundTo(avgReverseSpeedKmh, 1),
      avgTransitMastTiltDeg: roundTo(avgTransitMastTiltDeg, 1),
      avgTransitForkHeightM: roundTo(avgTransitForkHeightM, 2),
      pickupCount: this.pickupCount,
      stowCount: this.stowCount,
      avgPickupAngularErrorDeg: roundTo(avgPickupAngularErrorDeg, 1),
      avgPickupHorizErrorCm: roundTo(avgPickupHorizErrorCm, 1),
      avgStackingHorizErrorCm: roundTo(avgStackingHorizErrorCm, 1),
      avgStackingAngularErrorDeg: roundTo(avgStackingAngularErrorDeg, 1),
      bestStackingErrorCm: roundTo(bestStackingErrorCm, 1),
      worstStackingErrorCm: roundTo(worstStackingErrorCm, 1),
      impacts1GCount: this.impacts1GCount,
      impacts4GCount: this.impacts4GCount,
      impacts6GCount: this.impacts6GCount,
      peakImpactG: roundTo(this.peakImpactG, 2),
      sifHighCount: this.sifHighCount,
      sifMediumCount: this.sifMediumCount,
      sifLowCount: this.sifLowCount,
      minTtcSec: roundTo(this.minTtcSec, 1),
      harshBrakingCount: this.harshBrakingCount,
      harshCorneringCount: this.harshCorneringCount,
      maxLateralG: roundTo(this.maxLateralG, 2),
      maxLongitudinalG: roundTo(this.maxLongitudinalG, 2),
      minStabilityMarginPercent: Math.round(this.minStabilityMarginPercent),
      minZmpMarginM: roundTo(this.minZmpMarginM, 2),
      maxLtrAbs: roundTo(this.maxLtrAbs, 2),
      maxPalletSlipM: roundTo(this.maxPalletSlipM, 3),
      energyWh: roundTo(this.energyWh, 1),
      whPerPallet: roundTo(whPerPallet, 1),
      peakPowerKw: roundTo(this.peakPowerKw, 2),
      hydraulicActiveSec: roundTo(this.hydraulicActiveSec, 1),
      idleSec: roundTo(this.idleSec, 1),
      sasActivationCount: this.sasActivationCount,
      curveAssistInterventionSec: roundTo(this.curveAssistInterventionSec, 1),
      hornAtIntersectionCount: this.hornAtIntersectionCount,
      dockChockCompliance: this.dockChockCompliance,
      seatbeltComplianceRatio: roundTo(seatbeltComplianceRatio, 3),
      lowMuSlipEvents: this.lowMuSlipEvents,
      faultResponseSec: this.faultResponseSec,
      proceduralErrorsCount: this.proceduralErrorsCount,
      oshaViolationsCount: this.oshaViolationsCount,
      fatalError: this.fatalErrorCode,
    };

    // 1. SAFETY PILLAR (40%)
    let safetyRaw = 100;
    safetyRaw -= this.sifHighCount * 18;
    safetyRaw -= this.sifMediumCount * 7;
    safetyRaw -= this.sifLowCount * 2;
    if (this.minTtcSec < 1.5) {
      safetyRaw -= (1.5 - this.minTtcSec) * 14;
    }
    safetyRaw -= this.impacts6GCount * 28;
    safetyRaw -= this.impacts4GCount * 14;
    safetyRaw -= this.criticalViolationsCount * 10 + this.warningViolationsCount * 4;
    safetyRaw -= (1 - seatbeltComplianceRatio) * 25;
    if (this.minStabilityMarginPercent < 40) {
      safetyRaw -= (40 - this.minStabilityMarginPercent) * 0.45;
    }
    if (this.minZmpMarginM < 0.1) {
      safetyRaw -= (0.1 - this.minZmpMarginM) * 80;
    }
    if (!this.dockChockCompliance) {
      safetyRaw -= 15;
    }
    if (this.hadFatalError) {
      safetyRaw -= 55;
    }

    // 2. PRECISION PILLAR (25%)
    let precisionRaw = 100;
    if (this.stowCount > 0) {
      precisionRaw -= Math.max(0, (avgStackingHorizErrorCm - 3.5) * 1.35);
      precisionRaw -= Math.max(0, (avgStackingAngularErrorDeg - 2.0) * 2.1);
    }
    if (this.pickupCount > 0) {
      precisionRaw -= Math.max(0, (avgPickupHorizErrorCm - 4.0) * 1.0);
      precisionRaw -= Math.max(0, (avgPickupAngularErrorDeg - 2.5) * 1.6);
    }
    precisionRaw -= this.impacts1GCount * 7;
    if (
      this.transitSampleSec > 2 &&
      (avgTransitMastTiltDeg < 2.0 || avgTransitMastTiltDeg > 7.5)
    ) {
      precisionRaw -= 8;
    }
    if (this.transitSampleSec > 2 && avgTransitForkHeightM > 0.35) {
      precisionRaw -= 12;
    }
    precisionRaw -= Math.min(20, this.maxPalletSlipM * 140);

    // 3. EFFICIENCY PILLAR (20%)
    let efficiencyRaw = 100;
    const totalDur = Math.max(0.1, this.durationSec);
    const idleRatio = this.idleSec / totalDur;
    const totalDist = this.distanceForwardM + this.distanceReverseM;
    const reverseRatio = totalDist > 5 ? this.distanceReverseM / totalDist : 0;

    if (this.durationSec > 240) {
      efficiencyRaw -= Math.min(25, (this.durationSec - 240) / 10);
    }
    if (idleRatio > 0.35 && this.durationSec > 10) {
      efficiencyRaw -= Math.min(20, (idleRatio - 0.35) * 50);
    }
    if (reverseRatio > 0.58 && totalDist > 12) {
      efficiencyRaw -= Math.min(15, (reverseRatio - 0.58) * 40);
    }
    if (this.maxForwardSpeedKmh > 13.5) {
      efficiencyRaw -= 8;
    }

    // 4. ECONOMY PILLAR (15%)
    let economyRaw = 100;
    economyRaw -= this.harshBrakingCount * 8;
    economyRaw -= this.harshCorneringCount * 8;
    economyRaw -= this.lowMuSlipEvents * 7;
    if (this.energyWh > 85) {
      economyRaw -= Math.min(18, (this.energyWh - 85) * 0.25);
    }
    if (this.peakPowerKw > 16.5) {
      economyRaw -= 6;
    }
    if (this.hydraulicActiveSec > 50) {
      economyRaw -= Math.min(12, (this.hydraulicActiveSec - 50) * 0.3);
    }
    if (this.faultInjectedAtSec !== null && this.faultResponseSec === null) {
      economyRaw -= 20;
    } else if (this.faultResponseSec !== null && this.faultResponseSec > 30) {
      economyRaw -= Math.min(15, (this.faultResponseSec - 30) * 0.4);
    }

    const pillars: PillarScores = {
      safety: clampScore(safetyRaw),
      precision: clampScore(precisionRaw),
      efficiency: clampScore(efficiencyRaw),
      economy: clampScore(economyRaw),
    };

    const weightedComposite = Math.round(
      pillars.safety * 0.4 +
        pillars.precision * 0.25 +
        pillars.efficiency * 0.2 +
        pillars.economy * 0.15
    );
    const compositeScore = Math.max(0, Math.min(100, weightedComposite));
    const success = !this.hadFatalError && compositeScore >= 75;

    const kpis = this.buildDiagnosticKpis(rawMetrics, idleRatio * 100);
    const sessionUid =
      params.sessionUid ||
      `simpro-v5-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

    return {
      sessionUid,
      missionId: params.missionId || this.activeMissionId,
      missionCode: params.missionCode,
      missionTitle: params.missionTitle,
      operatorName: params.operatorName,
      operatorCode: params.operatorCode,
      completedAt: Date.now(),
      durationSec: rawMetrics.durationSec,
      compositeScore,
      success,
      hadFatalError: this.hadFatalError,
      fatalErrorCode: this.fatalErrorCode,
      fatalErrorReason: this.fatalErrorReason,
      pillars,
      proceduralErrorsCount: this.proceduralErrorsCount,
      kpis,
      rawMetrics,
      spaghettiPath: [...this.spaghettiPath],
      events: this.mergeEvents(params.events),
    };
  }

  private buildDiagnosticKpis(
    m: TelemetryRawMetrics,
    idlePercent: number
  ): DiagnosticKpiItem[] {
    const beltPct = roundTo(m.seatbeltComplianceRatio * 100, 1);
    const slipCm = roundTo(m.maxPalletSlipM * 100, 1);
    const cleanIdlePct = roundTo(Math.min(100, Math.max(0, idlePercent)), 1);

    const statusLowBetter = (
      val: number,
      goodMax: number,
      warnMax: number
    ): KpiSemaphoreStatus => (val <= goodMax ? 'good' : val <= warnMax ? 'warn' : 'bad');

    const statusHighBetter = (
      val: number,
      goodMin: number,
      warnMin: number
    ): KpiSemaphoreStatus => (val >= goodMin ? 'good' : val >= warnMin ? 'warn' : 'bad');

    return [
      // ==================== SEGURIDAD (12 KPIs) ====================
      {
        id: 'saf-min-stability',
        label: 'Margen Mínimo de Estabilidad',
        category: 'safety',
        value: m.minStabilityMarginPercent,
        formattedValue: `${m.minStabilityMarginPercent}`,
        unit: '%',
        status: statusHighBetter(m.minStabilityMarginPercent, 55, 32),
        targetText: '≥ 55%',
      },
      {
        id: 'saf-min-zmp',
        label: 'Margen Dinámico ZMP Mínimo',
        category: 'safety',
        value: m.minZmpMarginM,
        formattedValue: m.minZmpMarginM.toFixed(2),
        unit: 'm',
        status: statusHighBetter(m.minZmpMarginM, 0.18, 0.08),
        targetText: '≥ 0.18 m',
      },
      {
        id: 'saf-max-ltr',
        label: 'Transferencia Lateral Máxima |LTR|',
        category: 'safety',
        value: m.maxLtrAbs,
        formattedValue: m.maxLtrAbs.toFixed(2),
        unit: 'ratio',
        status: statusLowBetter(m.maxLtrAbs, 0.55, 0.8),
        targetText: '≤ 0.55',
      },
      {
        id: 'saf-sif-high',
        label: 'Cuasi-Accidentes Críticos (SIF Alto)',
        category: 'safety',
        value: m.sifHighCount,
        formattedValue: `${m.sifHighCount}`,
        unit: 'eventos',
        status: m.sifHighCount === 0 ? 'good' : 'bad',
        targetText: '0 eventos',
      },
      {
        id: 'saf-sif-med',
        label: 'Interacciones de Riesgo Medio (SIF Medio)',
        category: 'safety',
        value: m.sifMediumCount,
        formattedValue: `${m.sifMediumCount}`,
        unit: 'eventos',
        status: statusLowBetter(m.sifMediumCount, 0, 2),
        targetText: '0 eventos',
      },
      {
        id: 'saf-sif-low',
        label: 'Avisos Preventivos de Proximidad (SIF Bajo)',
        category: 'safety',
        value: m.sifLowCount,
        formattedValue: `${m.sifLowCount}`,
        unit: 'eventos',
        status: statusLowBetter(m.sifLowCount, 1, 3),
        targetText: '≤ 1 evento',
      },
      {
        id: 'saf-min-ttc',
        label: 'Tiempo Mínimo a Colisión (TTC)',
        category: 'safety',
        value: m.minTtcSec,
        formattedValue: m.minTtcSec >= 90 ? '> 15.0' : m.minTtcSec.toFixed(1),
        unit: 's',
        status: statusHighBetter(m.minTtcSec, 2.5, 1.5),
        targetText: '≥ 2.5 s',
      },
      {
        id: 'saf-impacts-6g',
        label: 'Impactos Severos ≥ 6G (Bloqueo Supervisor)',
        category: 'safety',
        value: m.impacts6GCount,
        formattedValue: `${m.impacts6GCount}`,
        unit: 'eventos',
        status: m.impacts6GCount === 0 ? 'good' : 'bad',
        targetText: '0 impactos',
      },
      {
        id: 'saf-impacts-4g',
        label: 'Impactos Estructurales (4G – 6G)',
        category: 'safety',
        value: m.impacts4GCount,
        formattedValue: `${m.impacts4GCount}`,
        unit: 'eventos',
        status: statusLowBetter(m.impacts4GCount, 0, 1),
        targetText: '0 impactos',
      },
      {
        id: 'saf-seatbelt',
        label: 'Cumplimiento de Cinturón en Traslado',
        category: 'safety',
        value: beltPct,
        formattedValue: beltPct.toFixed(1),
        unit: '%',
        status: statusHighBetter(beltPct, 98, 85),
        targetText: '100%',
      },
      {
        id: 'saf-dock-chocks',
        label: 'Aseguramiento de Andén (Cuñas y Plancha)',
        category: 'safety',
        value: m.dockChockCompliance ? 100 : 0,
        formattedValue: m.dockChockCompliance ? '100' : '0',
        unit: '%',
        status: m.dockChockCompliance ? 'good' : 'bad',
        targetText: '100% Asegurado',
      },
      {
        id: 'saf-osha-violations',
        label: 'Infracciones Normativas OSHA 1910.178',
        category: 'safety',
        value: m.oshaViolationsCount,
        formattedValue: `${m.oshaViolationsCount}`,
        unit: 'faltas',
        status: statusLowBetter(m.oshaViolationsCount, 0, 2),
        targetText: '0 faltas',
      },

      // ==================== PRECISIÓN (11 KPIs) ====================
      {
        id: 'pre-stow-horiz',
        label: 'Error Horizontal Promedio en Estiba',
        category: 'precision',
        value: m.avgStackingHorizErrorCm,
        formattedValue: m.avgStackingHorizErrorCm.toFixed(1),
        unit: 'cm',
        status: statusLowBetter(m.avgStackingHorizErrorCm, 6.0, 14.0),
        targetText: '≤ 6.0 cm',
      },
      {
        id: 'pre-stow-ang',
        label: 'Desviación Angular Promedio en Estiba',
        category: 'precision',
        value: m.avgStackingAngularErrorDeg,
        formattedValue: m.avgStackingAngularErrorDeg.toFixed(1),
        unit: '°',
        status: statusLowBetter(m.avgStackingAngularErrorDeg, 3.0, 6.5),
        targetText: '≤ 3.0°',
      },
      {
        id: 'pre-best-stow',
        label: 'Mejor Centrado de Estiba Logrado',
        category: 'precision',
        value: m.bestStackingErrorCm,
        formattedValue: m.bestStackingErrorCm.toFixed(1),
        unit: 'cm',
        status: statusLowBetter(m.bestStackingErrorCm, 5.0, 12.0),
        targetText: '≤ 5.0 cm',
      },
      {
        id: 'pre-worst-stow',
        label: 'Mayor Desviación Registrada en Estiba',
        category: 'precision',
        value: m.worstStackingErrorCm,
        formattedValue: m.worstStackingErrorCm.toFixed(1),
        unit: 'cm',
        status: statusLowBetter(m.worstStackingErrorCm, 8.0, 16.0),
        targetText: '≤ 8.0 cm',
      },
      {
        id: 'pre-pickup-horiz',
        label: 'Error Horizontal Promedio en Acople',
        category: 'precision',
        value: m.avgPickupHorizErrorCm,
        formattedValue: m.avgPickupHorizErrorCm.toFixed(1),
        unit: 'cm',
        status: statusLowBetter(m.avgPickupHorizErrorCm, 6.0, 14.0),
        targetText: '≤ 6.0 cm',
      },
      {
        id: 'pre-pickup-ang',
        label: 'Error Angular de Inserción de Horquillas',
        category: 'precision',
        value: m.avgPickupAngularErrorDeg,
        formattedValue: m.avgPickupAngularErrorDeg.toFixed(1),
        unit: '°',
        status: statusLowBetter(m.avgPickupAngularErrorDeg, 3.5, 7.0),
        targetText: '≤ 3.5°',
      },
      {
        id: 'pre-impacts-1g',
        label: 'Roces y Contactos Leves (1G – 4G)',
        category: 'precision',
        value: m.impacts1GCount,
        formattedValue: `${m.impacts1GCount}`,
        unit: 'roces',
        status: statusLowBetter(m.impacts1GCount, 0, 2),
        targetText: '0 roces',
      },
      {
        id: 'pre-peak-g',
        label: 'Aceleración Pico de Contacto',
        category: 'precision',
        value: m.peakImpactG,
        formattedValue: m.peakImpactG.toFixed(2),
        unit: 'G',
        status: statusLowBetter(m.peakImpactG, 0.99, 3.99),
        targetText: '< 1.00 G',
      },
      {
        id: 'pre-transit-tilt',
        label: 'Inclinación Media del Mástil en Traslado',
        category: 'precision',
        value: m.avgTransitMastTiltDeg,
        formattedValue: m.avgTransitMastTiltDeg.toFixed(1),
        unit: '°',
        status:
          m.avgTransitMastTiltDeg >= 2.5 && m.avgTransitMastTiltDeg <= 6.5
            ? 'good'
            : m.avgTransitMastTiltDeg >= 1.0 && m.avgTransitMastTiltDeg <= 8.5
              ? 'warn'
              : 'bad',
        targetText: '3.0° – 6.0° atrás',
      },
      {
        id: 'pre-transit-fork-h',
        label: 'Altura Media de Horquillas en Traslado',
        category: 'precision',
        value: m.avgTransitForkHeightM,
        formattedValue: m.avgTransitForkHeightM.toFixed(2),
        unit: 'm',
        status:
          m.avgTransitForkHeightM >= 0.1 && m.avgTransitForkHeightM <= 0.3
            ? 'good'
            : m.avgTransitForkHeightM <= 0.4
              ? 'warn'
              : 'bad',
        targetText: '0.15 – 0.28 m',
      },
      {
        id: 'pre-pallet-slip',
        label: 'Deslizamiento Máximo de Tarima',
        category: 'precision',
        value: slipCm,
        formattedValue: slipCm.toFixed(1),
        unit: 'cm',
        status: statusLowBetter(slipCm, 3.0, 8.0),
        targetText: '≤ 3.0 cm',
      },

      // ==================== EFICIENCIA (9 KPIs) ====================
      {
        id: 'eff-duration',
        label: 'Duración Total de la Misión',
        category: 'efficiency',
        value: m.durationSec,
        formattedValue: m.durationSec.toFixed(1),
        unit: 's',
        status: statusLowBetter(m.durationSec, 240, 420),
        targetText: '≤ 240 s',
      },
      {
        id: 'eff-dist-fwd',
        label: 'Distancia Recorrida en Avance',
        category: 'efficiency',
        value: m.distanceForwardM,
        formattedValue: m.distanceForwardM.toFixed(1),
        unit: 'm',
        status: statusLowBetter(m.distanceForwardM, 180, 300),
        targetText: '≤ 180 m',
      },
      {
        id: 'eff-dist-rev',
        label: 'Distancia Recorrida en Reversa',
        category: 'efficiency',
        value: m.distanceReverseM,
        formattedValue: m.distanceReverseM.toFixed(1),
        unit: 'm',
        status: statusLowBetter(m.distanceReverseM, 95, 175),
        targetText: '≤ 95 m',
      },
      {
        id: 'eff-avg-fwd-spd',
        label: 'Velocidad Media en Avance',
        category: 'efficiency',
        value: m.avgForwardSpeedKmh,
        formattedValue: m.avgForwardSpeedKmh.toFixed(1),
        unit: 'km/h',
        status: statusLowBetter(m.avgForwardSpeedKmh, 10.5, 12.5),
        targetText: '4.0 – 10.5 km/h',
      },
      {
        id: 'eff-max-fwd-spd',
        label: 'Velocidad Pico en Avance',
        category: 'efficiency',
        value: m.maxForwardSpeedKmh,
        formattedValue: m.maxForwardSpeedKmh.toFixed(1),
        unit: 'km/h',
        status: statusLowBetter(m.maxForwardSpeedKmh, 12.0, 14.0),
        targetText: '≤ 12.0 km/h',
      },
      {
        id: 'eff-avg-rev-spd',
        label: 'Velocidad Media en Reversa',
        category: 'efficiency',
        value: m.avgReverseSpeedKmh,
        formattedValue: m.avgReverseSpeedKmh.toFixed(1),
        unit: 'km/h',
        status: statusLowBetter(m.avgReverseSpeedKmh, 7.5, 9.5),
        targetText: '≤ 7.5 km/h',
      },
      {
        id: 'eff-max-rev-spd',
        label: 'Velocidad Pico en Reversa',
        category: 'efficiency',
        value: m.maxReverseSpeedKmh,
        formattedValue: m.maxReverseSpeedKmh.toFixed(1),
        unit: 'km/h',
        status: statusLowBetter(m.maxReverseSpeedKmh, 8.5, 11.0),
        targetText: '≤ 8.5 km/h',
      },
      {
        id: 'eff-idle-ratio',
        label: 'Proporción de Tiempo en Ralentí',
        category: 'efficiency',
        value: cleanIdlePct,
        formattedValue: cleanIdlePct.toFixed(1),
        unit: '%',
        status: statusLowBetter(cleanIdlePct, 28, 48),
        targetText: '≤ 28%',
      },
      {
        id: 'eff-cycles',
        label: 'Maniobras de Carga (Acoples + Estibas)',
        category: 'efficiency',
        value: m.pickupCount + m.stowCount,
        formattedValue: `${m.pickupCount + m.stowCount}`,
        unit: 'ops',
        status: m.pickupCount + m.stowCount >= 1 ? 'good' : 'warn',
        targetText: 'Ciclo completo',
      },
      {
        id: 'eff-horn',
        label: 'Avisos de Claxon en Intersecciones',
        category: 'efficiency',
        value: m.hornAtIntersectionCount,
        formattedValue: `${m.hornAtIntersectionCount}`,
        unit: 'toques',
        status: m.hornAtIntersectionCount >= 1 ? 'good' : 'warn',
        targetText: '≥ 1 en cruces',
      },

      // ==================== ECONOMÍA Y CUIDADO MECÁNICO (10 KPIs) ====================
      {
        id: 'eco-energy-wh',
        label: 'Consumo Energético Total',
        category: 'economy',
        value: m.energyWh,
        formattedValue: m.energyWh.toFixed(1),
        unit: 'Wh',
        status: statusLowBetter(m.energyWh, 70, 120),
        targetText: '≤ 70 Wh',
      },
      {
        id: 'eco-wh-pallet',
        label: 'Índice Energético por Tarima Movida',
        category: 'economy',
        value: m.whPerPallet,
        formattedValue: m.whPerPallet.toFixed(1),
        unit: 'Wh/ud',
        status: statusLowBetter(m.whPerPallet, 40, 70),
        targetText: '≤ 40 Wh/ud',
      },
      {
        id: 'eco-peak-kw',
        label: 'Demanda de Potencia Instantánea Pico',
        category: 'economy',
        value: m.peakPowerKw,
        formattedValue: m.peakPowerKw.toFixed(2),
        unit: 'kW',
        status: statusLowBetter(m.peakPowerKw, 14.5, 18.5),
        targetText: '≤ 14.5 kW',
      },
      {
        id: 'eco-hydraulics-sec',
        label: 'Tiempo Acumulado de Bombeo Hidráulico',
        category: 'economy',
        value: m.hydraulicActiveSec,
        formattedValue: m.hydraulicActiveSec.toFixed(1),
        unit: 's',
        status: statusLowBetter(m.hydraulicActiveSec, 38, 68),
        targetText: '≤ 38 s',
      },
      {
        id: 'eco-harsh-braking',
        label: 'Frenadas Bruscas Longitudinales',
        category: 'economy',
        value: m.harshBrakingCount,
        formattedValue: `${m.harshBrakingCount}`,
        unit: 'eventos',
        status: statusLowBetter(m.harshBrakingCount, 0, 2),
        targetText: '0 eventos',
      },
      {
        id: 'eco-harsh-cornering',
        label: 'Giros Bruscos y Sobrecarga de Neumáticos',
        category: 'economy',
        value: m.harshCorneringCount,
        formattedValue: `${m.harshCorneringCount}`,
        unit: 'eventos',
        status: statusLowBetter(m.harshCorneringCount, 0, 2),
        targetText: '0 eventos',
      },
      {
        id: 'eco-max-lat-g',
        label: 'Aceleración Lateral Máxima en Curva',
        category: 'economy',
        value: m.maxLateralG,
        formattedValue: m.maxLateralG.toFixed(2),
        unit: 'G',
        status: statusLowBetter(m.maxLateralG, 0.25, 0.42),
        targetText: '≤ 0.25 G',
      },
      {
        id: 'eco-low-mu-slip',
        label: 'Derrapes en Superficie de Baja Fricción (μ)',
        category: 'economy',
        value: m.lowMuSlipEvents,
        formattedValue: `${m.lowMuSlipEvents}`,
        unit: 'derrapes',
        status: statusLowBetter(m.lowMuSlipEvents, 0, 2),
        targetText: '0 derrapes',
      },
      {
        id: 'eco-sas-count',
        label: 'Activaciones Correctivas Toyota SAS',
        category: 'economy',
        value: m.sasActivationCount,
        formattedValue: `${m.sasActivationCount}`,
        unit: 'act.',
        status: statusLowBetter(m.sasActivationCount, 1, 4),
        targetText: '≤ 1 act.',
      },
      {
        id: 'eco-fault-resp',
        label: 'Tiempo de Respuesta LOTO / Tagout ante Falla',
        category: 'economy',
        value: m.faultResponseSec ?? 0,
        formattedValue: m.faultResponseSec === null ? 'N/A' : m.faultResponseSec.toFixed(1),
        unit: m.faultResponseSec === null ? '' : 's',
        status:
          m.faultResponseSec === null
            ? 'good'
            : statusLowBetter(m.faultResponseSec, 25, 50),
        targetText: '≤ 25 s',
      },
    ];
  }
}

export const activeTelemetrySession = new TelemetryEngine();
