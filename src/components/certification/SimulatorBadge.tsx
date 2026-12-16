import { Download, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import {
  buildSimulatorBadgeSvg,
  downloadBadgePng,
  downloadBadgeSvg,
  type BadgeMetadata,
} from '../../core/reports/CertificateGenerator';

interface SimulatorBadgeProps {
  unlocked: boolean;
  metadata: BadgeMetadata;
  compact?: boolean;
  unlockHint?: string;
}

export function SimulatorBadge({
  unlocked,
  metadata,
  compact = false,
  unlockHint,
}: SimulatorBadgeProps) {
  const svgMarkup = buildSimulatorBadgeSvg(metadata);

  if (compact) {
    return (
      <div
        className={`rounded-2xl border p-4 flex items-center gap-4 transition-all ${
          unlocked
            ? 'border-amber-500/50 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 shadow-lg shadow-amber-500/10'
            : 'border-slate-800 bg-slate-900/50'
        }`}
      >
        <div className="relative w-20 h-20 shrink-0">
          <div
            className={`w-full h-full rounded-xl overflow-hidden ${
              unlocked ? '' : 'grayscale opacity-35'
            }`}
            dangerouslySetInnerHTML={{
              __html: svgMarkup.replace('width="640" height="640"', 'width="80" height="80"'),
            }}
          />
          {!unlocked && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-8 h-8 rounded-full bg-slate-950/90 border border-slate-700 flex items-center justify-center">
                <Lock className="w-4 h-4 text-slate-400" />
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-1.5">
            {unlocked ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                <Sparkles className="w-3 h-3" /> Badge Desbloqueado · {metadata.tier}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                <Lock className="w-3 h-3" /> Badge Bloqueado
              </span>
            )}
          </div>
          <h3 className="text-sm font-bold text-white truncate">
            Insignia de Finalización · Simulador 3D
          </h3>
          <p className="text-xs text-slate-400">
            {unlocked
              ? `Folio ${metadata.serialCode} · OSHA ${metadata.score}/100`
              : unlockHint ??
                'Completa la Prueba Práctica 3D (o las 3 misiones guiadas) para obtener tu Badge oficial.'}
          </p>
          {unlocked && (
            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => downloadBadgePng(metadata)}
                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold flex items-center gap-1"
              >
                <Download className="w-3 h-3" /> PNG HD
              </button>
              <button
                onClick={() => downloadBadgeSvg(metadata)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold"
              >
                SVG
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border p-6 flex flex-col items-center text-center gap-4 ${
        unlocked
          ? 'border-amber-500/50 bg-gradient-to-b from-slate-900 to-slate-950 shadow-2xl shadow-amber-500/10'
          : 'border-slate-800 bg-slate-900/60'
      }`}
    >
      <div className="flex items-center gap-2">
        {unlocked ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-bold">
            <ShieldCheck className="w-4 h-4" /> INSIGNIA OFICIAL DESBLOQUEADA ({metadata.tier})
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 text-slate-400 text-xs font-mono font-bold">
            <Lock className="w-3.5 h-3.5" /> INSIGNIA PENDIENTE DE DESBLOQUEO
          </span>
        )}
      </div>

      <div className="relative w-56 h-56">
        <div
          className={`w-full h-full rounded-2xl overflow-hidden shadow-xl ${
            unlocked ? '' : 'grayscale opacity-30 blur-[1px]'
          }`}
          dangerouslySetInnerHTML={{
            __html: svgMarkup.replace('width="640" height="640"', 'width="224" height="224"'),
          }}
        />
        {!unlocked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4">
            <div className="w-12 h-12 rounded-full bg-slate-950/90 border border-slate-700 flex items-center justify-center">
              <Lock className="w-6 h-6 text-amber-400" />
            </div>
            <span className="text-xs font-semibold text-slate-200 bg-slate-950/85 px-3 py-1.5 rounded-lg border border-slate-800">
              {unlockHint ?? 'Aprueba las 3 misiones 3D o el Examen Práctico 3D'}
            </span>
          </div>
        )}
      </div>

      <div className="space-y-1">
        <h3 className="text-base font-bold text-white">
          Badge de Finalización · Módulo Simulador 3D
        </h3>
        <p className="text-xs text-slate-400 max-w-sm">
          {unlocked
            ? 'Descarga tu insignia en PNG HD (1024×1024) o SVG vectorial con tu nombre, folio serial e índice OSHA para portafolio o LinkedIn.'
            : 'Completa las misiones prácticas del almacén o la Prueba Práctica de Certificación Sin Ayudas para emitir tu insignia descargable.'}
        </p>
      </div>

      {unlocked && (
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            onClick={() => downloadBadgePng(metadata)}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-amber-500/20"
          >
            <Download className="w-4 h-4" /> Descargar Badge PNG (HD)
          </button>
          <button
            onClick={() => downloadBadgeSvg(metadata)}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Descargar SVG Vectorial
          </button>
        </div>
      )}
    </div>
  );
}
