import type { FatalErrorCode, TelemetrySessionRecord } from '../../types/platform';

export interface XApiStatement {
  actor: {
    name: string;
    objectType: 'Agent';
  };
  verb: {
    id: 'http://adlnet.gov/expapi/verbs/completed';
    display: { es: 'completó' };
  };
  object: {
    id: string;
    definition: {
      name: { es: string };
    };
  };
  result: {
    score: {
      scaled: number;
      raw: number;
      min: 0;
      max: 100;
    };
    success: boolean;
    duration: string;
    extensions: {
      'https://simpro-montacargas.local/xapi/pillars': {
        safety: number;
        precision: number;
        efficiency: number;
        economy: number;
      };
      'https://simpro-montacargas.local/xapi/kpis': {
        avgStackingErrorCm: number;
        minTtcSec: number;
        sifHighCount: number;
        impacts6G: number;
        energyWh: number;
        fatalError: FatalErrorCode | null;
      };
    };
  };
  timestamp: string;
}

export function formatIso8601Duration(durationSec: number): string {
  const totalSec = Math.max(0, Math.round(Number.isFinite(durationSec) ? durationSec : 0));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (hours > 0) {
    return `PT${hours}H${mins > 0 ? `${mins}M` : ''}${secs}S`;
  }
  if (mins > 0) {
    return `PT${mins}M${secs}S`;
  }
  return `PT${secs}S`;
}

export function buildXApiStatement(session: TelemetrySessionRecord): XApiStatement {
  const raw = Math.max(0, Math.min(100, Math.round(session.compositeScore)));
  const scaled = Number((raw / 100).toFixed(2));
  const success = session.hadFatalError ? false : Boolean(session.success);

  return {
    actor: {
      name: session.operatorName || 'Operador CPE',
      objectType: 'Agent',
    },
    verb: {
      id: 'http://adlnet.gov/expapi/verbs/completed',
      display: { es: 'completó' },
    },
    object: {
      id: `https://simpro-montacargas.local/missions/${session.missionId}`,
      definition: {
        name: { es: session.missionTitle },
      },
    },
    result: {
      score: {
        scaled,
        raw,
        min: 0,
        max: 100,
      },
      success,
      duration: formatIso8601Duration(session.durationSec),
      extensions: {
        'https://simpro-montacargas.local/xapi/pillars': {
          safety: session.pillars.safety,
          precision: session.pillars.precision,
          efficiency: session.pillars.efficiency,
          economy: session.pillars.economy,
        },
        'https://simpro-montacargas.local/xapi/kpis': {
          avgStackingErrorCm: Number(session.rawMetrics.avgStackingHorizErrorCm.toFixed(1)),
          minTtcSec: Number(session.rawMetrics.minTtcSec.toFixed(1)),
          sifHighCount: session.rawMetrics.sifHighCount,
          impacts6G: session.rawMetrics.impacts6GCount,
          energyWh: Number(session.rawMetrics.energyWh.toFixed(1)),
          fatalError: session.hadFatalError ? session.fatalErrorCode : null,
        },
      },
    },
    timestamp: new Date(session.completedAt || Date.now()).toISOString(),
  };
}

