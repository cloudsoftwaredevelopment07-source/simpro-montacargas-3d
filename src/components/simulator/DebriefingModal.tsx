import { useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Award,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Gauge,
  Leaf,
  Play,
  RotateCcw,
  ShieldCheck,
  Target,
  X,
} from 'lucide-react';
import {
  downloadTelemetryCsv,
  downloadTelemetryXApiJson,
  formatIso8601Duration,
  openPrintableDebriefPdf,
} from '../../core/reports/TelemetryExporter';
import { usePlatformStore } from '../../store/usePlatformStore';
import type { KpiPillarCategory, ReplayEventPin, SpaghettiPoint } from '../../types/platform';

const SVG_W = 528;
const SVG_H = 448;

function toSvgX(worldX: number): number {
  return ((worldX + 33) / 66) * SVG_W;
}

function toSvgY(worldZ: number): number {
  return ((worldZ + 28) / 56) * SVG_H;
}

function getSegmentColor(p: SpaghettiPoint): string {
  if (p.stabilityMargin < 32) return '#EF4444';
  if (p.stabilityMargin < 60 || p.speedKmh > 10.5) return '#F59E0B';
  if (p.surfaceMu <= 0.28) return '#38BDF8';
  return '#10B981';
}

function getPinColor(pin: ReplayEventPin): string {
  switch (pin.severity) {
    case 'fatal':
      return '#DC2626';
    case 'critical':
      return '#EF4444';
    case 'warning':
      return '#F59E0B';
    default:
      return '#38BDF8';
  }
}

const FILTER_TABS: { id: 'all' | KpiPillarCategory; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'safety', label: 'Seguridad' },
  { id: 'precision', label: 'Precisión' },
  { id: 'efficiency', label: 'Eficiencia' },
  { id: 'economy', label: 'Economía' },
];

