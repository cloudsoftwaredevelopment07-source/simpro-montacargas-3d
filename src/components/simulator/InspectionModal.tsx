import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  SearchCheck,
  ShieldAlert,
  X,
  Zap,
} from 'lucide-react';
import { INSPECTION_CHECKLIST } from '../../data/curriculum';
import { usePlatformStore } from '../../store/usePlatformStore';

type ItemDecision = 'ok' | 'fault';

export function InspectionModal() {
  const isOpen = usePlatformStore((s) => s.isInspectionOpen);
  const equipmentType = usePlatformStore((s) => s.equipmentPowerType);
  const setEquipmentPowerType = usePlatformStore((s) => s.setEquipmentPowerType);
  const toggleInspectionModal = usePlatformStore((s) => s.toggleInspectionModal);
  const completeInspection = usePlatformStore((s) => s.completeInspection);

  const [diagnosticMode, setDiagnosticMode] = useState(false);
  const [simulatedFaultIds, setSimulatedFaultIds] = useState<string[]>([]);
  const [decisions, setDecisions] = useState<Record<string, ItemDecision>>({});
  const [resultFeedback, setResultFeedback] = useState<string | null>(null);

  const visibleItems = useMemo(
    () =>
      INSPECTION_CHECKLIST.filter(
        (item) => item.equipment === 'both' || item.equipment === equipmentType
      ),
    [equipmentType]
  );

  if (!isOpen) return null;

  const keyOffItems = visibleItems.filter((i) => i.phase === 'key-off');
  const keyOnItems = visibleItems.filter((i) => i.phase === 'key-on');
  const reviewedCount = visibleItems.filter((i) => decisions[i.id] !== undefined).length;
  const allReviewed = reviewedCount === visibleItems.length;
  const anyFaultMarked = Object.values(decisions).includes('fault');

  const activateDiagnosticDrill = () => {
    // Selecciona 2 fallas ocultas aleatorias del equipo visible para entrenar detección y Tagout
    const candidates = visibleItems.filter((i) => i.faultSample);
    const shuffled = [...candidates].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, 2).map((c) => c.id);
    setSimulatedFaultIds(chosen);
    setDecisions({});
    setResultFeedback(null);
    setDiagnosticMode(true);
  };

  const resetStandardMode = () => {
    setDiagnosticMode(false);
    setSimulatedFaultIds([]);
    setDecisions({});
    setResultFeedback(null);
  };

  const setItemDecision = (id: string, decision: ItemDecision) => {
    setDecisions((prev) => ({ ...prev, [id]: decision }));
    setResultFeedback(null);
  };

  const handleFinalize = async (applyTagout: boolean) => {
    if (diagnosticMode) {
      const missedFaults = simulatedFaultIds.filter((fid) => decisions[fid] !== 'fault');
      if (missedFaults.length > 0 && !applyTagout) {
        setResultFeedback(
          `¡Peligro! Pasaste por alto ${missedFaults.length} falla(s) crítica(s) oculta(s). Revisa los hallazgos marcados en ámbar/rojo y aplica Tagout.`
        );
        return;
      }
      if (simulatedFaultIds.length > 0 && !applyTagout) {
        setResultFeedback(
          'Detectaste fallas críticas: según OSHA/CPE NO puedes habilitar el equipo. Debes aplicar Bloqueo Tagout.'
        );
        return;
      }
    }

    await completeInspection(applyTagout);
    resetStandardMode();
  };

  const renderSection = (title: string, accent: string, items: typeof visibleItems) => (
    <div className="space-y-2">
      <h3 className={`text-xs font-mono uppercase tracking-wider font-bold ${accent}`}>{title}</h3>
      {items.map((item) => {
        const decision = decisions[item.id];
        const hasHiddenFault = diagnosticMode && simulatedFaultIds.includes(item.id);
        return (
          <div
            key={item.id}
            className={`p-3 rounded-xl border transition-colors ${
              decision === 'ok'
                ? 'border-emerald-500/40 bg-emerald-500/10'
                : decision === 'fault'
                  ? 'border-red-500/50 bg-red-500/10'
                  : 'border-slate-800 bg-slate-950/50'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="text-xs space-y-1">
                <div>
                  <span className="font-mono text-[10px] text-slate-500 uppercase mr-2">
                    [{item.category}]
                  </span>
                  <span className="text-slate-200">{item.label}</span>
                </div>
                {hasHiddenFault && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/30 rounded-md px-2 py-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Hallazgo visual: {item.faultSample}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setItemDecision(item.id, 'ok')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                    decision === 'ok'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                  }`}
                >
                  OK
                </button>
                <button
                  onClick={() => setItemDecision(item.id, 'fault')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                    decision === 'fault'
                      ? 'bg-red-500 text-white border-red-400'
                      : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-red-300'
                  }`}
                >
                  Falla
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-mono uppercase text-amber-400 font-bold">
              Protocolo Obligatorio OSHA 1910.178(q)(7) / CPE Mód. 3
            </span>
            <h2 className="text-lg font-bold text-white">
              Inspección Pre-Operacional (Key-Off / Key-On + Tagout)
            </h2>
          </div>
          <button
            onClick={() => toggleInspectionModal(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selector de Equipo y Modo Diagnóstico */}
        <div className="px-5 py-3 bg-slate-950/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              onClick={() => {
                setEquipmentPowerType('electric');
                resetStandardMode();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border ${
                equipmentType === 'electric'
                  ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                  : 'border-slate-800 bg-slate-900 text-slate-400'
              }`}
            >
              <Zap className="w-3.5 h-3.5" /> Eléctrico
            </button>
            <button
              onClick={() => {
                setEquipmentPowerType('combustion');
                resetStandardMode();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border ${
                equipmentType === 'combustion'
                  ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                  : 'border-slate-800 bg-slate-900 text-slate-400'
              }`}
            >
              <Flame className="w-3.5 h-3.5" /> Combustión
            </button>
          </div>

          <button
            onClick={() => (diagnosticMode ? resetStandardMode() : activateDiagnosticDrill())}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition-colors ${
              diagnosticMode
                ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-500/50'
            }`}
          >
            <SearchCheck className="w-3.5 h-3.5" />
            {diagnosticMode ? 'Modo Falla Simulada Activo' : 'Entrenar con Fallas Ocultas'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {resultFeedback && (
            <div className="rounded-xl border border-red-500/50 bg-red-500/15 p-3 text-xs text-red-200 font-semibold">
              {resultFeedback}
            </div>
          )}

          {renderSection(
            'Fase 1 · Inspección Visual con Equipo Apagado (Key-Off)',
            'text-amber-400',
            keyOffItems
          )}
          {renderSection(
            'Fase 2 · Prueba Operativa con Equipo Encendido (Key-On)',
            'text-sky-400',
            keyOnItems
          )}
        </div>

        <div className="p-5 border-t border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => handleFinalize(true)}
            className="px-4 py-2.5 rounded-xl border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-bold flex items-center gap-2"
          >
            <ShieldAlert className="w-4 h-4" />
            Reportar Falla y Bloquear (Tagout)
          </button>

          <button
            onClick={() => handleFinalize(false)}
            disabled={!allReviewed || anyFaultMarked}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-bold flex items-center gap-2 transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            Firmar Check List y Habilitar ({reviewedCount}/{visibleItems.length})
          </button>
        </div>
      </div>
    </div>
  );
}
