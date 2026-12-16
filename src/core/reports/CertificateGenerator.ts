import type {
  FinalExamRecord,
  MissionProgressRecord,
  ModuleQuizRecord,
  OperatorProfile,
  OshaViolation,
} from '../../types/platform';
import { COURSE_MODULES } from '../../data/curriculum';
import { PRACTICE_MISSIONS } from '../../data/missions';

export interface BadgeMetadata {
  operatorName: string;
  company: string;
  serialCode: string;
  tier: 'ELITE' | 'PRO';
  score: number;
  issuedDate: string;
  missionsCompleted: number;
  totalMissions: number;
}

/** Genera el SVG vectorial de alta precisión del Badge de Finalización del Simulador 3D */
export function buildSimulatorBadgeSvg(meta: BadgeMetadata): string {
  const isElite = meta.tier === 'ELITE';
  const primary = isElite ? '#F59E0B' : '#10B981';
  const primaryLight = isElite ? '#FDE68A' : '#A7F3D0';
  const accent = isElite ? '#10B981' : '#38BDF8';
  const rankTitle = isElite
    ? 'OPERADOR ELITE · SIMULADOR 3D'
    : 'SIMULADOR 3D COMPLETADO';

  const safeName = meta.operatorName
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .slice(0, 28);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" width="640" height="640">
  <defs>
    <radialGradient id="bgGlow" cx="50%" cy="38%" r="62%">
      <stop offset="0%" stop-color="#1E293B"/>
      <stop offset="65%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#060A14"/>
    </radialGradient>
    <linearGradient id="metalRing" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${primaryLight}"/>
      <stop offset="45%" stop-color="${primary}"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
    <linearGradient id="ribbonGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="50%" stop-color="#1E293B"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
  </defs>

  <!-- Fondo transparente/oscuro redondeado -->
  <rect width="640" height="640" rx="56" fill="#060A14"/>

  <!-- Escudo Hexagonal Industrial Exterior -->
  <polygon points="320,34 568,174 568,466 320,606 72,466 72,174"
           fill="url(#bgGlow)" stroke="url(#metalRing)" stroke-width="14" stroke-linejoin="round"/>
  <polygon points="320,56 548,186 548,454 320,584 92,454 92,186"
           fill="none" stroke="${primary}" stroke-opacity="0.35" stroke-width="2.5" stroke-dasharray="10 6"/>

  <!-- Banda Superior de Certificación -->
  <text x="320" y="114" text-anchor="middle" font-family="Inter, system-ui, sans-serif"
        font-size="17" font-weight="800" letter-spacing="4" fill="${primaryLight}">
    SIMPRO MONTACARGAS 3D · CPE / OSHA
  </text>

  <!-- 5 Estrellas de Excelencia -->
  <g fill="${primary}" transform="translate(320, 146)">
    <polygon points="0,-11 3,-3 11,-3 5,2 7,10 0,5 -7,10 -5,2 -11,-3 -3,-3" transform="translate(-76,0) scale(0.85)"/>
    <polygon points="0,-11 3,-3 11,-3 5,2 7,10 0,5 -7,10 -5,2 -11,-3 -3,-3" transform="translate(-38,0) scale(0.95)"/>
    <polygon points="0,-11 3,-3 11,-3 5,2 7,10 0,5 -7,10 -5,2 -11,-3 -3,-3" transform="translate(0,-3) scale(1.15)"/>
    <polygon points="0,-11 3,-3 11,-3 5,2 7,10 0,5 -7,10 -5,2 -11,-3 -3,-3" transform="translate(38,0) scale(0.95)"/>
    <polygon points="0,-11 3,-3 11,-3 5,2 7,10 0,5 -7,10 -5,2 -11,-3 -3,-3" transform="translate(76,0) scale(0.85)"/>
  </g>

  <!-- Medallón Central con Silueta Vectorial de Montacargas -->
  <circle cx="320" cy="264" r="88" fill="#0B1220" stroke="${primary}" stroke-width="4"/>
  <circle cx="320" cy="264" r="78" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="1.5"/>

  <g transform="translate(242, 210) scale(0.95)">
    <!-- Pórtico ROPS -->
    <path d="M 30 58 L 46 12 L 96 12 L 106 58" fill="none" stroke="#CBD5E1" stroke-width="6" stroke-linejoin="round"/>
    <!-- Chasis -->
    <path d="M 16 82 L 16 56 L 52 52 L 68 62 L 108 62 L 108 86 L 16 86 Z" fill="${primary}"/>
    <!-- Mástil -->
    <rect x="112" y="10" width="11" height="82" rx="2" fill="#E2E8F0"/>
    <!-- Horquillas -->
    <path d="M 123 76 L 160 76 L 160 84 L 123 84 Z" fill="#94A3B8"/>
    <!-- Tarima cargada -->
    <rect x="130" y="42" width="32" height="32" rx="3" fill="${accent}" fill-opacity="0.85"/>
    <!-- Ruedas -->
    <circle cx="38" cy="88" r="14" fill="#0F172A" stroke="#E2E8F0" stroke-width="4.5"/>
    <circle cx="98" cy="84" r="18" fill="#0F172A" stroke="#E2E8F0" stroke-width="5"/>
  </g>

  <!-- Cinta Central con Rango -->
  <rect x="106" y="366" width="428" height="46" rx="12" fill="url(#ribbonGrad)" stroke="${primary}" stroke-width="2.5"/>
  <text x="320" y="396" text-anchor="middle" font-family="Inter, system-ui, sans-serif"
        font-size="20" font-weight="900" letter-spacing="1.5" fill="${primaryLight}">
    ${rankTitle}
  </text>

  <!-- Nombre del Operador -->
  <text x="320" y="446" text-anchor="middle" font-family="Inter, system-ui, sans-serif"
        font-size="25" font-weight="800" fill="#FFFFFF">
    ${safeName}
  </text>

  <!-- Métricas Clave -->
  <text x="320" y="479" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, monospace"
        font-size="16" font-weight="700" fill="${accent}">
    INDICE OSHA: ${meta.score}/100  ·  MISIONES: ${meta.missionsCompleted}/${meta.totalMissions}
  </text>

  <!-- Folio Serial y Fecha -->
  <rect x="168" y="502" width="304" height="34" rx="8" fill="#0F172A" stroke="#334155" stroke-width="1.5"/>
  <text x="320" y="524" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, monospace"
        font-size="13" font-weight="700" fill="#94A3B8">
    ID: ${meta.serialCode} · ${meta.issuedDate}
  </text>
</svg>`;
}

/** Descarga directa del Badge en formato SVG vectorial */
export function downloadBadgeSvg(meta: BadgeMetadata): void {
  const svg = buildSimulatorBadgeSvg(meta);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Badge_SimPro_Montacargas_${meta.serialCode}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Renderiza el Badge SVG en Canvas 1024x1024 HD y descarga archivo PNG */
export function downloadBadgePng(meta: BadgeMetadata): void {
  const svg = buildSimulatorBadgeSvg(meta);
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, 1024, 1024);
      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `Badge_SimPro_Montacargas_${meta.serialCode}.png`;
      a.click();
    }
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

/** Genera un patrón matricial verificable determinístico estilo QR a partir del folio */
function buildVerificationMatrixSvg(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const cells: string[] = [];
  const size = 9;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const isCorner =
        (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      const bit = ((hash >>> ((r * size + c) % 28)) ^ (r * 7 + c * 13)) & 1;
      if (isCorner || bit === 1) {
        cells.push(`<rect x="${c * 8 + 4}" y="${r * 8 + 4}" width="7" height="7" fill="#0F172A"/>`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80" style="background:#fff;border:1px solid #cbd5e1;border-radius:6px">${cells.join('')}</svg>`;
}

