import { Keyboard, Play, RotateCcw } from 'lucide-react';
import { usePlatformStore } from '../../store/usePlatformStore';

const SHORTCUTS = [
  { keys: 'W / S', desc: 'Avance y Reversa con inercia progresiva' },
  { keys: 'A / D', desc: 'Dirección en ruedas traseras (barrido de contrapeso)' },
  { keys: '↑ / ↓', desc: 'Elevar y descender horquillas (mástil telescópico 2 etapas)' },
  { keys: 'Q / E', desc: 'Inclinar mástil hacia atrás / adelante' },
  { keys: 'Z / X', desc: 'Desplazador lateral hidráulico de horquillas (±24 cm)' },
  { keys: 'F', desc: 'Acoplar / Estibar tarima física en piso, rack o muelle' },
  { keys: 'Shift', desc: 'Modo Precisión (marcha lenta para racks)' },
  { keys: 'Espacio', desc: 'Freno de servicio progresivo (enciende luces de freno)' },
  { keys: 'B / H', desc: 'Cinturón de seguridad (B) · Claxon / Bocina (H)' },
  { keys: 'C', desc: 'Cambiar cámara (3.ª persona, cabina, horquillas, cenital, órbita)' },
  { keys: 'G / T / V', desc: 'Guía Láser (G) · Triángulo 3D (T) · Radar Bodega (V)' },
  { keys: 'I / M', desc: 'Check List Pre-Operacional (I) · Misiones 3D (M)' },
];

export function PauseModal() {
  const isPaused = usePlatformStore((s) => s.isPaused);
  const togglePause = usePlatformStore((s) => s.togglePause);
  const triggerResetSimulator = usePlatformStore((s) => s.triggerResetSimulator);

  if (!isPaused) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">Simulación en Pausa · Controles Elite</h2>
          </div>
          <span className="text-xs font-mono text-slate-500">Tecla P o Esc</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SHORTCUTS.map((item) => (
            <div
              key={item.keys}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800/80 text-xs"
            >
              <span className="text-slate-300">{item.desc}</span>
              <kbd className="px-2 py-0.5 rounded bg-slate-800 text-amber-400 font-mono font-bold shrink-0">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={triggerResetSimulator}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reiniciar Escena
          </button>
          <button
            onClick={() => togglePause(false)}
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-2"
          >
            <Play className="w-3.5 h-3.5" /> Reanudar Simulación
          </button>
        </div>
      </div>
    </div>
  );
}
