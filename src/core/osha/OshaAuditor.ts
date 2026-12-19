import type {
  FatalErrorCode,
  ForkliftTelemetry,
  ImpactGBand,
  OshaRuleCode,
  OshaViolation,
  SifRiskLevel,
} from '../../types/platform';

export interface DynamicAgentPose {
  id?: string;
  kind?: 'pedestrian' | 'ai-forklift';
  type?: 'pedestrian' | 'ai-forklift';
  x: number;
  z: number;
  vx?: number;
  vz?: number;
}

export interface SifMetricsParams {
  forkliftX: number;
  forkliftZ: number;
  forkliftYawRad: number;
  speedMs: number;
  surfaceMu?: number;
  agents: DynamicAgentPose[];
}

export interface SifMetricsResult {
  riskRadiusM: number;
  minTtcSec: number;
  minLateralClearanceM: number;
  nearestDistanceM: number;
  sifLevel: SifRiskLevel;
  pedestrianStrike: boolean;
}

export interface ImpactGEvaluationResult {
  band: ImpactGBand;
  supervisorLockSec: number;
  violation: OshaViolation | null;
}

export interface AuditContext {
  telemetry: ForkliftTelemetry;
  isOperatingHydraulics: boolean;
  inspectionCompleted: boolean;
  nowMs: number;
  isTallLoadBlockingForwardView?: boolean;
  dynamicAgents?: DynamicAgentPose[];
  longitudinalAccelMs2?: number;
  lateralAccelMs2?: number;
  surfaceMu?: number;
}

const GRAVITY_MS2 = 9.81;

const SIF_RANK: Record<SifRiskLevel, number> = {
  NONE: 0,
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
};

/**
 * Calcula métricas predictivas SIF (Serious Injury & Fatality) y radio dinámico
 * Smart Spaghetti (basado en distancia física de frenado sobre μ actual) frente
 * a peatones y tráfico móvil IA.
 *
 * Convención espacial del simulador 3D (Three.js right-handed):
 * En `forkliftYawRad = 0`, el frente del montacargas apunta hacia `-Z` `(0, -1)`.
 */
export function computeSifMetrics(params: SifMetricsParams): SifMetricsResult {
  const mu = Math.max(0.05, params.surfaceMu ?? 0.72);
  const absSpeed = Math.abs(params.speedMs);
  const sStop =
    (params.speedMs * params.speedMs) / Math.max(0.5, 2 * 0.75 * mu * GRAVITY_MS2);
  const riskRadiusM = 1.65 + sStop + 0.25 * absSpeed;

  const forwardX = -Math.sin(params.forkliftYawRad);
  const forwardZ = -Math.cos(params.forkliftYawRad);
  const dirSign = params.speedMs < 0 ? -1 : 1;
  const travelDirX = forwardX * dirSign;
  const travelDirZ = forwardZ * dirSign;

  let minTtcSec = 99;
  let minLateralClearanceM = 99;
  let nearestDistanceM = 99;
  let sifLevel: SifRiskLevel = 'NONE';
  let pedestrianStrike = false;

  for (const agent of params.agents) {
    const rx = agent.x - params.forkliftX;
    const rz = agent.z - params.forkliftZ;
    const distance = Math.hypot(rx, rz);

    const dAhead = rx * travelDirX + rz * travelDirZ;
    const lateralClearance = Math.abs(-rx * travelDirZ + rz * travelDirX);

    const agentVx = agent.vx ?? 0;
    const agentVz = agent.vz ?? 0;
    const vClosing = absSpeed - (agentVx * travelDirX + agentVz * travelDirZ);
    const ttc = vClosing > 0.15 && dAhead > 0 ? dAhead / vClosing : 99;

    if (distance < nearestDistanceM) nearestDistanceM = distance;
    if (ttc < minTtcSec) minTtcSec = ttc;
    if (lateralClearance < minLateralClearanceM) minLateralClearanceM = lateralClearance;

    let agentLevel: SifRiskLevel = 'NONE';
    if ((ttc < 1.5 && lateralClearance < 1.0) || (distance < riskRadiusM && ttc < 1.5)) {
      agentLevel = 'HIGH';
    } else if (ttc < 3.0 && lateralClearance < 1.6) {
      agentLevel = 'MEDIUM';
    } else if (distance < riskRadiusM + 1.2) {
      agentLevel = 'LOW';
    }

    if (SIF_RANK[agentLevel] > SIF_RANK[sifLevel]) {
      sifLevel = agentLevel;
    }

    const agentKind = agent.kind ?? agent.type ?? 'pedestrian';
    if (agentKind === 'pedestrian' && distance < 0.78 && absSpeed > 0.35) {
      pedestrianStrike = true;
      sifLevel = 'HIGH';
    }
  }

  return {
    riskRadiusM,
    minTtcSec,
    minLateralClearanceM,
    nearestDistanceM,
    sifLevel,
    pedestrianStrike,
  };
}

