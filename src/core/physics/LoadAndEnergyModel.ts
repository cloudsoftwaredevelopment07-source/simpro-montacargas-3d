import type {
  ActiveFaultType,
  EquipmentPowerType,
  SurfaceType,
} from '../../types/platform';

/**
 * LoadAndEnergyModel v5 Pro — Fricción madera-acero tarima/horquillas, deslizamiento
 * longitudinal y caída fatal de carga, adherencia multicapa por superficie, modelo
 * electro-hidráulico y energético (kW / Wh) e inyección determinística de fallas.
 *
 * Módulo 100% puro en TypeScript compatible con Node `node --test`.
 */

export const PALLET_WOOD_STEEL_MU = 0.38;
export const PALLET_DROP_SLIP_LIMIT_M = 0.42;

export const SURFACE_FRICTION_MU: Record<SurfaceType, number> = {
  'dry-concrete': 0.72,
  'steel-dockplate': 0.45,
  'wet-floor': 0.28,
  'cold-storage-frost': 0.16,
};

const SURFACE_LABELS: Record<SurfaceType, string> = {
  'dry-concrete': 'Concreto Seco',
  'steel-dockplate': 'Plancha de Acero (Andén)',
  'wet-floor': 'Piso Húmedo',
  'cold-storage-frost': 'Cámara Frigorífica (Escarcha)',
};

const GRAVITY_MS2 = 9.81;
const ELECTRIC_BATTERY_CAPACITY_WH = 30000; // 48V * 625Ah = 30 kWh
const COMBUSTION_TANK_EQUIV_WH = 38000;

export interface PalletSlipStepParams {
  currentSlipM: number;
  forwardDecelMs2: number;
  rampPitchDeg: number;
  mastTiltDeg: number;
  hasLoad: boolean;
  dt: number;
  mu?: number;
}

export interface PalletSlipStepResult {
  palletSlipM: number;
  slipDeltaM: number;
  droppedFatal: boolean;
  thresholdMs2: number;
}

export interface SurfaceDynamics {
  surface: SurfaceType;
  mu: number;
  maxBrakeDecelMs2: number;
  maxDriveAccelMs2: number;
  lateralGripFactor: number;
  label: string;
}

export interface EnergyStepParams {
  truckMassKg: number;
  loadMassKg: number;
  speedMs: number;
  accelMs2: number;
  rampPitchDeg: number;
  isLiftingUp: boolean;
  isOperatingAuxHydraulics?: boolean;
  liftSpeedMs: number;
  powerType: EquipmentPowerType;
  currentBatteryPercent: number;
  cumulativeEnergyWh: number;
  dt: number;
}

export interface EnergyStepResult {
  instantPowerKw: number;
  drivePowerKw: number;
  hydraulicPowerKw: number;
  deltaEnergyWh: number;
  cumulativeEnergyWh: number;
  batteryOrFuelPercent: number;
}

export interface FaultModifiers {
  mastSinkRateMs: number;
  brakeEffectiveness: number;
  lateralTiltBiasDeg: number;
  hiddenExtraLoadKg: number;
  label: string;
}

/**
 * Desaceleración máxima segura de frenado (m/s²) antes de que la tarima deslice
 * hacia adelante sobre las horquillas de acero según el ángulo de inclinación del mástil:
 *   +mastTiltDeg => inclinado hacia atrás (seguro, aumenta umbral)
 *   -mastTiltDeg => inclinado hacia adelante (peligroso, reduce umbral)
 */
export function computeMaxSafeBrakingDecelMs2(
  mastTiltDeg: number,
  mu = PALLET_WOOD_STEEL_MU
): number {
  const theta = (mastTiltDeg * Math.PI) / 180;
  const cosTheta = Math.cos(theta);
  const sinTheta = Math.sin(theta);
  const numerator = GRAVITY_MS2 * (mu * cosTheta + sinTheta);
  const denominator = Math.max(0.05, cosTheta - mu * sinTheta);
  return Math.max(0, numerator / denominator);
}

/**
 * Integra el deslizamiento longitudinal acumulado de la tarima sobre las horquillas
 * cuando la demanda combinada de frenado y pendiente negativa supera el umbral de fricción.
 */
export function stepPalletSlip(params: PalletSlipStepParams): PalletSlipStepResult {
  const mu = params.mu ?? PALLET_WOOD_STEEL_MU;
  const thresholdMs2 = computeMaxSafeBrakingDecelMs2(params.mastTiltDeg, mu);

  if (!params.hasLoad) {
    return {
      palletSlipM: 0,
      slipDeltaM: 0,
      droppedFatal: false,
      thresholdMs2,
    };
  }

  const safeDt = Math.max(0, Number.isFinite(params.dt) ? params.dt : 0);
  const baseSlip = Math.max(0, Number.isFinite(params.currentSlipM) ? params.currentSlipM : 0);
  const downhillDemandMs2 =
    params.rampPitchDeg < 0
      ? GRAVITY_MS2 * Math.sin((-params.rampPitchDeg * Math.PI) / 180)
      : 0;
  const effectiveDemandMs2 = Math.max(0, params.forwardDecelMs2) + downhillDemandMs2;

  let slipDeltaM = 0;
  if (effectiveDemandMs2 > thresholdMs2 && safeDt > 0) {
    const excessMs2 = effectiveDemandMs2 - thresholdMs2;
    slipDeltaM = 0.5 * excessMs2 * safeDt * safeDt + excessMs2 * safeDt * 0.16;
  }

  const palletSlipM = baseSlip + slipDeltaM;
  const droppedFatal = palletSlipM > PALLET_DROP_SLIP_LIMIT_M;

  return {
    palletSlipM,
    slipDeltaM,
    droppedFatal,
    thresholdMs2,
  };
}

