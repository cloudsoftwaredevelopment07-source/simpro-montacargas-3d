import { motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
  Gamepad2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { COURSE_MODULES } from '../../data/curriculum';
import { PRACTICE_MISSIONS } from '../../data/missions';
import { usePlatformStore } from '../../store/usePlatformStore';
import { SimulatorBadge } from '../certification/SimulatorBadge';

export function DashboardView() {
  const completedLessonIds = usePlatformStore((s) => s.completedLessonIds);
  const quizRecords = usePlatformStore((s) => s.quizRecords);
  const missionRecords = usePlatformStore((s) => s.missionRecords);
  const bestFinalExam = usePlatformStore((s) => s.bestFinalExam);
  const operatorProfile = usePlatformStore((s) => s.operatorProfile);
  const oshaScore = usePlatformStore((s) => s.oshaScore);
  const inspectionCompleted = usePlatformStore((s) => s.inspectionCompleted);
  const setActiveView = usePlatformStore((s) => s.setActiveView);
  const selectModule = usePlatformStore((s) => s.selectModule);
  const selectLesson = usePlatformStore((s) => s.selectLesson);
  const selectMission = usePlatformStore((s) => s.selectMission);

  const theoryModules = COURSE_MODULES.filter((m) => m.id >= 1 && m.id <= 6);
  const totalLessons = theoryModules
    .flatMap((m) => m.sections)
    .flatMap((s) => s.lessons).length;
  const completedCount = completedLessonIds.length;
  const theoryProgress = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  const evaluatedMissions = PRACTICE_MISSIONS.filter((m) => m.id !== 'free-play');
  const completedMissionsCount = evaluatedMissions.filter(
    (m) => missionRecords[m.id]?.completed
  ).length;
  const coreDone = ['m1-safety-circuit', 'm2-rack-stowing', 'm3-ramp-delivery'].every(
    (id) => missionRecords[id]?.completed
  );
  const cert3dDone = Boolean(missionRecords['m4-pro-certification']?.completed);
  const badgeUnlocked = cert3dDone || coreDone;

  const moduleQuizAvg =
    theoryModules.reduce((acc, m) => acc + (quizRecords[m.id]?.bestScorePercent ?? 0), 0) /
    theoryModules.length;
  const theoryScore = Math.round(
    bestFinalExam ? moduleQuizAvg * 0.4 + bestFinalExam.scorePercent * 0.6 : moduleQuizAvg
  );
  const avgPractice = Math.round(
    evaluatedMissions.reduce((acc, m) => acc + (missionRecords[m.id]?.bestScore ?? 0), 0) /
      evaluatedMissions.length
  );
  const weightedScore = Math.round(
    theoryScore * 0.4 + (inspectionCompleted ? 100 : 0) * 0.15 + avgPractice * 0.45
  );

  const openModule = (moduleId: number) => {
    if (moduleId === 7) {
      setActiveView('certification');
      return;
    }
    selectModule(moduleId);
    const mod = COURSE_MODULES.find((m) => m.id === moduleId);
    const firstLesson = mod?.sections[0]?.lessons[0];
    if (firstLesson) selectLesson(firstLesson.id);
    setActiveView('classroom');
  };

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-slate-950 p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Hero Ejecutivo + Badge Compacto */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="xl:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/70 backdrop-blur-sm p-6 flex flex-col justify-between gap-5"
          >
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                SimPro Montacargas v5 Pro · Nivel Simulador Comercial · 7 Módulos CPE + 10 Misiones 3D
              </div>
              <h1 className="text-2xl lg:text-3xl font-bold text-white tracking-tight">
                Plataforma de Capacitación Segura en Montacargas
              </h1>
              <p className="text-sm text-slate-400 leading-relaxed">
                Sistema integral basado en el currículo oficial CPE y normativa OSHA 29 CFR
                1910.178. Completa los 6 módulos con laboratorios interactivos, aprueba las
                misiones 3D y certifícate con tu insignia descargable y reporte PDF.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => openModule(1)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold border border-slate-700 transition-colors"
              >
                <BookOpen className="w-4 h-4 text-amber-400" />
                Aula Virtual
              </button>
              <button
                onClick={() => setActiveView('simulator')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-lg shadow-amber-500/20 transition-colors"
              >
                <Gamepad2 className="w-4 h-4" />
                Abrir Simulador 3D
              </button>
              <button
                onClick={() => setActiveView('certification')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-bold border border-emerald-500/40 transition-colors"
              >
                <Award className="w-4 h-4" />
                Centro de Certificación
              </button>
            </div>
          </motion.div>

          <div className="xl:col-span-4 flex flex-col justify-center">
            <SimulatorBadge
              unlocked={badgeUnlocked}
              compact
              metadata={{
                operatorName: operatorProfile.fullName,
                company: operatorProfile.company,
                serialCode: operatorProfile.operatorCode,
                tier: cert3dDone ? 'ELITE' : 'PRO',
                score: avgPractice,
                issuedDate: new Date().toISOString().slice(0, 10),
                missionsCompleted: completedMissionsCount,
                totalMissions: evaluatedMissions.length,
              }}
              unlockHint={`Avance simulador: ${completedMissionsCount}/${evaluatedMissions.length}. Aprueba Examen 3D o Misiones 1–3.`}
            />
          </div>
        </div>

        {/* KPIs del Operador */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span>Currículo Teórico CPE</span>
              <BookOpen className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-mono font-bold text-white">{theoryProgress}%</div>
            <p className="text-xs text-slate-500 mt-1">
              {completedCount} de {totalLessons} lecciones completadas
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span>Misiones Prácticas 3D</span>
              <Compass className="w-4 h-4 text-sky-400" />
            </div>
            <div className="text-2xl font-mono font-bold text-white">
              {completedMissionsCount}/{evaluatedMissions.length}
            </div>
            <p className="text-xs text-slate-500 mt-1">Índice OSHA en vivo: {oshaScore}/100</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span>Inspección Pre-Operacional</span>
              <ShieldAlert
                className={`w-4 h-4 ${inspectionCompleted ? 'text-emerald-400' : 'text-amber-400'}`}
              />
            </div>
            <div className="text-lg font-bold text-white">
              {inspectionCompleted ? 'Aprobada' : 'Pendiente'}
            </div>
            <p className="text-xs text-slate-500 mt-1">Key-Off / Key-On + Diagnóstico Tagout</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span>Calificación Ponderada</span>
              <Award className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-mono font-bold text-white">{weightedScore}%</div>
            <p className="text-xs text-slate-500 mt-1">
              {weightedScore >= 80 ? 'Aprobado · Listo para PDF' : 'Meta mínima: 80% (40/15/45)'}
            </p>
          </div>
        </div>

        {/* Ruta Completa de los 7 Módulos (Todos Operativos) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">
              Ruta de Capacitación Integral (7 Módulos CPE Pro)
            </h2>
            <span className="text-xs text-emerald-400 font-mono flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> 7 de 7 Módulos 100% Operativos
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {COURSE_MODULES.map((mod) => {
              const isCert = mod.id === 7;
              const quizRec = quizRecords[mod.id];
              const modLessons = mod.sections.flatMap((s) => s.lessons);
              const doneInMod = modLessons.filter((l) => completedLessonIds.includes(l.id)).length;

              return (
                <div
                  key={mod.id}
                  className={`rounded-xl border p-5 flex flex-col justify-between transition-all ${
                    isCert
                      ? 'border-emerald-500/50 bg-gradient-to-br from-slate-900 to-emerald-950/25 hover:border-emerald-400'
                      : 'border-slate-700/90 bg-slate-900/90 hover:border-amber-400/70'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span
                        className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded ${
                          isCert
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                        }`}
                      >
                        {mod.code}
                      </span>
                      {isCert ? (
                        bestFinalExam ? (
                          <span className="flex items-center gap-1 text-xs text-emerald-400 font-mono font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Examen {bestFinalExam.scorePercent}%
                          </span>
                        ) : (
                          <span className="text-[11px] text-emerald-400 font-semibold">
                            Disponible ahora
                          </span>
                        )
                      ) : quizRec ? (
                        <span className="flex items-center gap-1 text-xs text-emerald-400 font-mono font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Quiz {quizRec.bestScorePercent}%
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 font-mono">
                          {doneInMod}/{modLessons.length} lecciones
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-white mb-1.5">{mod.title}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed mb-3">{mod.subtitle}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    {isCert ? (
                      <button
                        onClick={() => {
                          selectMission('m4-pro-certification');
                          setActiveView('simulator');
                        }}
                        className="text-[11px] text-amber-400 hover:text-amber-300 font-medium truncate"
                      >
                        Examen 3D Sin Ayudas →
                      </button>
                    ) : mod.linkedMissionId ? (
                      <button
                        onClick={() => {
                          selectMission(mod.linkedMissionId!);
                          setActiveView('simulator');
                        }}
                        className="text-[11px] text-sky-400 hover:text-sky-300 font-medium truncate"
                      >
                        Práctica 3D →
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-500 truncate">
                        {mod.practiceMissionTitle}
                      </span>
                    )}

                    <button
                      onClick={() => openModule(mod.id)}
                      className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                        isCert
                          ? 'text-emerald-400 hover:text-emerald-300'
                          : 'text-amber-400 hover:text-amber-300'
                      }`}
                    >
                      {isCert ? 'Certificarse' : 'Estudiar'} <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Aviso Normativo OSHA 29 CFR 1910.178(l) */}
        <div className="rounded-xl border border-sky-500/25 bg-slate-900/70 px-4 py-3 text-xs text-slate-300 flex items-start gap-2.5 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <p>
            <strong className="text-sky-300">Alcance Normativo OSHA 29 CFR 1910.178(l):</strong>{' '}
            SimPro Montacargas v5 Pro cubre instrucción formal y práctica virtual con telemetría
            diagnóstica y <strong className="text-white">complementa (no sustituye legalmente)</strong>{' '}
            la evaluación práctica presencial en el equipo real y centro de trabajo a cargo de un
            evaluador calificado del empleador.
          </p>
        </div>
      </div>
    </div>
  );
}