/**
 * Auditor Normativo OSHA 29 CFR 1910.178 & Estándares Comerciales v5 Pro.
 * Supervisa reglas continuas, indicadores predictivos SIF, bandas de impacto en G
 * con bloqueo de supervisor y fallas fatales de descalificación inmediata.
 */
export class OshaAuditor {
  private lastTriggered = new Map<OshaRuleCode, number>();
  private readonly cooldownMs = 5000;
  private hasHonkedInCurrentIntersection = false;

  reset(): void {
    this.lastTriggered.clear();
    this.hasHonkedInCurrentIntersection = false;
  }

  private canEmit(code: OshaRuleCode, nowMs: number, customCooldown?: number): boolean {
    const prev = this.lastTriggered.get(code) ?? 0;
    const wait = customCooldown ?? this.cooldownMs;
    if (nowMs - prev >= wait) {
      this.lastTriggered.set(code, nowMs);
      return true;
    }
    return false;
  }

  /** Emite infracción discreta de impacto físico o golpe aéreo respetando cooldown */
  createDiscreteViolation(
    code: 'OVERHEAD_CLEARANCE_STRIKE' | 'COLLISION_IMPACT',
    detail: string,
    nowMs: number,
    worldPos?: [number, number]
  ): OshaViolation | null {
    if (!this.canEmit(code, nowMs, 3500)) return null;
    if (code === 'OVERHEAD_CLEARANCE_STRIKE') {
      return {
        id: `${code}-${nowMs}`,
        code,
        title: 'Impacto Aéreo contra Pórtico (2.60 m)',
        detail,
        normReference: 'CPE Punto #4 — ¡Cuidado Arriba!',
        severity: 'critical',
        pointsDeducted: 15,
        timestamp: nowMs,
        worldPos,
      };
    }
    return {
      id: `${code}-${nowMs}`,
      code,
      title: 'Colisión con Estructura de Bodega',
      detail,
      normReference: 'OSHA 1910.178(n) / Preservación de Instalaciones',
      severity: 'critical',
      pointsDeducted: 10,
      timestamp: nowMs,
      worldPos,
    };
  }

  /**
   * Clasifica impactos físicos por bandas telemétricas de fuerza G (1G / 4G / 6G)
   * y activa bloqueo de supervisor de 6 s en colisiones severas (>= 6G).
   */
  evaluateImpactG(
    gForce: number,
    targetLabel: string,
    nowMs: number,
    worldPos?: [number, number]
  ): ImpactGEvaluationResult {
    const cleanG = Number.isFinite(gForce) ? Number(gForce.toFixed(2)) : 0;

    if (cleanG >= 6.0) {
      return {
        band: '6G_SEVERE',
        supervisorLockSec: 6,
        violation: {
          id: `IMPACT_G_BAND-6G-${nowMs}`,
          code: 'IMPACT_G_BAND',
          title: `Impacto Severo ${cleanG.toFixed(1)}G — Bloqueo de Supervisor`,
          detail: `Colisión severa (${cleanG.toFixed(1)}G) contra ${targetLabel}. Tracción bloqueada por 6 s para protocolo de seguridad.`,
          normReference: 'OSHA 1910.178(n) / Telemetría Industrial 6G',
          severity: 'critical',
          pointsDeducted: 20,
          timestamp: nowMs,
          gForce: cleanG,
          worldPos,
        },
      };
    }

    if (cleanG >= 4.0) {
      return {
        band: '4G_MEDIUM',
        supervisorLockSec: 0,
        violation: {
          id: `IMPACT_G_BAND-4G-${nowMs}`,
          code: 'IMPACT_G_BAND',
          title: `Impacto Estructural Medio (${cleanG.toFixed(1)}G)`,
          detail: `Choque de energía media (${cleanG.toFixed(1)}G) contra ${targetLabel}.`,
          normReference: 'OSHA 1910.178(n) / Telemetría Industrial 4G',
          severity: 'critical',
          pointsDeducted: 12,
          timestamp: nowMs,
          gForce: cleanG,
          worldPos,
        },
      };
    }

    if (cleanG >= 1.0) {
      return {
        band: '1G_MINOR',
        supervisorLockSec: 0,
        violation: {
          id: `IMPACT_G_BAND-1G-${nowMs}`,
          code: 'IMPACT_G_BAND',
          title: `Roce / Impacto Leve (${cleanG.toFixed(1)}G)`,
          detail: `Contacto leve (${cleanG.toFixed(1)}G) detectado contra ${targetLabel}.`,
          normReference: 'OSHA 1910.178(n) / Telemetría Industrial 1G',
          severity: 'warning',
          pointsDeducted: 5,
          timestamp: nowMs,
          gForce: cleanG,
          worldPos,
        },
      };
    }

    return {
      band: 'NONE',
      supervisorLockSec: 0,
      violation: null,
    };
  }