/**
 * Propiedades dinámicas de tracción, frenado y agarre lateral según el tipo de piso.
 */
export function getSurfaceDynamics(surface: SurfaceType): SurfaceDynamics {
  const resolvedSurface: SurfaceType =
    surface in SURFACE_FRICTION_MU ? surface : 'dry-concrete';
  const mu = SURFACE_FRICTION_MU[resolvedSurface];

  return {
    surface: resolvedSurface,
    mu,
    maxBrakeDecelMs2: 0.75 * mu * GRAVITY_MS2,
    maxDriveAccelMs2: 0.58 * mu * GRAVITY_MS2,
    lateralGripFactor: Math.min(1, mu / 0.72),
    label: SURFACE_LABELS[resolvedSurface],
  };
}

/**
 * Velocidad de elevación oleohidráulica dependiente de la masa de la carga y modo tortuga.
 */
export function computeLiftSpeedMs(loadMassKg: number, precisionMode = false): number {
  const clampedMass = Math.min(3500, Math.max(0, loadMassKg));
  const vLift = 0.52 * (1 - (0.28 * clampedMass) / 2500);
  return precisionMode ? vLift * 0.5 : vLift;
}

/**
 * Potencia oleohidráulica instantánea requerida durante el izaje (kW).
 */
export function computeHydraulicPowerKw(loadMassKg: number, liftSpeedMs: number): number {
  const effectiveMassKg = 350 + Math.max(0, loadMassKg);
  const clampedLiftSpeed = Math.max(0, liftSpeedMs);
  return (effectiveMassKg * GRAVITY_MS2 * clampedLiftSpeed) / (0.62 * 1000);
}

/**
 * Paso de integración energética para tracción (resistencia a la rodadura, pendiente e inercia),
 * grupo oleohidráulico y aviónica base (kW instantáneos, Wh acumulados y % batería/GLP).
 */
export function stepEnergyConsumption(params: EnergyStepParams): EnergyStepResult {
  const cRr = 0.018;
  const etaDrive = 0.8;
  const safeDt = Math.max(0, Number.isFinite(params.dt) ? params.dt : 0);
  const totalMassKg = Math.max(1, params.truckMassKg + Math.max(0, params.loadMassKg));

  const gradeForceN =
    totalMassKg * GRAVITY_MS2 * Math.sin((params.rampPitchDeg * Math.PI) / 180);
  const motionSign = Math.sign(params.speedMs || 1);
  const rollingForceN = totalMassKg * GRAVITY_MS2 * cRr;
  const inertialForceN = totalMassKg * Math.max(0, params.accelMs2 * motionSign);
  const absSpeed = Math.abs(params.speedMs);

  const tractiveForceN = rollingForceN + gradeForceN * motionSign + inertialForceN;
  const drivePowerKw = Math.max(0, tractiveForceN * absSpeed) / (etaDrive * 1000);

  const hydraulicPowerKw = params.isLiftingUp
    ? computeHydraulicPowerKw(params.loadMassKg, params.liftSpeedMs)
    : params.isOperatingAuxHydraulics
      ? 1.15
      : 0;

  const avionicsIdleKw = 0.18;
  const instantPowerKw = drivePowerKw + hydraulicPowerKw + avionicsIdleKw;
  const deltaEnergyWh = (instantPowerKw * 1000 * safeDt) / 3600;
  const cumulativeEnergyWh = Math.max(0, params.cumulativeEnergyWh) + deltaEnergyWh;

  const capacityWh =
    params.powerType === 'electric'
      ? ELECTRIC_BATTERY_CAPACITY_WH
      : COMBUSTION_TANK_EQUIV_WH;
  const percentDrop = (deltaEnergyWh / capacityWh) * 100;
  const batteryOrFuelPercent = Math.max(
    0,
    Math.min(100, params.currentBatteryPercent - percentDrop)
  );

  return {
    instantPowerKw,
    drivePowerKw,
    hydraulicPowerKw,
    deltaEnergyWh,
    cumulativeEnergyWh,
    batteryOrFuelPercent,
  };
}

/**
 * Modificadores físicos determinísticos para escenarios de inyección de fallas en vivo.
 */
export function applyFaultModifiers(fault: ActiveFaultType): FaultModifiers {
  switch (fault) {
    case 'HYDRAULIC_PRESSURE_DROP':
      return {
        mastSinkRateMs: 0.085,
        brakeEffectiveness: 1.0,
        lateralTiltBiasDeg: 0,
        hiddenExtraLoadKg: 0,
        label: 'Caída de Presión Hidráulica',
      };
    case 'BRAKE_FADE':
      return {
        mastSinkRateMs: 0,
        brakeEffectiveness: 0.4,
        lateralTiltBiasDeg: 0,
        hiddenExtraLoadKg: 0,
        label: 'Degradación de Frenos (40%)',
      };
    case 'LOW_TIRE_PRESSURE':
      return {
        mastSinkRateMs: 0,
        brakeEffectiveness: 0.88,
        lateralTiltBiasDeg: 4.5,
        hiddenExtraLoadKg: 0,
        label: 'Baja Presión Neumático Delantero',
      };
    case 'HIDDEN_OVERLOAD':
      return {
        mastSinkRateMs: 0,
        brakeEffectiveness: 0.92,
        lateralTiltBiasDeg: 0,
        hiddenExtraLoadKg: 1150,
        label: 'Sobrecarga Oculta No Declarada',
      };
    case 'NONE':
    default:
      return {
        mastSinkRateMs: 0,
        brakeEffectiveness: 1.0,
        lateralTiltBiasDeg: 0,
        hiddenExtraLoadKg: 0,
        label: 'Sin Fallas',
      };
  }
}
