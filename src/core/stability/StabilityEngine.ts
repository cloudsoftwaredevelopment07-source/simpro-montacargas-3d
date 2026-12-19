import type {
  LoadAssistState,
  StabilityResult,
  StabilityStatus,
} from '../../types/platform';

export interface MastSwayState {
  offsetM: number;
  velocityMs: number;
}

export interface SasMastControlResult {
  maxForwardTiltDeg: number;
  tiltSpeedFactor: number;
}

export interface StabilityInput {
  /** Masa del montacargas vacío (kg) */
  truckMassKg: number;
  /** Masa actual de la carga sobre horquillas (kg) */
  loadMassKg: number;
  /** Altura de las horquillas desde el suelo (m) */
  forkHeightM: number;
  /** Inclinación del mástil en grados (+ atrás seguro, - adelante) */
  mastTiltDeg: number;
  /** Centro de carga horizontal desde el talón de la horquilla (m), estándar 0.60m (24 in) */
  loadCenterM: number;
  /** Velocidad lineal actual (m/s) */
  speedMs: number;
  /** Velocidad angular en giro (rad/s) */
  angularVelRadS: number;
  /** Pendiente longitudinal de rampa (+ grados subiendo de frente, - grados bajando de frente) */
  rampPitchDeg?: number;
  /** Inclinación lateral al girar indebidamente en rampa (grados) */
  rampRollDeg?: number;
  /** Aceleración longitudinal dv/dt (m/s²); frenado avanzando produce dv/dt < 0 desplazando ZMP hacia el eje delantero */
  longitudinalAccelMs2?: number;
  /** Desplazamiento lateral hidráulico del carro portahorquillas (m) */
  sideShiftM?: number;
  /** Excentricidad lateral del centro de masa propio de la tarima/carga (m) */
  palletLateralComM?: number;
  /** Habilitación del sistema Toyota SAS™ (Swing-Lock Cylinder + Active Mast Control) */
  sasActive?: boolean;
  /** Alias directo para forzar o consultar enganche del cilindro de bloqueo trasero SAS™ */
  sasEngaged?: boolean;
  /** Habilitación global de asistencias activas (Linde Load Management / Toyota SAS) */
  activeAssistsEnabled?: boolean;
  /** Deflexión elástica instantánea del mástil (m) */
  mastSwayOffsetM?: number;
  /** Sesgo de inclinación lateral por neumático delantero con baja presión (grados) */
  lowTireTiltBiasDeg?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * StabilityEngine Pro v5 — Modelo físico determinístico 3D de Momento de Punto Cero (ZMP),
 * Razón de Transferencia Lateral de Carga (LTR), Derating Residual, Linde Load Management
 * (3 fases), Toyota SAS™ (expansión Triángulo -> Trapecio/Rectángulo bloqueado) y oscilador
 * elástico amortiguado de mástil.
 *
 * Módulo 100% puro en TypeScript (sin DOM/Three.js) compatible con Node `node --test`.
 */
export class StabilityEngine {
  static readonly RATED_CAPACITY_KG = 2500;
  static readonly RATED_LOAD_CENTER_M = 0.6;
  static readonly WHEELBASE_M = 1.65;
  static readonly FRONT_TRACK_HALF_M = 0.56;
  static readonly REAR_TRACK_HALF_M = 0.52;
  static readonly FULCRUM_TO_FORK_FACE_M = 0.42;

