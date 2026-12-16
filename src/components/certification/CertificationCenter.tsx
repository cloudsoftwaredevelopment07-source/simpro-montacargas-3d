import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Gamepad2,
  Play,
  RotateCcw,
  Save,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { COURSE_MODULES } from '../../data/curriculum';
import { PRACTICE_MISSIONS } from '../../data/missions';
import { buildFinalExamQuestions } from '../../data/finalExam';
import {
  openPrintableCertificateReport,
  type BadgeMetadata,
} from '../../core/reports/CertificateGenerator';
import { usePlatformStore } from '../../store/usePlatformStore';
import { SimulatorBadge } from './SimulatorBadge';

export function CertificationCenter() {
  const operatorProfile = usePlatformStore((s) => s.operatorProfile);
  const quizRecords = usePlatformStore((s) => s.quizRecords);
  const missionRecords = usePlatformStore((s) => s.missionRecords);
  const inspectionCompleted = usePlatformStore((s) => s.inspectionCompleted);
  const bestFinalExam = usePlatformStore((s) => s.bestFinalExam);
  const violations = usePlatformStore((s) => s.violations);

  const saveOperatorProfile = usePlatformStore((s) => s.saveOperatorProfile);
  const recordFinalExam = usePlatformStore((s) => s.recordFinalExam);
  const selectMission = usePlatformStore((s) => s.selectMission);
  const setActiveView = usePlatformStore((s) => s.setActiveView);

  const [fullName, setFullName] = useState(operatorProfile.fullName);
  const [company, setCompany] = useState(operatorProfile.company);
  const [profileSavedToast, setProfileSavedToast] = useState(false);

  // Estado del Examen Integrador de 30 Preguntas
  const examQuestions = useMemo(() => buildFinalExamQuestions(), []);
  const [examActive, setExamActive] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(30 * 60);
  const [lastExamResult, setLastExamResult] = useState<{
    scorePercent: number;
    correctCount: number;
    passed: boolean;
    moduleBreakdown: Record<number, number>;
  } | null>(null);

  useEffect(() => {
    setFullName(operatorProfile.fullName);
    setCompany(operatorProfile.company);
  }, [operatorProfile.fullName, operatorProfile.company]);

  useEffect(() => {
    if (!examActive) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [examActive]);

  // Cálculos oficiales ponderados (40% Teoría / 15% Check List / 45% Práctica 3D)
  const readyModules = COURSE_MODULES.filter((m) => m.id >= 1 && m.id <= 6);
  const moduleQuizAvg =
    readyModules.reduce((acc, m) => acc + (quizRecords[m.id]?.bestScorePercent ?? 0), 0) /
    readyModules.length;
  const theoryScore = Math.round(
    bestFinalExam ? moduleQuizAvg * 0.4 + bestFinalExam.scorePercent * 0.6 : moduleQuizAvg
  );

  const inspectionScore = inspectionCompleted ? 100 : 0;

  const evaluatedMissions = PRACTICE_MISSIONS.filter((m) => m.id !== 'free-play');
  const coreMissionsDone = ['m1-safety-circuit', 'm2-rack-stowing', 'm3-ramp-delivery'].every(
    (id) => missionRecords[id]?.completed
  );
  const certExam3dRec = missionRecords['m4-pro-certification'];
  const completedMissionsCount = evaluatedMissions.filter(
    (m) => missionRecords[m.id]?.completed
  ).length;

  const avgAllMissions =
    evaluatedMissions.reduce((acc, m) => acc + (missionRecords[m.id]?.bestScore ?? 0), 0) /
    evaluatedMissions.length;
  const practiceScore = Math.round(
    certExam3dRec?.completed
      ? Math.max(avgAllMissions, certExam3dRec.bestScore)
      : avgAllMissions
  );

  const finalWeightedScore = Math.round(
    theoryScore * 0.4 + inspectionScore * 0.15 + practiceScore * 0.45
  );
  const approved = finalWeightedScore >= 80;

  // Badge del Simulador se desbloquea al completar la Prueba Práctica de Certificación O las 3 misiones base
  const badgeUnlocked = Boolean(certExam3dRec?.completed || coreMissionsDone);
  const badgeMeta: BadgeMetadata = {
    operatorName: operatorProfile.fullName,
    company: operatorProfile.company,
    serialCode: operatorProfile.operatorCode,
    tier: certExam3dRec?.completed ? 'ELITE' : 'PRO',
    score: practiceScore,
    issuedDate: new Date().toISOString().slice(0, 10),
    missionsCompleted: completedMissionsCount,
    totalMissions: evaluatedMissions.length,
  };

  const handleSaveProfile = async () => {
    await saveOperatorProfile(fullName, company);
    setProfileSavedToast(true);
    setTimeout(() => setProfileSavedToast(false), 2400);
  };

  const startFinalExam = () => {
    setAnswers({});
    setCurrentIdx(0);
    setSecondsLeft(30 * 60);
    setLastExamResult(null);
    setExamActive(true);
  };

  const finishFinalExam = async () => {
    let correctCount = 0;
    const totalsByMod: Record<number, { ok: number; total: number }> = {};

    for (const q of examQuestions) {
      const mId = q.moduleId ?? 1;
      if (!totalsByMod[mId]) totalsByMod[mId] = { ok: 0, total: 0 };
      totalsByMod[mId].total += 1;
      if (answers[q.id] === q.correctIndex) {
        correctCount += 1;
        totalsByMod[mId].ok += 1;
      }
    }

    const moduleBreakdown: Record<number, number> = {};
    for (const [k, v] of Object.entries(totalsByMod)) {
      moduleBreakdown[Number(k)] = Math.round((v.ok / v.total) * 100);
    }

    const scorePercent = Math.round((correctCount / examQuestions.length) * 100);
    const passed = scorePercent >= 80;

    await recordFinalExam({
      scorePercent,
      correctCount,
      totalQuestions: examQuestions.length,
      passed,
      moduleBreakdown,
      completedAt: Date.now(),
    });

    setLastExamResult({ scorePercent, correctCount, passed, moduleBreakdown });
    setExamActive(false);
  };

  const handleExportPdf = () => {
    openPrintableCertificateReport({
      profile: operatorProfile,
      theoryScore,
      inspectionScore,
      practiceScore,
      finalWeightedScore,
      approved,
      badgeUnlocked,
      quizRecords,
      missionRecords,
      bestFinalExam,
      recentViolations: violations,
    });
  };

  const formatClock = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Vista activa del Examen Integrador (30 preguntas)
  if (examActive) {
    const q = examQuestions[currentIdx];
    const answeredCount = Object.keys(answers).length;
    return (
      <div className="h-full overflow-y-auto bg-slate-950 p-6 lg:p-8">
        <div className="max-w-3xl mx-auto space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-mono uppercase text-amber-400 font-bold">
                Módulo 7 · Examen Teórico Integrador CPE (30 Preguntas)
              </span>
              <h2 className="text-lg font-bold text-white">
                Pregunta {currentIdx + 1} de {examQuestions.length} · MÓD-0{q.moduleId ?? 1}
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs font-bold text-amber-300">
                <Clock className="w-3.5 h-3.5" /> {formatClock(secondsLeft)}
              </span>
              <button
                onClick={() => setExamActive(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
              >
                Salir
              </button>
            </div>
          </div>

          {/* Barra de progreso */}
          <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
            <div
              className="h-full bg-amber-500 transition-all"
              style={{ width: `${Math.round((answeredCount / examQuestions.length) * 100)}%` }}
            />
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
            <p className="text-base font-semibold text-white leading-relaxed">
              {currentIdx + 1}. {q.question}
            </p>
            <div className="space-y-2.5">
              {q.options.map((opt, idx) => {
                const selected = answers[q.id] === idx;
                return (
                  <button
                    key={idx}
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                    className={`w-full text-left px-4 py-3 rounded-xl text-sm border transition-colors ${
                      selected
                        ? 'border-amber-500 bg-amber-500/15 text-amber-200 font-medium'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span className="font-mono text-xs mr-2 opacity-70">
                      {String.fromCharCode(65 + idx)})
                    </span>
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Navegación rápida y envío */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              disabled={currentIdx === 0}
              className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 disabled:opacity-35 text-xs font-semibold text-slate-200"
            >
              ← Anterior
            </button>

            <span className="text-xs font-mono text-slate-400">
              Respondidas: {answeredCount}/{examQuestions.length}
            </span>

            {currentIdx < examQuestions.length - 1 ? (
              <button
                onClick={() => setCurrentIdx((i) => i + 1)}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Siguiente →
              </button>
            ) : (
              <button
                onClick={finishFinalExam}
                disabled={answeredCount < examQuestions.length}
                className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-bold"
              >
                Finalizar y Calificar Examen ({answeredCount}/30)
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-slate-950 p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Encabezado Módulo 7 */}
        <div className="rounded-2xl border border-amber-500/35 bg-slate-900/80 p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-1.5">
            <span className="text-xs font-mono uppercase text-amber-400 font-bold">
              MÓD-07 · Centro de Certificación Integral Pro
            </span>
            <h1 className="text-2xl font-bold text-white">
              Evaluación Final, Badge del Simulador 3D y Constancia PDF
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Consolida tu calificación ponderada oficial (40 % Teoría · 15 % Inspección · 45 %
              Práctica 3D), supera la Prueba Práctica Sin Ayudas para desbloquear tu Badge Elite y
              genera tu reporte verificable en PDF.
            </p>
          </div>

          <button
            onClick={handleExportPdf}
            className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold flex items-center gap-2 shadow-lg shadow-emerald-500/20 shrink-0"
          >
            <FileText className="w-4 h-4" />
            Generar Reporte / Constancia PDF
          </button>
        </div>

        {/* Resultado inmediato tras rendir el examen integrador */}
        {lastExamResult && (
          <div
            className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
              lastExamResult.passed
                ? 'border-emerald-500/50 bg-emerald-500/10'
                : 'border-amber-500/50 bg-amber-500/10'
            }`}
          >
            <div className="space-y-1">
              <div className="text-sm font-bold text-white">
                Examen Integrador Finalizado: {lastExamResult.scorePercent}% (
                {lastExamResult.correctCount}/30 aciertos) —{' '}
                <span className={lastExamResult.passed ? 'text-emerald-400' : 'text-amber-300'}>
                  {lastExamResult.passed ? 'APROBADO' : 'REINTENTAR (META ≥ 80%)'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] font-mono text-slate-300">
                {Object.entries(lastExamResult.moduleBreakdown).map(([mod, pct]) => (
                  <span key={mod} className="px-2 py-0.5 rounded bg-slate-950/70 border border-slate-800">
                    MÓD-0{mod}: {pct}%
                  </span>
                ))}
              </div>
            </div>
            <button
              onClick={startFinalExam}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white flex items-center gap-1.5 border border-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Nuevo Intento
            </button>
          </div>
        )}

        {/* Grid Principal: Izquierda (Rúbrica + Exámenes + Perfil) | Derecha (Badge Oficial del Simulador) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            {/* Rúbrica Ponderada */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="text-[10px] font-mono uppercase text-slate-400">Teoría (40%)</div>
                <div className="text-2xl font-mono font-bold text-white mt-1">{theoryScore}%</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="text-[10px] font-mono uppercase text-slate-400">Check List (15%)</div>
                <div className="text-2xl font-mono font-bold text-white mt-1">
                  {inspectionScore}%
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="text-[10px] font-mono uppercase text-slate-400">Práctica 3D (45%)</div>
                <div className="text-2xl font-mono font-bold text-white mt-1">{practiceScore}%</div>
              </div>
              <div
                className={`rounded-xl border p-4 ${
                  approved
                    ? 'border-emerald-500/50 bg-emerald-500/10'
                    : 'border-amber-500/40 bg-amber-500/10'
                }`}
              >
                <div className="text-[10px] font-mono uppercase text-amber-300 font-bold">
                  Nota Final
                </div>
                <div className="text-2xl font-mono font-bold text-white mt-1">
                  {finalWeightedScore}%
                </div>
              </div>
            </div>

            {/* Tarjetas de Evaluaciones Oficiales del Módulo 7 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase text-sky-400 font-bold">
                      Evaluación Teórica Final
                    </span>
                    {bestFinalExam && (
                      <span className="text-xs font-mono font-bold text-emerald-400">
                        Mejor: {bestFinalExam.scorePercent}%
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-white">
                    Examen Integrador CPE (30 Preguntas)
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Cubre los 6 módulos oficiales (Anatomía, Física/Derating, Inspección, OSHA,
                    Rampas y Oleohidráulica). Tiempo sugerido: 30 minutos. Nota mínima: 80 %.
                  </p>
                </div>
                <button
                  onClick={startFinalExam}
                  className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Play className="w-4 h-4" />
                  {bestFinalExam ? 'Rendir Nuevo Intento' : 'Iniciar Examen de 30 Preguntas'}
                </button>
              </div>

              <div className="rounded-2xl border border-amber-500/40 bg-slate-900/80 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase text-amber-400 font-bold">
                      Evaluación Práctica 3D
                    </span>
                    {certExam3dRec?.completed && (
                      <span className="text-xs font-mono font-bold text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {certExam3dRec.bestScore}/100
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-white">
                    Prueba Práctica Sin Ayudas Visuales
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Sin guía láser, sin triángulo 3D y sin radar. Ejecuta Check List, estiba PAL-01
                    en RACK B2, sube rampa con PAL-02 a MUELLE 01 y estaciona en Zona Verde.
                  </p>
                </div>
                <button
                  onClick={() => {
                    selectMission('m4-pro-certification');
                    setActiveView('simulator');
                  }}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Gamepad2 className="w-4 h-4" />
                  {certExam3dRec?.completed
                    ? 'Repetir Prueba de Certificación 3D'
                    : 'Lanzar Prueba Práctica 3D'}
                </button>
              </div>
            </div>

            {/* Datos del Operador para el Badge y Constancia PDF */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-bold text-white">
                    Datos del Operador para Badge y Constancia PDF
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  ID: {operatorProfile.operatorCode}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400">Nombre Completo</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ej. Javier López"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 outline-none text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400">Empresa / Centro CPE</label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Ej. Capacitación Profesional Empresarial"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 outline-none text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-emerald-400">
                  {profileSavedToast ? '✓ Datos guardados y aplicados al Badge' : ''}
                </span>
                <button
                  onClick={handleSaveProfile}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 border border-slate-700"
                >
                  <Save className="w-3.5 h-3.5 text-amber-400" /> Guardar Datos
                </button>
              </div>
            </div>
          </div>

          {/* Columna Derecha: Badge Oficial de Finalización del Simulador + Estado de Requisitos */}
          <div className="lg:col-span-5 space-y-4">
            <SimulatorBadge
              unlocked={badgeUnlocked}
              metadata={badgeMeta}
              unlockHint={`Misiones 3D completadas: ${completedMissionsCount}/${evaluatedMissions.length}. Aprueba el Examen 3D o las 3 misiones base.`}
            />

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-white">
                <ClipboardCheck className="w-4 h-4 text-emerald-400" />
                Requisitos de Aprobación Integral Pro
              </div>
              <div className="space-y-1.5 text-slate-300">
                <div className="flex items-center justify-between">
                  <span>1. Teoría CPE (Mód. 1–6 + Examen 30)</span>
                  <span className="font-mono font-bold text-amber-400">{theoryScore}%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>2. Inspección Key-Off / Key-On</span>
                  <span className="font-mono font-bold text-amber-400">
                    {inspectionCompleted ? 'OK (100%)' : 'Pendiente'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>3. Simulador 3D ({completedMissionsCount}/{evaluatedMissions.length} misiones)</span>
                  <span className="font-mono font-bold text-amber-400">{practiceScore}%</span>
                </div>
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between font-bold">
                  <span className="flex items-center gap-1.5 text-white">
                    <Award className="w-4 h-4 text-emerald-400" /> Estatus de Certificación
                  </span>
                  <span className={approved ? 'text-emerald-400' : 'text-amber-300'}>
                    {approved ? 'APROBADO' : `Faltan ${Math.max(0, 80 - finalWeightedScore)} pts`}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
