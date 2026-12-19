import { Award, CheckCircle2, Compass, Download, Lock, Play, RotateCcw, Trophy, X } from 'lucide-react';
import { PRACTICE_MISSIONS } from '../../data/missions';
import { downloadBadgePng, type BadgeMetadata } from '../../core/reports/CertificateGenerator';
import { usePlatformStore } from '../../store/usePlatformStore';
import { SimulatorBadge } from '../certification/SimulatorBadge';

export function MissionPanel() {
  const isSelectorOpen = usePlatformStore((s) => s.isMissionSelectorOpen);
  const activeMissionId = usePlatformStore((s) => s.activeMissionId);
  const missionRecords = usePlatformStore((s) => s.missionRecords);
  const missionCompletedModal = usePlatformStore((s) => s.missionCompletedModal);
  const operatorProfile = usePlatformStore((s) => s.operatorProfile);

  const toggleMissionSelector = usePlatformStore((s) => s.toggleMissionSelector);
  const selectMission = usePlatformStore((s) => s.selectMission);
  const dismissMissionCompletedModal = usePlatformStore((s) => s.dismissMissionCompletedModal);
  const triggerResetSimulator = usePlatformStore((s) => s.triggerResetSimulator);
  const setActiveView = usePlatformStore((s) => s.setActiveView);
  const openDebriefing = usePlatformStore((s) => s.openDebriefing);

  const evaluatedMissions = PRACTICE_MISSIONS.filter((m) => m.id !== 'free-play');
  const completedCount = evaluatedMissions.filter((m) => missionRecords[m.id]?.completed).length;
  const coreDone = ['m1-safety-circuit', 'm2-rack-stowing', 'm3-ramp-delivery'].every(
    (id) => missionRecords[id]?.completed
  );
  const badgeUnlocked = Boolean(
    missionRecords['m4-pro-certification']?.completed ||
      coreDone ||
      missionCompletedModal?.missionId === 'm4-pro-certification'
  );

  const badgeMeta: BadgeMetadata = {
    operatorName: operatorProfile.fullName,
    company: operatorProfile.company,
    serialCode: operatorProfile.operatorCode,
    tier:
      missionCompletedModal?.missionId === 'm4-pro-certification' ||
      missionRecords['m4-pro-certification']?.completed
        ? 'ELITE'
        : 'PRO',
    score: missionCompletedModal?.score ?? 100,
    issuedDate: new Date().toISOString().slice(0, 10),
    missionsCompleted: Math.max(completedCount, 1),
    totalMissions: evaluatedMissions.length,
  };

  return (
    <>
      {/* Modal Selector de Misiones */}
      {isSelectorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Compass className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="text-lg font-bold text-white">
                    10 Misiones Progresivas 3D + Libre + Examen de Certificación
                  </h2>
                  <p className="text-xs text-slate-400">
                    Centro Logístico 66×56 m · Telemetría 4 Pilares, Smart Spaghetti y Record &amp; Replay 3D ({completedCount}/{evaluatedMissions.length} aprobadas)
                  </p>
                </div>
              </div>
              <button
                onClick={() => toggleMissionSelector(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {PRACTICE_MISSIONS.map((m) => {
                const isActive = m.id === activeMissionId;
                const rec = missionRecords[m.id];
                return (
                  <div
                    key={m.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between transition-all ${
                      m.isCertificationExam
                        ? 'md:col-span-2 border-amber-500/60 bg-gradient-to-r from-amber-500/10 via-slate-950/90 to-emerald-500/10'
                        : isActive
                          ? 'border-amber-500 bg-amber-500/10'
                          : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                            m.isCertificationExam
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-800 text-amber-400'
                          }`}
                        >
                          {m.code} · {m.moduleRef}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                          {m.isCertificationExam && <Lock className="w-3 h-3 text-amber-400" />}
                          {m.difficulty}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">{m.title}</h3>
                      <p className="text-xs text-slate-400 leading-relaxed">{m.description}</p>
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between">
                      {rec?.completed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mejor: {rec.bestScore}/100
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">Sin completar</span>
                      )}

                      <button
                        onClick={() => selectMission(m.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" /> {isActive ? 'Reiniciar' : 'Iniciar'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Misión Completada + Badge + Estudio Debriefing 4 Pilares */}
      {missionCompletedModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-emerald-500/50 bg-slate-900 p-6 text-center shadow-2xl space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto">
              <Trophy className="w-7 h-7 text-emerald-400" />
            </div>
            <div>
              <span className="text-xs font-mono uppercase text-emerald-400 font-bold">
                {missionCompletedModal.missionId === 'm4-pro-certification'
                  ? '¡PRUEBA DE CERTIFICACIÓN 3D SUPERADA!'
                  : 'Misión Práctica Aprobada'}
              </span>
              <h2 className="text-xl font-bold text-white mt-1">{missionCompletedModal.title}</h2>
            </div>

            <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 flex items-center justify-center gap-3">
              <Award className="w-5 h-5 text-amber-400" />
              <div className="text-left">
                <div className="text-[10px] font-mono uppercase text-slate-500">
                  Puntaje Compuesto 4 Pilares
                </div>
                <div className="text-2xl font-mono font-bold text-white">
                  {missionCompletedModal.score} / 100
                </div>
              </div>
            </div>

            {badgeUnlocked && (
              <SimulatorBadge unlocked={true} metadata={badgeMeta} compact />
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                onClick={() => openDebriefing()}
                className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
              >
                Ver Debriefing 4 Pilares y Replay 3D
              </button>
              <button
                onClick={triggerResetSimulator}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Repetir
              </button>
              {badgeUnlocked && (
                <button
                  onClick={() => downloadBadgePng(badgeMeta)}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Badge PNG
                </button>
              )}
              <button
                onClick={() => {
                  dismissMissionCompletedModal();
                  if (badgeUnlocked) {
                    setActiveView('certification');
                  } else {
                    toggleMissionSelector(true);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
              >
                {badgeUnlocked ? 'Certificación y PDF' : 'Siguiente Misión'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