  static calculate(input: StabilityInput): StabilityResult {
    const {
      truckMassKg,
      loadMassKg,
      forkHeightM,
      mastTiltDeg,
      loadCenterM,
      speedMs,
      angularVelRadS,
      rampPitchDeg = 0,
      rampRollDeg = 0,
      longitudinalAccelMs2 = 0,
      sideShiftM = 0,
      palletLateralComM = 0,
      activeAssistsEnabled = true,
      mastSwayOffsetM = 0,
      lowTireTiltBiasDeg = 0,
    } = input;

    const gravity = 9.81;

    // 1. Capacidad residual efectiva (Derating por centro de carga, altura, inclinación y rampa)
    const nominalMoment =
      this.RATED_CAPACITY_KG * (this.FULCRUM_TO_FORK_FACE_M + this.RATED_LOAD_CENTER_M);
    const actualArm = this.FULCRUM_TO_FORK_FACE_M + Math.max(0.4, loadCenterM);
    let effectiveCapacityKg = nominalMoment / actualArm;

    if (forkHeightM > 3.0) {
      const heightFactor = Math.max(0.58, 1 - (forkHeightM - 3.0) * 0.14);
      effectiveCapacityKg *= heightFactor;
    }

    if (mastTiltDeg < 0 && loadMassKg > 0) {
      effectiveCapacityKg *= Math.max(0.75, 1 + mastTiltDeg * 0.035);
    }

    // Penalización adicional si la carga apunta cuesta abajo en rampa
    if (rampPitchDeg < -2 && loadMassKg > 0) {
      effectiveCapacityKg *= 0.82;
    }

    effectiveCapacityKg = Math.round(effectiveCapacityKg);
    const loadUtilizationPercent =
      effectiveCapacityKg > 0 ? Math.round((loadMassKg / effectiveCapacityKg) * 100) : 0;

    // Linde Load Management (3 fases operativas + estado normal)
    let loadAssistState: LoadAssistState = 'NORMAL';
    if (activeAssistsEnabled && loadUtilizationPercent > 102) {
      loadAssistState = 'LOCKED_OVERLOAD';
    } else if (loadUtilizationPercent >= 95) {
      loadAssistState = 'LIMIT_ACK';
    } else if (loadUtilizationPercent >= 85) {
      loadAssistState = 'APPROACHING';
    }

    // 2. Centro de gravedad combinado longitudinal y vertical + proyección ZMP
    const truckCgLongM = this.WHEELBASE_M * 0.38;
    const truckCgHeightM = 0.68;

    const tiltRad = (mastTiltDeg * Math.PI) / 180;
    const loadHorizontalShift = -Math.sin(tiltRad) * (0.45 + forkHeightM * 0.12);
    const loadCgLongM =
      this.WHEELBASE_M + this.FULCRUM_TO_FORK_FACE_M + loadCenterM + loadHorizontalShift;
    const loadCgHeightM = Math.max(0.25, forkHeightM + 0.45);

    const totalMass = Math.max(1, truckMassKg + Math.max(0, loadMassKg));
    let combinedCgLongM =
      (truckMassKg * truckCgLongM + loadMassKg * loadCgLongM) / totalMass;
    const combinedCgHeightM =
      (truckMassKg * truckCgHeightM + loadMassKg * loadCgHeightM) / totalMass;

    // Transferencia dinámica longitudinal ZMP por frenado/aceleración (frenar avanzando: a_x < 0 => ZMP avanza)
    combinedCgLongM += (-longitudinalAccelMs2 / gravity) * combinedCgHeightM;

    // Proyección gravitacional 3D en rampa (pendiente longitudinal + peralte/neumático bajo)
    const pitchRad = (rampPitchDeg * Math.PI) / 180;
    const effectiveRollDeg = rampRollDeg + lowTireTiltBiasDeg;
    const rollRad = (effectiveRollDeg * Math.PI) / 180;
    combinedCgLongM -= Math.sin(pitchRad) * combinedCgHeightM * 1.35;

    // 3. Proyección lateral ZMP (centrífuga + inclinación lateral + COM excéntrico + oscilación elástica del mástil)
    const lateralAccelMs2 = speedMs * angularVelRadS;
    const eccentricLateralComM =
      (sideShiftM + palletLateralComM) * (Math.max(0, loadMassKg) / totalMass);
    const mastMassShare = Math.min(1, (450 + Math.max(0, loadMassKg)) / totalMass);
    const swayCgLateralM = mastSwayOffsetM * mastMassShare;

    const rawLateralShiftM =
      (lateralAccelMs2 / gravity) * combinedCgHeightM * 1.45 +
      Math.sin(rollRad) * combinedCgHeightM * 1.9 +
      eccentricLateralComM +
      swayCgLateralM;

    // 4. Modo Toyota SAS™ (Cilindro de Bloqueo de Oscilación del Eje Trasero)
    const sasRequested = Boolean(input.sasActive ?? input.sasEngaged ?? false);
    const sasEngaged =
      sasRequested &&
      (forkHeightM >= 0.9 ||
        Math.abs(lateralAccelMs2) > 0.3 ||
        Math.abs(rawLateralShiftM) > 0.06 ||
        Boolean(input.sasEngaged));

    // Coordenadas normalizadas sobre la huella del chasis
    const cgZ = combinedCgLongM / this.WHEELBASE_M;
    const cgX = rawLateralShiftM / this.FRONT_TRACK_HALF_M;

    // Semiancho lateral efectivo del polígono de soporte a la coordenada longitudinal cgZ:
    // - Modo Triángulo (!sasEngaged): pivote trasero (0,0) -> eje delantero ±0.56 m
    // - Modo SAS Bloqueado (sasEngaged): trapecio/rectángulo con eje trasero ±0.52 m -> delantero ±0.56 m
    const lateralHalfWidthM = sasEngaged
      ? this.REAR_TRACK_HALF_M +
        (this.FRONT_TRACK_HALF_M - this.REAR_TRACK_HALF_M) * clamp(cgZ, 0, 1)
      : this.FRONT_TRACK_HALF_M * clamp(cgZ, 0.05, 1.0);

    // Distancias firmadas en metros desde el ZMP proyectado a cada borde del polígono activo
    const frontMarginM = this.WHEELBASE_M - combinedCgLongM;
    const rearMarginM = combinedCgLongM;
    const lateralMarginM = lateralHalfWidthM - Math.abs(rawLateralShiftM);
    const zmpMarginM = Math.min(frontMarginM, rearMarginM, lateralMarginM);

    // Lateral Load Transfer Ratio (LTR) firmado en [-1, 1]
    const ltr =
      lateralHalfWidthM > 1e-5
        ? clamp(rawLateralShiftM / lateralHalfWidthM, -1, 1)
        : 0;

    // Márgenes normalizados compatibles con HUD y laboratorios existentes
    const frontMargin = 1.0 - cgZ;
    const rearMargin = cgZ;
    const maxAllowedX = lateralHalfWidthM / this.FRONT_TRACK_HALF_M;
    const lateralMargin = maxAllowedX - Math.abs(cgX);

    const minEdgeDistance = Math.min(frontMargin, rearMargin, lateralMargin);
    const marginPercent = Math.max(
      0,
      Math.min(100, Math.round((minEdgeDistance / 0.38) * 100))
    );

    let status: StabilityStatus = 'SAFE';
    let warningReason: string | null = null;

    if (minEdgeDistance <= 0.01 || zmpMarginM <= 0 || loadUtilizationPercent > 108) {
      status = 'TIPOVER';
      warningReason =
        loadUtilizationPercent > 108
          ? 'Sobrecarga extrema: excede la capacidad efectiva por derating.'
          : frontMargin <= lateralMargin
            ? 'Volcamiento frontal inminente: el ZMP superó el fulcro del eje delantero.'
            : 'Volcamiento lateral inminente: ZMP fuera del polígono de soporte.';
    } else if (marginPercent < 32 || loadUtilizationPercent > 95 || Math.abs(ltr) > 0.85) {
      status = 'CRITICAL';
      warningReason =
        loadUtilizationPercent > 95
          ? 'Sobrecarga crítica según curva de derating.'
          : lateralMargin < frontMargin
            ? 'Riesgo alto de volcamiento lateral: reduzca velocidad y no gire en rampa.'
            : 'ZMP muy próximo al eje delantero: incline ligeramente el mástil hacia atrás.';
    } else if (marginPercent < 60 || forkHeightM > 1.2 || Math.abs(ltr) > 0.58) {
      status = 'CAUTION';
      warningReason =
        forkHeightM > 1.2
          ? 'Centro de gravedad elevado: descienda horquillas antes de trasladarse.'
          : 'Estabilidad reducida: modere velocidad y evite maniobras bruscas.';
    }

    return {
      cgX: Number(cgX.toFixed(3)),
      cgZ: Number(cgZ.toFixed(3)),
      cgY: Number(combinedCgHeightM.toFixed(2)),
      marginPercent,
      effectiveCapacityKg,
      loadUtilizationPercent,
      status,
      warningReason,
      ltr: Number(ltr.toFixed(4)),
      zmpMarginM: Number(zmpMarginM.toFixed(4)),
      longitudinalAccelMs2: Number(longitudinalAccelMs2.toFixed(3)),
      lateralAccelMs2: Number(lateralAccelMs2.toFixed(3)),
      mastSwayOffsetM: Number(mastSwayOffsetM.toFixed(4)),
      sasEngaged,
      loadAssistState,
    };
  }

