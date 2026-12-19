export type AppView = 'dashboard' | 'classroom' | 'simulator' | 'certification';

export type CameraMode = 'third-person' | 'cabin' | 'forks' | 'reverse' | 'top-down' | 'orbit';

export type EquipmentPowerType = 'electric' | 'combustion';

export type StabilityStatus = 'SAFE' | 'CAUTION' | 'CRITICAL' | 'TIPOVER';

export type LoadAssistState = 'NORMAL' | 'APPROACHING' | 'LIMIT_ACK' | 'LOCKED_OVERLOAD';

export type SurfaceType =
  | 'dry-concrete'
  | 'steel-dockplate'
  | 'wet-floor'
  | 'cold-storage-frost';

export type ActiveFaultType =
  | 'NONE'
  | 'HYDRAULIC_PRESSURE_DROP'
  | 'BRAKE_FADE'
  | 'LOW_TIRE_PRESSURE'
  | 'HIDDEN_OVERLOAD';

export type FatalErrorCode =
  | 'FATAL_OVERTURN'
  | 'FATAL_DROPPED_LOAD'
  | 'FATAL_PEDESTRIAN_STRIKE';

export type SifRiskLevel = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';

export type ImpactGBand = 'NONE' | '1G_MINOR' | '4G_MEDIUM' | '6G_SEVERE';

export type InteractiveLabType = 'anatomy' | 'physics' | 'plant-audit' | 'hydraulics';

export interface StabilityResult {
  cgX: number;
  cgZ: number;
  cgY: number;
  marginPercent: number;
  effectiveCapacityKg: number;
  loadUtilizationPercent: number;
  status: StabilityStatus;
  warningReason: string | null;
  // Campos dinámicos v5 Pro (ZMP / LTR / Toyota SAS / Linde Load Management)
  ltr: number;
  zmpMarginM: number;
  longitudinalAccelMs2: number;
  lateralAccelMs2: number;
  mastSwayOffsetM: number;
  sasEngaged: boolean;
  loadAssistState: LoadAssistState;
}

export interface ForkliftTelemetry {
  speedKmh: number;
  rawSpeedMs: number;
  steeringAngleDeg: number;
  forkHeightM: number;
  mastTiltDeg: number;
  sideShiftM: number;
  mastTopHeightM: number;
  forkliftYawRad: number;
  braking: boolean;
  reversing: boolean;
  seatbeltFastened: boolean;
  precisionMode: boolean;
  inWetZone: boolean;
  inIntersectionZone: boolean;
  inRampZone: boolean;
  inParkingZone: boolean;
  inRestrictedZone: boolean;
  nearOverheadHazard: boolean;
  rampFacingUphill: boolean;
  rampPitchDeg: number;
  pedestrianDistanceM: number;
  honking: boolean;
  loadWeightKg: number;
  loadCenterM: number;
  hasLoad: boolean;
  attachedPalletId: string | null;
  nearbyPalletId: string | null;
  nearbyPalletCanEngage: boolean;
  nearbyPalletReason: string | null;
  nearbyBayId: string | null;
  nearbyBayAligned: boolean;
  position: [number, number, number];
  stability: StabilityResult;

  // Extensiones v5 Pro (opcionales/con defaults en estado inicial para máxima compatibilidad)
  surfaceType?: SurfaceType;
  surfaceFrictionMu?: number;
  inColdStorageZone?: boolean;
  inTrailerZone?: boolean;
  inDriveInZone?: boolean;
  nearDockZone?: boolean;
  dockChocksPlaced?: boolean;
  dockPlateDeployed?: boolean;
  parkingBrakeSet?: boolean;
  activeAssistsEnabled?: boolean;
  curveAssistActive?: boolean;
  curveSpeedCapKmh?: number;
  mastTransparentMode?: boolean;
  autoLevelActive?: boolean;
  quickReverseLook?: boolean;
  activeFault?: ActiveFaultType;
  supervisorLockRemainingSec?: number;
  palletSlipM?: number;
  batteryOrFuelPercent?: number;
  instantPowerKw?: number;
  cumulativeEnergyWh?: number;
  gamepadConnected?: boolean;
  gamepadId?: string | null;
  aiForkliftDistanceM?: number;
  minTtcSec?: number;
  sifRiskLevel?: SifRiskLevel;
  tailProtrusionM?: number;
  turningRadiusM?: number;
  rearWheelAnglesRad?: [number, number];
  lastStackingHorizErrorCm?: number | null;
  lastStackingAngularErrorDeg?: number | null;
}

