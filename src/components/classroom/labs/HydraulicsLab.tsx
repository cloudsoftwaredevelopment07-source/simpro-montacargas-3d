import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Cpu, Pause, ShieldCheck } from 'lucide-react';

type ValvePosition = 'a' | '0' | 'b';

interface HydraulicPartInfo {
  num: number;
  name: string;
  role: string;
}

const HYDRAULIC_PARTS: HydraulicPartInfo[] = [
  { num: 1, name: 'Bomba Hidráulica + Motor (M)', role: 'Aspira aceite del depósito y genera caudal hacia el circuito.' },
  { num: 2, name: 'Depósito / Cárter', role: 'Almacena el fluido hidráulico, disipa calor y recibe el retorno de baja presión.' },
  { num: 3, name: 'Válvula Antirretorno (Check)', role: 'Permite el paso en un solo sentido evitando retorno hacia la bomba.' },
  { num: 4, name: 'Válvula de Seguridad (Alivio)', role: 'Limita la presión máxima (180 bar) derivando el exceso de aceite al tanque.' },
  { num: 5, name: 'Cilindro de Elevación (Hidromotor)', role: 'Transforma la presión hidráulica en fuerza lineal para levantar la carga F.' },
  { num: 6, name: 'Distribuidor 4/3 (Palanca)', role: 'Dirige el aceite: posición (a) eleva, (0) bloquea/sostiene, (b) desciende.' },
  { num: 7, name: 'Regulador de Caudal (Estrangulador)', role: 'Controla el paso de fluido para evitar descensos bruscos bajo carga.' },
];

