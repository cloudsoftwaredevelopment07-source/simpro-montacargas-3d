import { Gamepad2, Keyboard, Play, RotateCcw } from 'lucide-react';
import { usePlatformStore } from '../../store/usePlatformStore';

const SHORTCUTS = [
  { keys: 'W / S', desc: 'Avance y Reversa con fricción μ y curvas progresivas' },
  { keys: 'A / D', desc: 'Dirección trasera Ackermann (hasta 65° en baja velocidad)' },
  { keys: '↑ / ↓', desc: 'Elevar / descender horquillas (velocidad real según carga)' },
  { keys: 'Q / E', desc: 'Inclinar mástil hacia atrás / adelante' },
  { keys: 'Z / X', desc: 'Desplazador lateral hidráulico (±24 cm)' },
  { keys: 'F', desc: 'Acoplar/Estibar tarima o asegurar cuñas y plancha en andén' },
  { keys: 'N', desc: 'Auto-Nivelación suave de horquillas a 0°' },
  { keys: 'O', desc: 'Mástil y cabina semitransparente (estilo Simlog)' },
  { keys: 'R', desc: 'Vista rápida atrás / cámara de reversa' },
  { keys: 'K', desc: 'Freno de parqueo (requerido para Tagout)' },
  { keys: 'U', desc: 'Alternar asistencias Toyota SAS / Curve / Load Assist' },
  { keys: 'J', desc: 'Inyectar / cambiar falla simulada (presión, frenos, llanta, carga)' },
  { keys: 'Shift / Esp', desc: 'Modo Precisión (Shift) · Freno de servicio (Espacio)' },
  { keys: 'B / H / C', desc: 'Cinturón (B) · Claxon (H) · Cámaras (C)' },
  { keys: 'G / T / V', desc: 'Guía Láser (G) · Polígono 3D (T) · Radar 66×56m (V)' },
  { keys: 'I / M / P', desc: 'Check List & Tagout (I) · 10 Misiones (M) · Pausa (P)' },
];

export function PauseModal() {
  const isPaused = usePlatformStore((s) => s.isPaused);
  const togglePause = usePlatformStore((s) => s.togglePause);
  const triggerResetSimulator = usePlatformStore((s) => s.triggerResetSimulator);

  if (!isPaused) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">Simulación en Pausa · Controles v5 Pro</h2>
          </div>
          <span className="text-xs font-mono text-slate-500">Tecla P o Esc</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {SHORTCUTS.map((item) => (
            <div
              key={item.keys}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-800/80 text-[11px]"
            >
              <span className="text-slate-300">{item.desc}</span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-400 font-mono font-bold shrink-0">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-3 text-[11px] text-slate-300 flex items-start gap-2.5">
          <Gamepad2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-sky-300">Web Gamepad API (deadzone radial 6%):</strong> Stick
            izquierdo = dirección · Stick derecho = elevación/inclinación · RT/LT = avance/freno ·
            LB/RB = desplazador lateral · A = acople/cuñas · B = auto-nivelar · X = claxon · Y =
            cámara · Back = cinturón · Start = pausa.
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            onClick={triggerResetSimulator}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reiniciar Escena
          </button>
          <button
            onClick={() => togglePause(false)}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-2"
          >
            <Play className="w-3.5 h-3.5" /> Reanudar Simulación
          </button>
        </div>
      </div>
    </div>
  );
}