  /**
   * Construye violación fatal de descalificación inmediata (100 pts, isFatal: true).
   */
  createFatalViolation(
    code: FatalErrorCode,
    detail: string,
    nowMs: number,
    worldPos?: [number, number]
  ): OshaViolation {
    const meta: Record<FatalErrorCode, { title: string; norm: string }> = {
      FATAL_OVERTURN: {
        title: 'Falla Fatal: Volcamiento del Montacargas',
        norm: 'OSHA 1910.178(l) — Descalificación Inmediata',
      },
      FATAL_DROPPED_LOAD: {
        title: 'Falla Fatal: Caída Catastrófica de Carga',
        norm: 'OSHA 1910.178(o)(1) — Descalificación Inmediata',
      },
      FATAL_PEDESTRIAN_STRIKE: {
        title: 'Falla Fatal: Atropello de Peatón',
        norm: 'OSHA 1910.178(n)(1) / Mandamiento #1 — Evento SIF Fatal',
      },
    };

    const selected = meta[code];
    return {
      id: `${code}-${nowMs}`,
      code,
      title: selected.title,
      detail,
      normReference: selected.norm,
      severity: 'fatal',
      pointsDeducted: 100,
      timestamp: nowMs,
      isFatal: true,
      worldPos,
    };
  }

