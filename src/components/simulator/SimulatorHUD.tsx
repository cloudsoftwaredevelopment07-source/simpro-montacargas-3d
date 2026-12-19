import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertOctagon,
  AlertTriangle,
  BarChart3,
  BatteryCharging,
  Box,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Crosshair,
  Eye,
  Gamepad2,
  Gauge,
  Keyboard,
  Layers,
  Lock,
  Map as MapIcon,
  Pause,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { PRACTICE_MISSIONS, STORAGE_BAYS } from '../../data/missions';
import { liveWorldState } from '../../core/sim/liveWorldState';
import { usePlatformStore } from '../../store/usePlatformStore';
import { WarehouseMiniMap } from './WarehouseMiniMap';

const CAMERA_LABELS: Record<string, string> = {
  'third-person': '3.ª Persona',
  cabin: 'Cabina',
  forks: 'Horquillas',
  reverse: 'Reversa',
  'top-down': 'Cenital',
  orbit: 'Órbita',
};

const SURFACE_LABELS: Record<string, string> = {
  'dry-concrete': 'Concreto Seco',
  'steel-dockplate': 'Plancha Acero',
  'wet-floor': 'Piso Húmedo',
  'cold-storage-frost': 'Escarcha Fría',
};

const FAULT_LABELS: Record<string, string> = {
  NONE: 'Sin Falla',
  HYDRAULIC_PRESSURE_DROP: 'Caída Presión Hidráulica',
  BRAKE_FADE: 'Degradación Frenos (40%)',
  LOW_TIRE_PRESSURE: 'Baja Presión Neumático',
  HIDDEN_OVERLOAD: 'Sobrecarga Oculta',
};

