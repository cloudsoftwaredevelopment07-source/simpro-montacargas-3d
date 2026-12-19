import { create } from 'zustand';
import { StabilityEngine } from '../core/stability/StabilityEngine';
import { ProgressRepository } from '../core/persistence/ProgressRepository';
import { soundEngine } from '../core/audio/SoundEngine';
import { activeTelemetrySession } from '../core/telemetry/TelemetryEngine';
import { replayRecorder } from '../core/telemetry/ReplayRecorder';
import { INITIAL_PALLETS, PRACTICE_MISSIONS } from '../data/missions';
import type {
  ActiveFaultType,
  AppView,
  CameraMode,
  EquipmentPowerType,
  FatalErrorCode,
  FinalExamRecord,
  ForkliftTelemetry,
  MissionDefinition,
  MissionProgressRecord,
  ModuleQuizRecord,
  OperatorProfile,
  OshaViolation,
  PalletEntity,
  ReplayPlaybackState,
  TelemetrySessionRecord,
} from '../types/platform';

const CAMERA_ORDER: CameraMode[] = [
  'third-person',
  'cabin',
  'forks',
  'reverse',
  'top-down',
  'orbit',
];

const FAULT_CYCLE_ORDER: ActiveFaultType[] = [
  'NONE',
  'HYDRAULIC_PRESSURE_DROP',
  'BRAKE_FADE',
  'LOW_TIRE_PRESSURE',
  'HIDDEN_OVERLOAD',
];

const DEFAULT_PROFILE: OperatorProfile = {
  id: 'default',
  fullName: 'Operador Industrial',
  company: 'Capacitación Profesional Empresarial (CPE)',
  operatorCode: 'SIMPRO-2026-PRO001',
  updatedAt: Date.now(),
};

const INITIAL_REPLAY_PLAYBACK: ReplayPlaybackState = {
  isActive: false,
  isPlaying: false,
  speedMultiplier: 1,
  currentTimeSec: 0,
  durationSec: 0,
  sessionUid: null,
};

const cloneInitialPallets = (): PalletEntity[] =>
  INITIAL_PALLETS.map((p) => ({
    ...p,
    position: [...p.position] as [number, number, number],
  }));

const INITIAL_TELEMETRY: ForkliftTelemetry = {
  speedKmh: 0,
  rawSpeedMs: 0,
  steeringAngleDeg: 0,
  forkHeightM: 0.18,
  mastTiltDeg: 3,
  sideShiftM: 0,
  mastTopHeightM: 2.25,
  forkliftYawRad: 0,
  braking: false,
  reversing: false,
  seatbeltFastened: false,
  precisionMode: false,
  inWetZone: false,
  inIntersectionZone: false,
  inRampZone: false,
  inParkingZone: false,
  inRestrictedZone: false,
  nearOverheadHazard: false,
  rampFacingUphill: true,
  rampPitchDeg: 0,
  pedestrianDistanceM: 99,
  honking: false,
  loadWeightKg: 0,
  loadCenterM: 0.6,
  hasLoad: false,
  attachedPalletId: null,
  nearbyPalletId: null,
  nearbyPalletCanEngage: false,
  nearbyPalletReason: null,
  nearbyBayId: null,
  nearbyBayAligned: false,
  position: [0, 0.05, 16.5],
  stability: StabilityEngine.calculate({
    truckMassKg: 3400,
    loadMassKg: 0,
    forkHeightM: 0.18,
    mastTiltDeg: 3,
    loadCenterM: 0.6,
    speedMs: 0,
    angularVelRadS: 0,
  }),
  // Extensiones v5 Pro
  surfaceType: 'dry-concrete',
  surfaceFrictionMu: 0.72,
  inColdStorageZone: false,
  inTrailerZone: false,
  inDriveInZone: false,
  nearDockZone: false,
  dockChocksPlaced: false,
  dockPlateDeployed: false,
  parkingBrakeSet: false,
  activeAssistsEnabled: true,
  curveAssistActive: false,
  curveSpeedCapKmh: 14,
  mastTransparentMode: false,
  autoLevelActive: false,
  quickReverseLook: false,
  activeFault: 'NONE',
  supervisorLockRemainingSec: 0,
  palletSlipM: 0,
  batteryOrFuelPercent: 100,
  instantPowerKw: 0.18,
  cumulativeEnergyWh: 0,
  gamepadConnected: false,
  gamepadId: null,
  aiForkliftDistanceM: 99,
  minTtcSec: 99,
  sifRiskLevel: 'NONE',
  tailProtrusionM: 0,
  turningRadiusM: 0,
  rearWheelAnglesRad: [0, 0],
  lastStackingHorizErrorCm: null,
  lastStackingAngularErrorDeg: null,
};

