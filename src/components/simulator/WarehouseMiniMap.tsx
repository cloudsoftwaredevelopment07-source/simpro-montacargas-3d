import { STORAGE_BAYS, PRACTICE_MISSIONS } from '../../data/missions';
import { liveWorldState } from '../../core/sim/liveWorldState';
import { usePlatformStore } from '../../store/usePlatformStore';

/**
 * Radar Táctico 2D (Mini-Mapa) en tiempo real.
 * Mapea el almacén x ∈ [-18, 19], z ∈ [-20, 18] sobre un lienzo SVG 176x176.
 */
function toMapX(worldX: number): number {
  return ((worldX + 18) / 37) * 176;
}

function toMapY(worldZ: number): number {
  return ((worldZ + 20) / 38) * 176;
}

export function WarehouseMiniMap() {
  const showMiniMap = usePlatformStore((s) => s.showMiniMap);
  const telemetry = usePlatformStore((s) => s.telemetry);
  const pallets = usePlatformStore((s) => s.pallets);
  const activeMissionId = usePlatformStore((s) => s.activeMissionId);

  if (!showMiniMap) return null;

  const activeMission = PRACTICE_MISSIONS.find((m) => m.id === activeMissionId);
  const fx = toMapX(telemetry.position[0]);
  const fy = toMapY(telemetry.position[2]);
  const headingDeg = (-telemetry.forkliftYawRad * 180) / Math.PI;

  const pedX = toMapX(liveWorldState.pedestrianPos.x);
  const pedY = toMapY(liveWorldState.pedestrianPos.z);

  return (
    <div className="pointer-events-auto rounded-xl border border-slate-800 bg-slate-950/85 backdrop-blur-md p-2.5 shadow-xl w-48">
      <div className="flex items-center justify-between mb-1.5 px-0.5">
        <span className="text-[10px] font-mono uppercase font-bold text-slate-400">
          Radar Bodega [V]
        </span>
        <span className="text-[9px] font-mono text-amber-400">
          X:{telemetry.position[0]} Z:{telemetry.position[2]}
        </span>
      </div>

      <svg
        viewBox="0 0 176 176"
        className="w-full h-40 rounded-lg bg-slate-900/95 border border-slate-800"
      >
        {/* Líneas de pasillo central */}
        <line
          x1={toMapX(-3.5)}
          y1={toMapY(-15)}
          x2={toMapX(-3.5)}
          y2={toMapY(13)}
          stroke="#F59E0B"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        <line
          x1={toMapX(3.5)}
          y1={toMapY(-15)}
          x2={toMapX(3.5)}
          y2={toMapY(13)}
          stroke="#F59E0B"
          strokeOpacity="0.35"
          strokeWidth="1"
        />

        {/* Zona Húmeda */}
        <rect
          x={toMapX(-4.1)}
          y={toMapY(-2.8)}
          width={toMapX(4.1) - toMapX(-4.1)}
          height={toMapY(2.2) - toMapY(-2.8)}
          fill="#0EA5E9"
          fillOpacity="0.28"
          stroke="#38BDF8"
          strokeWidth="0.8"
        />

        {/* Pórtico Aéreo 2.60m */}
        <line
          x1={toMapX(-4.2)}
          y1={toMapY(-3.6)}
          x2={toMapX(4.2)}
          y2={toMapY(-3.6)}
          stroke="#F59E0B"
          strokeWidth="2"
          strokeDasharray="3 2"
        />

        {/* Zona Estacionamiento */}
        <rect
          x={toMapX(-2.3)}
          y={toMapY(-13.0)}
          width={toMapX(2.3) - toMapX(-2.3)}
          height={toMapY(-8.6) - toMapY(-13.0)}
          fill="#10B981"
          fillOpacity="0.24"
          stroke="#10B981"
          strokeWidth="0.8"
        />

        {/* Zona Restringida (Salida Emergencia) */}
        <rect
          x={toMapX(4.8)}
          y={toMapY(12.2)}
          width={toMapX(8.4) - toMapX(4.8)}
          height={toMapY(15.8) - toMapY(12.2)}
          fill="#EF4444"
          fillOpacity="0.28"
          stroke="#EF4444"
          strokeWidth="0.9"
        />

        {/* Rampa 10% + Muelle Elevado */}
        <rect
          x={toMapX(9.1)}
          y={toMapY(-5.0)}
          width={toMapX(13.9) - toMapX(9.1)}
          height={toMapY(5.0) - toMapY(-5.0)}
          fill="#F59E0B"
          fillOpacity="0.18"
          stroke="#F59E0B"
          strokeWidth="0.8"
        />
        <rect
          x={toMapX(9.0)}
          y={toMapY(-13.5)}
          width={toMapX(14.0) - toMapX(9.0)}
          height={toMapY(-5.0) - toMapY(-13.5)}
          fill="#38BDF8"
          fillOpacity="0.18"
          stroke="#38BDF8"
          strokeWidth="0.8"
        />

        {/* Racks */}
        {[
          [-7.8, -1.3, 2.0, 7.0],
          [-7.8, -10.3, 2.0, 7.0],
          [5.5, -9.0, 2.0, 7.0],
        ].map(([x, z, w, h], i) => (
          <rect
            key={i}
            x={toMapX(x)}
            y={toMapY(z)}
            width={(w / 37) * 176}
            height={(h / 38) * 176}
            fill="#1D4ED8"
            fillOpacity="0.45"
            stroke="#60A5FA"
            strokeWidth="0.7"
          />
        ))}

        {/* Bahías de Estibado */}
        {STORAGE_BAYS.map((bay) => {
          const isMissionTarget = activeMission?.targetBayId === bay.id;
          return (
            <circle
              key={bay.id}
              cx={toMapX(bay.position[0])}
              cy={toMapY(bay.position[2])}
              r={isMissionTarget ? 4.2 : 2.8}
              fill={isMissionTarget ? '#10B981' : '#38BDF8'}
              fillOpacity="0.85"
            />
          );
        })}

        {/* Tarimas físicas */}
        {pallets
          .filter((p) => p.state !== 'attached')
          .map((p) => {
            const isTarget = activeMission?.targetPalletId === p.id;
            return (
              <rect
                key={p.id}
                x={toMapX(p.position[0]) - 3}
                y={toMapY(p.position[2]) - 3}
                width={6}
                height={6}
                rx={1}
                fill={p.isOverloadTrap ? '#EF4444' : isTarget ? '#FACC15' : '#FB923C'}
                stroke="#0F172A"
                strokeWidth="0.8"
              />
            );
          })}

        {/* Peatón en movimiento */}
        <circle cx={pedX} cy={pedY} r="3.2" fill="#84CC16" stroke="#0F172A" strokeWidth="1" />

        {/* Montacargas (Flecha direccional) */}
        <g transform={`translate(${fx}, ${fy}) rotate(${headingDeg})`}>
          <polygon points="0,-6.5 4.8,5.5 0,2.8 -4.8,5.5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="0.9" />
        </g>
      </svg>

      <div className="flex items-center justify-between text-[9px] text-slate-500 mt-1.5 px-0.5 font-mono">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-amber-400" /> Equipo
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-lime-400" /> Peatón
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-400" /> Meta
        </span>
      </div>
    </div>
  );
}
