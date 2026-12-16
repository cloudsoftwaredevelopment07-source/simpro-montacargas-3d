import { create } from 'zustand';
import { StabilityEngine } from '../core/stability/StabilityEngine';
import { ProgressRepository } from '../core/persistence/ProgressRepository';
import { soundEngine } from '../core/audio/SoundEngine';
import { INITIAL_PALLETS, PRACTICE_MISSIONS } from '../data/missions';
import type {
  AppView,
  CameraMode,
  EquipmentPowerType,
  FinalExamRecord,
  ForkliftTelemetry,
  MissionProgressRecord,
  ModuleQuizRecord,
  OperatorProfile,
  OshaViolation,
  PalletEntity,
} from '../types/platform';

const CAMERA_ORDER: CameraMode[] = ['third-person', 'cabin', 'forks', 'top-down', 'orbit'];

const DEFAULT_PROFILE: OperatorProfile = {
  id: 'default',
  fullName: 'Operador Industrial',
  company: 'Capacitación Profesional Empresarial (CPE)',
  operatorCode: 'SIMPRO-2026-PRO001',
  updatedAt: Date.now(),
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
  position: [0, 0.05, 11.5],
  stability: StabilityEngine.calculate({
    truckMassKg: 3400,
    loadMassKg: 0,
    forkHeightM: 0.18,
    mastTiltDeg: 3,
    loadCenterM: 0.6,
    speedMs: 0,
    angularVelRadS: 0,
  }),
};

function isMissionCertExam(missionId: string): boolean {
  return Boolean(PRACTICE_MISSIONS.find((m) => m.id === missionId)?.isCertificationExam);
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

  // Progreso y Certificación persistidos (Dexie.js v3)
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

  activeMissionId: 'm2-rack-stowing',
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
      ] = await Promise.all([
        ProgressRepository.loadAllCompletedLessons(),
        ProgressRepository.loadAllQuizScores(),
        ProgressRepository.getRecentViolations(15),
        ProgressRepository.loadAllMissionRecords(),
        ProgressRepository.loadOperatorProfile(),
        ProgressRepository.loadBestFinalExam(),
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
    set({ activeView: view, isPaused: false });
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
    const equipmentType = get().equipmentPowerType;
    await ProgressRepository.logInspection({
      equipmentType,
      completedAt: Date.now(),
      passed: !taggedOut,
      faultsDetected: taggedOut ? 1 : 0,
      totalFaults: taggedOut ? 1 : 0,
      taggedOut,
    });
    set({
      inspectionCompleted: !taggedOut,
      taggedOut,
      isInspectionOpen: false,
    });
  },

  triggerResetSimulator: () =>
    set((state) => {
      const exam = isMissionCertExam(state.activeMissionId);
      return {
        resetSignal: state.resetSignal + 1,
        oshaScore: 100,
        activeToastViolation: null,
        taggedOut: false,
        isPaused: false,
        missionStepsDone: {},
        missionCompletedModal: null,
        showLaserGuide: exam ? false : state.showLaserGuide,
        showStabilityOverlay: exam ? false : state.showStabilityOverlay,
        showMiniMap: exam ? false : state.showMiniMap,
        pallets: cloneInitialPallets(),
        telemetry: {
          ...INITIAL_TELEMETRY,
          seatbeltFastened: exam ? false : state.telemetry.seatbeltFastened,
        },
      };
    }),

  selectMission: (missionId) =>
    set((state) => {
      const exam = isMissionCertExam(missionId);
      return {
        activeMissionId: missionId,
        isMissionSelectorOpen: false,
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
        },
      };
    }),

  markMissionStep: (stepId) => {
    const state = get();
    if (state.missionStepsDone[stepId] || state.activeMissionId === 'free-play') return;

    const updatedSteps = { ...state.missionStepsDone, [stepId]: true };
    const missionDef = PRACTICE_MISSIONS.find((m) => m.id === state.activeMissionId);

    const allDone =
      missionDef !== undefined &&
      missionDef.steps.length > 0 &&
      missionDef.steps.every((s) => updatedSteps[s.id]);

    if (allDone && missionDef && !state.missionCompletedModal) {
      const finalScore = state.oshaScore;
      ProgressRepository.saveMissionCompletion(missionDef.id, finalScore)
        .then((record) => {
          set((s) => ({
            missionRecords: { ...s.missionRecords, [missionDef.id]: record },
          }));
        })
        .catch(() => {});

      soundEngine.playSuccessChime();
      set({
        missionStepsDone: updatedSteps,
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
        loadWeightKg: pallet.weightKg,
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
      if (v.severity === 'critical') hasCritical = true;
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
