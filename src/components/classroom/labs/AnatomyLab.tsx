import { useState } from 'react';
import { CheckCircle2, HelpCircle, Layers, RotateCcw, Trophy } from 'lucide-react';

interface ComponentHotspot {
  id: number;
  name: string;
  group: 'operacional' | 'funcional';
  x: number;
  y: number;
  functionDesc: string;
  safetyTip: string;
}

const COMPONENTS_19: ComponentHotspot[] = [
  { id: 1, name: 'Espejo retrovisor', group: 'funcional', x: 350, y: 82, functionDesc: 'Amplía la visibilidad trasera en pasillos y cruces sin sacar la cabeza de la cabina.', safetyTip: 'Límpielo en la inspección Key-Off y nunca confíe solo en el espejo: gire el torso al dar reversa.' },
  { id: 2, name: 'Pórtico de seguridad (ROPS)', group: 'operacional', x: 280, y: 58, functionDesc: 'Estructura rígida de acero que protege al operador contra caída vertical de objetos.', safetyTip: 'No protege si salta del equipo en un volcamiento; su eficacia depende del cinturón abrochado.' },
  { id: 3, name: 'Volante con servodirección', group: 'funcional', x: 368, y: 152, functionDesc: 'Controla el ángulo de giro de las ruedas traseras directrices con mínimo esfuerzo físico.', safetyTip: 'Mantenga ambas manos en los mandos y evite giros bruscos a velocidad.' },
  { id: 4, name: 'Mástil', group: 'operacional', x: 432, y: 108, functionDesc: 'Guías rígidas verticales paralelas por donde desliza el porta-horquillas.', safetyTip: 'Verifique altura libre de techos, lámparas y tuberías antes de elevar.' },
  { id: 5, name: 'Pantalla protectora del conductor', group: 'funcional', x: 454, y: 196, functionDesc: 'Rejilla metálica que impide que la carga apilada caiga hacia atrás sobre el operador.', safetyTip: 'Nunca opere sin respaldo de carga ni apile cajas que superen su altura sin flejar.' },
  { id: 6, name: 'Elevador (Cilindro hidráulico)', group: 'operacional', x: 416, y: 162, functionDesc: 'Hidromotor rectilíneo que transforma presión de aceite en fuerza ascendente.', safetyTip: 'Inspeccione sellos, vástago y cadenas en busca de fugas o desgaste.' },
  { id: 7, name: 'Porta-horquillas', group: 'operacional', x: 472, y: 242, functionDesc: 'Carro móvil donde se montan y fijan las horquillas con pasadores de seguridad.', safetyTip: 'Verifique que los pasadores de bloqueo de ambas cuchillas estén bien asentados.' },
  { id: 8, name: 'Horquillas (Cuchillas)', group: 'operacional', x: 545, y: 294, functionDesc: 'Vigas de acero en voladizo que soportan y distribuyen el peso de la tarima.', safetyTip: 'Transporte a 15–25 cm del suelo; jamás permita que nadie camine debajo o se pare sobre ellas.' },
  { id: 9, name: 'Parallamas', group: 'funcional', x: 145, y: 74, functionDesc: 'Dispositivo en el escape que retiene chispas en equipos de combustión interna.', safetyTip: 'Indispensable en bodegas con cartón, solventes o polvos combustibles.' },
  { id: 10, name: 'Pantalla protectora tubo de escape', group: 'funcional', x: 158, y: 132, functionDesc: 'Rejilla aislante que evita quemaduras accidentales por contacto con el escape caliente.', safetyTip: 'Revise que no haya acumulación de papel o plástico cerca del sistema de escape.' },
  { id: 11, name: 'Contrapeso', group: 'operacional', x: 132, y: 215, functionDesc: 'Masa pesada de hierro fundido en la parte trasera que equilibra la carga (principio de palanca).', safetyTip: 'Recuerde el barrido lateral del contrapeso al girar; nunca suba personas para sumar peso.' },
  { id: 12, name: 'Asiento con suspensión', group: 'funcional', x: 258, y: 170, functionDesc: 'Amortigua vibraciones al operador (ya que el chasis del montacargas es rígido).', safetyTip: 'Ajústelo antes de iniciar marcha para alcanzar pedales y palancas con firmeza.' },
  { id: 13, name: 'Cinturón de seguridad', group: 'funcional', x: 282, y: 204, functionDesc: 'Retiene al operador dentro de la cabina protegida ante frenadas o volcamientos.', safetyTip: 'Uso obligatorio 100% del tiempo (Falta Común CPE #4).' },
  { id: 14, name: 'Extintor', group: 'funcional', x: 208, y: 196, functionDesc: 'Equipo portátil de respuesta inmediata contra conatos de incendio.', safetyTip: 'Verifique manómetro en zona verde, pasador y fecha vigente en el Check List.' },
  { id: 15, name: 'Asa de acceso', group: 'funcional', x: 325, y: 175, functionDesc: 'Agarradera fija en el poste del pórtico para subir y bajar manteniendo 3 puntos de apoyo.', safetyTip: 'Nunca se sujete del volante ni salte al descender de la cabina.' },
  { id: 16, name: 'Rueda directriz (Trasera)', group: 'operacional', x: 185, y: 284, functionDesc: 'Rueda trasera encargada de la dirección con reducido radio de giro.', safetyTip: 'Revise cortes, desgaste irregular y tuercas antes del turno.' },
  { id: 17, name: 'Estribo de acceso', group: 'funcional', x: 294, y: 268, functionDesc: 'Escalón antideslizante para ingreso ergonómico y seguro al puesto de mando.', safetyTip: 'Manténgalo libre de grasa, barro o aceite para evitar resbalones.' },
  { id: 18, name: 'Chasis', group: 'operacional', x: 260, y: 244, functionDesc: 'Estructura rígida de acero sin amortiguación que integra motor, contrapeso y ejes.', safetyTip: 'Su apoyo efectivo define el Triángulo de Estabilidad.' },
  { id: 19, name: 'Rueda motriz (Delantera)', group: 'operacional', x: 392, y: 274, functionDesc: 'Rueda delantera de tracción y punto de apoyo (fulcro) principal del montacargas.', safetyTip: 'Soporta la mayor parte del peso cargado; mantenga presión/integridad óptimas.' },
];