  /**
   * Integra un paso del oscilador armónico amortiguado de segundo orden del mástil
   * mediante Euler semi-implícito (simpléctico), garantizando estabilidad numérica
   * acotada y libre de NaN aún con pasos de dt = 0.05 s durante cientos de iteraciones.
   */
  static stepMastSway(
    state: MastSwayState,
    forkHeightM: number,
    loadMassKg: number,
    excitationAccelMs2: number,
    dt: number
  ): MastSwayState {
    const safeOffset = Number.isFinite(state.offsetM) ? clamp(state.offsetM, -0.18, 0.18) : 0;
    const safeVel = Number.isFinite(state.velocityMs) ? clamp(state.velocityMs, -2.5, 2.5) : 0;
    const safeHeight = Math.max(0, Number.isFinite(forkHeightM) ? forkHeightM : 0);
    const safeLoad = Math.max(0, Number.isFinite(loadMassKg) ? loadMassKg : 0);
    const safeExcitation = Number.isFinite(excitationAccelMs2) ? excitationAccelMs2 : 0;
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);

    if (safeDt === 0) {
      return { offsetM: safeOffset, velocityMs: safeVel };
    }

    const omegaN = Math.max(6.5, 16.0 - 1.8 * safeHeight - 0.0018 * safeLoad);
    const zeta = 0.22;
    const compliance = 0.004 + 0.008 * Math.min(4.5, safeHeight);

