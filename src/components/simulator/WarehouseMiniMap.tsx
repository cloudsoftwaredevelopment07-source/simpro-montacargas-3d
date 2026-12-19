import { PRACTICE_MISSIONS, STORAGE_BAYS } from '../../data/missions';
import { liveWorldState } from '../../core/sim/liveWorldState';
import { usePlatformStore } from '../../store/usePlatformStore';

/**
 * Radar Táctico 2D (Mini-Mapa) en tiempo real para el Centro Logístico 66 x 56 m.
 * Mapea x ∈ [-33, 33], z ∈ [-28, 28] sobre un lienzo SVG 188x160.
 */
const MAP_W = 188;
const MAP_H = 160;

function toMapX(worldX: number): number {
  return ((worldX + 33) / 66) * MAP_W;
}

function toMapY(worldZ: number): number {
  return ((worldZ + 28) / 56) * MAP_H;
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

  const ped1X = toMapX(liveWorldState.pedestrianPos.x);
  const ped1Y = toMapY(liveWorldState.pedestrianPos.z);
  const ped2X = toMapX(liveWorldState.pedestrian2Pos.x);
  const ped2Y = toMapY(liveWorldState.pedestrian2Pos.z);
  const aiX = toMapX(liveWorldState.aiForkliftPos.x);
  const aiY = toMapY(liveWorldState.aiForkliftPos.z);

  return (
    <div className="pointer-events-auto rounded-xl border border-slate-800 bg-slate-950/85 backdrop-blur-md p-2 shadow-xl w-48">
      <div className="flex items-center justify-between mb-1 px-0.5">
        <span className="text-[9px] font-mono uppercase font-bold text-slate-400">
          Radar 66×56m [V]
        </span>
        <span className="text-[9px] font-mono text-amber-400">
          {telemetry.position[0]},{telemetry.position[2]}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        className="w-full h-36 rounded-lg bg-slate-900/95 border border-slate-800"
      >
        {/* Muro Norte */}
        <line
          x1={0}
          y1={toMapY(-19.5)}
          x2={MAP_W}
          y2={toMapY(-19.5)}
          stroke="#475569"
          strokeWidth="1"
        />

        {/* Tráiler Norte */}
        <rect
          x={toMapX(-1.8)}
          y={toMapY(-27.2)}
          width={(3.6 / 66) * MAP_W}
          height={(7.7 / 56) * MAP_H}
          fill="#0D9488"
          fillOpacity="0.32"
          stroke="#2DD4BF"
          strokeWidth="0.8"
        />

        {/* Rack Drive-In */}
        <rect
          x={toMapX(-26.8)}
          y={toMapY(-15.5)}
          width={(6.6 / 66) * MAP_W}
          height={(7.0 / 56) * MAP_H}
          fill="#1D4ED8"
          fillOpacity="0.35"
          stroke="#60A5FA"
          strokeWidth="0.7"
        />

        {/* Racks Selectivos B y A */}
        <rect
          x={toMapX(-7.8)}
          y={toMapY(-16.5)}
          width={(2.0 / 66) * MAP_W}
          height={(7.5 / 56) * MAP_H}
          fill="#1D4ED8"
          fillOpacity="0.45"
        />
        <rect
          x={toMapX(-13.5)}
          y={toMapY(-3.8)}
          width={(2.0 / 66) * MAP_W}
          height={(6.7 / 56) * MAP_H}
          fill="#1D4ED8"
          fillOpacity="0.45"
        />

        {/* Zona Húmeda */}
        <rect
          x={toMapX(-4.2)}
          y={toMapY(-2.5)}
          width={(8.4 / 66) * MAP_W}
          height={(5.0 / 56) * MAP_H}
          fill="#0EA5E9"
          fillOpacity="0.28"
          stroke="#38BDF8"
          strokeWidth="0.7"
        />

        {/* Pórtico Aéreo 2.60m */}
        <line
          x1={toMapX(-4.4)}
          y1={toMapY(-4.2)}
          x2={toMapX(4.4)}
          y2={toMapY(-4.2)}
          stroke="#F59E0B"
          strokeWidth="1.6"
          strokeDasharray="2 2"
        />

        {/* Rampa 10% + Muelle 01 */}
        <rect
          x={toMapX(11.3)}
          y={toMapY(-14.0)}
          width={(5.0 / 66) * MAP_W}
          height={(19.0 / 56) * MAP_H}
          fill="#F59E0B"
          fillOpacity="0.18"
          stroke="#F59E0B"
          strokeWidth="0.7"
        />

        {/* Cámara Fría (-18°C) */}
        <rect
          x={toMapX(19.0)}
          y={toMapY(2.0)}
          width={(11.5 / 66) * MAP_W}
          height={(14.0 / 56) * MAP_H}
          fill="#38BDF8"
          fillOpacity="0.24"
          stroke="#7DD3FC"
          strokeWidth="0.7"
        />

        {/* Zona Restringida */}
        <rect
          x={toMapX(6.5)}
          y={toMapY(18.0)}
          width={(4.0 / 66) * MAP_W}
          height={(4.0 / 56) * MAP_H}
          fill="#EF4444"
          fillOpacity="0.3"
          stroke="#EF4444"
          strokeWidth="0.7"
        />

        {/* Zona Estacionamiento */}
        <rect
          x={toMapX(-2.5)}
          y={toMapY(20.5)}
          width={(5.0 / 66) * MAP_W}
          height={(4.6 / 56) * MAP_H}
          fill="#10B981"
          fillOpacity="0.24"
          stroke="#10B981"
          strokeWidth="0.7"
        />

        {/* Bahías de Estibado */}
        {STORAGE_BAYS.map((bay) => {
          const isTarget = activeMission?.targetBayId === bay.id;
          return (
            <circle
              key={bay.id}
              cx={toMapX(bay.position[0])}
              cy={toMapY(bay.position[2])}
              r={isTarget ? 3.8 : 2.1}
              fill={isTarget ? '#10B981' : '#38BDF8'}
              fillOpacity="0.9"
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
                x={toMapX(p.position[0]) - 2.3}
                y={toMapY(p.position[2]) - 2.3}
                width={4.6}
                height={4.6}
                rx={1}
                fill={p.isOverloadTrap ? '#EF4444' : isTarget ? '#FACC15' : '#FB923C'}
                stroke="#0F172A"
                strokeWidth="0.6"
              />
            );
          })}

        {/* Peatones 1 & 2 */}
        <circle cx={ped1X} cy={ped1Y} r="2.7" fill="#84CC16" stroke="#0F172A" strokeWidth="0.8" />
        <circle cx={ped2X} cy={ped2Y} r="2.7" fill="#A3E635" stroke="#0F172A" strokeWidth="0.8" />

        {/* Montacargas IA transversal */}
        <rect
          x={aiX - 3.2}
          y={aiY - 2.2}
          width={6.4}
          height={4.4}
          rx={1}
          fill="#38BDF8"
          stroke="#FFFFFF"
          strokeWidth="0.7"
        />

        {/* Montacargas Operador */}
        <g transform={`translate(${fx}, ${fy}) rotate(${headingDeg})`}>
          <polygon
            points="0,-5.8 4.2,4.8 0,2.4 -4.2,4.8"
            fill="#F59E0B"
            stroke="#FFFFFF"
            strokeWidth="0.8"
          />
        </g>
      </svg>

      <div className="flex items-center justify-between text-[8.5px] text-slate-500 mt-1 px-0.5 font-mono">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-amber-400" /> Yo
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-sky-400" /> IA
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-lime-400" /> Peat.
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-400" /> Meta
        </span>
      </div>
    </div>
  );
}