export function AnatomyLab() {
  const [selectedId, setSelectedId] = useState<number>(8);
  const [filter, setFilter] = useState<'all' | 'operacional' | 'funcional'>('all');
  const [challengeMode, setChallengeMode] = useState(false);
  const [challengeQueue, setChallengeQueue] = useState<number[]>([]);
  const [challengeScore, setChallengeScore] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selected = COMPONENTS_19.find((c) => c.id === selectedId) ?? COMPONENTS_19[0];

  const startChallenge = () => {
    const ids = [2, 4, 8, 11, 13, 16, 19, 6];
    setChallengeQueue(ids);
    setChallengeScore(0);
    setFeedback(null);
    setFilter('all');
    setChallengeMode(true);
  };

  const currentTargetId = challengeQueue[0] ?? null;
  const currentTarget = COMPONENTS_19.find((c) => c.id === currentTargetId) ?? null;

  const handleHotspotClick = (comp: ComponentHotspot) => {
    if (!challengeMode) {
      setSelectedId(comp.id);
      return;
    }
    if (!currentTarget) return;

    if (comp.id === currentTarget.id) {
      setChallengeScore((s) => s + 1);
      setFeedback(`¡Correcto! Identificaste ${comp.name} (#${comp.id}).`);
      setChallengeQueue((q) => q.slice(1));
      setSelectedId(comp.id);
    } else {
      setFeedback(`Ese es #${comp.id} (${comp.name}). Busca: ${currentTarget.name}.`);
    }
  };

  const visibleHotspots = COMPONENTS_19.filter(
    (c) => filter === 'all' || c.group === filter
  );

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden">
      {/* Header del Laboratorio */}
      <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-mono uppercase text-amber-400 font-bold">
            Laboratorio Interactivo · Manual CPE Pág. 10
          </span>
          <h3 className="text-sm font-bold text-white">
            Anatomía Interactiva: Los 19 Componentes del Montacargas
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!challengeMode && (
            <div className="flex bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[11px]">
              {(['all', 'operacional', 'funcional'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-2.5 py-1 rounded-md font-semibold capitalize transition-colors ${
                    filter === f
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {f === 'all' ? 'Todos (19)' : f === 'operacional' ? 'Operacionales' : 'Funcionales'}
                </button>
              ))}
            </div>
          )}

          <button
            onClick={() => (challengeMode ? setChallengeMode(false) : startChallenge())}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              challengeMode
                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
            }`}
          >
            {challengeMode ? (
              <>
                <RotateCcw className="w-3.5 h-3.5" /> Salir de Desafío
              </>
            ) : (
              <>
                <HelpCircle className="w-3.5 h-3.5" /> Desafío de Identificación
              </>
            )}
          </button>
        </div>
      </div>

      {/* Banner de Desafío */}
      {challengeMode && (
        <div className="px-4 py-3 bg-emerald-950/50 border-b border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
          {currentTarget ? (
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-400" />
              <span className="text-slate-200">
                Haz clic sobre el componente:{' '}
                <strong className="text-amber-300 text-sm">{currentTarget.name}</strong>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-emerald-300 font-bold">
              <Trophy className="w-4 h-4 text-amber-400" />
              ¡Desafío completado! Puntuación: {challengeScore}/8 componentes clave dominados.
            </div>
          )}
          {feedback && <span className="text-sky-300 font-medium">{feedback}</span>}
        </div>
      )}

      {/* Diagrama Técnico SVG + Tarjeta de Detalle */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 p-4 bg-slate-950/70 flex items-center justify-center">
          <svg viewBox="0 0 640 340" className="w-full h-auto max-h-[340px] select-none">
            {/* Piso */}
            <line x1="30" y1="312" x2="610" y2="312" stroke="#334155" strokeWidth="2" strokeDasharray="6 4" />

            {/* Silueta Técnica del Montacargas */}
            {/* Chasis y cuerpo */}
            <path d="M 110 262 L 110 198 L 195 190 L 235 215 L 335 215 L 355 182 L 415 182 L 415 268 L 110 268 Z" fill="#D97706" fillOpacity="0.28" stroke="#F59E0B" strokeWidth="2.5" />
            {/* Contrapeso */}
            <path d="M 105 262 L 105 198 Q 105 178 135 178 L 185 178 L 185 262 Z" fill="#1E293B" stroke="#64748B" strokeWidth="2" />
            {/* Tubo de escape y parallamas */}
            <rect x="148" y="84" width="14" height="94" rx="4" fill="#334155" stroke="#94A3B8" strokeWidth="1.5" />
            <circle cx="155" cy="76" r="10" fill="#475569" stroke="#CBD5E1" strokeWidth="1.5" />
            {/* Pórtico de seguridad ROPS */}
            <path d="M 178 178 L 210 56 L 372 56 L 392 182" fill="none" stroke="#94A3B8" strokeWidth="6" strokeLinejoin="round" />
            <line x1="210" y1="56" x2="372" y2="56" stroke="#CBD5E1" strokeWidth="8" />
            {/* Asiento */}
            <path d="M 244 198 L 244 152 L 260 152 L 264 192 L 302 192 L 302 206 L 244 206 Z" fill="#1E293B" stroke="#94A3B8" strokeWidth="2" />
            {/* Volante y columna */}
            <line x1="365" y1="210" x2="352" y2="148" stroke="#94A3B8" strokeWidth="5" />
            <line x1="336" y1="152" x2="372" y2="144" stroke="#E2E8F0" strokeWidth="5" strokeLinecap="round" />
            {/* Mástil y Elevador */}
            <rect x="420" y="54" width="24" height="236" fill="#1E293B" stroke="#94A3B8" strokeWidth="2" />
            <rect x="410" y="100" width="10" height="175" fill="#64748B" />
            {/* Pantalla protectora conductor + Porta-horquillas */}
            <rect x="446" y="176" width="16" height="104" fill="#334155" stroke="#94A3B8" strokeWidth="1.5" />
            {/* Horquillas / Cuchillas */}
            <path d="M 462 212 L 474 212 L 474 288 L 598 288 L 598 300 L 462 300 Z" fill="#64748B" stroke="#CBD5E1" strokeWidth="2" />
            {/* Ruedas */}
            <circle cx="185" cy="284" r="28" fill="#0F172A" stroke="#64748B" strokeWidth="5" />
            <circle cx="185" cy="284" r="11" fill="#334155" />
            <circle cx="392" cy="274" r="38" fill="#0F172A" stroke="#64748B" strokeWidth="6" />
            <circle cx="392" cy="274" r="16" fill="#334155" />

            {/* Hotspots numerados (1–19) */}
            {visibleHotspots.map((comp) => {
              const isSelected = !challengeMode && selected.id === comp.id;
              const fill = isSelected
                ? '#F59E0B'
                : comp.group === 'operacional'
                  ? '#0284C7'
                  : '#10B981';
              return (
                <g
                  key={comp.id}
                  onClick={() => handleHotspotClick(comp)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <circle cx={comp.x} cy={comp.y} r="17" fill="#F59E0B" fillOpacity="0.25" />
                  )}
                  <circle
                    cx={comp.x}
                    cy={comp.y}
                    r={isSelected ? 12 : 10}
                    fill={fill}
                    stroke="#0F172A"
                    strokeWidth="2"
                  />
                  <text
                    x={comp.x}
                    y={comp.y + 3.5}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="bold"
                    fill="#FFFFFF"
                  >
                    {challengeMode ? '?' : comp.id}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Panel de Ficha Técnica del Componente */}
        <div className="lg:col-span-4 p-4 border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-900/90 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span
                className={`text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded ${
                  selected.group === 'operacional'
                    ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                    : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                }`}
              >
                {selected.group === 'operacional' ? 'Operacional (Obj. 1a)' : 'Funcional (Obj. 1b)'}
              </span>
              <span className="font-mono text-xs text-slate-400">#{selected.id} / 19</span>
            </div>

            <h4 className="text-base font-bold text-white">{selected.name}</h4>
            <p className="text-xs text-slate-300 leading-relaxed">{selected.functionDesc}</p>

            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-100">
              <strong className="text-amber-400 block mb-0.5">Criterio de Seguridad CPE:</strong>
              {selected.safetyTip}
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-400 pt-2 border-t border-slate-800">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-600" /> Operacionales
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Funcionales
            </span>
            <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 ml-auto" />
          </div>
        </div>
      </div>
    </div>
  );
}