function resolveMissionDefinition(requestedId: string): MissionDefinition {
  const exact = PRACTICE_MISSIONS.find((m) => m.id === requestedId);
  if (exact) return exact;

  if (requestedId === 'm4-pro-certification' || requestedId.includes('exam')) {
    const cert = PRACTICE_MISSIONS.find((m) => m.isCertificationExam);
    if (cert) return cert;
  }

  const prefixMatch = requestedId.match(/^(m\d+)-/);
  if (prefixMatch) {
    const prefix = `${prefixMatch[1]}-`;
    const byPrefix = PRACTICE_MISSIONS.find((m) => m.id.startsWith(prefix));
    if (byPrefix) return byPrefix;
  }

  return PRACTICE_MISSIONS[0];
}

function isMissionCertExam(missionId: string): boolean {
  return Boolean(resolveMissionDefinition(missionId)?.isCertificationExam);
}

interface PlatformState {
  activeView: AppView;
  selectedModuleId: number;
  selectedLessonId: string;

  // Estado del Simulador
  cameraMode: CameraMode;
  showStabilityOverlay: boolean;
  showLaserGuide: boolean;
  showMiniMap: boolean;
  isInspectionOpen: boolean;
  isMissionSelectorOpen: boolean;
  isPaused: boolean;
  isMuted: boolean;
  inspectionCompleted: boolean;
  equipmentPowerType: EquipmentPowerType;
  taggedOut: boolean;
  resetSignal: number;

  // Controles Comerciales y Sistemas Activos v5 Pro
  activeAssistsEnabled: boolean;
  mastTransparentMode: boolean;
  parkingBrakeSet: boolean;
  autoLevelRequested: boolean;
  quickReverseCameraActive: boolean;
  activeFault: ActiveFaultType;
  dockChocksPlaced: boolean;
  dockPlateDeployed: boolean;
  supervisorLockUntilMs: number;

  // Debriefing 4 Pilares y Record & Replay 3D (v5 Pro)
  isDebriefingOpen: boolean;
  currentDebriefSession: TelemetrySessionRecord | null;
  recentTelemetrySessions: TelemetrySessionRecord[];
  replayPlayback: ReplayPlaybackState;

  // Misiones y Tarimas Físicas
  activeMissionId: string;
  missionStepsDone: Record<string, boolean>;
  missionCompletedModal: { missionId: string; title: string; score: number } | null;
  missionRecords: Record<string, MissionProgressRecord>;
  pallets: PalletEntity[];

  // Telemetría y Auditoría
  telemetry: ForkliftTelemetry;
  oshaScore: number;
  violations: OshaViolation[];
  activeToastViolation: OshaViolation | null;

  // Progreso y Certificación persistidos (Dexie.js v4)
  completedLessonIds: string[];
  quizRecords: Record<number, ModuleQuizRecord>;
  operatorProfile: OperatorProfile;
  bestFinalExam: FinalExamRecord | null;
  isHydrated: boolean;

  // Acciones
  hydrateProgress: () => Promise<void>;
  setActiveView: (view: AppView) => void;
  selectModule: (moduleId: number) => void;
  selectLesson: (lessonId: string) => void;
  completeLesson: (lessonId: string) => Promise<void>;
  recordQuizScore: (moduleId: number, scorePercent: number) => Promise<void>;
  saveOperatorProfile: (fullName: string, company: string) => Promise<void>;
  recordFinalExam: (record: Omit<FinalExamRecord, 'id'>) => Promise<void>;

  cycleCamera: () => void;
  setCameraMode: (mode: CameraMode) => void;
  toggleStabilityOverlay: () => void;
  toggleLaserGuide: () => void;
  toggleMiniMap: () => void;
  toggleInspectionModal: (force?: boolean) => void;
  toggleMissionSelector: (force?: boolean) => void;
  togglePause: (force?: boolean) => void;
  toggleMute: () => void;
  toggleSeatbelt: () => void;
  setEquipmentPowerType: (type: EquipmentPowerType) => void;
  completeInspection: (taggedOut: boolean) => Promise<void>;
  triggerResetSimulator: () => void;