export function DebriefingModal() {
  const isOpen = usePlatformStore((s) => s.isDebriefingOpen);
  const session = usePlatformStore((s) => s.currentDebriefSession);
  const closeDebriefing = usePlatformStore((s) => s.closeDebriefing);
  const startReplay3D = usePlatformStore((s) => s.startReplay3D);
  const triggerResetSimulator = usePlatformStore((s) => s.triggerResetSimulator);

  const [activeTab, setActiveTab] = useState<'all' | KpiPillarCategory>('all');

  const filteredKpis = useMemo(() => {
    if (!session) return [];
    if (activeTab === 'all') return session.kpis;
    return session.kpis.filter((k) => k.category === activeTab);
  }, [session, activeTab]);

  if (!isOpen || !session) return null;

  const fatalCount = session.hadFatalError ? 1 : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 lg:p-5">
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Cabecera */}
        <div
          className={`p-4 lg:p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 ${
            session.hadFatalError
              ? 'bg-red-950/40'
              : session.success
                ? 'bg-emerald-950/30'
                : 'bg-amber-950/25'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                session.hadFatalError
                  ? 'bg-red-500/20 border-red-500/50 text-red-400'
                  : session.success
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                    : 'bg-amber-500/20 border-amber-500/50 text-amber-400'
              }`}
            >
              {session.hadFatalError ? (
                <AlertOctagon className="w-6 h-6" />
              ) : session.success ? (
                <CheckCircle2 className="w-6 h-6" />
              ) : (
                <Activity className="w-6 h-6" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${
                    session.hadFatalError
                      ? 'bg-red-500/20 border-red-500/50 text-red-300'
                      : session.success
                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                        : 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                  }`}
                >
                  {session.hadFatalError
                    ? 'NO APROBADO · ERROR FATAL'
                    : session.success
                      ? 'ESTUDIO DEBRIEFING · APROBADO'
                      : 'ESTUDIO DEBRIEFING · EN REVISIÓN'}
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  {session.missionCode} · Duración {formatIso8601Duration(session.durationSec)}
                </span>
              </div>
              <h2 className="text-lg font-bold text-white mt-0.5">{session.missionTitle}</h2>
              <p className="text-xs text-slate-400">
                Operador: <strong className="text-slate-200">{session.operatorName}</strong> (
                {session.operatorCode})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => startReplay3D(session.sessionUid)}
              className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-sky-500/20"
            >
              <Play className="w-3.5 h-3.5" /> Ver Record &amp; Replay 3D
            </button>
            <button
              onClick={closeDebriefing}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
              title="Cerrar Debriefing"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Contenido Scrolleable */}
        <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
          {session.hadFatalError && (
            <div className="rounded-xl border border-red-500/50 bg-red-500/15 p-3.5 flex items-start gap-3 text-xs text-red-100">
              <AlertOctagon className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-red-300 font-mono">
                  ERROR FATAL REGISTRADO: {session.fatalErrorCode}
                </div>
                <p className="mt-0.5">{session.fatalErrorReason}</p>
              </div>
            </div>
          )}

          {/* 1. Tarjetas de los 4 Pilares + Puntaje Compuesto */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-emerald-400">
                <span>SEGURIDAD (40%)</span>
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="text-2xl font-mono font-bold text-white mt-1">
                {session.pillars.safety}
                <span className="text-xs text-slate-500">/100</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-sky-400">
                <span>PRECISIÓN (25%)</span>
                <Target className="w-4 h-4" />
              </div>
              <div className="text-2xl font-mono font-bold text-white mt-1">
                {session.pillars.precision}
                <span className="text-xs text-slate-500">/100</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-amber-400">
                <span>EFICIENCIA (20%)</span>
                <Gauge className="w-4 h-4" />
              </div>
              <div className="text-2xl font-mono font-bold text-white mt-1">
                {session.pillars.efficiency}
                <span className="text-xs text-slate-500">/100</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-lime-400">
                <span>ECONOMÍA (15%)</span>
                <Leaf className="w-4 h-4" />
              </div>
              <div className="text-2xl font-mono font-bold text-white mt-1">
                {session.pillars.economy}
                <span className="text-xs text-slate-500">/100</span>
              </div>
            </div>
            <div className="col-span-2 lg:col-span-1 rounded-xl border border-amber-500/50 bg-gradient-to-br from-amber-500/15 to-slate-950 p-3.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-amber-300 font-bold">
                <span>COMPUESTO</span>
                <Award className="w-4 h-4" />
              </div>
              <div className="text-2xl font-mono font-bold text-white mt-1">
                {session.compositeScore}
                <span className="text-xs text-amber-300/80">/100</span>
              </div>
            </div>
          </div>

          {/* Separación explícita: KPIs Diagnósticos / Errores de Procedimiento / Errores Fatales */}
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 flex items-center justify-between">
              <span className="text-slate-400">KPIs Diagnósticos</span>
              <span className="font-mono font-bold text-sky-300">{session.kpis.length}</span>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 flex items-center justify-between">
              <span className="text-slate-400">Errores de Procedimiento</span>
              <span
                className={`font-mono font-bold ${
                  session.proceduralErrorsCount === 0 ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {session.proceduralErrorsCount}
              </span>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 flex items-center justify-between">
              <span className="text-slate-400">Errores Fatales</span>
              <span
                className={`font-mono font-bold ${
                  fatalCount === 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {fatalCount}
              </span>
            </div>
          </div>

          {/* 2. Smart Spaghetti SVG + Tabla de 36+ KPIs */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Mapa de Calor Smart Spaghetti */}
            <div className="xl:col-span-5 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase font-mono text-slate-200">
                  Mapa de Calor Smart Spaghetti
                </h3>
                <span className="text-[10px] font-mono text-slate-400">
                  {session.spaghettiPath.length} muestras · {session.events.length} pines
                </span>
              </div>

              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                className="w-full rounded-lg border border-slate-800 bg-slate-900"
              >
                {/* Tráiler Norte */}
                <rect
                  x={toSvgX(-1.8)}
                  y={toSvgY(-27.2)}
                  width={(3.6 / 66) * SVG_W}
                  height={(7.7 / 56) * SVG_H}
                  fill="#0D9488"
                  fillOpacity="0.28"
                  stroke="#2DD4BF"
                  strokeWidth="1.2"
                />
                {/* Muro Norte */}
                <line
                  x1={0}
                  y1={toSvgY(-19.5)}
                  x2={SVG_W}
                  y2={toSvgY(-19.5)}
                  stroke="#334155"
                  strokeWidth="1.5"
                />
                {/* Rack Drive-In */}
                <rect
                  x={toSvgX(-26.8)}
                  y={toSvgY(-15.5)}
                  width={(6.6 / 66) * SVG_W}
                  height={(7.0 / 56) * SVG_H}
                  fill="#1D4ED8"
                  fillOpacity="0.3"
                  stroke="#60A5FA"
                  strokeWidth="1"
                />
                {/* Rack B y Rack A */}
                <rect
                  x={toSvgX(-7.8)}
                  y={toSvgY(-16.5)}
                  width={(2.0 / 66) * SVG_W}
                  height={(7.5 / 56) * SVG_H}
                  fill="#1D4ED8"
                  fillOpacity="0.38"
                />
                <rect
                  x={toSvgX(-13.5)}
                  y={toSvgY(-3.8)}
                  width={(2.0 / 66) * SVG_W}
                  height={(6.7 / 56) * SVG_H}
                  fill="#1D4ED8"
                  fillOpacity="0.38"
                />
                {/* Rampa 10% + Muelle 01 */}
                <rect
                  x={toSvgX(11.3)}
                  y={toSvgY(-14.0)}
                  width={(5.0 / 66) * SVG_W}
                  height={(19.0 / 56) * SVG_H}
                  fill="#F59E0B"
                  fillOpacity="0.16"
                  stroke="#F59E0B"
                  strokeWidth="1"
                />
                {/* Zona Húmeda */}
                <rect
                  x={toSvgX(-4.2)}
                  y={toSvgY(-2.5)}
                  width={(8.4 / 66) * SVG_W}
                  height={(5.0 / 56) * SVG_H}
                  fill="#0EA5E9"
                  fillOpacity="0.25"
                  stroke="#38BDF8"
                  strokeWidth="1"
                />
                {/* Cámara Fría */}
                <rect
                  x={toSvgX(19.0)}
                  y={toSvgY(2.0)}
                  width={(11.5 / 66) * SVG_W}
                  height={(14.0 / 56) * SVG_H}
                  fill="#38BDF8"
                  fillOpacity="0.22"
                  stroke="#7DD3FC"
                  strokeWidth="1"
                />
                {/* Zona Restringida */}
                <rect
                  x={toSvgX(6.5)}
                  y={toSvgY(18.0)}
                  width={(4.0 / 66) * SVG_W}
                  height={(4.0 / 56) * SVG_H}
                  fill="#EF4444"
                  fillOpacity="0.25"
                  stroke="#EF4444"
                  strokeWidth="1"
                />
                {/* Estacionamiento */}
                <rect
                  x={toSvgX(-2.5)}
                  y={toSvgY(20.5)}
                  width={(5.0 / 66) * SVG_W}
                  height={(4.6 / 56) * SVG_H}
                  fill="#10B981"
                  fillOpacity="0.22"
                  stroke="#10B981"
                  strokeWidth="1"
                />

                {/* Trayectoria coloreada por velocidad / estabilidad */}
                {session.spaghettiPath.slice(1).map((pt, idx) => {
                  const prev = session.spaghettiPath[idx];
                  return (
                    <line
                      key={idx}
                      x1={toSvgX(prev.x)}
                      y1={toSvgY(prev.z)}
                      x2={toSvgX(pt.x)}
                      y2={toSvgY(pt.z)}
                      stroke={getSegmentColor(pt)}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeOpacity="0.9"
                    >
                      <title>
                        t={pt.tSec.toFixed(1)}s · {pt.speedKmh} km/h · Margen {pt.stabilityMargin}%
                      </title>
                    </line>
                  );
                })}

                {/* Pines de Eventos (Impactos G, SIF, Acople, Estiba, Error Fatal) */}
                {session.events.map((pin) => (
                  <g key={pin.id}>
                    <circle
                      cx={toSvgX(pin.x)}
                      cy={toSvgY(pin.z)}
                      r={pin.severity === 'fatal' ? 7 : pin.severity === 'critical' ? 5.5 : 4.2}
                      fill={getPinColor(pin)}
                      stroke="#FFFFFF"
                      strokeWidth="1.2"
                    >
                      <title>
                        [{pin.tSec.toFixed(1)}s] {pin.label}: {pin.detail}
                      </title>
                    </circle>
                  </g>
                ))}
              </svg>

              <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-slate-400">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-1 rounded bg-emerald-400" /> Estable
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-1 rounded bg-amber-400" /> Precaución / Rápido
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-1 rounded bg-red-400" /> Riesgo Crítico / Impacto
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-1 rounded bg-sky-400" /> Bajo μ
                </span>
              </div>
            </div>

            {/* Tabla Diagnóstica de 36+ KPIs */}
            <div className="xl:col-span-7 rounded-xl border border-slate-800 bg-slate-950/80 flex flex-col overflow-hidden">
              <div className="p-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase font-mono text-slate-200">
                  Tabla Diagnóstica ({filteredKpis.length} KPIs)
                </h3>
                <div className="flex flex-wrap gap-1">
                  {FILTER_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-mono font-semibold transition-colors ${
                        activeTab === tab.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-[340px] overflow-y-auto">
                <table className="w-full text-[11px] border-collapse">
                  <thead className="sticky top-0 bg-slate-900 text-slate-400 font-mono text-[10px] uppercase">
                    <tr>
                      <th className="text-left px-3 py-2">Indicador</th>
                      <th className="text-right px-2 py-2">Valor</th>
                      <th className="text-center px-2 py-2">Meta</th>
                      <th className="text-center px-3 py-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredKpis.map((kpi) => (
                      <tr key={kpi.id} className="hover:bg-slate-900/50">
                        <td className="px-3 py-1.5 text-slate-200 font-medium">{kpi.label}</td>
                        <td className="px-2 py-1.5 text-right font-mono font-bold text-white whitespace-nowrap">
                          {kpi.formattedValue} {kpi.unit}
                        </td>
                        <td className="px-2 py-1.5 text-center font-mono text-slate-400 whitespace-nowrap">
                          {kpi.targetText}
                        </td>
                        <td className="px-3 py-1.5 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-mono font-bold ${
                              kpi.status === 'good'
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                                : kpi.status === 'warn'
                                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                                  : 'bg-red-500/15 text-red-300 border border-red-500/40'
                            }`}
                          >
                            {kpi.status === 'good'
                              ? 'ÓPTIMO'
                              : kpi.status === 'warn'
                                ? 'ALERTA'
                                : 'CRÍTICO'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Aviso Normativo OSHA 1910.178(l) */}
          <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 px-3.5 py-2.5 text-[11px] text-slate-300 leading-relaxed">
            <strong className="text-sky-300">Alcance Normativo OSHA 29 CFR 1910.178(l):</strong>{' '}
            SimPro Montacargas v5 Pro cubre instrucción formal y práctica virtual con telemetría
            diagnóstica y <strong className="text-white">complementa (no sustituye legalmente)</strong>{' '}
            la evaluación práctica presencial en el equipo real y en el centro de trabajo por un
            evaluador calificado del empleador.
          </div>
        </div>

        {/* Barra Inferior de Exportación y Acciones */}
        <div className="p-3.5 lg:px-5 border-t border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => downloadTelemetryXApiJson(session)}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
            >
              <FileJson className="w-3.5 h-3.5 text-amber-400" /> xAPI JSON
            </button>
            <button
              onClick={() => downloadTelemetryCsv(session)}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> CSV KPIs
            </button>
            <button
              onClick={() => openPrintableDebriefPdf(session)}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-sky-400" /> Reporte PDF
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={triggerResetSimulator}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reintentar
            </button>
            <button
              onClick={() => startReplay3D(session.sessionUid)}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 hidden" />
              <Play className="w-3.5 h-3.5" /> Replay 3D
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