function escapeCsvField(field: string | number | boolean | null | undefined): string {
  const text = field === null || field === undefined ? '' : String(field);
  if (text.includes(',') || text.includes('"') || text.includes('\n')) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildTelemetryCsv(session: TelemetrySessionRecord): string {
  const lines: string[] = [];

  lines.push('SECCION,CAMPO,VALOR,UNIDAD,ESTADO,META');
  lines.push(
    [
      'RESUMEN',
      'Sesion UID',
      escapeCsvField(session.sessionUid),
      '',
      session.success ? 'APROBADO' : 'NO_APROBADO',
      '>= 75 / Sin Error Fatal',
    ].join(',')
  );
  lines.push(
    ['RESUMEN', 'Operador', escapeCsvField(session.operatorName), '', '', ''].join(',')
  );
  lines.push(
    ['RESUMEN', 'Folio Operador', escapeCsvField(session.operatorCode), '', '', ''].join(',')
  );
  lines.push(
    [
      'RESUMEN',
      'Mision',
      escapeCsvField(`${session.missionCode} - ${session.missionTitle}`),
      '',
      '',
      '',
    ].join(',')
  );
  lines.push(
    ['RESUMEN', 'Duracion', session.durationSec.toFixed(1), 's', '', ''].join(',')
  );
  lines.push(
    [
      'RESUMEN',
      'Puntaje Compuesto 4 Pilares',
      session.compositeScore,
      'pts',
      session.success ? 'APROBADO' : 'REVISAR',
      '>= 75',
    ].join(',')
  );
  lines.push(
    [
      'RESUMEN',
      'Error Fatal',
      escapeCsvField(session.hadFatalError ? session.fatalErrorCode : 'NINGUNO'),
      '',
      session.hadFatalError ? 'FATAL' : 'OK',
      'NINGUNO',
    ].join(',')
  );
  lines.push(
    ['PILAR', 'Seguridad (40%)', session.pillars.safety, 'pts', '', '>= 80'].join(',')
  );
  lines.push(
    ['PILAR', 'Precision (25%)', session.pillars.precision, 'pts', '', '>= 75'].join(',')
  );
  lines.push(
    ['PILAR', 'Eficiencia (20%)', session.pillars.efficiency, 'pts', '', '>= 75'].join(',')
  );
  lines.push(
    ['PILAR', 'Economia (15%)', session.pillars.economy, 'pts', '', '>= 75'].join(',')
  );

  for (const kpi of session.kpis) {
    lines.push(
      [
        `KPI_${kpi.category.toUpperCase()}`,
        escapeCsvField(kpi.label),
        escapeCsvField(kpi.formattedValue),
        escapeCsvField(kpi.unit),
        kpi.status.toUpperCase(),
        escapeCsvField(kpi.targetText),
      ].join(',')
    );
  }

  return lines.join('\n');
}

function triggerBrowserDownload(content: string, mimeType: string, filename: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadTelemetryXApiJson(session: TelemetrySessionRecord): void {
  const statement = buildXApiStatement(session);
  const json = JSON.stringify(statement, null, 2);
  triggerBrowserDownload(
    json,
    'application/json;charset=utf-8',
    `SimPro_v5_xAPI_${session.missionId}_${session.operatorCode}.json`
  );
}

export function downloadTelemetryCsv(session: TelemetrySessionRecord): void {
  const csv = '\uFEFF' + buildTelemetryCsv(session);
  triggerBrowserDownload(
    csv,
    'text/csv;charset=utf-8',
    `SimPro_v5_Telemetria_${session.missionId}_${session.operatorCode}.csv`
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function openPrintableDebriefPdf(session: TelemetrySessionRecord): void {
  if (typeof window === 'undefined') return;

  const issuedAt = new Date(session.completedAt || Date.now()).toLocaleString('es-NI');
  const categoryLabel: Record<string, string> = {
    safety: 'Seguridad (40%)',
    precision: 'Precisión (25%)',
    efficiency: 'Eficiencia (20%)',
    economy: 'Economía (15%)',
  };
  const statusBadge = (status: string): string => {
    if (status === 'good') {
      return '<span style="background:#dcfce7;color:#166534;padding:2px 8px;border-radius:999px;font-weight:700;font-size:10px;">ÓPTIMO</span>';
    }
    if (status === 'warn') {
      return '<span style="background:#fef3c7;color:#92400e;padding:2px 8px;border-radius:999px;font-weight:700;font-size:10px;">PRECAUCIÓN</span>';
    }
    return '<span style="background:#fee2e2;color:#991b1b;padding:2px 8px;border-radius:999px;font-weight:700;font-size:10px;">CRÍTICO</span>';
  };

  const kpiRows = session.kpis
    .map(
      (k) => `<tr>
        <td>${escapeHtml(categoryLabel[k.category] ?? k.category)}</td>
        <td><strong>${escapeHtml(k.label)}</strong></td>
        <td style="text-align:right;font-family:monospace;font-weight:700;">${escapeHtml(k.formattedValue)} ${escapeHtml(k.unit)}</td>
        <td style="text-align:center;">${escapeHtml(k.targetText)}</td>
        <td style="text-align:center;">${statusBadge(k.status)}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Debriefing Telemetría 4 Pilares — ${escapeHtml(session.operatorName)}</title>
  <style>
    * { box-sizing: border-box; font-family: 'Segoe UI', Inter, Arial, sans-serif; }
    body { margin: 0; padding: 22px; background: #f1f5f9; color: #0f172a; }
    .page { max-width: 960px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 32px 36px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #f59e0b; padding-bottom: 16px; margin-bottom: 18px; }
    .header h1 { margin: 0; font-size: 20px; }
    .header p { margin: 4px 0 0; font-size: 12px; color: #475569; }
    .pill { padding: 6px 14px; border-radius: 999px; font-weight: 800; font-size: 12px; }
    .ok { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
    .fail { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
    .fatal-box { background: #fef2f2; border: 1px solid #ef4444; color: #991b1b; padding: 12px 14px; border-radius: 8px; margin-bottom: 16px; font-size: 12.5px; }
    .pillars { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-bottom: 20px; }
    .p-card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; text-align: center; background: #f8fafc; }
    .p-card .lbl { font-size: 10.5px; text-transform: uppercase; font-weight: 700; color: #64748b; }
    .p-card .val { font-size: 24px; font-weight: 800; margin-top: 4px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 18px; }
    th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
    th { background: #0f172a; color: #fff; font-size: 10.5px; text-transform: uppercase; }
    .notice { background: #f8fafc; border-left: 4px solid #0284c7; padding: 12px 14px; border-radius: 6px; font-size: 11.5px; color: #334155; line-height: 1.45; }
    .print-bar { max-width: 960px; margin: 0 auto 12px; text-align: right; }
    .print-btn { background: #0f172a; color: #f59e0b; border: none; padding: 9px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 12.5px; }
    @media print {
      body { background: #fff; padding: 0; }
      .print-bar { display: none; }
      .page { border: none; padding: 12px; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">Guardar Reporte Debriefing en PDF</button>
  </div>
  <div class="page">
    <div class="header">
      <div>
        <h1>REPORTE DE TELEMETRÍA Y DEBRIEFING 4 PILARES · SIMPRO v5 PRO</h1>
        <p>Operador: <strong>${escapeHtml(session.operatorName)}</strong> (${escapeHtml(session.operatorCode)}) · Escenario: <strong>${escapeHtml(session.missionCode)} — ${escapeHtml(session.missionTitle)}</strong></p>
        <p>Sesión: <code>${escapeHtml(session.sessionUid)}</code> · Fecha: ${escapeHtml(issuedAt)} · Duración: ${formatIso8601Duration(session.durationSec)}</p>
      </div>
      <div class="pill ${session.success ? 'ok' : 'fail'}">
        ${session.hadFatalError ? 'NO APROBADO · ERROR FATAL' : session.success ? 'APROBADO · ESTÁNDAR PRO' : 'REQUIERE REENTRENAMIENTO'}
      </div>
    </div>

    ${
      session.hadFatalError
        ? `<div class="fatal-box"><strong>ERROR FATAL REGISTRADO (${escapeHtml(session.fatalErrorCode ?? '')}):</strong> ${escapeHtml(session.fatalErrorReason ?? 'Falla crítica de seguridad operacional.')}</div>`
        : ''
    }

    <div class="pillars">
      <div class="p-card"><div class="lbl">Seguridad (40%)</div><div class="val">${session.pillars.safety}</div></div>
      <div class="p-card"><div class="lbl">Precisión (25%)</div><div class="val">${session.pillars.precision}</div></div>
      <div class="p-card"><div class="lbl">Eficiencia (20%)</div><div class="val">${session.pillars.efficiency}</div></div>
      <div class="p-card"><div class="lbl">Economía (15%)</div><div class="val">${session.pillars.economy}</div></div>
      <div class="p-card" style="border-color:#f59e0b;background:#fffbeb;"><div class="lbl">Puntaje Compuesto</div><div class="val">${session.compositeScore}/100</div></div>
    </div>

    <h3 style="font-size:13px;text-transform:uppercase;color:#334155;margin:14px 0 8px;">Diagnóstico Completo de Indicadores Operacionales (${session.kpis.length} KPIs)</h3>
    <table>
      <thead>
        <tr>
          <th>Pilar</th>
          <th>Indicador Diagnóstico</th>
          <th style="text-align:right;">Medición</th>
          <th style="text-align:center;">Meta</th>
          <th style="text-align:center;">Semáforo</th>
        </tr>
      </thead>
      <tbody>${kpiRows}</tbody>
    </table>

    <div class="notice">
      <strong>Alcance Regulatorio OSHA 29 CFR 1910.178(l):</strong> SimPro Montacargas v5 Pro cubre la instrucción formal estructurada y la práctica virtual auditada con telemetría objetiva (4 pilares, fuerzas G, SIF/TTC y curvas de derating). Conforme a la normativa federal <strong>OSHA 29 CFR 1910.178(l)(2) y (l)(3)</strong>, este reporte diagnóstico complementa —y no sustituye— la evaluación práctica presencial en el equipo real y en el entorno específico del centro de trabajo a cargo de un evaluador calificado del empleador.
    </div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=1020,height=820');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}