    const accel =
      -2 * zeta * omegaN * safeVel -
      omegaN * omegaN * safeOffset +
      safeExcitation * compliance * (omegaN * omegaN * 0.08);

    let nextVel = clamp(safeVel + accel * safeDt, -2.5, 2.5);
    const rawNextOffset = safeOffset + nextVel * safeDt;
    const nextOffset = clamp(rawNextOffset, -0.18, 0.18);

    // Tope elástico físico del mástil: disipa velocidad hacia afuera en el límite mecánico
    if ((rawNextOffset > 0.18 && nextVel > 0) || (rawNextOffset < -0.18 && nextVel < 0)) {
      nextVel = 0;
    }

    return {
      offsetM: nextOffset,
      velocityMs: nextVel,
    };
  }

  /**
   * Toyota SAS™ Active Mast Front Tilt Control — Restringe la inclinación frontal máxima
   * a -1.5° y suaviza la velocidad de inclinación al 45% con carga elevada (> 1.5 m).
   */
  static computeSasMastControl(
    forkHeightM: number,
    loadMassKg: number,
    sasActive: boolean
  ): SasMastControlResult {
    if (sasActive && forkHeightM > 1.5 && loadMassKg > 0) {
      return {
        maxForwardTiltDeg: -1.5,
        tiltSpeedFactor: 0.45,
      };
    }

    return {
      maxForwardTiltDeg: -5.0,
      tiltSpeedFactor: 1.0,
    };
  }
}
