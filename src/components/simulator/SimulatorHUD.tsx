import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Box,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Crosshair,
  Gauge,
  Keyboard,
  Layers,
  Lock,
  Map as MapIcon,
  Pause,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { PRACTICE_MISSIONS, STORAGE_BAYS } from '../../data/missions';
import { liveWorldState } from '../../core/sim/liveWorldState';
import { usePlatformStore } from '../../store/usePlatformStore';
import { WarehouseMiniMap } from './WarehouseMiniMap';

const CAMERA_LABELS: Record<string, string> = {
  'third-person': '3.ª Persona',
  cabin: 'Cabina Operador',
  forks: 'Carro Horquillas',
  'top-down': 'Cenital (Barrido)',
  orbit: 'Órbita Libre',
};

export function SimulatorHUD() {
  const telemetry = usePlatformStore((s) => s.telemetry);
  const oshaScore = usePlatformStore((s) => s.oshaScore);
  const cameraMode = usePlatformStore((s) => s.cameraMode);
  const showStabilityOverlay = usePlatformStore((s) => s.showStabilityOverlay);
  const showLaserGuide = usePlatformStore((s) => s.showLaserGuide);
  const showMiniMap = usePlatformStore((s) => s.showMiniMap);
  const inspectionCompleted = usePlatformStore((s) => s.inspectionCompleted);
  const taggedOut = usePlatformStore((s) => s.taggedOut);
  const activeToast = usePlatformStore((s) => s.activeToastViolation);
  const activeMissionId = usePlatformStore((s) => s.activeMissionId);
  const missionStepsDone = usePlatformStore((s) => s.missionStepsDone);
  const pallets = usePlatformStore((s) => s.pallets);

  const cycleCamera = usePlatformStore((s) => s.cycleCamera);
  const toggleStabilityOverlay = usePlatformStore((s) => s.toggleStabilityOverlay);
  const toggleLaserGuide = usePlatformStore((s) => s.toggleLaserGuide);
  const toggleMiniMap = usePlatformStore((s) => s.toggleMiniMap);
  const toggleInspectionModal = usePlatformStore((s) => s.toggleInspectionModal);
  const toggleMissionSelector = usePlatformStore((s) => s.toggleMissionSelector);
  const togglePause = usePlatformStore((s) => s.togglePause);
  const toggleSeatbelt = usePlatformStore((s) => s.toggleSeatbelt);
  const triggerResetSimulator = usePlatformStore((s) => s.triggerResetSimulator);
  const dismissToastViolation = usePlatformStore((s) => s.dismissToastViolation);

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

  return (
    <div className="pointer-events-none absolute inset-0 p-4 flex flex-col justify-between z-20">
      {/* ZONA SUPERIOR */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto w-80 rounded-xl border border-slate-800 bg-slate-950/85 backdrop-blur-md p-3.5 space-y-2.5 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => toggleMissionSelector(true)}
              className="text-[10px] font-mono uppercase tracking-wider text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1"
            >
              <Compass className="w-3.5 h-3.5" />
              {activeMission.code} · Cambiar [M]
            </button>
            <span className="font-mono text-xs font-bold text-white">OSHA {oshaScore}/100</span>
          </div>

          {isExamMode && (
            <div className="text-[10px] font-mono font-bold uppercase text-amber-300 bg-amber-500/15 border border-amber-500/40 rounded-lg px-2.5 py-1 flex items-center gap-1.5">
              <Lock className="w-3 h-3 shrink-0" />
              MODO CERTIFICACIÓN · AYUDAS VISUALES BLOQUEADAS
            </div>
          )}

          <div className="text-xs font-bold text-white leading-snug">{activeMission.title}</div>

          <ul className="space-y-1 border-t border-slate-800/80 pt-2">
            {activeMission.steps.map((step) => {
              const done = !!missionStepsDone[step.id];
              return (
                <li
                  key={step.id}
                  className={`flex items-start gap-2 text-[11px] leading-tight ${
                    done ? 'text-emerald-400 line-through opacity-80' : 'text-slate-300'
                  }`}
                >
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                      done ? 'text-emerald-400' : 'text-slate-600'
                    }`}
                  />
                  <span>{step.label}</span>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap gap-1.5 text-[10px] pt-1">
            <button
              onClick={() => toggleInspectionModal(true)}
              className={`px-2 py-0.5 rounded border font-medium ${
                inspectionCompleted
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
              }`}
            >
              {inspectionCompleted ? 'Check List OK' : 'Check List [I]'}
            </button>
            <button
              onClick={toggleSeatbelt}
              className={`px-2 py-0.5 rounded border font-medium ${
                telemetry.seatbeltFastened
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-red-500/40 bg-red-500/15 text-red-300'
              }`}
            >
              {telemetry.seatbeltFastened ? 'Cinturón OK [B]' : 'Sin Cinturón [B]'}
            </button>
            {telemetry.hasLoad && (
              <span className="px-2 py-0.5 rounded border border-sky-500/40 bg-sky-500/15 text-sky-300 font-mono font-semibold">
                {telemetry.attachedPalletId} ({telemetry.loadWeightKg} kg)
              </span>
            )}
          </div>

          {telemetry.nearOverheadHazard && (
            <div className="text-[11px] font-bold text-red-200 bg-red-500/20 border border-red-500/50 rounded-lg px-2.5 py-1.5 flex items-center gap-2 animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-red-400" />
              ¡CUIDADO ARRIBA! Mástil {telemetry.mastTopHeightM}m &gt; Pórtico 2.60m
            </div>
          )}

          {telemetry.inRestrictedZone && (
            <div className="text-[11px] font-bold text-red-200 bg-red-500/20 border border-red-500/50 rounded-lg px-2.5 py-1.5 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-red-400" />
              Área Restringida: desaloje Salida de Emergencia
            </div>
          )}

          {telemetry.inWetZone && (
            <div className="text-[11px] font-semibold text-sky-300 bg-sky-500/15 border border-sky-500/40 rounded-lg px-2.5 py-1.5 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              Zona Húmeda: velocidad máx. 4.5 km/h
            </div>
          )}

          {telemetry.inRampZone && (
            <div className="text-[11px] font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/40 rounded-lg px-2.5 py-1.5 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              Rampa 10%: NO girar · Carga cuesta arriba
            </div>
          )}

          {telemetry.pedestrianDistanceM < 4.5 && (
            <div className="text-[11px] font-semibold text-lime-300 bg-lime-500/15 border border-lime-500/40 rounded-lg px-2.5 py-1.5 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              Peatón en pasillo ({telemetry.pedestrianDistanceM.toFixed(1)} m): ceda el paso
            </div>
          )}

          {taggedOut && (
            <div className="text-[11px] font-bold text-red-300 bg-red-500/20 border border-red-500/50 rounded-lg px-2.5 py-1.5">
              EQUIPO BLOQUEADO (TAGOUT)
            </div>
          )}
        </div>

        {/* Centro: Toast OSHA + Prompts de Acople */}
        <div className="flex-1 flex flex-col items-center gap-2">
          <AnimatePresence>
            {activeToast && (
              <motion.div
                initial={{ opacity: 0, y: -16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                className="pointer-events-auto max-w-md rounded-xl border border-red-500/50 bg-slate-950/95 backdrop-blur-md px-4 py-3 shadow-2xl flex items-start gap-3"
              >
                <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1 text-xs">
                  <div className="font-bold text-red-300 flex items-center justify-between gap-2">
                    <span>{activeToast.title}</span>
                    <span className="font-mono text-red-400">-{activeToast.pointsDeducted} pts</span>
                  </div>
                  <p className="text-slate-300 mt-0.5">{activeToast.detail}</p>
                  <p className="text-[10px] font-mono text-slate-500 mt-1">
                    Ref: {activeToast.normReference}
                  </p>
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
              className={`pointer-events-auto px-4 py-2 rounded-xl border backdrop-blur-md text-xs font-semibold flex items-center gap-2.5 shadow-lg ${
                telemetry.nearbyPalletCanEngage
                  ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-200'
                  : 'border-amber-500/40 bg-slate-950/90 text-amber-200'
              }`}
            >
              <Box className="w-4 h-4 shrink-0" />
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
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-mono font-bold text-[11px]"
                >
                  Acoplar [F]
                </button>
              )}
            </div>
          )}

          {telemetry.hasLoad && nearbyBay && (
            <div
              className={`pointer-events-auto px-4 py-2 rounded-xl border backdrop-blur-md text-xs font-semibold flex items-center gap-2.5 shadow-lg ${
                telemetry.nearbyBayAligned
                  ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-200'
                  : 'border-sky-500/40 bg-slate-950/90 text-sky-200'
              }`}
            >
              <Box className="w-4 h-4 shrink-0" />
              <span>
                {telemetry.nearbyBayAligned
                  ? `Alineado en ${nearbyBay.code} (${nearbyBay.label})`
                  : `${nearbyBay.code}: nivele a ${(nearbyBay.position[1] + 0.14).toFixed(2)} m · ajuste con Z/X`}
              </span>
              {telemetry.nearbyBayAligned && (
                <button
                  onClick={() => {
                    liveWorldState.pendingCoupleToggle = true;
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-mono font-bold text-[11px]"
                >
                  Estibar [F]
                </button>
              )}
            </div>
          )}
        </div>

        {/* Columna Superior Derecha */}
        <div className="flex flex-col items-end gap-2.5">
          <div className="pointer-events-auto flex flex-wrap justify-end items-center gap-1.5">
            <button
              onClick={() => toggleMissionSelector(true)}
              className="px-2.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-xs font-semibold text-amber-300 flex items-center gap-1.5 backdrop-blur-md"
            >
              <Compass className="w-3.5 h-3.5" />
              Misiones [M]
            </button>
            <button
              onClick={() => toggleInspectionModal(true)}
              className="px-2.5 py-2 rounded-xl bg-slate-950/85 border border-slate-800 hover:border-amber-500/50 text-xs font-semibold text-slate-200 flex items-center gap-1.5 backdrop-blur-md"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-amber-400" />
              [I]
            </button>
            <button
              onClick={cycleCamera}
              className="px-2.5 py-2 rounded-xl bg-slate-950/85 border border-slate-800 hover:border-amber-500/50 text-xs font-semibold text-slate-200 flex items-center gap-1.5 backdrop-blur-md"
            >
              <Camera className="w-3.5 h-3.5 text-sky-400" />
              {CAMERA_LABELS[cameraMode]} [C]
            </button>
            <button
              onClick={toggleLaserGuide}
              disabled={isExamMode}
              title={isExamMode ? 'Bloqueado en Examen de Certificación' : 'Guía Láser [G]'}
              className={`px-2 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1 backdrop-blur-md disabled:opacity-35 ${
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
              title={isExamMode ? 'Bloqueado en Examen de Certificación' : 'Triángulo 3D [T]'}
              className={`px-2 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1 backdrop-blur-md disabled:opacity-35 ${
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
              title={isExamMode ? 'Bloqueado en Examen de Certificación' : 'Radar Táctico [V]'}
              className={`px-2 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1 backdrop-blur-md disabled:opacity-35 ${
                showMiniMap
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-slate-950/85 border-slate-800 text-slate-400'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={triggerResetSimulator}
              title="Reiniciar escena"
              className="p-2 rounded-xl bg-slate-950/85 border border-slate-800 hover:border-slate-600 text-slate-300"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={() => togglePause(true)}
              title="Pausa y Controles [P]"
              className="p-2 rounded-xl bg-slate-950/85 border border-slate-800 hover:border-slate-600 text-slate-300"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <WarehouseMiniMap />
        </div>
      </div>

      {/* ZONA INFERIOR */}
      <div className="flex items-end justify-between gap-4">
        <div className="pointer-events-auto rounded-xl border border-slate-800 bg-slate-950/85 backdrop-blur-md p-4 flex items-center gap-5 shadow-xl">
          <div className="text-center min-w-[74px]">
            <div className="flex items-center justify-center gap-1 text-[10px] font-mono text-slate-400 uppercase">
              <Gauge className="w-3 h-3 text-amber-400" /> Velocidad
            </div>
            <div className="text-2xl font-mono font-bold text-white leading-tight">
              {Math.abs(telemetry.speedKmh).toFixed(1)}
            </div>
            <div className="text-[10px] font-mono text-slate-500">
              {telemetry.reversing ? 'REVERSA' : 'km/h'}
            </div>
          </div>

          <div className="h-10 w-px bg-slate-800" />

          <div className="grid grid-cols-4 gap-4 text-xs font-mono">
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Horquillas</div>
              <div
                className={`font-bold ${
                  telemetry.forkHeightM > 0.35 && Math.abs(telemetry.speedKmh) > 1.8
                    ? 'text-red-400'
                    : 'text-white'
                }`}
              >
                {telemetry.forkHeightM.toFixed(2)} m
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Mástil</div>
              <div className="font-bold text-white">{telemetry.mastTiltDeg}°</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Lateral</div>
              <div className="font-bold text-sky-300">
                {telemetry.sideShiftM >= 0 ? '+' : ''}
                {Math.round(telemetry.sideShiftM * 100)} cm
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Pendiente</div>
              <div className="font-bold text-white">{telemetry.rampPitchDeg}°</div>
            </div>
          </div>

          {telemetry.precisionMode && (
            <span className="px-2 py-1 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[10px] font-mono font-bold">
              PRECISIÓN
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex items-end gap-3">
          <div className="hidden xl:block rounded-xl border border-slate-800 bg-slate-950/80 backdrop-blur-md px-3.5 py-2.5 text-[11px] text-slate-400 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-200 font-semibold mb-1">
              <Keyboard className="w-3.5 h-3.5 text-amber-400" /> Controles Elite
            </div>
            <div>
              <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-200 font-mono">WASD</kbd>{' '}
              Conducir ·{' '}
              <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-200 font-mono">Shift</kbd>{' '}
              Precisión
            </div>
            <div>
              <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-200 font-mono">↑ ↓</kbd>{' '}
              Altura ·{' '}
              <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-200 font-mono">Q E</kbd>{' '}
              Mástil ·{' '}
              <kbd className="px-1 py-0.5 rounded bg-slate-800 text-sky-300 font-mono">Z X</kbd>{' '}
              Lateral
            </div>
            <div>
              <kbd className="px-1 py-0.5 rounded bg-slate-800 text-amber-300 font-mono">F</kbd>{' '}
              Estibar ·{' '}
              <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-200 font-mono">H</kbd>{' '}
              Claxon ·{' '}
              <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-200 font-mono">V</kbd>{' '}
              Radar
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/85 backdrop-blur-md p-3 w-52 shadow-xl">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-mono uppercase text-slate-400 font-bold">
                StabilityEngine Pro
              </span>
              <span
                className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${statusColor}`}
              >
                {stability.marginPercent}%
              </span>
            </div>

            <div className="flex items-center gap-3">
              <svg viewBox="0 0 120 120" className="w-20 h-20 shrink-0">
                <polygon
                  points="15,18 105,18 60,105"
                  fill="rgba(16, 185, 129, 0.12)"
                  stroke="#334155"
                  strokeWidth="2"
                />
                <circle cx="15" cy="18" r="3.5" fill="#64748B" />
                <circle cx="105" cy="18" r="3.5" fill="#64748B" />
                <circle cx="60" cy="105" r="3.5" fill="#64748B" />
                <circle
                  cx={svgX}
                  cy={svgY}
                  r="6"
                  fill={
                    stability.status === 'SAFE'
                      ? '#10B981'
                      : stability.status === 'CAUTION'
                        ? '#F59E0B'
                        : '#EF4444'
                  }
                />
              </svg>

              <div className="text-[10px] font-mono space-y-1 text-slate-300">
                <div>
                  <span className="text-slate-500">Cap. Efectiva:</span>
                  <div className="font-bold text-white">{stability.effectiveCapacityKg} kg</div>
                </div>
                <div>
                  <span className="text-slate-500">Uso Carga:</span>
                  <div className="font-bold text-white">{stability.loadUtilizationPercent}%</div>
                </div>
                <div className="flex items-center gap-1 text-emerald-400">
                  <ShieldCheck className="w-3 h-3" />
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
