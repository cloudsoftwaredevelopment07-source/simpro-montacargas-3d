import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { COURSE_MODULES } from '../../data/curriculum';
import { usePlatformStore } from '../../store/usePlatformStore';
import { AnatomyLab } from './labs/AnatomyLab';
import { PhysicsLeverLab } from './labs/PhysicsLeverLab';
import { PlantAuditLab } from './labs/PlantAuditLab';
import { HydraulicsLab } from './labs/HydraulicsLab';
import type { InteractiveLabType } from '../../types/platform';

function EmbeddedLab({ labType }: { labType: InteractiveLabType }) {
  if (labType === 'anatomy') return <AnatomyLab />;
  if (labType === 'physics') return <PhysicsLeverLab />;
  if (labType === 'plant-audit') return <PlantAuditLab />;
  return <HydraulicsLab />;
}

export function ClassroomView() {
  const selectedModuleId = usePlatformStore((s) => s.selectedModuleId);
  const selectedLessonId = usePlatformStore((s) => s.selectedLessonId);
  const completedLessonIds = usePlatformStore((s) => s.completedLessonIds);
  const quizRecords = usePlatformStore((s) => s.quizRecords);
  const selectModule = usePlatformStore((s) => s.selectModule);
  const selectLesson = usePlatformStore((s) => s.selectLesson);
  const completeLesson = usePlatformStore((s) => s.completeLesson);
  const recordQuizScore = usePlatformStore((s) => s.recordQuizScore);
  const setActiveView = usePlatformStore((s) => s.setActiveView);
  const selectMission = usePlatformStore((s) => s.selectMission);

  const [showQuiz, setShowQuiz] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedScore, setSubmittedScore] = useState<number | null>(null);

  const activeModule = useMemo(
    () => COURSE_MODULES.find((m) => m.id === selectedModuleId) ?? COURSE_MODULES[0],
    [selectedModuleId]
  );

  const allLessons = useMemo(
    () => activeModule.sections.flatMap((sec) => sec.lessons),
    [activeModule]
  );

  const activeLessonIndex = useMemo(() => {
    const idx = allLessons.findIndex((l) => l.id === selectedLessonId);
    return idx >= 0 ? idx : 0;
  }, [allLessons, selectedLessonId]);

  const activeLesson = allLessons[activeLessonIndex] ?? null;

  const handleSelectModule = (moduleId: number) => {
    if (moduleId === 7) {
      setActiveView('certification');
      return;
    }
    selectModule(moduleId);
    setShowQuiz(false);
    setSubmittedScore(null);
    setAnswers({});
    const mod = COURSE_MODULES.find((m) => m.id === moduleId);
    const firstLesson = mod?.sections[0]?.lessons[0];
    if (firstLesson) {
      selectLesson(firstLesson.id);
    }
  };

  const handleLaunchPractice = (missionId?: string) => {
    if (missionId) selectMission(missionId);
    setActiveView('simulator');
  };

  const handleSubmitQuiz = async () => {
    if (activeModule.quiz.length === 0) return;
    let correct = 0;
    for (const q of activeModule.quiz) {
      if (answers[q.id] === q.correctIndex) correct += 1;
    }
    const percent = Math.round((correct / activeModule.quiz.length) * 100);
    setSubmittedScore(percent);
    await recordQuizScore(activeModule.id, percent);
  };

  const goPrevLesson = () => {
    if (activeLessonIndex > 0) {
      setShowQuiz(false);
      selectLesson(allLessons[activeLessonIndex - 1].id);
    }
  };

  const goNextLesson = async () => {
    if (activeLesson) await completeLesson(activeLesson.id);
    if (activeLessonIndex < allLessons.length - 1) {
      selectLesson(allLessons[activeLessonIndex + 1].id);
    } else if (activeModule.quiz.length > 0) {
      setShowQuiz(true);
      setSubmittedScore(null);
      setAnswers({});
    }
  };

  return (
    <div className="h-full flex overflow-hidden bg-slate-950">
      <aside className="w-80 border-r border-slate-800 bg-slate-900/60 overflow-y-auto p-4 space-y-4 shrink-0">
        <div>
          <h2 className="text-xs font-mono uppercase tracking-wider text-amber-400 font-bold">
            Currículo Oficial CPE Pro
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            7 módulos activos · 4 laboratorios · Certificación
          </p>
        </div>

        <div className="space-y-2">
          {COURSE_MODULES.map((mod) => {
            const isSelected = mod.id === activeModule.id;
            const isCert = mod.id === 7;
            const modLessons = mod.sections.flatMap((s) => s.lessons);
            const modDoneCount = modLessons.filter((l) => completedLessonIds.includes(l.id)).length;

            return (
              <div
                key={mod.id}
                className={`rounded-xl border transition-colors ${
                  isCert
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : isSelected
                      ? 'border-amber-500/50 bg-slate-900'
                      : 'border-slate-800/80 bg-slate-950/40'
                }`}
              >
                <button
                  onClick={() => handleSelectModule(mod.id)}
                  className="w-full text-left p-3 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-mono font-bold ${
                          isCert ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {mod.code}
                      </span>
                      {!isCert && (
                        <span className="text-[10px] font-mono text-slate-500">
                          {modDoneCount}/{modLessons.length}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-white leading-snug">
                      {mod.title}
                    </div>
                  </div>
                  {isCert && <Award className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />}
                </button>

                {isSelected && !isCert && (
                  <div className="px-3 pb-3 space-y-2 border-t border-slate-800/80 pt-2">
                    {mod.sections.map((sec) => (
                      <div key={sec.id} className="space-y-1">
                        <div className="text-[10px] font-mono uppercase text-slate-500 px-1">
                          {sec.code} {sec.title}
                        </div>
                        {sec.lessons.map((lesson) => {
                          const done = completedLessonIds.includes(lesson.id);
                          const active = !showQuiz && activeLesson?.id === lesson.id;
                          return (
                            <button
                              key={lesson.id}
                              onClick={() => {
                                setShowQuiz(false);
                                selectLesson(lesson.id);
                              }}
                              className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                                active
                                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                  : 'text-slate-300 hover:bg-slate-800/80'
                              }`}
                            >
                              <span className="truncate">
                                <span className="font-mono text-[10px] mr-1.5 opacity-70">
                                  {lesson.code}
                                </span>
                                {lesson.title}
                              </span>
                              {done && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ))}

                    {mod.quiz.length > 0 && (
                      <button
                        onClick={() => {
                          setShowQuiz(true);
                          setSubmittedScore(null);
                          setAnswers({});
                        }}
                        className={`w-full mt-2 px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors ${
                          showQuiz
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-800/80 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                          Evaluación del Módulo ({mod.quiz.length})
                        </span>
                        {quizRecords[mod.id] && (
                          <span className="font-mono text-[11px] text-emerald-400">
                            {quizRecords[mod.id].bestScorePercent}%
                          </span>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6 lg:p-10">
        <div className="max-w-4xl mx-auto">
          {showQuiz ? (
            <div className="space-y-6">
              <div>
                <span className="text-xs font-mono text-emerald-400 uppercase font-bold">
                  Evaluación Teórica · {activeModule.code}
                </span>
                <h1 className="text-2xl font-bold text-white mt-1">{activeModule.title}</h1>
              </div>

              <div className="space-y-5">
                {activeModule.quiz.map((q, idx) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3"
                  >
                    <p className="text-sm font-semibold text-white">
                      {idx + 1}. {q.question}
                    </p>
                    <div className="space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const selected = answers[q.id] === optIdx;
                        const isRight = submittedScore !== null && optIdx === q.correctIndex;
                        const isWrong =
                          submittedScore !== null && selected && optIdx !== q.correctIndex;
                        return (
                          <button
                            key={optIdx}
                            onClick={() =>
                              submittedScore === null &&
                              setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                            }
                            className={`w-full text-left px-4 py-2.5 rounded-lg text-xs border transition-colors ${
                              isRight
                                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                                : isWrong
                                  ? 'border-red-500 bg-red-500/15 text-red-200'
                                  : selected
                                    ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {submittedScore !== null && (
                      <div className="text-xs text-slate-300 bg-slate-950/80 border border-slate-800 rounded-lg p-3">
                        <span className="font-semibold text-emerald-400">Explicación: </span>
                        {q.explanation}{' '}
                        <span className="text-slate-500 font-mono">({q.reference})</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {submittedScore === null ? (
                  <button
                    onClick={handleSubmitQuiz}
                    disabled={Object.keys(answers).length < activeModule.quiz.length}
                    className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-sm transition-colors"
                  >
                    Calificar Evaluación
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-sm font-bold text-white">
                      Resultado:{' '}
                      <span
                        className={submittedScore >= 80 ? 'text-emerald-400' : 'text-amber-400'}
                      >
                        {submittedScore}%
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setSubmittedScore(null);
                        setAnswers({});
                      }}
                      className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
                    >
                      Reintentar
                    </button>
                    <button
                      onClick={() => handleLaunchPractice(activeModule.linkedMissionId)}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 flex items-center gap-1.5"
                    >
                      <Gamepad2 className="w-3.5 h-3.5" /> Ir a Práctica 3D
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : activeLesson ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-mono text-amber-400 font-bold">
                    {activeModule.code} · {activeLesson.code} · {activeLesson.durationMin} min
                  </span>
                  <h1 className="text-2xl font-bold text-white mt-1">{activeLesson.title}</h1>
                </div>
                {completedLessonIds.includes(activeLesson.id) && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Completada
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-300 leading-relaxed bg-slate-900/60 border border-slate-800 rounded-xl p-5">
                {activeLesson.summary}
              </p>

              {activeLesson.labType && <EmbeddedLab labType={activeLesson.labType} />}

              <div className="space-y-2.5">
                <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-amber-400" /> Puntos Críticos del Curso CPE
                </h3>
                <ul className="space-y-2">
                  {activeLesson.keyPoints.map((pt, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-3 text-sm text-slate-200 bg-slate-900/40 border border-slate-800/80 rounded-lg p-3.5"
                    >
                      <span className="w-5 h-5 rounded-md bg-amber-500/15 text-amber-400 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-100 leading-relaxed">
                  <strong className="text-amber-400 block mb-0.5">Regla Oficial CPE:</strong>
                  {activeLesson.cpeHighlight}
                </div>
              </div>

              {activeLesson.interactiveTip && (
                <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-4 text-xs text-sky-200">
                  <strong className="text-sky-400">Transferencia al Simulador 3D: </strong>
                  {activeLesson.interactiveTip}
                </div>
              )}

              <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={goPrevLesson}
                    disabled={activeLessonIndex === 0}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 disabled:opacity-35 text-slate-300 text-xs font-semibold flex items-center gap-1"
                  >
                    <ChevronLeft className="w-4 h-4" /> Anterior
                  </button>
                  <button
                    onClick={() => completeLesson(activeLesson.id)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 hover:bg-emerald-500/25 text-emerald-300 font-bold text-xs flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {completedLessonIds.includes(activeLesson.id) ? 'Completada' : 'Marcar Lista'}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {activeLesson.hasLinkedPractice && (
                    <button
                      onClick={() => handleLaunchPractice(activeLesson.linkedMissionId)}
                      className="px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-amber-300 font-bold text-xs flex items-center gap-1.5"
                    >
                      <Gamepad2 className="w-4 h-4" /> Practicar en 3D
                    </button>
                  )}
                  <button
                    onClick={goNextLesson}
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1"
                  >
                    {activeLessonIndex < allLessons.length - 1
                      ? 'Completar y Siguiente'
                      : 'Ir a Evaluación del Módulo'}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