  evaluate(ctx: AuditContext): OshaViolation[] {
    const { telemetry, isOperatingHydraulics, inspectionCompleted, nowMs } = ctx;
    const violations: OshaViolation[] = [];
    const absSpeed = Math.abs(telemetry.speedKmh);
    const isMoving = absSpeed > 0.6;
    const currentWorldPos: [number, number] = [
      telemetry.position[0],
      telemetry.position[2],
    ];

    const pushIfReady = (
      code: OshaRuleCode,
      title: string,
      detail: string,
      normReference: string,
      severity: 'warning' | 'critical',
      pointsDeducted: number,
      extras?: { gForce?: number; ttcSec?: number }
    ) => {
      if (this.canEmit(code, nowMs)) {
        violations.push({
          id: `${code}-${nowMs}`,
          code,
          title,
          detail,
          normReference,
          severity,
          pointsDeducted,
          timestamp: nowMs,
          worldPos: currentWorldPos,
          ...extras,
        });
      }
    };

    // 1. Inspección pre-operacional obligatoria
    if (isMoving && !inspectionCompleted) {
      pushIfReady(
        'PREOP_NOT_COMPLETED',
        'Operación sin Inspección Pre-Operacional',
        'Complete el Check List obligatorio (Tecla I) antes del primer movimiento del turno.',
        'OSHA 1910.178(q)(7) / CPE Mód. 3',
        'critical',
        10
      );
    }

    // 2. Cinturón de seguridad
    if (isMoving && !telemetry.seatbeltFastened) {
      pushIfReady(
        'NO_SEATBELT',
        'Cinturón de Seguridad Desabrochado',
        'Abroche el cinturón (Tecla B) antes de operar el montacargas.',
        'OSHA 1910.178 / CPE Falta Común #4',
        'critical',
        12
      );
    }

    // 3. Invasión de Área Restringida (Salida de Emergencia / Hidrante — Falta Común #5)
    if (telemetry.inRestrictedZone) {
      pushIfReady(
        'RESTRICTED_ZONE_ENTRY',
        'Montacargas en Área Restringida',
        'Despeje de inmediato la zona roja de Salida de Emergencia e Hidrante contra incendios.',
        'CPE Falta Común #5 — Áreas Restringidas',
        'critical',
        10
      );
    }

    // 4. Prioridad absoluta a peatones (Mandamiento #1)
    if (telemetry.pedestrianDistanceM < 2.75 && absSpeed > 0.9) {
      pushIfReady(
        'PEDESTRIAN_PROXIMITY',
        'Infracción de Derecho de Paso a Peatón',
        'Detenga completamente el equipo y toque la bocina cuando un peatón cruce el pasillo.',
        'CPE Mandamiento #1',
        'critical',
        15
      );
    }

    // 5. Prohibido girar en rampas (Mandamiento #8)
    if (telemetry.inRampZone && absSpeed > 0.8 && Math.abs(telemetry.steeringAngleDeg) > 10) {
      pushIfReady(
        'TURN_ON_RAMP',
        'Giro Prohibido sobre Rampa Inclinada',
        'Nunca gire sobre una rampa o pendiente (con carga o sin carga): riesgo inmediato de volcamiento lateral.',
        'CPE Mandamiento #8 / OSHA 1910.178(n)(7)',
        'critical',
        15
      );
    }

    // 6. Carga orientada cuesta abajo en rampa
    if (telemetry.inRampZone && telemetry.hasLoad && !telemetry.rampFacingUphill && absSpeed > 0.6) {
      pushIfReady(
        'RAMP_LOAD_DOWNHILL',
        'Carga Orientada Cuesta Abajo en Rampa',
        'Con carga en rampa debe ascender de frente y descender en reversa, manteniendo la carga siempre cuesta arriba.',
        'OSHA 1910.178(n)(7) / CPE Mód. 5',
        'critical',
        14
      );
    }

    // 7. Velocidad en Zona Húmeda vs general
    if (telemetry.inWetZone && absSpeed > 4.5) {
      pushIfReady(
        'OVERSPEED_WET_ZONE',
        'Exceso de Velocidad en Zona Húmeda',
        `Velocidad: ${absSpeed.toFixed(1)} km/h. Límite máximo en piso resbaladizo: 4.5 km/h.`,
        'CPE Procedimiento Seguro #3',
        'critical',
        8
      );
    } else if (absSpeed > 11.5) {
      pushIfReady(
        'OVERSPEED_GENERAL',
        'Exceso de Velocidad en Bodega',
        `Velocidad: ${absSpeed.toFixed(1)} km/h. Modere su velocidad dentro de pasillos (< 11 km/h).`,
        'CPE Mandamiento #6',
        'warning',
        5
      );
    }

    // 8. Horquillas elevadas en traslado
    if (absSpeed > 1.8 && telemetry.forkHeightM > 0.35) {
      pushIfReady(
        'FORKS_TOO_HIGH_MOVING',
        'Traslado con Horquillas Elevadas',
        `Altura actual: ${telemetry.forkHeightM.toFixed(2)} m. Desplácese con horquillas bajas (0.15–0.25 m).`,
        'CPE Mandamiento #4',
        'critical',
        8
      );
    }

    // 9. Hidráulica en movimiento (Mandamiento #10)
    if (isMoving && isOperatingHydraulics) {
      pushIfReady(
        'HYDRAULICS_WHILE_MOVING',
        'Accionamiento Hidráulico en Movimiento',
        'Detenga totalmente el montacargas antes de subir, bajar, inclinar o desplazar la carga.',
        'CPE Mandamiento #10',
        'warning',
        6
      );
    }

    // 10. Claxon en cruce de pasillos (Mandamiento #7)
    if (telemetry.inIntersectionZone) {
      if (telemetry.honking) {
        this.hasHonkedInCurrentIntersection = true;
      } else if (absSpeed > 2.2 && !this.hasHonkedInCurrentIntersection) {
        pushIfReady(
          'NO_HORN_INTERSECTION',
          'Cruce de Pasillo sin Claxon',
          'Toque la bocina (Tecla H) al aproximarse a intersecciones y esquinas ciegas.',
          'CPE Mandamiento #7',
          'warning',
          5
        );
      }
    } else {
      this.hasHonkedInCurrentIntersection = false;
    }

    // 11. Sobrecarga o riesgo crítico en el Triángulo de Estabilidad
    if (telemetry.stability.loadUtilizationPercent > 100 && telemetry.hasLoad) {
      pushIfReady(
        'OVERLOAD_DERATING',
        'Sobrecarga por Curva de Derating',
        `Carga (${telemetry.loadWeightKg} kg) supera la capacidad efectiva actual (${telemetry.stability.effectiveCapacityKg} kg).`,
        'CPE Punto #1 — Límites de Carga',
        'critical',
        14
      );
    } else if (
      telemetry.stability.status === 'CRITICAL' ||
      telemetry.stability.status === 'TIPOVER'
    ) {
      pushIfReady(
        'STABILITY_CRITICAL',
        'Alerta Crítica del Triángulo de Estabilidad',
        telemetry.stability.warningReason ?? 'Centro de gravedad fuera de margen seguro.',
        'CPE Mód. 2 — Triángulo de Estabilidad',
        'critical',
        12
      );
    }

    // 12. Visión frontal obstruida por carga voluminosa o elevada — OSHA 1910.178(n)(6)
    const isObstructingForward =
      Boolean(ctx.isTallLoadBlockingForwardView) ||
      (telemetry.forkHeightM > 0.95 && telemetry.hasLoad);
    if (!telemetry.reversing && telemetry.rawSpeedMs > 0.45 && isObstructingForward) {
      pushIfReady(
        'OBSTRUCTED_VIEW_FORWARD',
        'Avance Frontal con Visibilidad Obstruida',
        'Cuando la carga obstruye la visión frontal debe circular en reversa mirando en la dirección de avance.',
        'OSHA 1910.178(n)(6)',
        'critical',
        12
      );
    }

    // 13. Ingreso a tráiler sin cuñas de bloqueo o plancha niveladora — OSHA 1910.178(k)(1)/(n)(11)
    if (
      telemetry.inTrailerZone &&
      (!telemetry.dockChocksPlaced || !telemetry.dockPlateDeployed)
    ) {
      pushIfReady(
        'DOCK_NO_CHOCKS_OR_PLATE',
        'Ingreso a Tráiler sin Cuñas ni Plancha Niveladora',
        'Asegure las cuñas de ruedas y despliegue la plancha de andén antes de ingresar al remolque.',
        'OSHA 1910.178(k)(1) / 1910.178(n)(11)',
        'critical',
        18
      );
    }

    // 14. Frenado brusco o giro violento (> 0.38g)
    const accelLong =
      ctx.longitudinalAccelMs2 ?? telemetry.stability.longitudinalAccelMs2 ?? 0;
    const accelLat =
      ctx.lateralAccelMs2 ?? telemetry.stability.lateralAccelMs2 ?? 0;
    const combinedPlanarAccelMs2 = Math.hypot(accelLong, accelLat);
    if (combinedPlanarAccelMs2 > 0.38 * GRAVITY_MS2) {
      const planarG = Number((combinedPlanarAccelMs2 / GRAVITY_MS2).toFixed(2));
      pushIfReady(
        'HARSH_BRAKING_OR_CORNERING',
        `Maniobra Brusca (${planarG.toFixed(2)}G)`,
        'Evite frenadas de pánico o virajes violentos que desestabilizan la tarima sobre las horquillas.',
        'OSHA 1910.178(n)(1) / Conducción Preventiva',
        'warning',
        7,
        { gForce: planarG }
      );
    }

    // 15. Cuasi-accidente predictivo SIF de alta severidad (TTC < 1.5 s)
    const sifFromAgents =
      ctx.dynamicAgents && ctx.dynamicAgents.length > 0
        ? computeSifMetrics({
            forkliftX: telemetry.position[0],
            forkliftZ: telemetry.position[2],
            forkliftYawRad: telemetry.forkliftYawRad,
            speedMs: telemetry.rawSpeedMs,
            surfaceMu: ctx.surfaceMu ?? telemetry.surfaceFrictionMu,
            agents: ctx.dynamicAgents,
          })
        : null;

    const effectiveSifLevel = sifFromAgents?.sifLevel ?? telemetry.sifRiskLevel ?? 'NONE';
    if (effectiveSifLevel === 'HIGH') {
      const effectiveTtc = Number(
        (sifFromAgents?.minTtcSec ?? telemetry.minTtcSec ?? 1.2).toFixed(2)
      );
      pushIfReady(
        'SIF_NEAR_MISS_HIGH',
        'Evento SIF Alto: Cuasi-Colisión Predictiva',
        `Tiempo a colisión crítico (TTC ${effectiveTtc.toFixed(1)} s) dentro del radio dinámico de frenado.`,
        'Indicador Predictivo SIF / OSHA 1910.178(n)',
        'critical',
        16,
        { ttcSec: effectiveTtc }
      );
    }

    return violations;
  }
}
