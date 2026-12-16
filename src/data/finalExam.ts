import { COURSE_MODULES } from './curriculum';
import type { QuizQuestion } from '../types/platform';

/**
 * 6 preguntas adicionales de nivel certificación (1 por cada Módulo 1–6)
 * que, combinadas con las 24 preguntas oficiales de los Módulos 1 al 6,
 * conforman el Examen Teórico Integrador Oficial de 30 Preguntas del Módulo 7.
 */
const EXTRA_CERTIFICATION_QUESTIONS: QuizQuestion[] = [
  {
    id: 'cert-m1',
    moduleId: 1,
    question: '¿Cuál es el riesgo principal generado por la dirección en las ruedas traseras al doblar en un pasillo estrecho?',
    options: [
      'Bloqueo automático del freno de emergencia.',
      'Barrido lateral pronunciado de la cola del contrapeso hacia el lado opuesto al giro.',
      'Pérdida de tracción en las horquillas delanteras.',
      'Elevación involuntaria del mástil telescópico.',
    ],
    correctIndex: 1,
    explanation:
      'Al dirigir con las ruedas traseras, el contrapeso gira en un arco amplio hacia afuera, pudiendo golpear estanterías, bolardos o peatones.',
    reference: 'CPE Mód. 1 — Características de los Montacargas',
  },
  {
    id: 'cert-m2',
    moduleId: 2,
    question: 'Al elevar una carga pesada por encima de 3.0 metros en un mástil triplex, ¿qué ocurre con el equipo?',
    options: [
      'Aumenta la estabilidad lateral porque el mástil se estira.',
      'El centro de gravedad sube verticalmente y disminuye la capacidad efectiva (derating).',
      'La capacidad de la placa de datos se duplica.',
      'El triángulo de estabilidad se convierte en un cuadrado.',
    ],
    correctIndex: 1,
    explanation:
      'Elevar la carga sube el CG combinado, amplificando el efecto de fuerzas laterales/inerciales y reduciendo la capacidad segura por derating.',
    reference: 'CPE Mód. 2 — Triángulo de Estabilidad y Derating',
  },
  {
    id: 'cert-m3',
    moduleId: 3,
    question: '¿Qué diferencia la fase Key-Off de la fase Key-On durante la inspección pre-operacional?',
    options: [
      'Key-Off se hace al final del turno y Key-On al día siguiente.',
      'Key-Off es inspección visual/niveles con equipo apagado; Key-On prueba frenos, claxon, luces e hidráulica en marcha.',
      'Key-Off aplica a montacargas eléctricos y Key-On solo a combustión.',
      'Key-On reemplaza completamente la revisión de fugas y llantas.',
    ],
    correctIndex: 1,
    explanation:
      'Primero se inspeccionan estructura, llantas, fluidos y batería con equipo apagado (Key-Off) y luego se verifican los controles dinámicos encendido (Key-On).',
    reference: 'OSHA 1910.178(q)(7) / CPE Mód. 3',
  },
  {
    id: 'cert-m4',
    moduleId: 4,
    question: 'Al acercarse a un pórtico o tubería aérea baja (CPE Punto #4: ¡Cuidado Arriba!), ¿qué debe verificar el operador?',
    options: [
      'Que las luces traseras estén apagadas.',
      'Que la altura total del mástil y la carga sea inferior a la altura libre señalizada antes de cruzar.',
      'Que el equipo supere los 10 km/h para cruzar rápido.',
      'Que el desplazador lateral esté desplazado a la derecha.',
    ],
    correctIndex: 1,
    explanation:
      'El Punto #4 exige vigilar obstáculos superiores (vigas, luminarias, rociadores y pórticos) manteniendo las horquillas y el mástil retraídos.',
    reference: 'CPE Mód. 4 — 10 Puntos a Tener en Cuenta (#4)',
  },
  {
    id: 'cert-m5',
    moduleId: 5,
    question: '¿Por qué está prohibido estacionar un montacargas o dejar tarimas frente a salidas de emergencia, tableros o hidrantes?',
    options: [
      'Únicamente por estética de la bodega.',
      'Porque constituye una falta grave de seguridad (Áreas Restringidas) que impide la respuesta ante incendios o evacuación.',
      'Solo está prohibido en horario nocturno.',
      'Porque el piso de esas áreas no resiste el peso.',
    ],
    correctIndex: 1,
    explanation:
      'Mantener áreas restringidas y equipos contra incendio despejados es obligatorio según CPE (Falta Común #5) y normativa OSHA.',
    reference: 'CPE Mód. 5 — Faltas Comunes Detectadas en Planta (#5)',
  },
  {
    id: 'cert-m6',
    moduleId: 6,
    question: '¿Por qué nunca se debe pasar la mano desnuda sobre una manguera oleohidráulica para buscar una fuga?',
    options: [
      'Porque el aceite mancha los guantes de trabajo.',
      'Porque un chorro fino de aceite a alta presión (hasta 180 bar) puede penetrar la piel y causar una lesión grave por inyección.',
      'Porque las mangueras conducen corriente eléctrica de alto voltaje.',
      'Porque el aceite se congela al salir al ambiente.',
    ],
    correctIndex: 1,
    explanation:
      'Las fugas a alta presión pueden ser invisibles y perforar tejidos profundos. Siempre use un cartón o madera para detectar fugas y bloquee el equipo.',
    reference: 'CPE Mód. 6 — Seguridad en Sistemas Oleohidráulicos',
  },
];

export function buildFinalExamQuestions(): QuizQuestion[] {
  const baseQuestions: QuizQuestion[] = [];
  for (const mod of COURSE_MODULES) {
    if (mod.id >= 1 && mod.id <= 6) {
      for (const q of mod.quiz) {
        baseQuestions.push({ ...q, moduleId: mod.id });
      }
    }
  }
  return [...baseQuestions, ...EXTRA_CERTIFICATION_QUESTIONS];
}