  // Acciones v5 Pro (Asistencias, Fallas, Andén, Supervisor, Debriefing, Replay)
  toggleMastTransparency: (force?: boolean) => void;
  triggerAutoLevelForks: (force?: boolean) => void;
  setQuickReverseCamera: (active: boolean) => void;
  toggleParkingBrake: (force?: boolean) => void;
  toggleActiveAssists: (force?: boolean) => void;
  cycleSimulatedFault: (specificFault?: ActiveFaultType) => void;
  resolveActiveFaultWithTagout: () => boolean;
  toggleDockSecurement: (force?: boolean) => void;
  triggerSupervisorLock: (durationSec?: number) => void;
  openDebriefing: (
    fatalOverride?: { code: FatalErrorCode; reason?: string } | FatalErrorCode | null,
    fatalReason?: string
  ) => Promise<void>;
  closeDebriefing: () => void;
  startReplay3D: (sessionUid?: string) => Promise<void>;
  stopReplay3D: () => void;
  setReplayPlaying: (playing: boolean) => void;
  setReplaySpeed: (speed: 0.5 | 1 | 2) => void;
  seekReplayTime: (timeSec: number) => void;

  selectMission: (missionId: string) => void;
  markMissionStep: (stepId: string) => void;
  dismissMissionCompletedModal: () => void;

  attachPallet: (palletId: string) => void;
  releasePallet: (
    palletId: string,
    worldPos: [number, number, number],
    rotationY: number,
    bayId: string | null
  ) => void;

  updateTelemetry: (partial: Partial<ForkliftTelemetry>) => void;
  registerViolations: (newViolations: OshaViolation[]) => void;
  dismissToastViolation: () => void;
}

