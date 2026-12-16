import type { ForkliftTelemetry, OshaRuleCode, OshaViolation } from '../../types/platform';

export interface AuditContext {
  telemetry: ForkliftTelemetry;
  isOperatingHydraulics: boolean;
  inspectionCompleted: boolean;
  nowMs: number;
}

/**
 * Auditor Normativo OSHA 29 CFR 1910.178 & Curso CPE v3 Elite.
 * Supervisa reglas continuas y eventos discretos de impacto, altura aérea y áreas restringidas.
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
    nowMs: number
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
    };
  }

  evaluate(ctx: AuditContext): OshaViolation[] {
    const { telemetry, isOperatingHydraulics, inspectionCompleted, nowMs } = ctx;
    const violations: OshaViolation[] = [];
    const absSpeed = Math.abs(telemetry.speedKmh);
    const isMoving = absSpeed > 0.6;

    const pushIfReady = (
      code: OshaRuleCode,
      title: string,
      detail: string,
      normReference: string,
      severity: 'warning' | 'critical',
      pointsDeducted: number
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

    return violations;
  }
}