export type OshaRuleCode =
  | 'NO_SEATBELT'
  | 'OVERSPEED_GENERAL'
  | 'OVERSPEED_WET_ZONE'
  | 'FORKS_TOO_HIGH_MOVING'
  | 'HYDRAULICS_WHILE_MOVING'
  | 'NO_HORN_INTERSECTION'
  | 'STABILITY_CRITICAL'
  | 'OVERLOAD_DERATING'
  | 'PREOP_NOT_COMPLETED'
  | 'TURN_ON_RAMP'
  | 'RAMP_LOAD_DOWNHILL'
  | 'PEDESTRIAN_PROXIMITY'
  | 'OVERHEAD_CLEARANCE_STRIKE'
  | 'COLLISION_IMPACT'
  | 'RESTRICTED_ZONE_ENTRY'
  // Reglas Comerciales v5 Pro + SIF + Fatales
  | 'OBSTRUCTED_VIEW_FORWARD'
  | 'DOCK_NO_CHOCKS_OR_PLATE'
  | 'HARSH_BRAKING_OR_CORNERING'
  | 'SIF_NEAR_MISS_HIGH'
  | 'IMPACT_G_BAND'
  | 'FATAL_OVERTURN'
  | 'FATAL_DROPPED_LOAD'
  | 'FATAL_PEDESTRIAN_STRIKE';

export type ViolationSeverity = 'warning' | 'critical' | 'fatal';

export interface OshaViolation {
  id: string;
  code: OshaRuleCode;
  title: string;
  detail: string;
  normReference: string;
  severity: ViolationSeverity;
  pointsDeducted: number;
  timestamp: number;
  isFatal?: boolean;
  worldPos?: [number, number];
  gForce?: number;
  ttcSec?: number;
}

export interface InspectionItem {
  id: string;
  phase: 'key-off' | 'key-on';
  equipment: 'both' | EquipmentPowerType;
  label: string;
  category: string;
  faultSample?: string;
}

export interface PalletEntity {
  id: string;
  code: string;
  label: string;
  weightKg: number;
  loadCenterM: number;
  color: string;
  isOverloadTrap?: boolean;
  isWideLoad?: boolean;
  isTallLoad?: boolean;
  crateHeightM?: number;
  crateWidthM?: number;
  lateralComOffsetM?: number;
  hiddenExtraMassKg?: number;
  position: [number, number, number];
  rotationY: number;
  state: 'world' | 'attached' | 'placed';
  placedBayId?: string | null;
}

export interface StorageBay {
  id: string;
  code: string;
  label: string;
  level: 1 | 2 | 3;
  position: [number, number, number];
  approachAxis: 'negX' | 'posX' | 'negZ' | 'posZ';
  targetHeightM: number;
  zoneType?: 'selective-rack' | 'drive-in' | 'trailer' | 'dock' | 'cold-storage' | 'floor';
}

export interface MissionStep {
  id: string;
  label: string;
  completed: boolean;
}

export interface MissionDefinition {
  id: string;
  code: string;
  moduleRef: string;
  title: string;
  description: string;
  difficulty: 'Básico' | 'Intermedio' | 'Avanzado' | 'Certificación';
  targetPalletId?: string;
  targetBayId?: string;
  requiresInspection: boolean;
  isCertificationExam?: boolean;
  presetFault?: ActiveFaultType;
  steps: { id: string; label: string }[];
}

export interface MissionProgressRecord {
  missionId: string;
  completed: boolean;
  bestScore: number;
  attempts: number;
  completedAt: number;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  reference: string;
  moduleId?: number;
}

export interface Lesson {
  id: string;
  code: string;
  title: string;
  durationMin: number;
  summary: string;
  keyPoints: string[];
  cpeHighlight: string;
  interactiveTip?: string;
  hasLinkedPractice?: boolean;
  linkedMissionId?: string;
  labType?: InteractiveLabType;
}

export interface CourseSection {
  id: string;
  code: string;
  title: string;
  lessons: Lesson[];
}

export interface CourseModule {
  id: number;
  code: string;
  title: string;
  subtitle: string;
  status: 'ready' | 'upcoming';
  estimatedMinutes: number;
  cpeCoverage: string;
  practiceMissionTitle: string;
  linkedMissionId?: string;
  labType?: InteractiveLabType;
  sections: CourseSection[];
  quiz: QuizQuestion[];
}

export interface LessonProgressRecord {
  lessonId: string;
  completed: boolean;
  completedAt: number;
}

export interface ModuleQuizRecord {
  moduleId: number;
  bestScorePercent: number;
  attempts: number;
  lastAttemptAt: number;
}

export interface InspectionLogRecord {
  id?: number;
  equipmentType: EquipmentPowerType;
  completedAt: number;
  passed: boolean;
  faultsDetected: number;
  totalFaults: number;
  taggedOut: boolean;
}

export interface OperatorProfile {
  id: 'default';
  fullName: string;
  company: string;
  operatorCode: string;
  updatedAt: number;
}

export interface FinalExamRecord {
  id?: number;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  moduleBreakdown: Record<number, number>;
  completedAt: number;
}

// ============================================================================
// TELEMETRÍA 4 PILARES, RECORD & REPLAY 3D (10 Hz) Y EXPORTACIÓN xAPI (v5 Pro)
// ============================================================================

export interface PillarScores {
  safety: number;
  precision: number;
  efficiency: number;
  economy: number;
}

