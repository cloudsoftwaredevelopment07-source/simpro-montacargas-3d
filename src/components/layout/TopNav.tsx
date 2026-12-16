import {
  Award,
  Gamepad2,
  GraduationCap,
  LayoutDashboard,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePlatformStore } from '../../store/usePlatformStore';
import type { AppView } from '../../types/platform';

const NAV_ITEMS: { id: AppView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Panel Progreso', icon: LayoutDashboard },
  { id: 'classroom', label: 'Aula Virtual CPE', icon: GraduationCap },
  { id: 'simulator', label: 'Simulador 3D', icon: Gamepad2 },
  { id: 'certification', label: 'Certificación', icon: Award },
];

export function TopNav() {
  const activeView = usePlatformStore((s) => s.activeView);
  const setActiveView = usePlatformStore((s) => s.setActiveView);
  const oshaScore = usePlatformStore((s) => s.oshaScore);
  const isMuted = usePlatformStore((s) => s.isMuted);
  const toggleMute = usePlatformStore((s) => s.toggleMute);

  return (
    <header className="h-14 border-b border-slate-800/90 bg-slate-950/95 backdrop-blur-md px-4 flex items-center justify-between shrink-0 z-40">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
          <span className="font-mono font-black text-slate-950 text-sm">SP</span>
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm tracking-tight text-white">
              SimPro Montacargas 3D
            </span>
            <span className="text-[10px] font-mono font-semibold uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
              PRO ELITE · v4.0 FINAL
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Capacitación Industrial CPE · Estándar OSHA 1910.178
          </p>
        </div>
      </div>

      <nav className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-3">
        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
          <ShieldCheck
            className={`w-4 h-4 ${
              oshaScore >= 85
                ? 'text-emerald-400'
                : oshaScore >= 65
                  ? 'text-amber-400'
                  : 'text-red-400'
            }`}
          />
          <div className="text-xs">
            <span className="text-slate-400 mr-1.5">Índice OSHA:</span>
            <span className="font-mono font-bold text-white">{oshaScore}/100</span>
          </div>
        </div>

        <button
          onClick={toggleMute}
          title={isMuted ? 'Activar audio industrial' : 'Silenciar audio'}
          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-amber-400 hover:border-slate-700 transition-colors"
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