export const usePlatformStore = create<PlatformState>((set, get) => ({
  activeView: 'dashboard',
  selectedModuleId: 1,
  selectedLessonId: 'l-1-1',

  cameraMode: 'third-person',
  showStabilityOverlay: true,
  showLaserGuide: true,
  showMiniMap: true,
  isInspectionOpen: false,
  isMissionSelectorOpen: false,
  isPaused: false,
  isMuted: false,
  inspectionCompleted: false,
  equipmentPowerType: 'electric',
  taggedOut: false,
  resetSignal: 0,

  activeAssistsEnabled: true,
  mastTransparentMode: false,
  parkingBrakeSet: false,
  autoLevelRequested: false,
  quickReverseCameraActive: false,
  activeFault: 'NONE',
  dockChocksPlaced: false,
  dockPlateDeployed: false,
  supervisorLockUntilMs: 0,

  isDebriefingOpen: false,
  currentDebriefSession: null,
  recentTelemetrySessions: [],
  replayPlayback: INITIAL_REPLAY_PLAYBACK,

  activeMissionId: resolveMissionDefinition('m2-rack-stowing').id,
  missionStepsDone: {},
  missionCompletedModal: null,
  missionRecords: {},
  pallets: cloneInitialPallets(),

  telemetry: INITIAL_TELEMETRY,
  oshaScore: 100,
  violations: [],
  activeToastViolation: null,

  completedLessonIds: [],
  quizRecords: {},
  operatorProfile: DEFAULT_PROFILE,
  bestFinalExam: null,
  isHydrated: false,

  hydrateProgress: async () => {
    try {
      const [
        completedLessonIds,
        quizRecords,
        recentViolations,
        missionRecords,
        savedProfile,
        bestFinalExam,
        recentTelemetrySessions,
      ] = await Promise.all([
        ProgressRepository.loadAllCompletedLessons(),
        ProgressRepository.loadAllQuizScores(),
        ProgressRepository.getRecentViolations(15),
        ProgressRepository.loadAllMissionRecords(),
        ProgressRepository.loadOperatorProfile(),
        ProgressRepository.loadBestFinalExam(),
        ProgressRepository.loadRecentTelemetrySessions(20),
      ]);

      const operatorProfile =
        savedProfile ??
        (await ProgressRepository.saveOperatorProfile(
          DEFAULT_PROFILE.fullName,
          DEFAULT_PROFILE.company
        ));

      set({
        completedLessonIds,
        quizRecords,
        violations: recentViolations,
        missionRecords,
        operatorProfile,
        bestFinalExam,
        recentTelemetrySessions,
        isHydrated: true,
      });
    } catch {
      set({ isHydrated: true });
    }
  },

  setActiveView: (view) => {
    if (view !== 'simulator') {
      soundEngine.stopContinuousLoops();
    }
    set((state) => ({
      activeView: view,
      isPaused: false,
      replayPlayback:
        view !== 'simulator'
          ? { ...state.replayPlayback, isActive: false, isPlaying: false }
          : state.replayPlayback,
    }));
  },
  selectModule: (moduleId) => set({ selectedModuleId: moduleId }),
  selectLesson: (lessonId) => set({ selectedLessonId: lessonId }),

  completeLesson: async (lessonId) => {
    const current = get().completedLessonIds;
    if (!current.includes(lessonId)) {
      await ProgressRepository.markLessonCompleted(lessonId);
      set({ completedLessonIds: [...current, lessonId] });
    }
  },

  recordQuizScore: async (moduleId, scorePercent) => {
    const record = await ProgressRepository.saveQuizAttempt(moduleId, scorePercent);
    set((state) => ({
      quizRecords: { ...state.quizRecords, [moduleId]: record },
    }));
  },

  saveOperatorProfile: async (fullName, company) => {
    const updated = await ProgressRepository.saveOperatorProfile(fullName, company);
    set({ operatorProfile: updated });
  },

  recordFinalExam: async (record) => {
    const saved = await ProgressRepository.saveFinalExam(record);
    const prev = get().bestFinalExam;
    const best = !prev || saved.scorePercent >= prev.scorePercent ? saved : prev;
    set({ bestFinalExam: best });
  },

  cycleCamera: () =>
    set((state) => {
      const idx = CAMERA_ORDER.indexOf(state.cameraMode);
      return { cameraMode: CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length] };
    }),

  setCameraMode: (mode) => set({ cameraMode: mode }),

  toggleStabilityOverlay: () =>
    set((state) => {
      if (isMissionCertExam(state.activeMissionId)) return state;
      return { showStabilityOverlay: !state.showStabilityOverlay };
    }),

  toggleLaserGuide: () =>
    set((state) => {
      if (isMissionCertExam(state.activeMissionId)) return state;
      return { showLaserGuide: !state.showLaserGuide };
    }),

  toggleMiniMap: () =>
    set((state) => {
      if (isMissionCertExam(state.activeMissionId)) return state;
      return { showMiniMap: !state.showMiniMap };
    }),

  toggleInspectionModal: (force) =>
    set((state) => ({
      isInspectionOpen: force !== undefined ? force : !state.isInspectionOpen,
      isPaused: false,
      isMissionSelectorOpen: false,
    })),

  toggleMissionSelector: (force) =>
    set((state) => ({
      isMissionSelectorOpen: force !== undefined ? force : !state.isMissionSelectorOpen,
      isPaused: false,
      isInspectionOpen: false,
      isDebriefingOpen: false,
    })),

  togglePause: (force) =>
    set((state) => ({
      isPaused: force !== undefined ? force : !state.isPaused,
      isInspectionOpen: false,
      isMissionSelectorOpen: false,
    })),

  toggleMute: () =>
    set((state) => {
      const nextMuted = !state.isMuted;
      soundEngine.setMuted(nextMuted);
      return { isMuted: nextMuted };
    }),

  toggleSeatbelt: () =>
    set((state) => {
      const next = !state.telemetry.seatbeltFastened;
      soundEngine.playSeatbeltClick(next);
      return {
        telemetry: { ...state.telemetry, seatbeltFastened: next },
      };
    }),

  setEquipmentPowerType: (type) => set({ equipmentPowerType: type }),

  completeInspection: async (taggedOut) => {
    const state = get();
    const equipmentType = state.equipmentPowerType;

    // Verificación LOTO/Tagout ante falla activa (ej. M10)
    const canResolveActiveFault =
      taggedOut === true &&
      state.activeFault !== 'NONE' &&
      Math.abs(state.telemetry.speedKmh) < 0.4 &&
      state.telemetry.forkHeightM <= 0.35 &&
      state.parkingBrakeSet;

    await ProgressRepository.logInspection({
      equipmentType,
      completedAt: Date.now(),
      passed: !taggedOut,
      faultsDetected: taggedOut ? 1 : 0,
      totalFaults: taggedOut ? 1 : 0,
      taggedOut,
    });

    if (canResolveActiveFault) {
      const tNow = activeTelemetrySession.getElapsedSec();
      activeTelemetrySession.recordFaultResolved(tNow);
      replayRecorder.addEvent({
        tSec: tNow,
        x: state.telemetry.position[0],
        z: state.telemetry.position[2],
        type: 'FAULT_RESOLVED',
        severity: 'info',
        label: 'Falla Bloqueada (Tagout)',
        detail: 'Detención segura, horquillas abajo, freno aplicado y Tagout ejecutado.',
      });

      set((s) => ({
        activeFault: 'NONE',
        inspectionCompleted: true,
        taggedOut: true,
        isInspectionOpen: false,
        telemetry: {
          ...s.telemetry,
          activeFault: 'NONE',
        },
      }));

      const missionDef = resolveMissionDefinition(get().activeMissionId);
      for (const step of missionDef.steps) {
        if (step.id === 's-tagout' || step.id === 'm10-tagout' || step.id.endsWith('-tagout')) {
          get().markMissionStep(step.id);
        }
      }
      return;
    }

    set({
      inspectionCompleted: !taggedOut,
      taggedOut,
      isInspectionOpen: false,
    });
  },

  toggleMastTransparency: (force) =>
    set((state) => {
      if (isMissionCertExam(state.activeMissionId)) return state;
      const next = force !== undefined ? force : !state.mastTransparentMode;
      return {
        mastTransparentMode: next,
        telemetry: { ...state.telemetry, mastTransparentMode: next },
      };
    }),

  triggerAutoLevelForks: (force) =>
    set((state) => {
      const next = force !== undefined ? force : true;
      return {
        autoLevelRequested: next,
        telemetry: { ...state.telemetry, autoLevelActive: next },
      };
    }),

  setQuickReverseCamera: (active) =>
    set((state) => ({
      quickReverseCameraActive: active,
      telemetry: { ...state.telemetry, quickReverseLook: active },
    })),

  toggleParkingBrake: (force) =>
    set((state) => {
      const next = force !== undefined ? force : !state.parkingBrakeSet;
      return {
        parkingBrakeSet: next,
        telemetry: { ...state.telemetry, parkingBrakeSet: next },
      };
    }),

  toggleActiveAssists: (force) =>
    set((state) => {
      if (isMissionCertExam(state.activeMissionId)) return state;
      const next = force !== undefined ? force : !state.activeAssistsEnabled;
      return {
        activeAssistsEnabled: next,
        telemetry: { ...state.telemetry, activeAssistsEnabled: next },
      };
    }),

  cycleSimulatedFault: (specificFault) =>
    set((state) => {
      const nextFault =
        specificFault !== undefined
          ? specificFault
          : FAULT_CYCLE_ORDER[
              (FAULT_CYCLE_ORDER.indexOf(state.activeFault) + 1) % FAULT_CYCLE_ORDER.length
            ];
      const tNow = activeTelemetrySession.getElapsedSec();
      if (nextFault !== 'NONE') {
        activeTelemetrySession.recordFaultInjected(tNow);
        replayRecorder.addEvent({
          tSec: tNow,
          x: state.telemetry.position[0],
          z: state.telemetry.position[2],
          type: 'FAULT_INJECTED',
          severity: 'warning',
          label: `Falla: ${nextFault}`,
          detail: 'Anomalía inyectada en sistema del montacargas.',
        });
      }
      return {
        activeFault: nextFault,
        taggedOut: false,
        telemetry: { ...state.telemetry, activeFault: nextFault },
      };
    }),

  resolveActiveFaultWithTagout: () => {
    const state = get();
    if (
      state.activeFault === 'NONE' ||
      Math.abs(state.telemetry.speedKmh) >= 0.4 ||
      state.telemetry.forkHeightM > 0.35 ||
      !state.parkingBrakeSet
    ) {
      return false;
    }

    const tNow = activeTelemetrySession.getElapsedSec();
    activeTelemetrySession.recordFaultResolved(tNow);
    replayRecorder.addEvent({
      tSec: tNow,
      x: state.telemetry.position[0],
      z: state.telemetry.position[2],
      type: 'FAULT_RESOLVED',
      severity: 'info',
      label: 'Tagout Aplicado',
      detail: 'Equipo asegurado con protocolo LOTO / Tagout.',
    });

    set((s) => ({
      activeFault: 'NONE',
      taggedOut: true,
      telemetry: { ...s.telemetry, activeFault: 'NONE' },
    }));

    const missionDef = resolveMissionDefinition(get().activeMissionId);
    for (const step of missionDef.steps) {
      if (step.id === 's-tagout' || step.id === 'm10-tagout' || step.id.endsWith('-tagout')) {
        get().markMissionStep(step.id);
      }
    }
    return true;
  },

  toggleDockSecurement: (force) =>
    set((state) => {
      const next = force !== undefined ? force : !state.dockChocksPlaced;
      activeTelemetrySession.recordDockChockCompliance(next);
      return {
        dockChocksPlaced: next,
        dockPlateDeployed: next,
        telemetry: {
          ...state.telemetry,
          dockChocksPlaced: next,
          dockPlateDeployed: next,
        },
      };
    }),

  triggerSupervisorLock: (durationSec = 6) =>
    set((state) => ({
      supervisorLockUntilMs: Date.now() + durationSec * 1000,
      telemetry: {
        ...state.telemetry,
        supervisorLockRemainingSec: durationSec,
      },
    })),

  openDebriefing: async (fatalOverride, fatalReason) => {
    const state = get();

    // Si ya tenemos una sesión recién generada al completar la misión y no hay nuevo error fatal, abrirla directo
    if (!fatalOverride && state.currentDebriefSession && state.missionCompletedModal) {
      set({
        isDebriefingOpen: true,
        missionCompletedModal: null,
        isPaused: false,
        isInspectionOpen: false,
        isMissionSelectorOpen: false,
      });
      return;
    }

    if (fatalOverride) {
      const code: FatalErrorCode =
        typeof fatalOverride === 'string' ? fatalOverride : fatalOverride.code;
      const reason =
        typeof fatalOverride === 'string'
          ? fatalReason ?? 'Violación crítica con riesgo de fatalidad industrial.'
          : fatalOverride.reason ??
            fatalReason ??
            'Violación crítica con riesgo de fatalidad industrial.';
      activeTelemetrySession.recordFatalError(code, reason);
      replayRecorder.addEvent({
        tSec: activeTelemetrySession.getElapsedSec(),
        x: state.telemetry.position[0],
        z: state.telemetry.position[2],
        type: 'FATAL_ERROR',
        severity: 'fatal',
        label: `ERROR FATAL: ${code}`,
        detail: reason,
      });
    }

    const missionDef = resolveMissionDefinition(state.activeMissionId);
    const sessionUid = `simpro-v5-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    const summary = activeTelemetrySession.buildSessionSummary({
      sessionUid,
      missionId: missionDef.id,
      missionCode: missionDef.code,
      missionTitle: missionDef.title,
      operatorName: state.operatorProfile.fullName,
      operatorCode: state.operatorProfile.operatorCode,
      events: replayRecorder.getEvents(),
    });

    const bufferRecord = replayRecorder.exportBufferRecord(sessionUid);

    set({
      currentDebriefSession: summary,
      isDebriefingOpen: true,
      missionCompletedModal: null,
      isPaused: false,
      isInspectionOpen: false,
      isMissionSelectorOpen: false,
    });

    try {
      const [savedSession] = await Promise.all([
        ProgressRepository.saveTelemetrySession(summary),
        ProgressRepository.saveReplayBuffer(bufferRecord),
      ]);
      set((s) => ({
        currentDebriefSession: savedSession,
        recentTelemetrySessions: [savedSession, ...s.recentTelemetrySessions].slice(0, 20),
      }));
    } catch {
      // Mantiene sesión en memoria si IndexedDB no está disponible
    }
  },

  closeDebriefing: () => set({ isDebriefingOpen: false }),

  startReplay3D: async (sessionUid) => {
    const state = get();
    const targetUid = sessionUid ?? state.currentDebriefSession?.sessionUid ?? null;

    if (targetUid && (sessionUid || replayRecorder.getFrameCount() === 0)) {
      try {
        const storedBuffer = await ProgressRepository.loadReplayBuffer(targetUid);
        if (storedBuffer && storedBuffer.frameCount > 0) {
          replayRecorder.loadBufferRecord(storedBuffer);
        }
      } catch {
        // Usa el buffer activo en memoria como respaldo
      }
    }

    const durationSec = Math.max(
      0.5,
      replayRecorder.getDurationSec() || state.currentDebriefSession?.durationSec || 1
    );

    set({
      isDebriefingOpen: false,
      missionCompletedModal: null,
      isPaused: false,
      isInspectionOpen: false,
      isMissionSelectorOpen: false,
      replayPlayback: {
        isActive: true,
        isPlaying: true,
        speedMultiplier: 1,
        currentTimeSec: 0,
        durationSec,
        sessionUid: targetUid,
      },
    });
  },

  stopReplay3D: () =>
    set((state) => ({
      replayPlayback: {
        ...state.replayPlayback,
        isActive: false,
        isPlaying: false,
        currentTimeSec: 0,
      },
    })),

  setReplayPlaying: (playing) =>
    set((state) => {
      const atEnd =
        playing &&
        state.replayPlayback.durationSec > 0 &&
        state.replayPlayback.currentTimeSec >= state.replayPlayback.durationSec - 0.05;
      return {
        replayPlayback: {
          ...state.replayPlayback,
          isPlaying: playing,
          currentTimeSec: atEnd ? 0 : state.replayPlayback.currentTimeSec,
        },
      };
    }),

  setReplaySpeed: (speed) =>
    set((state) => ({
      replayPlayback: {
        ...state.replayPlayback,
        speedMultiplier: speed,
      },
    })),

  seekReplayTime: (timeSec) =>
    set((state) => {
      const maxDur = Math.max(0.1, state.replayPlayback.durationSec);
      const clamped = Math.max(0, Math.min(maxDur, timeSec));
      return {
        replayPlayback: {
          ...state.replayPlayback,
          currentTimeSec: clamped,
        },
      };
    }),

  triggerResetSimulator: () =>
    set((state) => {
      const missionDef = resolveMissionDefinition(state.activeMissionId);
      const exam = Boolean(missionDef.isCertificationExam);
      const presetFault: ActiveFaultType = missionDef.presetFault ?? 'NONE';

      activeTelemetrySession.reset(missionDef.id);
      replayRecorder.reset();
      if (presetFault !== 'NONE') {
        activeTelemetrySession.recordFaultInjected(0);
      }

      return {
        resetSignal: state.resetSignal + 1,
        oshaScore: 100,
        activeToastViolation: null,
        taggedOut: false,
        isPaused: false,
        isDebriefingOpen: false,
        currentDebriefSession: null,
        replayPlayback: INITIAL_REPLAY_PLAYBACK,
        dockChocksPlaced: false,
        dockPlateDeployed: false,
        parkingBrakeSet: false,
        autoLevelRequested: false,
        quickReverseCameraActive: false,
        supervisorLockUntilMs: 0,
        activeFault: presetFault,
        activeAssistsEnabled: exam ? false : true,
        mastTransparentMode: exam ? false : state.mastTransparentMode,
        missionStepsDone: {},
        missionCompletedModal: null,
        showLaserGuide: exam ? false : state.showLaserGuide,
        showStabilityOverlay: exam ? false : state.showStabilityOverlay,
        showMiniMap: exam ? false : state.showMiniMap,
        pallets: cloneInitialPallets(),
        telemetry: {
          ...INITIAL_TELEMETRY,
          seatbeltFastened: exam ? false : state.telemetry.seatbeltFastened,
          activeFault: presetFault,
          activeAssistsEnabled: exam ? false : true,
          mastTransparentMode: exam ? false : state.mastTransparentMode,
        },
      };
    }),

  selectMission: (missionId) =>
    set((state) => {
      const missionDef = resolveMissionDefinition(missionId);
      const exam = Boolean(missionDef.isCertificationExam);
      const presetFault: ActiveFaultType = missionDef.presetFault ?? 'NONE';

      activeTelemetrySession.reset(missionDef.id);
      replayRecorder.reset();
      if (presetFault !== 'NONE') {
        activeTelemetrySession.recordFaultInjected(0);
      }

      return {
        activeMissionId: missionDef.id,
        isMissionSelectorOpen: false,
        isDebriefingOpen: false,
        currentDebriefSession: null,
        replayPlayback: INITIAL_REPLAY_PLAYBACK,
        dockChocksPlaced: false,
        dockPlateDeployed: false,
        parkingBrakeSet: false,
        autoLevelRequested: false,
        quickReverseCameraActive: false,
        supervisorLockUntilMs: 0,
        activeFault: presetFault,
        activeAssistsEnabled: !exam,
        mastTransparentMode: false,
        resetSignal: state.resetSignal + 1,
        oshaScore: 100,
        activeToastViolation: null,
        taggedOut: false,
        missionStepsDone: {},
        missionCompletedModal: null,
        // En Modo Certificación se desactivan estrictamente todas las ayudas visuales
        showLaserGuide: !exam,
        showStabilityOverlay: !exam,
        showMiniMap: !exam,
        inspectionCompleted: exam ? false : state.inspectionCompleted,
        pallets: cloneInitialPallets(),
        telemetry: {
          ...INITIAL_TELEMETRY,
          seatbeltFastened: exam ? false : state.telemetry.seatbeltFastened,
          activeFault: presetFault,
          activeAssistsEnabled: !exam,
          mastTransparentMode: false,
        },
      };
    }),

  markMissionStep: (stepId) => {
    const state = get();
    if (state.missionStepsDone[stepId] || state.activeMissionId === 'free-play') return;

    const updatedSteps = { ...state.missionStepsDone, [stepId]: true };
    const missionDef = resolveMissionDefinition(state.activeMissionId);

    const allDone =
      missionDef !== undefined &&
      missionDef.steps.length > 0 &&
      missionDef.steps.every((s) => updatedSteps[s.id]);

    if (allDone && missionDef && !state.missionCompletedModal) {
      const sessionUid = `simpro-v5-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const summary = activeTelemetrySession.buildSessionSummary({
        sessionUid,
        missionId: missionDef.id,
        missionCode: missionDef.code,
        missionTitle: missionDef.title,
        operatorName: state.operatorProfile.fullName,
        operatorCode: state.operatorProfile.operatorCode,
        events: replayRecorder.getEvents(),
      });
      const bufferRecord = replayRecorder.exportBufferRecord(sessionUid);
      const finalScore = summary.compositeScore;

      Promise.all([
        ProgressRepository.saveMissionCompletion(missionDef.id, finalScore),
        ProgressRepository.saveTelemetrySession(summary),
        ProgressRepository.saveReplayBuffer(bufferRecord),
      ])
        .then(([missionRec, savedSession]) => {
          set((s) => ({
            missionRecords: { ...s.missionRecords, [missionDef.id]: missionRec },
            currentDebriefSession: savedSession,
            recentTelemetrySessions: [savedSession, ...s.recentTelemetrySessions].slice(0, 20),
          }));
        })
        .catch(() => {});

      soundEngine.playSuccessChime();
      set({
        missionStepsDone: updatedSteps,
        currentDebriefSession: summary,
        missionCompletedModal: {
          missionId: missionDef.id,
          title: missionDef.title,
          score: finalScore,
        },
      });
    } else {
      set({ missionStepsDone: updatedSteps });
    }
  },

  dismissMissionCompletedModal: () => set({ missionCompletedModal: null }),

  attachPallet: (palletId) => {
    const state = get();
    const pallet = state.pallets.find((p) => p.id === palletId);
    if (!pallet) return;

    soundEngine.playPalletLock(true);
    set({
      pallets: state.pallets.map((p) =>
        p.id === palletId ? { ...p, state: 'attached', placedBayId: null } : p
      ),
      telemetry: {
        ...state.telemetry,
        hasLoad: true,
        attachedPalletId: pallet.id,
        loadWeightKg: pallet.weightKg + (pallet.hiddenExtraMassKg ?? 0),
        loadCenterM: pallet.loadCenterM,
      },
    });
  },

  releasePallet: (palletId, worldPos, rotationY, bayId) => {
    const state = get();
    soundEngine.playPalletLock(false);
    set({
      pallets: state.pallets.map((p) =>
        p.id === palletId
          ? {
              ...p,
              state: bayId ? 'placed' : 'world',
              position: worldPos,
              rotationY,
              placedBayId: bayId,
            }
          : p
      ),
      telemetry: {
        ...state.telemetry,
        hasLoad: false,
        attachedPalletId: null,
        loadWeightKg: 0,
        loadCenterM: 0.6,
        palletSlipM: 0,
      },
    });
  },

  updateTelemetry: (partial) =>
    set((state) => ({
      telemetry: { ...state.telemetry, ...partial },
    })),

  registerViolations: (newViolations) => {
    if (newViolations.length === 0) return;
    let totalDeducted = 0;
    let hasCritical = false;

    for (const v of newViolations) {
      totalDeducted += v.pointsDeducted;
      if (v.severity === 'critical' || v.severity === 'fatal') hasCritical = true;
      activeTelemetrySession.recordViolation(v);
      ProgressRepository.logViolation(v).catch(() => {});
    }

    soundEngine.playOshaAlert(hasCritical);

    set((state) => ({
      oshaScore: Math.max(0, state.oshaScore - totalDeducted),
      violations: [...newViolations, ...state.violations].slice(0, 30),
      activeToastViolation: newViolations[0],
    }));
  },

  dismissToastViolation: () => set({ activeToastViolation: null }),
}));