export type KpiPillarCategory = 'safety' | 'precision' | 'efficiency' | 'economy';
export type KpiSemaphoreStatus = 'good' | 'warn' | 'bad';

export interface DiagnosticKpiItem {
  id: string;
  label: string;
  category: KpiPillarCategory;
  value: number;
  formattedValue: string;
  unit: string;
  status: KpiSemaphoreStatus;
  targetText: string;
}

export interface SpaghettiPoint {
  tSec: number;
  x: number;
  z: number;
  speedKmh: number;
  stabilityMargin: number;
  surfaceMu: number;
}

export type ReplayEventPinType =
  | 'IMPACT_1G'
  | 'IMPACT_4G'
  | 'IMPACT_6G'
  | 'SIF_HIGH'
  | 'SIF_MEDIUM'
  | 'OSHA_VIOLATION'
  | 'PICKUP_METRIC'
  | 'STOW_METRIC'
  | 'FAULT_INJECTED'
  | 'FAULT_RESOLVED'
  | 'FATAL_ERROR';

export interface ReplayEventPin {
  id: string;
  tSec: number;
  x: number;
  z: number;
  type: ReplayEventPinType;
  severity: 'info' | 'warning' | 'critical' | 'fatal';
  label: string;
  detail: string;
}

export interface TelemetryRawMetrics {
  durationSec: number;
  distanceForwardM: number;
  distanceReverseM: number;
  maxForwardSpeedKmh: number;
  avgForwardSpeedKmh: number;
  maxReverseSpeedKmh: number;
  avgReverseSpeedKmh: number;
  avgTransitMastTiltDeg: number;
  avgTransitForkHeightM: number;
  pickupCount: number;
  stowCount: number;
  avgPickupAngularErrorDeg: number;
  avgPickupHorizErrorCm: number;
  avgStackingHorizErrorCm: number;
  avgStackingAngularErrorDeg: number;
  bestStackingErrorCm: number;
  worstStackingErrorCm: number;
  impacts1GCount: number;
  impacts4GCount: number;
  impacts6GCount: number;
  peakImpactG: number;
  sifHighCount: number;
  sifMediumCount: number;
  sifLowCount: number;
  minTtcSec: number;
  harshBrakingCount: number;
  harshCorneringCount: number;
  maxLateralG: number;
  maxLongitudinalG: number;
  minStabilityMarginPercent: number;
  minZmpMarginM: number;
  maxLtrAbs: number;
  maxPalletSlipM: number;
  energyWh: number;
  whPerPallet: number;
  peakPowerKw: number;
  hydraulicActiveSec: number;
  idleSec: number;
  sasActivationCount: number;
  curveAssistInterventionSec: number;
  hornAtIntersectionCount: number;
  dockChockCompliance: boolean;
  seatbeltComplianceRatio: number;
  lowMuSlipEvents: number;
  faultResponseSec: number | null;
  proceduralErrorsCount: number;
  oshaViolationsCount: number;
  fatalError: FatalErrorCode | null;
}

export interface TelemetrySessionRecord {
  id?: number;
  sessionUid: string;
  missionId: string;
  missionCode: string;
  missionTitle: string;
  operatorName: string;
  operatorCode: string;
  completedAt: number;
  durationSec: number;
  compositeScore: number;
  success: boolean;
  hadFatalError: boolean;
  fatalErrorCode: FatalErrorCode | null;
  fatalErrorReason: string | null;
  pillars: PillarScores;
  proceduralErrorsCount: number;
  kpis: DiagnosticKpiItem[];
  rawMetrics: TelemetryRawMetrics;
  spaghettiPath: SpaghettiPoint[];
  events: ReplayEventPin[];
}

/**
 * Stride fijo de 12 floats por frame a 10 Hz:
 * [0] tSec
 * [1] x
 * [2] y
 * [3] z
 * [4] yawRad
 * [5] speedMs
 * [6] steerAngleRad
 * [7] forkHeightM
 * [8] mastTiltDeg
 * [9] sideShiftM
 * [10] mastSwayOffsetM
 * [11] loadSlipEncoded (-1 si sin carga; >= 0 si con carga indicando palletSlipM)
 */
export const REPLAY_FRAME_STRIDE = 12;

export interface ReplayPoseFrame {
  tSec: number;
  x: number;
  y: number;
  z: number;
  yawRad: number;
  speedMs: number;
  steerAngleRad: number;
  forkHeightM: number;
  mastTiltDeg: number;
  sideShiftM: number;
  mastSwayOffsetM: number;
  hasLoad: boolean;
  palletSlipM: number;
}

export interface ReplayBufferRecord {
  sessionId: string;
  createdAt: number;
  sampleRateHz: number;
  frameCount: number;
  stride: number;
  frames: number[];
  events: ReplayEventPin[];
}

export interface ReplayPlaybackState {
  isActive: boolean;
  isPlaying: boolean;
  speedMultiplier: 0.5 | 1 | 2;
  currentTimeSec: number;
  durationSec: number;
  sessionUid: string | null;
}