export function SimulatorHUD() {
  const telemetry = usePlatformStore((s) => s.telemetry);
  const oshaScore = usePlatformStore((s) => s.oshaScore);
  const cameraMode = usePlatformStore((s) => s.cameraMode);
  const showStabilityOverlay = usePlatformStore((s) => s.showStabilityOverlay);
  const showLaserGuide = usePlatformStore((s) => s.showLaserGuide);
  const showMiniMap = usePlatformStore((s) => s.showMiniMap);
  const mastTransparentMode = usePlatformStore((s) => s.mastTransparentMode);
  const parkingBrakeSet = usePlatformStore((s) => s.parkingBrakeSet);
  const activeAssistsEnabled = usePlatformStore((s) => s.activeAssistsEnabled);
  const activeFault = usePlatformStore((s) => s.activeFault);
  const dockChocksPlaced = usePlatformStore((s) => s.dockChocksPlaced);
  const dockPlateDeployed = usePlatformStore((s) => s.dockPlateDeployed);
  const inspectionCompleted = usePlatformStore((s) => s.inspectionCompleted);
  const taggedOut = usePlatformStore((s) => s.taggedOut);
  const activeToast = usePlatformStore((s) => s.activeToastViolation);
  const activeMissionId = usePlatformStore((s) => s.activeMissionId);
  const missionStepsDone = usePlatformStore((s) => s.missionStepsDone);
  const pallets = usePlatformStore((s) => s.pallets);
  const equipmentPowerType = usePlatformStore((s) => s.equipmentPowerType);
  const replayActive = usePlatformStore((s) => s.replayPlayback.isActive);

  const cycleCamera = usePlatformStore((s) => s.cycleCamera);
  const toggleStabilityOverlay = usePlatformStore((s) => s.toggleStabilityOverlay);
  const toggleLaserGuide = usePlatformStore((s) => s.toggleLaserGuide);
  const toggleMiniMap = usePlatformStore((s) => s.toggleMiniMap);
  const toggleMastTransparency = usePlatformStore((s) => s.toggleMastTransparency);
  const triggerAutoLevelForks = usePlatformStore((s) => s.triggerAutoLevelForks);
  const toggleParkingBrake = usePlatformStore((s) => s.toggleParkingBrake);
  const toggleActiveAssists = usePlatformStore((s) => s.toggleActiveAssists);
  const cycleSimulatedFault = usePlatformStore((s) => s.cycleSimulatedFault);
  const resolveActiveFaultWithTagout = usePlatformStore((s) => s.resolveActiveFaultWithTagout);
  const toggleDockSecurement = usePlatformStore((s) => s.toggleDockSecurement);
  const toggleInspectionModal = usePlatformStore((s) => s.toggleInspectionModal);
  const toggleMissionSelector = usePlatformStore((s) => s.toggleMissionSelector);
  const togglePause = usePlatformStore((s) => s.togglePause);
  const toggleSeatbelt = usePlatformStore((s) => s.toggleSeatbelt);
  const triggerResetSimulator = usePlatformStore((s) => s.triggerResetSimulator);
  const dismissToastViolation = usePlatformStore((s) => s.dismissToastViolation);
  const openDebriefing = usePlatformStore((s) => s.openDebriefing);

  if (replayActive) return null;

  const activeMission =
    PRACTICE_MISSIONS.find((m) => m.id === activeMissionId) ?? PRACTICE_MISSIONS[0];
  const isExamMode = Boolean(activeMission.isCertificationExam);
  const nearbyPallet = pallets.find((p) => p.id === telemetry.nearbyPalletId);
  const nearbyBay = STORAGE_BAYS.find((b) => b.id === telemetry.nearbyBayId);

  const { stability } = telemetry;
  const svgX = Math.max(10, Math.min(110, 60 + stability.cgX * 45));
  const svgY = Math.max(10, Math.min(110, 105 - stability.cgZ * 87));

  const statusColor =
    stability.status === 'SAFE'
      ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
      : stability.status === 'CAUTION'
        ? 'text-amber-400 border-amber-500/40 bg-amber-500/10'
        : 'text-red-400 border-red-500/40 bg-red-500/15';

  const surfaceMu = telemetry.surfaceFrictionMu ?? 0.72;
  const surfaceLabel = SURFACE_LABELS[telemetry.surfaceType ?? 'dry-concrete'] ?? 'Concreto Seco';
  const battPct = Math.round(telemetry.batteryOrFuelPercent ?? 100);
  const palletSlipM = telemetry.palletSlipM ?? 0;
  const supervisorLockSec = telemetry.supervisorLockRemainingSec ?? 0;
  const dockSecured = dockChocksPlaced && dockPlateDeployed;
  const canQuickTagout =
    activeFault !== 'NONE' &&
    Math.abs(telemetry.speedKmh) < 0.4 &&
    telemetry.forkHeightM <= 0.35 &&
    parkingBrakeSet;

  return (
    <div className="pointer-events-none absolute inset-0 p-3 flex flex-col justify-between z-20">
      {/* ZONA SUPERIOR */}
      <div className="flex items-start justify-between gap-3">
        {/* Panel Izquierdo Compacto: Misión + Estado Operativo */}
        <div className="pointer-events-auto w-72 xl:w-80 rounded-xl border border-slate-800 bg-slate-950/85 backdrop-blur-md p-3 space-y-2 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => toggleMissionSelector(true)}
              className="text-[10px] font-mono uppercase tracking-wider text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1"
            >
              <Compass className="w-3.5 h-3.5" />
              {activeMission.code} · [M]
            </button>
            <div className="flex items-center gap-1.5">
              <span
                className={`text-[9px] font-mono px-1.5 py-0.5 rounded border flex items-center gap-1 ${
                  telemetry.gamepadConnected
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {telemetry.gamepadConnected ? (
                  <>
                    <Gamepad2 className="w-2.5 h-2.5" /> Gamepad
                  </>
                ) : (
                  <>
                    <Keyboard className="w-2.5 h-2.5" /> Teclado
                  </>
                )}
              </span>
              <span className="font-mono text-[11px] font-bold text-white">OSHA {oshaScore}</span>
            </div>
          </div>

          {isExamMode && (
            <div className="text-[9px] font-mono font-bold uppercase text-amber-300 bg-amber-500/15 border border-amber-500/40 rounded-lg px-2 py-1 flex items-center gap-1.5">
              <Lock className="w-3 h-3 shrink-0" />
              CERTIFICACIÓN · AYUDAS BLOQUEADAS
            </div>
          )}

          <div className="text-[11px] font-bold text-white leading-snug">{activeMission.title}</div>

          <ul className="space-y-0.5 border-t border-slate-800/80 pt-1.5 max-h-28 overflow-y-auto">
            {activeMission.steps.map((step) => {
              const done = !!missionStepsDone[step.id];
              return (
                <li
                  key={step.id}
                  className={`flex items-start gap-1.5 text-[10px] leading-tight ${
                    done ? 'text-emerald-400 line-through opacity-80' : 'text-slate-300'
                  }`}
                >
                  <CheckCircle2
                    className={`w-3 h-3 shrink-0 mt-0.5 ${
                      done ? 'text-emerald-400' : 'text-slate-600'
                    }`}
                  />
                  <span>{step.label}</span>
                </li>
              );
            })}
          </ul>

          {/* Chips de estado */}
          <div className="flex flex-wrap gap-1 text-[9px] font-mono pt-0.5">
            <button
              onClick={() => toggleInspectionModal(true)}
              className={`px-1.5 py-0.5 rounded border font-semibold ${
                inspectionCompleted
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
              }`}
            >
              {inspectionCompleted ? 'PreOp OK' : 'PreOp [I]'}
            </button>
            <button
              onClick={toggleSeatbelt}
              className={`px-1.5 py-0.5 rounded border font-semibold ${
                telemetry.seatbeltFastened
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-red-500/40 bg-red-500/15 text-red-300'
              }`}
            >
              {telemetry.seatbeltFastened ? 'Cinturón OK' : 'Cinturón [B]'}
            </button>
            <button
              onClick={() => toggleParkingBrake()}
              className={`px-1.5 py-0.5 rounded border font-semibold ${
                parkingBrakeSet
                  ? 'border-red-500/50 bg-red-500/20 text-red-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {parkingBrakeSet ? 'FRENO (P) [K]' : 'Libre [K]'}
            </button>
            {telemetry.hasLoad && (
              <span className="px-1.5 py-0.5 rounded border border-sky-500/40 bg-sky-500/15 text-sky-300 font-semibold">
                {telemetry.attachedPalletId} ({telemetry.loadWeightKg} kg)
              </span>
            )}
          </div>

          {/* Asistencias Activas SAS / Curve / Load */}
          <div className="rounded-lg bg-slate-900/80 border border-slate-800 px-2 py-1.5 flex items-center justify-between text-[9px] font-mono">
            <span className="text-slate-400">Asistencias [U]:</span>
            <div className="flex items-center gap-1">
              <span
                className={`px-1.5 py-0.5 rounded font-bold ${
                  stability.sasEngaged
                    ? 'bg-sky-500/25 text-sky-300 border border-sky-400/50'
                    : activeAssistsEnabled
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-slate-950 text-slate-600'
                }`}
              >
                SAS
              </span>
              <span
                className={`px-1.5 py-0.5 rounded font-bold ${
                  telemetry.curveAssistActive
                    ? 'bg-amber-500/25 text-amber-300 border border-amber-400/50'
                    : activeAssistsEnabled
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-slate-950 text-slate-600'
                }`}
              >
                CURVE
              </span>
              <span
                className={`px-1.5 py-0.5 rounded font-bold ${
                  stability.loadAssistState === 'LOCKED_OVERLOAD'
                    ? 'bg-red-500/25 text-red-300 border border-red-400/50'
                    : stability.loadAssistState === 'LIMIT_ACK'
                      ? 'bg-amber-500/25 text-amber-300'
                      : stability.loadAssistState === 'APPROACHING'
                        ? 'bg-yellow-500/20 text-yellow-200'
                        : 'bg-emerald-500/15 text-emerald-300'
                }`}
              >
                {stability.loadAssistState === 'NORMAL'
                  ? 'LOAD OK'
                  : stability.loadAssistState === 'APPROACHING'
                    ? '85%'
                    : stability.loadAssistState === 'LIMIT_ACK'
                      ? '95%'
                      : 'LOCK'}
              </span>
            </div>
          </div>

          {/* Alertas de Zona / Falla / Andén */}
          {activeFault !== 'NONE' && (
            <div className="text-[10px] font-semibold text-red-200 bg-red-500/20 border border-red-500/50 rounded-lg px-2 py-1.5 space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <Wrench className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>FALLA: {FAULT_LABELS[activeFault] ?? activeFault}</span>
              </div>
              <div className="text-[9px] text-red-100/85">
                Detener → Bajar horquillas → Freno [K] → Tagout [I]
              </div>
              {canQuickTagout && (
                <button
                  onClick={() => resolveActiveFaultWithTagout()}
                  className="w-full py-1 rounded bg-red-500 hover:bg-red-400 text-white font-mono font-bold text-[9px]"
                >
                  Aplicar Tagout Seguro Ahora
                </button>
              )}
            </div>
          )}

          {telemetry.nearDockZone && (
            <div
              className={`text-[10px] font-semibold rounded-lg px-2 py-1.5 flex items-center justify-between gap-1.5 border ${
                dockSecured
                  ? 'text-emerald-200 bg-emerald-500/15 border-emerald-500/40'
                  : 'text-amber-200 bg-amber-500/20 border-amber-500/50'
              }`}
            >
              <span>{dockSecured ? 'Cuñas + Plancha OK' : 'Andén sin asegurar'}</span>
              <button
                onClick={() => toggleDockSecurement()}
                className="px-1.5 py-0.5 rounded bg-slate-950/70 border border-current text-[9px] font-mono font-bold"
              >
                {dockSecured ? 'Retirar [F]' : 'Asegurar [F]'}
              </button>
            </div>
          )}

          {telemetry.nearOverheadHazard && (
            <div className="text-[10px] font-bold text-red-200 bg-red-500/20 border border-red-500/50 rounded-lg px-2 py-1 flex items-center gap-1.5 animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-red-400" />
              ¡ARRIBA! Mástil {telemetry.mastTopHeightM}m &gt; 2.60m
            </div>
          )}

          {telemetry.inRestrictedZone && (
            <div className="text-[10px] font-bold text-red-200 bg-red-500/20 border border-red-500/50 rounded-lg px-2 py-1">
              Área Restringida: desaloje Hidrante
            </div>
          )}

          {taggedOut && (
            <div className="text-[10px] font-bold text-red-300 bg-red-500/20 border border-red-500/50 rounded-lg px-2 py-1">
              EQUIPO BLOQUEADO (TAGOUT)
            </div>
          )}
        </div>

        {/* Centro: Supervisor Lock >6G, Toast OSHA, Prompts de Acople */}
        <div className="flex-1 flex flex-col items-center gap-2 px-2">
          {supervisorLockSec > 0 && (
            <div className="pointer-events-auto rounded-2xl border-2 border-red-500 bg-red-950/95 px-5 py-3 shadow-2xl text-center animate-pulse">
              <div className="flex items-center justify-center gap-2 text-red-300 font-mono font-black text-sm">
                <AlertOctagon className="w-5 h-5" />
                BLOQUEO DE SUPERVISOR (&gt;6G)
              </div>
              <p className="text-xs text-red-100 mt-0.5 font-mono">
                Tracción bloqueada por impacto severo · {supervisorLockSec.toFixed(1)} s
              </p>
            </div>
          )}

          <AnimatePresence>
            {activeToast && (
              <motion.div
                initial={{ opacity: 0, y: -14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                className="pointer-events-auto max-w-md rounded-xl border border-red-500/50 bg-slate-950/95 backdrop-blur-md px-3.5 py-2.5 shadow-2xl flex items-start gap-2.5"
              >
                <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1 text-[11px]">
                  <div className="font-bold text-red-300 flex items-center justify-between gap-2">
                    <span>{activeToast.title}</span>
                    <span className="font-mono text-red-400">-{activeToast.pointsDeducted}</span>
                  </div>
                  <p className="text-slate-300 mt-0.5 leading-snug">{activeToast.detail}</p>
                </div>
                <button
                  onClick={dismissToastViolation}
                  className="text-slate-500 hover:text-white text-xs font-bold"
                >
                  ✕
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {!telemetry.hasLoad && nearbyPallet && (
            <div
              className={`pointer-events-auto px-3.5 py-1.5 rounded-xl border backdrop-blur-md text-[11px] font-semibold flex items-center gap-2 shadow-lg ${
                telemetry.nearbyPalletCanEngage
                  ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-200'
                  : 'border-amber-500/40 bg-slate-950/90 text-amber-200'
              }`}
            >
              <Box className="w-3.5 h-3.5 shrink-0" />
              <span>
                {telemetry.nearbyPalletCanEngage
                  ? `${nearbyPallet.code} (${nearbyPallet.weightKg} kg) alineada`
                  : `${nearbyPallet.code}: ${telemetry.nearbyPalletReason}`}
              </span>
              {telemetry.nearbyPalletCanEngage && (
                <button
                  onClick={() => {
                    liveWorldState.pendingCoupleToggle = true;
                  }}
                  className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-mono font-bold text-[10px]"
                >
                  Acoplar [F]
                </button>
              )}
            </div>
          )}

          {telemetry.hasLoad && nearbyBay && (
            <div
              className={`pointer-events-auto px-3.5 py-1.5 rounded-xl border backdrop-blur-md text-[11px] font-semibold flex items-center gap-2 shadow-lg ${
                telemetry.nearbyBayAligned
                  ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-200'
                  : 'border-sky-500/40 bg-slate-950/90 text-sky-200'
              }`}
            >
              <Box className="w-3.5 h-3.5 shrink-0" />
              <span>
                {telemetry.nearbyBayAligned
                  ? `Alineado en ${nearbyBay.code}`
                  : `${nearbyBay.code}: ${(nearbyBay.position[1] + 0.14).toFixed(2)} m · [Z/X]`}
              </span>
              {telemetry.nearbyBayAligned && (
                <button
                  onClick={() => {
                    liveWorldState.pendingCoupleToggle = true;
                  }}
                  className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-mono font-bold text-[10px]"
                >
                  Estibar [F]
                </button>
              )}
            </div>
          )}
        </div>

        {/* Columna Superior Derecha: Botones Rápidos + MiniMapa */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex flex-wrap justify-end items-center gap-1 max-w-[420px]">
            <button
              onClick={() => toggleMissionSelector(true)}
              className="px-2 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-[11px] font-semibold text-amber-300 flex items-center gap-1 backdrop-blur-md"
            >
              <Compass className="w-3.5 h-3.5" /> [M]
            </button>
            <button
              onClick={cycleCamera}
              className="px-2 py-1.5 rounded-lg bg-slate-950/85 border border-slate-800 hover:border-amber-500/50 text-[11px] font-semibold text-slate-200 flex items-center gap-1 backdrop-blur-md"
              title="Cambiar cámara [C]"
            >
              <Camera className="w-3.5 h-3.5 text-sky-400" />
              {CAMERA_LABELS[cameraMode] ?? cameraMode}
            </button>
            <button
              onClick={() => toggleMastTransparency()}
              disabled={isExamMode}
              title="Mástil semitransparente [O]"
              className={`px-1.5 py-1.5 rounded-lg border text-[10px] font-mono font-bold backdrop-blur-md disabled:opacity-35 ${
                mastTransparentMode
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-slate-950/85 border-slate-800 text-slate-400'
              }`}
            >
              <Eye className="w-3.5 h-3.5 inline" /> O
            </button>
            <button
              onClick={() => triggerAutoLevelForks(true)}
              title="Auto-nivelar horquillas a 0° [N]"
              className="px-1.5 py-1.5 rounded-lg bg-slate-950/85 border border-slate-800 hover:border-emerald-500/50 text-[10px] font-mono font-bold text-slate-300"
            >
              N
            </button>
            <button
              onClick={() => toggleActiveAssists()}
              disabled={isExamMode}
              title="Alternar SAS / Curve / Load Assist [U]"
              className={`px-1.5 py-1.5 rounded-lg border text-[10px] font-mono font-bold disabled:opacity-35 ${
                activeAssistsEnabled
                  ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                  : 'bg-slate-950/85 border-slate-800 text-slate-400'
              }`}
            >
              U
            </button>
            <button
              onClick={() => cycleSimulatedFault()}
              title="Inyectar / cambiar falla simulada [J]"
              className={`px-1.5 py-1.5 rounded-lg border text-[10px] font-mono font-bold ${
                activeFault !== 'NONE'
                  ? 'bg-red-500/20 border-red-500/50 text-red-300'
                  : 'bg-slate-950/85 border-slate-800 text-slate-400'
              }`}
            >
              J
            </button>
            <button
              onClick={toggleLaserGuide}
              disabled={isExamMode}
              title="Guía láser [G]"
              className={`p-1.5 rounded-lg border disabled:opacity-35 ${
                showLaserGuide
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-slate-950/85 border-slate-800 text-slate-400'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={toggleStabilityOverlay}
              disabled={isExamMode}
              title="Polígono 3D [T]"
              className={`p-1.5 rounded-lg border disabled:opacity-35 ${
                showStabilityOverlay
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-950/85 border-slate-800 text-slate-400'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={toggleMiniMap}
              disabled={isExamMode}
              title="Radar bodega [V]"
              className={`p-1.5 rounded-lg border disabled:opacity-35 ${
                showMiniMap
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-slate-950/85 border-slate-800 text-slate-400'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => openDebriefing()}
              className="px-2 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 hover:bg-emerald-500/25 text-[11px] font-bold text-emerald-300 flex items-center gap-1"
              title="Abrir Debriefing 4 Pilares, Smart Spaghetti y Record & Replay 3D"
            >
              <BarChart3 className="w-3.5 h-3.5" /> Debriefing
            </button>
            <button
              onClick={triggerResetSimulator}
              title="Reiniciar escena"
              className="p-1.5 rounded-lg bg-slate-950/85 border border-slate-800 hover:border-slate-600 text-slate-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => togglePause(true)}
              title="Pausa y Controles [P]"
              className="p-1.5 rounded-lg bg-slate-950/85 border border-slate-800 hover:border-slate-600 text-slate-300"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>

          <WarehouseMiniMap />
        </div>
      </div>

      {/* ZONA INFERIOR */}
      <div className="flex items-end justify-between gap-3">
        {/* Clúster Izquierdo: Velocímetro + Hidráulica + Superficie + Energía */}
        <div className="pointer-events-auto rounded-xl border border-slate-800 bg-slate-950/85 backdrop-blur-md p-3 flex flex-wrap items-center gap-4 shadow-xl">
          <div className="text-center min-w-[66px]">
            <div className="flex items-center justify-center gap-1 text-[9px] font-mono text-slate-400 uppercase">
              <Gauge className="w-3 h-3 text-amber-400" /> Vel
            </div>
            <div className="text-2xl font-mono font-bold text-white leading-tight">
              {Math.abs(telemetry.speedKmh).toFixed(1)}
            </div>
            <div className="text-[9px] font-mono text-slate-500">
              {telemetry.reversing ? 'REVERSA' : 'km/h'}
            </div>
          </div>

          <div className="h-10 w-px bg-slate-800" />

          <div className="grid grid-cols-4 gap-3 text-[11px] font-mono">
            <div>
              <div className="text-[9px] text-slate-500 uppercase">Horq.</div>
              <div
                className={`font-bold ${
                  telemetry.forkHeightM > 0.35 && Math.abs(telemetry.speedKmh) > 1.8
                    ? 'text-red-400'
                    : 'text-white'
                }`}
              >
                {telemetry.forkHeightM.toFixed(2)}m
              </div>
            </div>
            <div>
              <div className="text-[9px] text-slate-500 uppercase">Mástil</div>
              <div className="font-bold text-white">{telemetry.mastTiltDeg}°</div>
            </div>
            <div>
              <div className="text-[9px] text-slate-500 uppercase">Lateral</div>
              <div className="font-bold text-sky-300">
                {telemetry.sideShiftM >= 0 ? '+' : ''}
                {Math.round(telemetry.sideShiftM * 100)}cm
              </div>
            </div>
            <div>
              <div className="text-[9px] text-slate-500 uppercase">Rampa</div>
              <div className="font-bold text-white">{telemetry.rampPitchDeg}°</div>
            </div>
          </div>

          <div className="h-10 w-px bg-slate-800 hidden md:block" />

          {/* Superficie μ + Energía kW/Wh */}
          <div className="hidden md:flex flex-col gap-1 min-w-[140px] text-[10px] font-mono">
            <div className="flex items-center justify-between gap-2">
              <span className={surfaceMu <= 0.28 ? 'text-sky-300 font-bold' : 'text-slate-300'}>
                {surfaceLabel}
              </span>
              <span className="px-1.5 py-0.2 rounded bg-slate-900 border border-slate-700 text-amber-300 font-bold">
                μ={surfaceMu.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <BatteryCharging className="w-3 h-3 text-emerald-400 shrink-0" />
              <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full ${
                    battPct > 40 ? 'bg-emerald-400' : battPct > 20 ? 'bg-amber-400' : 'bg-red-500'
                  }`}
                  style={{ width: `${battPct}%` }}
                />
              </div>
              <span className="text-slate-300 w-8 text-right">{battPct}%</span>
            </div>
            <div className="flex items-center justify-between text-[9px] text-slate-400">
              <span>{equipmentPowerType === 'electric' ? '48V' : 'GLP'} · {(telemetry.instantPowerKw ?? 0).toFixed(1)} kW</span>
              <span>{(telemetry.cumulativeEnergyWh ?? 0).toFixed(1)} Wh</span>
            </div>
          </div>

          {palletSlipM > 0.02 && (
            <div className="flex flex-col gap-0.5 text-[9px] font-mono min-w-[96px]">
              <span className="text-red-300 font-bold">
                Desliz.: {(palletSlipM * 100).toFixed(0)}/42 cm
              </span>
              <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-red-500"
                  style={{ width: `${Math.min(100, (palletSlipM / 0.42) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {telemetry.precisionMode && (
            <span className="px-2 py-1 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[9px] font-mono font-bold">
              PRECISIÓN
            </span>
          )}
        </div>

        {/* Clúster Derecho: StabilityEngine Pro (Triángulo / SAS) */}
        <div className="pointer-events-auto flex items-end gap-2.5">
          <div className="hidden xl:flex flex-col rounded-xl border border-slate-800 bg-slate-950/80 backdrop-blur-md px-3 py-2 text-[10px] text-slate-400 space-y-0.5">
            <div className="flex items-center gap-1.5 text-slate-200 font-semibold">
              <ClipboardCheck className="w-3 h-3 text-amber-400" /> Atajos v5 Pro
            </div>
            <div>
              <kbd className="px-1 rounded bg-slate-800 text-slate-200 font-mono">WASD</kbd> Manejar ·{' '}
              <kbd className="px-1 rounded bg-slate-800 text-slate-200 font-mono">↑↓QE</kbd> Mástil ·{' '}
              <kbd className="px-1 rounded bg-slate-800 text-sky-300 font-mono">ZX</kbd> Lateral
            </div>
            <div>
              <kbd className="px-1 rounded bg-slate-800 text-amber-300 font-mono">N</kbd> Nivel ·{' '}
              <kbd className="px-1 rounded bg-slate-800 text-amber-300 font-mono">O</kbd> Transp. ·{' '}
              <kbd className="px-1 rounded bg-slate-800 text-amber-300 font-mono">R</kbd> Atrás ·{' '}
              <kbd className="px-1 rounded bg-slate-800 text-red-300 font-mono">K</kbd> Freno
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/85 backdrop-blur-md p-2.5 w-56 shadow-xl">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] font-mono uppercase text-slate-400 font-bold">
                {stability.sasEngaged ? 'Toyota SAS™ Activo' : 'StabilityEngine Pro'}
              </span>
              <span
                className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${statusColor}`}
              >
                {stability.marginPercent}%
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <svg viewBox="0 0 120 120" className="w-16 h-16 shrink-0">
                {stability.sasEngaged ? (
                  <polygon
                    points="15,18 105,18 101,105 19,105"
                    fill="rgba(56, 189, 248, 0.16)"
                    stroke="#38BDF8"
                    strokeWidth="2.5"
                  />
                ) : (
                  <polygon
                    points="15,18 105,18 60,105"
                    fill="rgba(16, 185, 129, 0.12)"
                    stroke="#334155"
                    strokeWidth="2"
                  />
                )}
                <circle
                  cx={svgX}
                  cy={svgY}
                  r="6"
                  fill={
                    stability.status === 'SAFE'
                      ? stability.sasEngaged
                        ? '#38BDF8'
                        : '#10B981'
                      : stability.status === 'CAUTION'
                        ? '#F59E0B'
                        : '#EF4444'
                  }
                />
              </svg>

              <div className="text-[9.5px] font-mono space-y-0.5 text-slate-300 flex-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">LTR:</span>
                  <span className="font-bold text-white">{stability.ltr.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ZMP:</span>
                  <span className="font-bold text-white">{stability.zmpMarginM.toFixed(2)}m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Cap.:</span>
                  <span className="font-bold text-white">{stability.effectiveCapacityKg}kg</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Uso:</span>
                  <span className="font-bold text-white">{stability.loadUtilizationPercent}%</span>
                </div>
                <div className="flex items-center gap-1 text-emerald-400">
                  <ShieldCheck className="w-2.5 h-2.5" />
                  <span>{stability.status}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
