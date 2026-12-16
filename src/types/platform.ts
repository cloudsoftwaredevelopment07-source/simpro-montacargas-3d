export type AppView = 'dashboard' | 'classroom' | 'simulator' | 'certification';

export type CameraMode = 'third-person' | 'cabin' | 'forks' | 'top-down' | 'orbit';

export type EquipmentPowerType = 'electric' | 'combustion';

export type StabilityStatus = 'SAFE' | 'CAUTION' | 'CRITICAL' | 'TIPOVER';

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
  | 'RESTRICTED_ZONE_ENTRY';

export type ViolationSeverity = 'warning' | 'critical';

export interface OshaViolation {
  id: string;
  code: OshaRuleCode;
  title: string;
  detail: string;
  normReference: string;
  severity: ViolationSeverity;
  pointsDeducted: number;
  timestamp: number;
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
  approachAxis: 'negX' | 'negZ';
  targetHeightM: number;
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
