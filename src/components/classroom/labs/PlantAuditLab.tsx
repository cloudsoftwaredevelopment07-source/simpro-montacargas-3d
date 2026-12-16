import { useState } from 'react';
import { CheckCircle2, RotateCcw, Search, ShieldAlert, Trophy } from 'lucide-react';

interface PlantFault {
  id: number;
  title: string;
  zone: string;
  sceneDesc: string;
  correction: string;
}

const EIGHT_PLANT_FAULTS: PlantFault[] = [
  {
    id: 1,
    title: 'No usar el Check List',
    zone: 'Zona de Arranque',
    sceneDesc: 'Operador enciende el equipo al inicio del turno sin revisar niveles, frenos ni llenar el formato diario.',
    correction: 'Detener arranque, ejecutar protocolo Key-Off / Key-On completo y firmar bitácora antes de operar.',
  },
  {
    id: 2,
    title: 'Altura no adecuada de las estibas',
    zone: 'Rack Sector Norte',
    sceneDesc: 'Tarimas apiladas en torre inestable superando la altura segura permitida y amenazando con desplomarse.',
    correction: 'Respetar límite máximo de estiba estable y distribuir cajas pesadas siempre en la base.',
  },
  {
    id: 3,
    title: 'Pasillos obstruidos',
    zone: 'Pasillo Principal B',
    sceneDesc: 'Tarimas vacías y cajas abandonadas invadiendo la línea amarilla de circulación de montacargas.',
    correction: 'Retirar obstáculos de inmediato; las rutas logísticas y peatonales deben permanecer 100% despejadas.',
  },
  {
    id: 4,
    title: 'No usar el cinturón de seguridad',
    zone: 'Cabina en Movimiento',
    sceneDesc: 'Operador circula por el pasillo con la correa del cinturón colgando suelta al costado del asiento.',
    correction: 'Abrochar el cinturón antes de soltar el freno de mano; previene aplastamiento por el pórtico.',
  },
  {
    id: 5,
    title: 'Montacargas y material en áreas restringidas',
    zone: 'Salida de Emergencia / Hidrante',
    sceneDesc: 'Se estacionó un montacargas y dos tarimas bloqueando el tablero eléctrico y el acceso al extintor.',
    correction: 'Despejar totalmente salidas de emergencia, paneles eléctricos y equipos contra incendio.',
  },
  {
    id: 6,
    title: 'Exceso de velocidad',
    zone: 'Cruce Ciego / Zona Húmeda',
    sceneDesc: 'Equipo circulando a más de 14 km/h al aproximarse a una esquina sin tocar el claxon.',
    correction: 'Mantener velocidad prudente (< 11 km/h en pasillo, ≤ 4.5 km/h en piso mojado) y sonar la bocina.',
  },
  {
    id: 7,
    title: 'Mal acomodo de materiales',
    zone: 'Zona de Embarque',
    sceneDesc: 'Carga descentrada sobre una tarima rota, sin emplaye y sobresaliendo peligrosamente de las horquillas.',
    correction: 'Reacomodar sobre tarima sana, centrar el peso, asegurar con fleje/film y apoyar contra el respaldo.',
  },
  {
    id: 8,
    title: 'Iluminación obstruida',
    zone: 'Almacén Fondo',
    sceneDesc: 'Estibas altas bloquean las luminarias de techo generando zonas oscuras con baja visibilidad.',
    correction: 'Mantener distancia libre bajo luminarias y rociadores; reportar luminarias fundidas o tapadas.',
  },
];

export function PlantAuditLab() {
  const [auditedIds, setAuditedIds] = useState<number[]>([]);
  const [activeFaultId, setActiveFaultId] = useState<number | null>(null);

  const handleInspect = (fault: PlantFault) => {
    setActiveFaultId(fault.id);
    if (!auditedIds.includes(fault.id)) {
      setAuditedIds((prev) => [...prev, fault.id]);
    }
  };

  const activeFault = EIGHT_PLANT_FAULTS.find((f) => f.id === activeFaultId) ?? null;
  const allFound = auditedIds.length === EIGHT_PLANT_FAULTS.length;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden">
      <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Search className="w-4 h-4 text-amber-400" />
          <div>
            <span className="text-[10px] font-mono uppercase text-amber-400 font-bold">
              Laboratorio de Auditoría Inversa · Manual CPE Pág. 20
            </span>
            <h3 className="text-sm font-bold text-white">
              Detecta y Corrige las 8 Faltas de Seguridad Comunes en Planta
            </h3>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-amber-400">
            {auditedIds.length} / 8 Auditadas
          </span>
          {auditedIds.length > 0 && (
            <button
              onClick={() => {
                setAuditedIds([]);
                setActiveFaultId(null);
              }}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
              title="Reiniciar auditoría"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {EIGHT_PLANT_FAULTS.map((fault) => {
            const done = auditedIds.includes(fault.id);
            const isActive = activeFaultId === fault.id;
            return (
              <button
                key={fault.id}
                onClick={() => handleInspect(fault)}
                className={`text-left p-3 rounded-xl border transition-all ${
                  isActive
                    ? 'border-amber-400 bg-amber-500/15'
                    : done
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-950/70 hover:border-red-500/50'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-mono text-slate-400">{fault.zone}</span>
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 animate-pulse" />
                  )}
                </div>
                <div className="text-xs font-bold text-white leading-snug">
                  {fault.id}. {fault.title}
                </div>
              </button>
            );
          })}
        </div>

        {activeFault && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <span className="font-mono text-[10px] uppercase text-red-400 font-bold">
                Hallazgo Detectado (#{activeFault.id})
              </span>
              <p className="text-slate-200 leading-relaxed">{activeFault.sceneDesc}</p>
            </div>
            <div className="space-y-1 md:border-l md:border-slate-800 md:pl-4">
              <span className="font-mono text-[10px] uppercase text-emerald-400 font-bold">
                Acción Correctiva CPE / OSHA
              </span>
              <p className="text-emerald-200 leading-relaxed">{activeFault.correction}</p>
            </div>
          </div>
        )}

        {allFound && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-center gap-2 font-semibold">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            ¡Auditoría de planta completada al 100%! Has identificado y corregido las 8 faltas oficiales del curso CPE.
          </div>
        )}
      </div>
    </div>
  );
}