export interface ReportExportInput {
  profile: OperatorProfile;
  theoryScore: number;
  inspectionScore: number;
  practiceScore: number;
  finalWeightedScore: number;
  approved: boolean;
  badgeUnlocked: boolean;
  quizRecords: Record<number, ModuleQuizRecord>;
  missionRecords: Record<string, MissionProgressRecord>;
  bestFinalExam: FinalExamRecord | null;
  recentViolations: OshaViolation[];
}

/** Abre el Reporte y Constancia Oficial lista para guardar como PDF desde el navegador (costo cero) */
export function openPrintableCertificateReport(data: ReportExportInput): void {
  const issuedDate = new Date().toLocaleDateString('es-NI', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const shortDate = new Date().toISOString().slice(0, 10);
  const evaluatedMissions = PRACTICE_MISSIONS.filter((m) => m.id !== 'free-play');
  const completedMissions = evaluatedMissions.filter(
    (m) => data.missionRecords[m.id]?.completed
  ).length;

  const badgeSvg = buildSimulatorBadgeSvg({
    operatorName: data.profile.fullName,
    company: data.profile.company,
    serialCode: data.profile.operatorCode,
    tier: data.missionRecords['m4-pro-certification']?.completed ? 'ELITE' : 'PRO',
    score: data.practiceScore,
    issuedDate: shortDate,
    missionsCompleted: completedMissions,
    totalMissions: evaluatedMissions.length,
  });

  const moduleRows = COURSE_MODULES.filter((m) => m.id <= 6)
    .map((m) => {
      const rec = data.quizRecords[m.id];
      const score = rec ? `${rec.bestScorePercent}%` : 'Pendiente';
      return `<tr><td><strong>${m.code}</strong> · ${m.title}</td><td style="text-align:center">${score}</td><td style="text-align:center">${rec?.attempts ?? 0}</td></tr>`;
    })
    .join('');

  const missionRows = evaluatedMissions
    .map((m) => {
      const rec = data.missionRecords[m.id];
      return `<tr><td><strong>${m.code}</strong> · ${m.title}</td><td style="text-align:center">${rec?.completed ? 'APROBADA' : 'Pendiente'}</td><td style="text-align:center">${rec ? `${rec.bestScore}/100` : '—'}</td></tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Reporte Oficial SimPro CPE — ${data.profile.fullName}</title>
  <style>
    * { box-sizing: border-box; font-family: 'Segoe UI', Inter, Arial, sans-serif; }
    body { margin: 0; padding: 24px; background: #f1f5f9; color: #0f172a; }
    .page { max-width: 900px; margin: 0 auto; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 36px 42px; box-shadow: 0 12px 30px rgba(15,23,42,0.08); }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #f59e0b; padding-bottom: 18px; margin-bottom: 22px; }
    .brand h1 { margin: 0; font-size: 22px; color: #0f172a; letter-spacing: -0.3px; }
    .brand p { margin: 4px 0 0; font-size: 12px; color: #475569; }
    .status-pill { padding: 8px 16px; border-radius: 999px; font-weight: 800; font-size: 13px; letter-spacing: 0.6px; }
    .approved { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
    .pending { background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; }
    .hero { display: flex; justify-content: space-between; gap: 24px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; margin-bottom: 22px; align-items: center; }
    .hero-info h2 { margin: 0 0 6px; font-size: 20px; }
    .hero-info p { margin: 3px 0; font-size: 13px; color: #334155; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; text-align: center; }
    .kpi .label { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700; }
    .kpi .val { font-size: 24px; font-weight: 800; margin-top: 4px; color: #0f172a; }
    h3 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.6px; color: #334155; margin: 20px 0 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-bottom: 16px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; }
    th { background: #0f172a; color: #ffffff; font-size: 11px; text-transform: uppercase; }
    .footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 28px; padding-top: 16px; border-top: 1px solid #cbd5e1; font-size: 11.5px; color: #475569; }
    .print-bar { max-width: 900px; margin: 0 auto 14px; text-align: right; }
    .print-btn { background: #0f172a; color: #f59e0b; border: none; padding: 10px 18px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 13px; }
    @media print {
      body { background: #fff; padding: 0; }
      .print-bar { display: none; }
      .page { border: none; box-shadow: none; padding: 16px; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">Guardar como PDF / Imprimir Constancia</button>
  </div>
  <div class="page">
    <div class="header">
      <div class="brand">
        <h1>CONSTANCIA Y REPORTE DE DESEMPEÑO · SIMPRO 3D</h1>
        <p>Capacitación en Operación Segura de Montacargas (Currículo Oficial CPE · Estándar OSHA 29 CFR 1910.178)</p>
      </div>
      <div class="status-pill ${data.approved ? 'approved' : 'pending'}">
        ${data.approved ? 'APROBADO · CERTIFICADO' : 'EN PROGRESO (META ≥ 80%)'}
      </div>
    </div>

    <div class="hero">
      <div class="hero-info">
        <div style="font-size:11px;font-weight:700;color:#b45309;text-transform:uppercase;">Operador Evaluado</div>
        <h2>${data.profile.fullName}</h2>
        <p><strong>Organización / Sede:</strong> ${data.profile.company}</p>
        <p><strong>Folio Verificable:</strong> <code>${data.profile.operatorCode}</code> &nbsp;|&nbsp; <strong>Fecha de Emisión:</strong> ${issuedDate}</p>
        <p><strong>Examen Integrador (30 preguntas):</strong> ${data.bestFinalExam ? `${data.bestFinalExam.scorePercent}% (${data.bestFinalExam.correctCount}/${data.bestFinalExam.totalQuestions} aciertos)` : 'Pendiente'}</p>
      </div>
      <div style="width:136px;height:136px;flex-shrink:0;">
        ${data.badgeUnlocked ? badgeSvg.replace('width="640" height="640"', 'width="136" height="136"') : ''}
      </div>
    </div>

    <div class="kpis">
      <div class="kpi"><div class="label">Teoría CPE (40%)</div><div class="val">${data.theoryScore}%</div></div>
      <div class="kpi"><div class="label">Check List (15%)</div><div class="val">${data.inspectionScore}%</div></div>
      <div class="kpi"><div class="label">Práctica 3D (45%)</div><div class="val">${data.practiceScore}%</div></div>
      <div class="kpi" style="border-color:#f59e0b;background:#fffbeb;"><div class="label">Nota Final Ponderada</div><div class="val">${data.finalWeightedScore}%</div></div>
    </div>

    <h3>1. Desempeño por Módulos Teóricos CPE</h3>
    <table>
      <thead><tr><th>Módulo del Currículo</th><th style="width:120px;text-align:center">Mejor Nota</th><th style="width:100px;text-align:center">Intentos</th></tr></thead>
      <tbody>${moduleRows}</tbody>
    </table>

    <h3>2. Ejecución Práctica en Simulador 3D y Auditoría OSHA</h3>
    <table>
      <thead><tr><th>Escenario Práctico 3D</th><th style="width:120px;text-align:center">Estado</th><th style="width:120px;text-align:center">Índice OSHA</th></tr></thead>
      <tbody>${missionRows}</tbody>
    </table>

    <div class="footer">
      <div>
        <strong>Validación de Integridad Técnica</strong><br/>
        Plataforma SimPro Montacargas 3D (Versión Pro Elite v4.0)<br/>
        Alertas OSHA registradas en historial reciente: ${data.recentViolations.length}
      </div>
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="text-align:right;">
          <strong>Código Serial</strong><br/>
          <code>${data.profile.operatorCode}</code>
        </div>
        ${buildVerificationMatrixSvg(data.profile.operatorCode)}
      </div>
    </div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=980,height=780');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}
