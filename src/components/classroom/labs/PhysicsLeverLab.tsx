import { useMemo, useState } from 'react';
import { AlertTriangle, RotateCcw, Scale, ShieldCheck } from 'lucide-react';
import { StabilityEngine } from '../../../core/stability/StabilityEngine';

export function PhysicsLeverLab() {
  const [loadMassKg, setLoadMassKg] = useState(1200);
  const [loadCenterM, setLoadCenterM] = useState(0.6);
  const [forkHeightM, setForkHeightM] = useState(0.25);
  const [mastTiltDeg, setMastTiltDeg] = useState(3);
  const [turnSpeedKmh, setTurnSpeedKmh] = useState(4);

  const stability = useMemo(() => {
    const speedMs = turnSpeedKmh / 3.6;
    // Simula un giro moderado proporcional a la velocidad seleccionada
    const angularVelRadS = speedMs > 0.1 ? speedMs * 0.42 : 0;
    return StabilityEngine.calculate({
      truckMassKg: 3400,
      loadMassKg,
      forkHeightM,
      mastTiltDeg,
      loadCenterM,
      speedMs,
      angularVelRadS,
    });
  }, [loadMassKg, loadCenterM, forkHeightM, mastTiltDeg, turnSpeedKmh]);

  // Ángulo visual de la viga/balancín según el equilibrio de momentos alrededor del fulcro
  const leverTiltDeg = Math.max(-16, Math.min(20, (stability.cgZ - 0.65) * 42));
  const svgX = Math.max(12, Math.min(108, 60 + stability.cgX * 45));
  const svgY = Math.max(12, Math.min(108, 105 - stability.cgZ * 87));

  const statusColor =
    stability.status === 'SAFE'
      ? '#10B981'
      : stability.status === 'CAUTION'
        ? '#F59E0B'
        : '#EF4444';

  const resetDefaults = () => {
    setLoadMassKg(1200);
    setLoadCenterM(0.6);
    setForkHeightM(0.25);
    setMastTiltDeg(3);
    setTurnSpeedKmh(4);
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden">
      <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-amber-400" />
          <div>
            <span className="text-[10px] font-mono uppercase text-amber-400 font-bold">
              Laboratorio Rayos X · StabilityEngine Pro en Vivo
            </span>
            <h3 className="text-sm font-bold text-white">
              Principio de Palanca, Curva de Derating y Triángulo de Estabilidad
            </h3>
          </div>
        </div>
        <button
          onClick={resetDefaults}
          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 flex items-center gap-1"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Restablecer
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4">
        {/* Visualización Rayos X: Balancín + Triángulo */}
        <div className="lg:col-span-7 space-y-3">
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            {/* Principio de Palanca Animado */}
            <div className="sm:col-span-8">
              <div className="text-[10px] font-mono uppercase text-slate-500 mb-1">
                Principio de Palanca (Eje Delantero = Punto de Apoyo)
              </div>
              <svg viewBox="0 0 340 160" className="w-full h-36">
                {/* Suelo */}
                <line x1="16" y1="142" x2="324" y2="142" stroke="#334155" strokeWidth="2" />
                {/* Fulcro / Eje delantero */}
                <polygon points="185,104 166,142 204,142" fill="#F59E0B" />
                <text x="185" y="154" textAnchor="middle" fontSize="9" fill="#94A3B8">
                  FULCRO (EJE DELANTERO)
                </text>

                {/* Barra de palanca rotatoria */}
                <g transform={`rotate(${leverTiltDeg}, 185, 102)`}>
                  <rect x="44" y="96" width="265" height="10" rx="3" fill="#475569" />
                  {/* Contrapeso (Potencia) */}
                  <rect x="52" y="54" width="66" height="42" rx="4" fill="#1E293B" stroke="#38BDF8" strokeWidth="2" />
                  <text x="85" y="74" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#38BDF8">
                    CONTRAPESO
                  </text>
                  <text x="85" y="86" textAnchor="middle" fontSize="8.5" fill="#CBD5E1">
                    3,400 kg
                  </text>

                  {/* Carga (Resistencia) cuya posición X varía con el centro de carga */}
                  <g transform={`translate(${(loadCenterM - 0.6) * 65}, 0)`}>
                    <rect
                      x="228"
                      y={96 - Math.min(54, Math.max(18, loadMassKg / 55))}
                      width="56"
                      height={Math.min(54, Math.max(18, loadMassKg / 55))}
                      rx="3"
                      fill={statusColor}
                      fillOpacity="0.3"
                      stroke={statusColor}
                      strokeWidth="2"
                    />
                    <text x="256" y="76" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#FFFFFF">
                      {loadMassKg} kg
                    </text>
                    <text x="256" y="88" textAnchor="middle" fontSize="8" fill="#CBD5E1">
                      CC {Math.round(loadCenterM * 100)} cm
                    </text>
                  </g>
                </g>
              </svg>
            </div>

            {/* Triángulo de Estabilidad en Vivo */}
            <div className="sm:col-span-4 flex flex-col items-center">
              <div className="text-[10px] font-mono uppercase text-slate-500 mb-1">
                Triángulo de Estabilidad
              </div>
              <svg viewBox="0 0 120 120" className="w-28 h-28">
                <polygon
                  points="15,18 105,18 60,105"
                  fill={`${statusColor}22`}
                  stroke="#475569"
                  strokeWidth="2"
                />
                <circle cx="15" cy="18" r="3.5" fill="#94A3B8" />
                <circle cx="105" cy="18" r="3.5" fill="#94A3B8" />
                <circle cx="60" cy="105" r="3.5" fill="#94A3B8" />
                <circle cx={svgX} cy={svgY} r="6.5" fill={statusColor} />
              </svg>
              <span
                className="text-[11px] font-mono font-bold mt-1"
                style={{ color: statusColor }}
              >
                {stability.status} · Margen {stability.marginPercent}%
              </span>
            </div>
          </div>

          {/* Métricas de Derating */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
              <div className="text-[10px] font-mono text-slate-500 uppercase">Cap. Nominal</div>
              <div className="text-sm font-mono font-bold text-slate-300">2,500 kg</div>
            </div>
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
              <div className="text-[10px] font-mono text-slate-500 uppercase">Cap. Efectiva</div>
              <div className="text-sm font-mono font-bold text-amber-400">
                {stability.effectiveCapacityKg} kg
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
              <div className="text-[10px] font-mono text-slate-500 uppercase">Uso de Placa</div>
              <div
                className="text-sm font-mono font-bold"
                style={{ color: statusColor }}
              >
                {stability.loadUtilizationPercent}%
              </div>
            </div>
          </div>

          {stability.warningReason ? (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{stability.warningReason}</span>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Operación dentro del triángulo seguro y por debajo de la curva de derating.</span>
            </div>
          )}
        </div>

        {/* Sliders de Control Físico */}
        <div className="lg:col-span-5 space-y-3 bg-slate-950/50 border border-slate-800 rounded-xl p-4">
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Peso de la Carga</span>
              <span className="font-mono font-bold text-amber-400">{loadMassKg} kg</span>
            </div>
            <input
              type="range"
              min={0}
              max={2900}
              step={50}
              value={loadMassKg}
              onChange={(e) => setLoadMassKg(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Centro de Carga (desde talón)</span>
              <span className="font-mono font-bold text-amber-400">
                {Math.round(loadCenterM * 100)} cm
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={1.1}
              step={0.05}
              value={loadCenterM}
              onChange={(e) => setLoadCenterM(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Altura de Horquillas / Mástil</span>
              <span className="font-mono font-bold text-amber-400">{forkHeightM.toFixed(2)} m</span>
            </div>
            <input
              type="range"
              min={0.15}
              max={4.5}
              step={0.15}
              value={forkHeightM}
              onChange={(e) => setForkHeightM(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Inclinación del Mástil</span>
              <span className="font-mono font-bold text-amber-400">
                {mastTiltDeg > 0 ? `+${mastTiltDeg}° (Atrás)` : `${mastTiltDeg}° (Adelante)`}
              </span>
            </div>
            <input
              type="range"
              min={-5}
              max={10}
              step={1}
              value={mastTiltDeg}
              onChange={(e) => setMastTiltDeg(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Velocidad en Curva Cerrada</span>
              <span className="font-mono font-bold text-amber-400">{turnSpeedKmh} km/h</span>
            </div>
            <input
              type="range"
              min={0}
              max={14}
              step={1}
              value={turnSpeedKmh}
              onChange={(e) => setTurnSpeedKmh(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
