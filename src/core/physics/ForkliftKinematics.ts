/**
 * ForkliftKinematics v5 Pro — Cinemática Ackermann de dirección trasera,
 * barrido de contrapeso (Tail-Swing), sensibilidad progresiva Linde Steer Control
 * y limitador centrífugo activo Linde Curve Assist.
 *
 * Módulo 100% puro en TypeScript (sin dependencias de DOM/window/Three.js)
 * compatible con ejecución directa en Node `node --test`.
 */

export const CHASSIS_SPECS = {
  wheelbase: 1.65,
  frontTrack: 1.12,
  rearTrack: 1.04,
  rearOverhang: 0.62,
  bodyWidth: 1.26,
  maxSteerDeg: 65,
  maxSteerRad: (65 * Math.PI) / 180,
} as const;

export interface AckermannGeometry {
  centerSteerRad: number;
  turningRadiusM: number;
  deltaInRad: number;
  deltaOutRad: number;
  leftWheelRad: number;
  rightWheelRad: number;
  tailSweepRadiusM: number;
  tailProtrusionM: number;
}

export interface CurveAssistResult {
  maxSpeedMs: number;
  isLimiting: boolean;
  lateralCapG: number;
}

const GRAVITY_MS2 = 9.81;
const NOMINAL_TOP_SPEED_MS = 3.8;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Calcula la geometría Ackermann exacta del eje direccional trasero y la protrusión
 * exterior del contrapeso (Tail-Swing) respecto al centro instantáneo de rotación (ICR)
 * ubicado sobre la línea del eje motriz delantero.
 */
export function computeAckermannGeometry(steerAngleRad: number): AckermannGeometry {
  const safeInput = Number.isFinite(steerAngleRad) ? steerAngleRad : 0;
  const centerSteerRad = clamp(
    safeInput,
    -CHASSIS_SPECS.maxSteerRad,
    CHASSIS_SPECS.maxSteerRad
  );

  if (Math.abs(centerSteerRad) < 1e-4) {
    return {
      centerSteerRad: 0,
      turningRadiusM: Infinity,
      deltaInRad: 0,
      deltaOutRad: 0,
      leftWheelRad: 0,
      rightWheelRad: 0,
      tailSweepRadiusM: Infinity,
      tailProtrusionM: 0,
    };
  }

  const absDelta = Math.abs(centerSteerRad);
  const L = CHASSIS_SPECS.wheelbase;
  const R = L / Math.tan(absDelta);

  const deltaInRad = Math.atan2(L, Math.max(0.05, R - CHASSIS_SPECS.rearTrack / 2));
  const deltaOutRad = Math.atan2(L, R + CHASSIS_SPECS.rearTrack / 2);

  const outerBodyRadiusM = R + CHASSIS_SPECS.bodyWidth / 2;
  const tailSweepRadiusM = Math.hypot(
    outerBodyRadiusM,
    L + CHASSIS_SPECS.rearOverhang
  );
  const tailProtrusionM = Math.max(0, tailSweepRadiusM - outerBodyRadiusM);

  // centerSteerRad > 0 => giro a la izquierda (rueda trasera izquierda es interior)
  // centerSteerRad < 0 => giro a la derecha (rueda trasera derecha es interior)
  const leftWheelRad = centerSteerRad > 0 ? deltaInRad : -deltaOutRad;
  const rightWheelRad = centerSteerRad > 0 ? deltaOutRad : -deltaInRad;

  return {
    centerSteerRad,
    turningRadiusM: R,
    deltaInRad,
    deltaOutRad,
    leftWheelRad,
    rightWheelRad,
    tailSweepRadiusM,
    tailProtrusionM,
  };
}

/**
 * Linde Steer Control — Límite progresivo de ángulo direccional según velocidad:
 * - Velocidad de maniobra fina (< 0.8 m/s): 65° completos para giros cerrados en pasillo.
 * - Transición progresiva suave hasta ~26° a 3.8 m/s para estabilidad direccional en traslado
 *   (curva suave en teclado y respuesta proporcional directa en Gamepad).
 */
export function computeSteerSensitivityLimitRad(
  speedMs: number,
  isGamepad = false
): number {
  const absSpeed = Math.abs(Number.isFinite(speedMs) ? speedMs : 0);
  const creepThresholdMs = 0.8;
  const highSpeedRefMs = 3.8;
  const minHighSpeedRad = (26 * Math.PI) / 180;

  if (absSpeed <= creepThresholdMs) {
    return CHASSIS_SPECS.maxSteerRad;
  }

  const t = clamp(
    (absSpeed - creepThresholdMs) / (highSpeedRefMs - creepThresholdMs),
    0,
    1
  );
  // Proporcional lineal en Gamepad; curva smoothstep progresiva en teclado
  const blend = isGamepad ? t : t * t * (3 - 2 * t);

  return CHASSIS_SPECS.maxSteerRad + (minHighSpeedRad - CHASSIS_SPECS.maxSteerRad) * blend;
}

/**
 * Linde Curve Assist — Reducción automática y proporcional de velocidad máxima en curva
 * limitando la aceleración centrífuga lateral máxima permitida (0.14g con carga, 0.22g vacío).
 */
export function computeCurveAssistMaxSpeedMs(
  steerAngleRad: number,
  hasLoad: boolean,
  enabled = true
): CurveAssistResult {
  const lateralCapG = hasLoad ? 0.14 : 0.22;
  const absSteer = Math.min(
    CHASSIS_SPECS.maxSteerRad,
    Math.abs(Number.isFinite(steerAngleRad) ? steerAngleRad : 0)
  );

  if (!enabled || absSteer < 0.02) {
    return {
      maxSpeedMs: Infinity,
      isLimiting: false,
      lateralCapG,
    };
  }

  const R = CHASSIS_SPECS.wheelbase / Math.tan(absSteer);
  const maxSpeedMs = Math.sqrt(lateralCapG * GRAVITY_MS2 * Math.max(0.8, R));

  return {
    maxSpeedMs,
    isLimiting: maxSpeedMs < NOMINAL_TOP_SPEED_MS,
    lateralCapG,
  };
}
