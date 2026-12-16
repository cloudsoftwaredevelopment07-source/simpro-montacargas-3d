import type { StabilityResult, StabilityStatus } from '../../types/platform';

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
}

/**
 * StabilityEngine Pro v2 — Modelo físico determinístico desacoplado del motor 3D.
 * Incorpora:
 * 1. Principio de palanca (Carga vs. Contrapeso respecto al eje delantero como fulcro).
 * 2. Principio de vigas y curva de Derating por centro de carga, altura e inclinación.
 * 3. Proyección dinámica del CG en el Triángulo de Estabilidad incluyendo fuerza centrífuga y rampas.
 */
export class StabilityEngine {
  static readonly RATED_CAPACITY_KG = 2500;
  static readonly RATED_LOAD_CENTER_M = 0.6;
  static readonly WHEELBASE_M = 1.65;
  static readonly FRONT_TRACK_HALF_M = 0.56;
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
    } = input;

    // 1. Derating por centro de carga y altura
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

    // 2. Centro de gravedad longitudinal y vertical
    const truckCgLongM = this.WHEELBASE_M * 0.38;
    const truckCgHeightM = 0.68;

    const tiltRad = (mastTiltDeg * Math.PI) / 180;
    const loadHorizontalShift = -Math.sin(tiltRad) * (0.45 + forkHeightM * 0.12);
    const loadCgLongM =
      this.WHEELBASE_M + this.FULCRUM_TO_FORK_FACE_M + loadCenterM + loadHorizontalShift;
    const loadCgHeightM = Math.max(0.25, forkHeightM + 0.45);

    const totalMass = truckMassKg + loadMassKg;
    let combinedCgLongM =
      (truckMassKg * truckCgLongM + loadMassKg * loadCgLongM) / totalMass;
    const combinedCgHeightM =
      (truckMassKg * truckCgHeightM + loadMassKg * loadCgHeightM) / totalMass;

    // Desplazamiento gravitacional del CG proyectado debido a la pendiente de rampa
    const pitchRad = (rampPitchDeg * Math.PI) / 180;
    const rollRad = (rampRollDeg * Math.PI) / 180;
    // Subir de frente (+pitch) desplaza el CG hacia atrás (más seguro con carga); bajar de frente (-pitch) lo empuja hacia adelante
    combinedCgLongM -= Math.sin(pitchRad) * combinedCgHeightM * 1.35;

    // 3. Efecto dinámico lateral (fuerza centrífuga + peralte/giro en rampa)
    const lateralAccel = speedMs * angularVelRadS;
    const gravity = 9.81;
    const lateralShiftM =
      (lateralAccel / gravity) * combinedCgHeightM * 1.45 +
      Math.sin(rollRad) * combinedCgHeightM * 1.9;

    // 4. Normalización a coordenadas del triángulo [(0,0), (-1,1), (+1,1)]
    const cgZ = combinedCgLongM / this.WHEELBASE_M;
    const cgX = lateralShiftM / this.FRONT_TRACK_HALF_M;

    const frontMargin = 1.0 - cgZ;
    const rearMargin = cgZ;
    const maxAllowedX = Math.max(0.05, Math.min(1.0, cgZ));
    const lateralMargin = maxAllowedX - Math.abs(cgX);

    const minEdgeDistance = Math.min(frontMargin, rearMargin, lateralMargin);
    const marginPercent = Math.max(0, Math.min(100, Math.round((minEdgeDistance / 0.38) * 100)));

    let status: StabilityStatus = 'SAFE';
    let warningReason: string | null = null;

    if (minEdgeDistance <= 0.01 || loadUtilizationPercent > 108) {
      status = 'TIPOVER';
      warningReason =
        loadUtilizationPercent > 108
          ? 'Sobrecarga extrema: excede la capacidad efectiva por derating.'
          : frontMargin <= lateralMargin
            ? 'Volcamiento frontal inminente: el CG superó el eje delantero.'
            : 'Volcamiento lateral inminente: giro peligroso o inclinación en rampa.';
    } else if (marginPercent < 32 || loadUtilizationPercent > 95) {
      status = 'CRITICAL';
      warningReason =
        loadUtilizationPercent > 95
          ? 'Sobrecarga crítica según curva de derating.'
          : lateralMargin < frontMargin
            ? 'Riesgo alto de volcamiento lateral: reduzca velocidad y no gire en rampa.'
            : 'CG muy próximo al eje delantero: incline ligeramente el mástil hacia atrás.';
    } else if (marginPercent < 60 || forkHeightM > 1.2) {
      status = 'CAUTION';
      warningReason =
        forkHeightM > 1.2
          ? 'Centro de gravedad elevado: descienda horquillas antes de trasladarse.'
          : 'Estabilidad reducida: modere velocidad y evite giros bruscos.';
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
    };
  }
}
