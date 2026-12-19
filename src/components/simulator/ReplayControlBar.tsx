import { BarChart3, Camera, Eye, Pause, Play, X } from 'lucide-react';
import { replayRecorder } from '../../core/telemetry/ReplayRecorder';
import { usePlatformStore } from '../../store/usePlatformStore';
import type { ReplayEventPin } from '../../types/platform';

const SPEED_OPTIONS: (0.5 | 1 | 2)[] = [0.5, 1, 2];

const CAMERA_LABELS: Record<string, string> = {
  'third-person': '3.ª Persona',
  cabin: 'Cabina',
  forks: 'Horquillas',
  reverse: 'Reversa',
  'top-down': 'Cenital',
  orbit: 'Órbita Libre',
};

function formatClock(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

function getPinClass(pin: ReplayEventPin): string {
  if (pin.severity === 'fatal') return 'bg-red-600 border-white scale-110';
  if (pin.severity === 'critical') return 'bg-red-500 border-red-200';
  if (pin.severity === 'warning') return 'bg-amber-400 border-amber-100';
  return 'bg-sky-400 border-sky-100';
}

export function ReplayControlBar() {
  const replay = usePlatformStore((s) => s.replayPlayback);
  const cameraMode = usePlatformStore((s) => s.cameraMode);
  const mastTransparentMode = usePlatformStore((s) => s.mastTransparentMode);
  const setReplayPlaying = usePlatformStore((s) => s.setReplayPlaying);
  const setReplaySpeed = usePlatformStore((s) => s.setReplaySpeed);
  const seekReplayTime = usePlatformStore((s) => s.seekReplayTime);
  const stopReplay3D = usePlatformStore((s) => s.stopReplay3D);
  const openDebriefing = usePlatformStore((s) => s.openDebriefing);
  const cycleCamera = usePlatformStore((s) => s.cycleCamera);
  const toggleMastTransparency = usePlatformStore((s) => s.toggleMastTransparency);

  if (!replay.isActive) return null;

  const duration = Math.max(0.1, replay.durationSec);
  const events = replayRecorder.getEvents();

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 p-4 z-40 flex flex-col items-center gap-2">
      <div className="pointer-events-auto w-full max-w-4xl rounded-2xl border border-sky-500/40 bg-slate-950/92 backdrop-blur-md shadow-2xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 font-mono text-[10px] font-bold uppercase animate-pulse">
              Record &amp; Replay 3D · 10 Hz
            </span>
            <span className="text-xs font-mono text-slate-300">
              {formatClock(replay.currentTimeSec)} / {formatClock(duration)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={cycleCamera}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center gap-1"
            >
              <Camera className="w-3.5 h-3.5 text-sky-400" />
              {CAMERA_LABELS[cameraMode] ?? cameraMode} [C]
            </button>
            <button
              onClick={() => toggleMastTransparency()}
              className={`px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 ${
                mastTransparentMode
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
              title="Mástil Semitransparente [O]"
            >
              <Eye className="w-3.5 h-3.5" /> [O]
            </button>
            <button
              onClick={() => {
                stopReplay3D();
                openDebriefing();
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-emerald-300 flex items-center gap-1"
            >
              <BarChart3 className="w-3.5 h-3.5" /> Debriefing
            </button>
            <button
              onClick={stopReplay3D}
              className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-[11px] font-semibold text-red-300 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Salir
            </button>
          </div>
        </div>

        {/* Línea de tiempo con pines clicables de eventos */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setReplayPlaying(!replay.isPlaying)}
            className="w-9 h-9 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 flex items-center justify-center shrink-0 shadow-lg shadow-sky-500/20"
            title={replay.isPlaying ? 'Pausar Replay' : 'Reproducir Replay'}
          >
            {replay.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <div className="relative flex-1 flex items-center h-8">
            <input
              type="range"
              min={0}
              max={duration}
              step={0.05}
              value={Math.min(duration, replay.currentTimeSec)}
              onChange={(e) => seekReplayTime(Number(e.target.value))}
              className="w-full accent-sky-400 cursor-pointer"
            />
            {events.map((pin) => {
              const pct = Math.max(0, Math.min(100, (pin.tSec / duration) * 100));
              return (
                <button
                  key={pin.id}
                  onClick={() => seekReplayTime(pin.tSec)}
                  style={{ left: `${pct}%` }}
                  title={`${pin.tSec.toFixed(1)}s · ${pin.label}: ${pin.detail}`}
                  className={`absolute -top-0.5 -translate-x-1/2 w-2.5 h-2.5 rounded-full border transition-transform hover:scale-150 ${getPinClass(pin)}`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {SPEED_OPTIONS.map((spd) => (
              <button
                key={spd}
                onClick={() => setReplaySpeed(spd)}
                className={`px-2 py-1 rounded-lg font-mono text-[11px] font-bold border ${
                  replay.speedMultiplier === spd
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