export function HydraulicsLab() {
  const [valve, setValve] = useState<ValvePosition>('0');
  const [pistonPercent, setPistonPercent] = useState(25); // 0 a 100%
  const [loadForceTon, setLoadForceTon] = useState(1.5); // 0.5 a 3.2 T
  const [flowThrottle, setFlowThrottle] = useState(70); // 20% a 100% apertura
  const [selectedPart, setSelectedPart] = useState<number>(4);

  // Cálculo físico de presión (bar) y activación de válvula de alivio (tarada a 180 bar)
  const RELIEF_LIMIT_BAR = 180;
  const requiredPressureBar = Math.round(40 + loadForceTon * 56);
  const reliefOpen =
    valve === 'a' && (requiredPressureBar >= RELIEF_LIMIT_BAR || pistonPercent >= 99);
  const systemPressureBar =
    valve === '0'
      ? 12
      : valve === 'b'
        ? Math.round(28 + loadForceTon * 14)
        : Math.min(RELIEF_LIMIT_BAR, requiredPressureBar);

  // Animación continua del émbolo del cilindro
  useEffect(() => {
    if (valve === '0') return;
    const interval = setInterval(() => {
      setPistonPercent((prev) => {
        const speed = (flowThrottle / 100) * 2.2;
        if (valve === 'a') {
          if (requiredPressureBar > RELIEF_LIMIT_BAR) return prev; // Sobrecarga: alivio abierto, no levanta
          return Math.min(100, prev + speed);
        }
        return Math.max(0, prev - speed * 1.1);
      });
    }, 50);
    return () => clearInterval(interval);
  }, [valve, flowThrottle, requiredPressureBar]);

  const highPressureColor = reliefOpen ? '#EF4444' : valve === 'a' ? '#F97316' : '#38BDF8';
  const partInfo = HYDRAULIC_PARTS.find((p) => p.num === selectedPart) ?? HYDRAULIC_PARTS[0];

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden">
      <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-amber-400" />
          <div>
            <span className="text-[10px] font-mono uppercase text-amber-400 font-bold">
              Laboratorio Oleohidráulico Normalizado · Manual CPE Págs. 23–26
            </span>
            <h3 className="text-sm font-bold text-white">
              Simulador de Circuito Hidráulico (Alta Presión vs. Retorno y Válvula de Alivio)
            </h3>
          </div>
        </div>

        {/* Manómetro Digital */}
        <div
          className={`px-3 py-1 rounded-lg border font-mono text-xs font-bold ${
            reliefOpen
              ? 'border-red-500/60 bg-red-500/15 text-red-300'
              : 'border-slate-700 bg-slate-900 text-emerald-300'
          }`}
        >
          Manómetro: {systemPressureBar} bar {reliefOpen ? '· ALIVIO ABIERTO' : ''}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4">
        {/* Diagrama ISO Interactivo Animado */}
        <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-xl p-3">
          <svg viewBox="0 0 420 270" className="w-full h-auto select-none">
            {/* Depósito / Cárter (#2) */}
            <rect x="24" y="236" width="372" height="22" rx="3" fill="#0EA5E9" fillOpacity="0.28" stroke="#38BDF8" strokeWidth="2" />
            <text x="36" y="251" fontSize="10" fontWeight="bold" fill="#BAE6FD">
              #2 DEPÓSITO / CÁRTER (BAJA PRESIÓN)
            </text>

            {/* Línea de succión y retorno */}
            <line x1="120" y1="236" x2="120" y2="205" stroke="#38BDF8" strokeWidth="4" />
            {/* Línea de presión bomba -> check -> distribuidor */}
            <line x1="120" y1="175" x2="120" y2="115" stroke={highPressureColor} strokeWidth="4.5" />
            {/* Derivación a Válvula de Seguridad (#4) */}
            <polyline points="120,148 310,148 310,175" fill="none" stroke={highPressureColor} strokeWidth="4" />
            {/* Descarga de Válvula de Seguridad al tanque */}
            <line
              x1="310"
              y1="205"
              x2="310"
              y2="236"
              stroke={reliefOpen ? '#EF4444' : '#38BDF8'}
              strokeWidth={reliefOpen ? 5 : 3}
              strokeDasharray={reliefOpen ? '6 3' : undefined}
            />

            {/* Retorno distribuidor -> tanque */}
            <line x1="168" y1="115" x2="168" y2="236" stroke="#38BDF8" strokeWidth="3.5" />

            {/* Líneas Distribuidor -> Cilindro (#5) pasando por Regulador (#7) */}
            <line
              x1="120"
              y1="82"
              x2="120"
              y2="52"
              stroke={valve === 'a' ? highPressureColor : '#38BDF8'}
              strokeWidth="4"
            />
            <polyline
              points="168,82 168,66 250,66 250,52"
              fill="none"
              stroke={valve === 'b' ? '#F97316' : '#38BDF8'}
              strokeWidth="3.5"
            />

            {/* #5 Cilindro Hidráulico */}
            <g onClick={() => setSelectedPart(5)} className="cursor-pointer">
              <rect x="108" y="18" width="156" height="34" rx="3" fill="#0F172A" stroke="#94A3B8" strokeWidth="2.5" />
              {/* Cámara de aceite izquierda */}
              <rect
                x="110"
                y="20"
                width={14 + (pistonPercent / 100) * 108}
                height="30"
                fill={valve === 'a' ? highPressureColor : '#0EA5E9'}
                fillOpacity="0.45"
              />
              {/* Émbolo + Vástago */}
              <rect x={122 + (pistonPercent / 100) * 108} y="20" width="12" height="30" fill="#E2E8F0" />
              <rect x={134 + (pistonPercent / 100) * 108} y="30" width={165 - (pistonPercent / 100) * 40} height="10" fill="#CBD5E1" />
              <text x="108" y="13" fontSize="10" fontWeight="bold" fill="#F8FAFC">
                #5 CILINDRO ({Math.round(pistonPercent)}%) · CARGA F = {loadForceTon.toFixed(1)} T
              </text>
            </g>

            {/* #7 Regulador de Caudal */}
            <g onClick={() => setSelectedPart(7)} className="cursor-pointer">
              <rect x="104" y="60" width="32" height="16" rx="3" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.5" />
              <text x="120" y="71" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#FBBF24">
                #7 {flowThrottle}%
              </text>
            </g>

            {/* #6 Distribuidor 4/3 */}
            <g onClick={() => setSelectedPart(6)} className="cursor-pointer">
              <rect x="74" y="84" width="132" height="30" rx="4" fill="#1E293B" stroke="#94A3B8" strokeWidth="2" />
              {(['a', '0', 'b'] as const).map((pos, i) => (
                <g key={pos}>
                  <rect
                    x={78 + i * 42}
                    y="88"
                    width="38"
                    height="22"
                    rx="2"
                    fill={valve === pos ? '#F59E0B' : '#0F172A'}
                    fillOpacity={valve === pos ? 0.35 : 1}
                    stroke={valve === pos ? '#F59E0B' : '#334155'}
                  />
                  <text
                    x={97 + i * 42}
                    y="103"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="bold"
                    fill={valve === pos ? '#FDE68A' : '#94A3B8'}
                  >
                    {pos}
                  </text>
                </g>
              ))}
              <text x="214" y="103" fontSize="9.5" fontWeight="bold" fill="#CBD5E1">
                #6 DISTRIBUIDOR 4/3
              </text>
            </g>

            {/* #3 Válvula Antirretorno */}
            <g onClick={() => setSelectedPart(3)} className="cursor-pointer">
              <circle cx="120" cy="148" r="11" fill="#0F172A" stroke="#10B981" strokeWidth="2" />
              <text x="120" y="151.5" textAnchor="middle" fontSize="9.5" fontWeight="bold" fill="#34D399">
                #3
              </text>
            </g>

            {/* #1 Bomba + Motor */}
            <g onClick={() => setSelectedPart(1)} className="cursor-pointer">
              <circle cx="120" cy="190" r="15" fill="#1E293B" stroke="#F59E0B" strokeWidth="2" />
              <text x="120" y="194" textAnchor="middle" fontSize="10" fontWeight="bold" fill="#FBBF24">
                #1
              </text>
              <circle cx="152" cy="190" r="13" fill="#0F172A" stroke="#94A3B8" strokeWidth="2" />
              <text x="152" y="194" textAnchor="middle" fontSize="10" fontWeight="bold" fill="#E2E8F0">
                M
              </text>
            </g>

            {/* #4 Válvula Limitadora de Presión (Seguridad) */}
            <g onClick={() => setSelectedPart(4)} className="cursor-pointer">
              <rect
                x="292"
                y="175"
                width="36"
                height="30"
                rx="4"
                fill={reliefOpen ? '#7F1D1D' : '#1E293B'}
                stroke={reliefOpen ? '#EF4444' : '#F59E0B'}
                strokeWidth="2"
              />
              <text x="310" y="194" textAnchor="middle" fontSize="10" fontWeight="bold" fill="#FFFFFF">
                #4
              </text>
              <text x="334" y="188" fontSize="9" fill="#CBD5E1">
                ALIVIO
              </text>
              <text x="334" y="200" fontSize="8.5" fill={reliefOpen ? '#FCA5A5' : '#94A3B8'}>
                180 bar
              </text>
            </g>
          </svg>
        </div>

        {/* Panel de Mandos y Diagnóstico */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-3">
          {/* Palanca del Distribuidor 4/3 */}
          <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-3.5 space-y-3">
            <div className="text-[11px] font-mono uppercase text-slate-400 font-bold">
              Palanca Distribuidora (#6)
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => setValve('a')}
                className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 border ${
                  valve === 'a'
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                <ArrowUp className="w-3.5 h-3.5" /> Elevar (a)
              </button>
              <button
                onClick={() => setValve('0')}
                className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 border ${
                  valve === '0'
                    ? 'bg-slate-200 text-slate-950 border-white'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                <Pause className="w-3.5 h-3.5" /> Neutro (0)
              </button>
              <button
                onClick={() => setValve('b')}
                className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 border ${
                  valve === 'b'
                    ? 'bg-sky-500 text-slate-950 border-sky-400'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                <ArrowDown className="w-3.5 h-3.5" /> Bajar (b)
              </button>
            </div>

            <div className="space-y-1 pt-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Carga Externa F</span>
                <span className="font-mono font-bold text-amber-400">
                  {loadForceTon.toFixed(1)} Ton ({Math.round(loadForceTon * 1000)} kg)
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={3.2}
                step={0.1}
                value={loadForceTon}
                onChange={(e) => setLoadForceTon(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Apertura Regulador Caudal (#7)</span>
                <span className="font-mono font-bold text-sky-400">{flowThrottle}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                step={10}
                value={flowThrottle}
                onChange={(e) => setFlowThrottle(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </div>
          </div>

          {/* Alerta de Válvula de Seguridad */}
          {reliefOpen ? (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>
                <strong>Válvula #4 Activada:</strong> La presión alcanzó 180 bar (sobrecarga o fin de carrera). El aceite se desvía al cárter (#2) para evitar rotura de mangueras.
              </span>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Presión de circuito dentro de rango nominal (≤ 180 bar).</span>
            </div>
          )}

          {/* Ficha del Componente Seleccionado */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs space-y-1">
            <div className="text-[10px] font-mono uppercase text-amber-400 font-bold">
              Haz clic en #1–#7 en el plano · Seleccionado #{partInfo.num}
            </div>
            <div className="font-bold text-white">{partInfo.name}</div>
            <p className="text-slate-300 leading-relaxed">{partInfo.role}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
