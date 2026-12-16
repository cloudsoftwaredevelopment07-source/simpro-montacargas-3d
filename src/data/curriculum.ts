import type { CourseModule, InspectionItem } from '../types/platform';

/**
 * Currículo Oficial Consolidado Pro (7 Módulos) — Cobertura 100% del Curso CPE + OSHA 29 CFR 1910.178.
 * Fase 3: Módulos 1 al 6 completamente desarrollados con lecciones, laboratorios interactivos y quizzes.
 * Módulo 7 (Evaluación Final Integradora + Reporte PDF) reservado para Fase 4.
 */
export const COURSE_MODULES: CourseModule[] = [
  // =========================================================================
  // MÓDULO 1
  // =========================================================================
  {
    id: 1,
    code: 'MÓD-01',
    title: 'Fundamentos, Anatomía y Clasificación del Montacargas',
    subtitle: 'Estructura del equipo, dirección trasera, los 19 componentes CPE y clases OSHA.',
    status: 'ready',
    estimatedMinutes: 30,
    cpeCoverage: 'Objetivos CPE #1a, #1b y págs. 2–12 del manual oficial',
    practiceMissionTitle: 'Recorrido de Maniobrabilidad y Radio de Giro Trasero',
    linkedMissionId: 'm1-safety-circuit',
    labType: 'anatomy',
    sections: [
      {
        id: 'sec-1-1',
        code: '1.1',
        title: 'Introducción, Propósito y Definición Industrial',
        lessons: [
          {
            id: 'l-1-1',
            code: 'L1.1',
            title: 'Objetivos Generales y Responsabilidad del Operador',
            durationMin: 5,
            summary:
              'Un operador profesional no solo mueve tarimas: protege vidas humanas, preserva un equipo industrial costoso y resguarda la integridad de instalaciones y mercancía.',
            keyPoints: [
              'Únicamente el personal capacitado y formalmente autorizado puede operar equipos logísticos.',
              'Una vez capacitado y autorizado, la responsabilidad de aplicar las normas de seguridad recae directamente en el operador.',
              'Una operación descuidada o improvisada puede derivar en accidentes trágicos o daños graves a la planta.',
            ],
            cpeHighlight:
              'Preservar el funcionamiento óptimo y duradero del montacargas, así como la seguridad propia, del personal de bodega, instalaciones y productos.',
          },
          {
            id: 'l-1-2',
            code: 'L1.2',
            title: '¿Qué es un Montacargas Industrial?',
            durationMin: 6,
            summary:
              'Vehículo pesado de metal o acero de uso rudo empleado en bodegas y centros logísticos para trasladar y estibar tarimas con cargas que ningún grupo de personas podría levantar manualmente.',
            keyPoints: [
              'Consta de una plataforma o porta-horquillas que desliza sobre guías rígidas paralelas (mástil) unidas a la estructura.',
              'Ahorra horas de trabajo al movilizar toneladas en un solo viaje en lugar de fraccionar mercancía.',
              'Es un equipo de un solo objetivo: transportar y estibar cargas. Está terminantemente prohibido llevar pasajeros.',
            ],
            cpeHighlight:
              'Funciones operativas oficiales CPE: Elevar, Transportar, Acomodar y operar con otros dispositivos/aditamentos homologados.',
          },
        ],
      },
      {
        id: 'sec-1-2',
        code: '1.2',
        title: 'Características Técnicas y Geometría',
        lessons: [
          {
            id: 'l-1-3',
            code: 'L1.3',
            title: 'Dirección en Ruedas Traseras y Chasis Rígido Triangular',
            durationMin: 6,
            summary:
              'A diferencia de un automóvil, el montacargas dirige con las ruedas traseras (directrices) y tracciona con las delanteras (motrices), produciendo un barrido pronunciado del contrapeso.',
            keyPoints: [
              'La dirección trasera permite maniobrar con un radio de giro mínimo en pasillos angostos.',
              'Al girar hacia un lado, la cola del contrapeso oscila rápidamente hacia el lado opuesto (riesgo de golpear racks, paredes o peatones).',
              'El montacargas NO posee amortiguación de suspensión: es un equipo rígido con chasis de geometría triangular.',
            ],
            cpeHighlight:
              'Debido a la ausencia de amortiguación, cualquier irregularidad del piso o giro brusco impacta de inmediato la estabilidad lateral.',
            interactiveTip:
              'Abre el Simulador 3D, activa la cámara Cenital [C] y realiza un giro cerrado para observar el barrido del contrapeso trasero.',
            hasLinkedPractice: true,
            linkedMissionId: 'm1-safety-circuit',
          },
        ],
      },
      {
        id: 'sec-1-3',
        code: '1.3',
        title: 'Anatomía CPE: Los 19 Componentes y Clasificación',
        lessons: [
          {
            id: 'l-1-4',
            code: 'L1.4',
            title: 'Laboratorio Interactivo: Los 19 Componentes Principales',
            durationMin: 8,
            summary:
              'El curso CPE clasifica los 19 componentes en elementos operacionales (estructura y carga) y elementos funcionales (cabina, mando y seguridad).',
            keyPoints: [
              'Elementos operacionales (Objetivo 1a): horquillas/cuchillas, porta-horquillas, mástil, elevador, pórtico de seguridad, rueda motriz, rueda directriz, contrapeso y chasis.',
              'Elementos funcionales y de cabina (Objetivo 1b): espejo retrovisor, volante con servodirección, pantalla protectora del conductor, asiento con suspensión, cinturón de seguridad, extintor, asa y estribo de acceso.',
              'Protección térmica y señalización: parallamas, pantalla protectora del tubo de escape, palancas de cambio, freno mecánico y de emergencia, alarma sonora, luces y girofaro.',
            ],
            cpeHighlight:
              'Explora el diagrama interactivo abajo y supera el desafío de identificación para dominar el vocabulario técnico de planta.',
            labType: 'anatomy',
          },
          {
            id: 'l-1-5',
            code: 'L1.5',
            title: 'Clasificación Industrial y Clases OSHA (I a VII)',
            durationMin: 5,
            summary:
              'Los montacargas se clasifican según su capacidad nominal, tipo de carga, tipo de ruedas, fuente de combustible y la taxonomía internacional OSHA.',
            keyPoints: [
              'Criterios CPE: Capacidad (tonelaje), Tipo de carga (tarimas, bobinas, tambores), Tipo de ruedas (sólidas/cushion vs neumáticas) y Combustible (eléctrico, gas LP, diésel, gasolina).',
              'Clases OSHA principales: Clase I (Eléctrico contrabalanceado), Clase II (Pasillo angosto/reach), Clase III (Transpaletas eléctricas), Clase IV (Combustión llanta sólida) y Clase V (Combustión llanta neumática).',
              'Un operador autorizado para una clase de equipo requiere entrenamiento específico antes de operar una clase distinta.',
            ],
            cpeHighlight:
              'Nunca opere un equipo de combustión interna en bodegas cerradas sin ventilación adecuada debido al riesgo de monóxido de carbono.',
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'q1-1',
        question: '¿Sobre qué eje actúa el sistema de dirección de un montacargas contrabalanceado?',
        options: [
          'Sobre las ruedas delanteras, igual que un automóvil.',
          'Sobre las ruedas traseras (directrices), permitiendo menor radio de giro.',
          'Sobre las cuatro ruedas simultáneamente únicamente con carga.',
          'Sobre el cilindro central del mástil.',
        ],
        correctIndex: 1,
        explanation:
          'La dirección actúa en las ruedas traseras, reduciendo el radio de giro en pasillos estrechos pero generando un amplio barrido del contrapeso.',
        reference: 'CPE — Características de los Montacargas',
      },
      {
        id: 'q1-2',
        question: '¿Cómo es la suspensión y la geometría estructural del chasis de un montacargas?',
        options: [
          'Tiene amortiguación hidráulica en las 4 ruedas y chasis rectangular.',
          'No tiene amortiguación; es un equipo rígido con chasis de geometría triangular.',
          'Solo amortigua el eje delantero para absorber el peso de la tarima.',
          'Cuenta con suspensión neumática electrónica.',
        ],
        correctIndex: 1,
        explanation:
          'Es un vehículo rígido sin amortiguación de chasis y con geometría triangular de estabilidad, por lo que los golpes y giros rápidos se transmiten directamente.',
        reference: 'CPE — Características de los Montacargas',
      },
      {
        id: 'q1-3',
        question: 'Según el objetivo específico 1a de CPE, ¿cuáles son elementos OPERACIONALES?',
        options: [
          'Espejo retrovisor, girofaro, extintor y cinturón de seguridad.',
          'Cuchillas/horquillas, mástil, pórtico, llantas, contrapeso y chasis.',
          'Alarma de reversa, claxon y estribo de acceso.',
          'Check list diario, chaleco y casco.',
        ],
        correctIndex: 1,
        explanation:
          'CPE separa los elementos operacionales estructurales (cuchillas, mástil, pórtico, llantas, contrapeso, chasis) de los elementos funcionales de cabina y alerta.',
        reference: 'CPE — Objetivo Específico 1a',
      },
      {
        id: 'q1-4',
        question: '¿Cuáles son las funciones principales de un montacargas según el esquema CPE?',
        options: [
          'Remolcar vehículos, transportar personal y elevar carga.',
          'Elevar, transportar, acomodar y operar con otros dispositivos homologados.',
          'Empujar tarimas por el suelo y compactar mercancía.',
          'Servir como plataforma elevadora improvisada para mantenimiento.',
        ],
        correctIndex: 1,
        explanation:
          'Las 4 funciones definidas en CPE son elevar, transportar, acomodar y emplear aditamentos autorizados. Nunca se transportan pasajeros.',
        reference: 'CPE — Función y Tipos de Montacargas',
      },
    ],
  },

  // =========================================================================
  // MÓDULO 2
  // =========================================================================
  {
    id: 2,
    code: 'MÓD-02',
    title: 'Física Aplicada, Triángulo de Estabilidad y Derating',
    subtitle: 'Principio de palanca, vigas en voladizo, centro de gravedad y pérdida de capacidad.',
    status: 'ready',
    estimatedMinutes: 30,
    cpeCoverage: 'Principios físicos CPE (págs. 7–9), Estabilidad (pág. 18) y Derating',
    practiceMissionTitle: 'Acople Seguro y Rechazo de Sobrecarga (Derating)',
    linkedMissionId: 'm2-rack-stowing',
    labType: 'physics',
    sections: [
      {
        id: 'sec-2-1',
        code: '2.1',
        title: 'Los Dos Principios Físicos Fundamentales',
        lessons: [
          {
            id: 'l-2-1',
            code: 'L2.1',
            title: 'Principio de Palanca: Carga vs. Contrapeso',
            durationMin: 7,
            summary:
              'Un montacargas opera como un balancín donde el eje delantero actúa como punto de apoyo (fulcro) equilibrando dos sistemas independientes: la carga (resistencia) y el contrapeso trasero (potencia).',
            keyPoints: [
              'El eje motriz delantero es el punto de apoyo (fulcro) del equilibrio longitudinal.',
              'Si el momento de la carga (Peso × Distancia al fulcro) supera el momento del contrapeso, las ruedas traseras se levantan y ocurre un volcamiento frontal.',
              'Procedimiento INCORRECTO CPE: llevar dos tarimas seguidas hacia adelante o empujar la carga lejos del respaldo de las horquillas multiplica el brazo de palanca y provoca volcamiento aunque el peso parezca moderado.',
            ],
            cpeHighlight:
              'Jamás coloque personas sobre el contrapeso para “compensar” una sobrecarga; siempre mantenga la carga completamente apoyada contra el talón de las horquillas.',
          },
          {
            id: 'l-2-2',
            code: 'L2.2',
            title: 'Principio de Vigas y Carga en Voladizo',
            durationMin: 6,
            summary:
              'El segundo principio físico son las vigas en voladizo (las horquillas/cuchillas), sobre las cuales se distribuye uniformemente el peso mientras se deslizan verticalmente por el mástil.',
            keyPoints: [
              'Las horquillas trabajan como vigas empotradas en el porta-horquillas soportando esfuerzos de flexión en voladizo.',
              'El peso debe repartirse de forma simétrica sobre ambas horquillas; levantar con una sola punta deforma permanentemente el acero y desplaza el CG lateralmente.',
              'Las horquillas deben insertarse a fondo dentro de la tarima antes de elevar.',
            ],
            cpeHighlight:
              'El desplazamiento de la carga hacia la punta de las horquillas aumenta el esfuerzo de viga y reduce drásticamente la capacidad nominal.',
          },
        ],
      },
      {
        id: 'sec-2-2',
        code: '2.2',
        title: 'Triángulo de Estabilidad y Curva de Derating',
        lessons: [
          {
            id: 'l-2-3',
            code: 'L2.3',
            title: 'Triángulo de Estabilidad y Condiciones Críticas CPE',
            durationMin: 8,
            summary:
              'La estabilidad depende de mantener la proyección vertical del Centro de Gravedad (CG) combinado dentro del triángulo formado por las dos ruedas motrices delanteras y el pivote central del eje trasero.',
            keyPoints: [
              'Sin carga, el CG está muy cerca del eje trasero (vértice estrecho del triángulo): por eso un montacargas VACÍO puede volcar lateralmente más rápido al girar fuerte.',
              'Con carga, el CG se adelanta hacia la base ancha del triángulo, pero sube verticalmente al elevar el mástil, haciendo el equipo extremadamente sensible a frenadas y curvas.',
              'Variables críticas CPE: con/sin carga, velocidad de traslado, altura de horquillas, altura del material, altura de la torre, condiciones del piso y estado físico de las llantas.',
            ],
            cpeHighlight:
              'En caso de volcamiento lateral: NO salte de la cabina. Permanezca con el cinturón abrochado, sujétese firmemente al volante, afirme los pies e inclínese en dirección contraria a la caída.',
          },
          {
            id: 'l-2-4',
            code: 'L2.4',
            title: 'Laboratorio Rayos X: Palanca, Derating y Estabilidad en Vivo',
            durationMin: 9,
            summary:
              'Experimenta en tiempo real con el motor matemático StabilityEngine Pro cómo varía la capacidad efectiva (derating) y el CG al cambiar peso, centro de carga, altura y velocidad de giro.',
            keyPoints: [
              'La placa de datos nominal (ej. 2,500 kg) solo aplica a un centro de carga estándar (generalmente 60 cm / 24 pulgadas) y por debajo de la altura máxima sin reducción.',
              'Al aumentar el centro de carga (tarima más larga o mal apoyada) o superar 3.0 m de altura, la capacidad efectiva cae drásticamente (derating).',
              'Inclinar el mástil hacia adelante con carga aleja el CG hacia el eje delantero; inclinarlo levemente atrás (3°–5°) acerca el CG al triángulo seguro.',
            ],
            cpeHighlight:
              'Prueba en el Simulador 3D acercarte a la tarima roja PAL-03 (2,750 kg / centro 0.78 m) para ver el bloqueo normativo por derating.',
            labType: 'physics',
            hasLinkedPractice: true,
            linkedMissionId: 'm2-rack-stowing',
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'q2-1',
        question: 'En el principio de palanca de un montacargas, ¿qué componente actúa como punto de apoyo (fulcro)?',
        options: [
          'El pivote de las ruedas traseras.',
          'El eje motriz delantero.',
          'El asiento con suspensión del operador.',
          'La punta de las horquillas.',
        ],
        correctIndex: 1,
        explanation:
          'El eje delantero separa la carga (resistencia) del contrapeso (potencia) actuando como el punto de apoyo de una palanca de primer género.',
        reference: 'CPE — Funcionamiento de un Montacargas',
      },
      {
        id: 'q2-2',
        question: '¿Qué ocurre con la capacidad efectiva de carga (derating) si el centro de carga pasa de 60 cm a 80 cm?',
        options: [
          'Se mantiene exactamente igual porque el contrapeso no cambió.',
          'Aumenta porque la carga tiene más superficie de apoyo.',
          'Disminuye significativamente porque crece el brazo de palanca respecto al fulcro.',
          'Solo cambia si el montacargas es eléctrico.',
        ],
        correctIndex: 2,
        explanation:
          'Al alejar el centro de gravedad de la carga del eje delantero, el momento volcador aumenta y la capacidad segura (derating) baja de forma proporcional.',
        reference: 'CPE — Principio de Palanca y Límites de Carga',
      },
      {
        id: 'q2-3',
        question: '¿Cuál es el procedimiento correcto si el montacargas comienza a volcarse lateralmente?',
        options: [
          'Saltar rápidamente hacia el lado contrario antes de tocar el suelo.',
          'Permanecer en la cabina con el cinturón puesto, sujetar el volante, afirmar los pies e inclinarse contra la caída.',
          'Soltar el cinturón y sujetarse del pórtico superior con las manos.',
          'Acelerar a fondo para intentar enderezarlo.',
        ],
        correctIndex: 1,
        explanation:
          'Saltar es la principal causa de muerte por aplastamiento bajo el pórtico (ROPS). El cinturón mantiene al operador dentro de la zona protegida.',
        reference: 'OSHA 1910.178 / Seguridad en Cabina',
      },
      {
        id: 'q2-4',
        question: '¿Por qué un montacargas VACÍO puede volcarse lateralmente con facilidad al tomar una curva rápida?',
        options: [
          'Porque sin carga los frenos no funcionan.',
          'Porque su centro de gravedad se ubica cerca del vértice trasero estrecho del triángulo de estabilidad.',
          'Porque las horquillas pesan demasiado sin tarima.',
          'Porque las ruedas delanteras pierden contacto con el suelo.',
        ],
        correctIndex: 1,
        explanation:
          'Sin carga, el contrapeso lleva el CG hacia el eje trasero donde el triángulo es más angosto, reduciendo el margen lateral en curvas.',
        reference: 'CPE — Estabilidad del Montacargas (Con y Sin Carga)',
      },
    ],
  },

  // =========================================================================
  // MÓDULO 3
  // =========================================================================
  {
    id: 3,
    code: 'MÓD-03',
    title: 'Inspección Pre-Operacional (Key-Off / Key-On) y Mantenimiento',
    subtitle: 'Check List eléctrico y combustión (10 puntos), bloqueo Tagout y mantenimiento preventivo/correctivo.',
    status: 'ready',
    estimatedMinutes: 25,
    cpeCoverage: 'Procedimientos (pág. 13), Revisiones (pág. 14) y Mantenimiento (pág. 17)',
    practiceMissionTitle: 'Inspección Pre-Operacional con Diagnóstico de Fallas (Tagout)',
    linkedMissionId: 'm1-safety-circuit',
    sections: [
      {
        id: 'sec-3-1',
        code: '3.1',
        title: 'Obligatoriedad del Check List y Protocolo Key-Off / Key-On',
        lessons: [
          {
            id: 'l-3-1',
            code: 'L3.1',
            title: 'Inspección Diaria Obligatoria y Bloqueo Tagout',
            durationMin: 6,
            summary:
              'La inspección antes del primer uso de cada turno NO es opcional: es un requisito obligatorio legal y operativo para prevenir accidentes por fallas mecánicas.',
            keyPoints: [
              'Fase Key-Off (Equipo apagado): inspección visual alrededor del equipo buscando fugas hidráulicas, daños en horquillas/cadenas, estado de llantas, pórtico, cinturón y niveles.',
              'Fase Key-On (Equipo encendido): verificación dinámica de frenos de servicio y emergencia, dirección, claxon, luces, girofaro, alarma de reversa y respuesta suave del mástil.',
              'Protocolo Tagout: si detecta una anomalía crítica (fuga de presión, falla de frenos, fisura en horquilla), NUNCA opere el equipo; retire la llave, coloque etiqueta de fuera de servicio y reporte a mantenimiento.',
            ],
            cpeHighlight:
              'Reporte cualquier anomalía operativa de inmediato. Nunca opere un montacargas dañado o defectuoso.',
          },
        ],
      },
      {
        id: 'sec-3-2',
        code: '3.2',
        title: 'Revisiones Diferenciadas por Tipo de Energía',
        lessons: [
          {
            id: 'l-3-2',
            code: 'L3.2',
            title: 'Montacargas Eléctricos vs. Combustión Interna (10 Puntos)',
            durationMin: 7,
            summary:
              'El manual CPE establece verificaciones específicas según la motorización del equipo antes de iniciar marcha.',
            keyPoints: [
              'Montacargas Eléctricos: funcionamiento correcto de frenos, nivel correcto del agua destilada de la batería, estado limpio y firme de contactos eléctricos, aceites hidráulicos y demás puntos del checklist.',
              'Montacargas a Combustión Interna: estado de filtros (aire/aceite/combustible) y los 10 puntos de revisión: nivel de aceite de motor, anticongelante, agua de batería, nivel de líquido de frenos, depósito hidráulico, presión de aire/llantas, derrames, correas, mangueras y cilindro/tanque de combustible.',
              'Durante la carga de baterías eléctricas o cambio de cilindros de gas LP, prohibido fumar o generar chispas y obligatorio usar EPP (guantes y lentes).',
            ],
            cpeHighlight:
              'En el Simulador 3D presiona [I] y prueba el nuevo "Modo Diagnóstico de Fallas" tanto en Eléctrico como en Combustión para entrenar la detección real de defectos.',
            hasLinkedPractice: true,
            linkedMissionId: 'm1-safety-circuit',
          },
        ],
      },
      {
        id: 'sec-3-3',
        code: '3.3',
        title: 'Mantenimiento Preventivo vs. Correctivo',
        lessons: [
          {
            id: 'l-3-3',
            code: 'L3.3',
            title: 'Gestión del Mantenimiento Industrial en Montacargas',
            durationMin: 6,
            summary:
              'Distinguir cuándo corresponde una acción preventiva o correctiva prolonga la vida útil económica del montacargas y evita paradas no programadas.',
            keyPoints: [
              'Mantenimiento Preventivo (CPE): es la revisión sistemática que se realiza a diario y por horas de servicio para prevenir la falla o posible falla antes de que ocurra (lubricación, filtros, niveles, ajustes).',
              'Mantenimiento Correctivo (CPE): es la reparación que se ejecuta cuando ya es necesario cambiar piezas gastadas o rotas, reparar el motor o intervenir componentes que superaron su vida útil económica.',
              'El operador ejecuta la inspección preventiva diaria, pero las reparaciones mecánicas, eléctricas o hidráulicas solo las realiza personal técnico autorizado.',
            ],
            cpeHighlight:
              'Un buen check list diario convierte potenciales reparaciones correctivas costosas (y peligrosas) en intervenciones preventivas programadas.',
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'q3-1',
        question: '¿Cuándo debe realizarse la inspección pre-operacional (Check List) según CPE y OSHA?',
        options: [
          'Una vez por semana al iniciar el lunes.',
          'Antes del primer uso de cada turno, de carácter obligatorio.',
          'Únicamente cuando el montacargas presenta ruidos extraños.',
          'Solo en montacargas de combustión interna.',
        ],
        correctIndex: 1,
        explanation:
          'OSHA 1910.178(q)(7) y CPE exigen inspeccionar el montacargas al menos diariamente o antes de cada turno si opera las 24 horas.',
        reference: 'CPE — Procedimientos de Operación Segura',
      },
      {
        id: 'q3-2',
        question: '¿Qué revisión específica exige CPE para un montacargas ELÉCTRICO?',
        options: [
          'Nivel de anticongelante y parallamas del tubo de escape.',
          'Nivel de agua de la batería, contactos eléctricos en buen estado, frenos y aceite hidráulico.',
          'Presión de compresión de cilindros del motor térmico.',
          'Sustitución diaria de los carbones del motor.',
        ],
        correctIndex: 1,
        explanation:
          'Para equipos eléctricos, CPE destaca revisar frenos, nivel de agua de batería, integridad de contactos eléctricos y aceites hidráulicos.',
        reference: 'CPE — Revisiones (Montacargas Eléctricos)',
      },
      {
        id: 'q3-3',
        question: 'Si durante la revisión Key-Off detecta un charco de aceite hidráulico bajo el mástil, ¿qué debe hacer?',
        options: [
          'Limpiar el piso y operar despacio hasta terminar el pedido.',
          'Rellenar aceite usted mismo y continuar trabajando.',
          'No operar el equipo, aplicar bloqueo/etiquetado (Tagout) y reportar la anomalía.',
          'Mover el equipo a otro pasillo para que no moleste.',
        ],
        correctIndex: 2,
        explanation:
          'Una fuga hidráulica puede provocar pérdida repentina de presión y caída de la carga. Debe bloquearse inmediatamente (Tagout) y reportarse.',
        reference: 'CPE — Procedimientos Seguros / Tagout',
      },
      {
        id: 'q3-4',
        question: '¿Cómo define el curso CPE el Mantenimiento PREVENTIVO frente al CORRECTIVO?',
        options: [
          'Preventivo es cambiar piezas rotas; Correctivo es revisar niveles diarios.',
          'Preventivo es la revisión diaria para prevenir posibles fallas; Correctivo es reparar o cambiar piezas ya gastadas o rotas.',
          'Ambos significan exactamente lo mismo y solo dependen del presupuesto.',
          'Correctivo solo aplica a las llantas del equipo.',
        ],
        correctIndex: 1,
        explanation:
          'El mantenimiento preventivo evita que la falla aparezca mediante revisiones periódicas; el correctivo repara daños o piezas que ya fallaron.',
        reference: 'CPE — Mantenimiento al Montacargas',
      },
    ],
  },

  // =========================================================================
  // MÓDULO 4
  // =========================================================================
  {
    id: 4,
    code: 'MÓD-04',
    title: 'Normativa OSHA, 10 Puntos Clave y Los Diez Mandamientos',
    subtitle: 'Reglas de oro de conducción, derecho de paso a peatones, claxon, velocidad y disciplina operativa.',
    status: 'ready',
    estimatedMinutes: 28,
    cpeCoverage: 'OSHA 1910.178, 10 Puntos a Tener en Cuenta (pág. 15) y Diez Mandamientos (pág. 16)',
    practiceMissionTitle: 'Circuito de Bodega con Peatón, Cruce y Auditoría OSHA',
    linkedMissionId: 'm1-safety-circuit',
    sections: [
      {
        id: 'sec-4-1',
        code: '4.1',
        title: 'Los 10 Puntos a Tener en Cuenta (Diagrama CPE)',
        lessons: [
          {
            id: 'l-4-1',
            code: 'L4.1',
            title: 'Puntos 1 al 5: Carga, Inspección, Claxon, Altura y Suelo',
            durationMin: 6,
            summary:
              'Antes y durante cada maniobra, el operador debe monitorear los cinco primeros controles del entorno y del equipo.',
            keyPoints: [
              '1. Límites de carga: jamás exceda la capacidad de la placa de datos ni opere con cargas inestables.',
              '2. Inspección diaria: verifique siempre el check list antes de iniciar el turno.',
              '3. Use el claxon: alerte siempre en cruces de pasillos, esquinas ciegas, puertas y al iniciar reversa.',
              '4. Cuidado arriba: vigile lámparas, tuberías, rociadores contra incendio, vigas y puertas bajas al elevar el mástil.',
              '5. Condiciones del suelo: detecte derrames, baches, desniveles, placas sueltas o superficies húmedas.',
            ],
            cpeHighlight:
              'Un impacto del mástil elevado contra una viga o tubería aérea puede desplomar estanterías o romper líneas presurizadas.',
          },
          {
            id: 'l-4-2',
            code: 'L4.2',
            title: 'Puntos 6 al 10: Horquillas, Cabina, Inclinación, Combustible y Conducta',
            durationMin: 6,
            summary:
              'Los siguientes cinco puntos regulan la postura del montacargas, la ergonomía protectora y el comportamiento profesional.',
            keyPoints: [
              '6. Ganchos/horquillas cerca del suelo: circule con las puntas entre 15 cm y 25 cm del piso para mantener el CG bajo.',
              '7. Cuerpo dentro de la cabina: mantenga cabeza, brazos y piernas siempre dentro del resguardo del pórtico.',
              '8. Ganchos inclinados atrás: transporte la carga con el mástil ligeramente inclinado hacia atrás para apoyarla contra el respaldo.',
              '9. Combustible/energía: recargue únicamente en áreas designadas con motor apagado y sin fuentes de ignición.',
              '10. Compórtese con seguridad: cero juegos, cero carreras, cero distracciones con celular.',
            ],
            cpeHighlight:
              'Sacar una mano o pie fuera de la cabina al pasar cerca de un rack provoca aplastamientos graves de forma instantánea.',
          },
        ],
      },
      {
        id: 'sec-4-2',
        code: '4.2',
        title: 'Los Diez Mandamientos del Operador de Equipos Logísticos',
        lessons: [
          {
            id: 'l-4-3',
            code: 'L4.3',
            title: 'Mandamientos 1 al 5: Peatones, Pasajeros, Visibilidad y Carga',
            durationMin: 7,
            summary:
              'Reglas absolutas de convivencia humana y estabilidad de la carga dentro de cualquier planta industrial.',
            keyPoints: [
              '1. Los peatones SIEMPRE tienen el derecho de paso: deténgase por completo y espere confirmación visual.',
              '2. Nunca permita que otra persona suba a su equipo (ni en la cabina, ni en el contrapeso, ni sobre las horquillas).',
              '3. Siempre preste atención a donde va: si una carga voluminosa bloquea su visión frontal, conduzca en reversa mirando hacia atrás.',
              '4. Mantenga las horquillas bajas donde sea posible durante todo el recorrido.',
              '5. Mantenga la carga inclinada levemente hacia atrás para evitar que resbale al frenar.',
            ],
            cpeHighlight:
              'En el Simulador 3D el auditor OSHA verifica automáticamente el derecho de paso al peatón del pasillo central.',
            hasLinkedPractice: true,
            linkedMissionId: 'm1-safety-circuit',
          },
          {
            id: 'l-4-4',
            code: 'L4.4',
            title: 'Mandamientos 6 al 10: Velocidad, Esquinas, Rampas, Frenado e Hidráulica',
            durationMin: 7,
            summary:
              'Disciplina dinámica del vehículo: cuándo frenar, cuándo sonar la bocina y la prohibición de operar hidráulica en marcha.',
            keyPoints: [
              '6. Siempre conduzca a una velocidad razonable, aminorando y/o parando en las esquinas.',
              '7. Toque la bocina al acercarse a pasillos y esquinas.',
              '8. No dé giros en rampas o superficies inclinadas (con carga o sin carga).',
              '9. Evite frenar repentinamente: la inercia proyecta la carga hacia adelante y desestabiliza el equipo.',
              '10. Levante o baje la carga únicamente cuando esté detenido totalmente, nunca cuando esté en movimiento.',
            ],
            cpeHighlight:
              'Mandamiento #10 auditado en vivo: accionar flechas ↑/↓ o Q/E mientras el montacargas rueda genera infracción inmediata en el simulador.',
            hasLinkedPractice: true,
            linkedMissionId: 'm1-safety-circuit',
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'q4-1',
        question: '¿Qué establece el Mandamiento #10 respecto a elevar o descender la carga?',
        options: [
          'Puede elevarse mientras se acerca al rack para ahorrar tiempo.',
          'Se debe levantar o bajar únicamente cuando el equipo está detenido totalmente.',
          'Solo está prohibido bajarla en movimiento, subirla sí está permitido.',
          'Se permite si la velocidad es menor a 8 km/h.',
        ],
        correctIndex: 1,
        explanation:
          'El Mandamiento #10 exige detener completamente el montacargas antes de accionar la elevación o descenso de la carga.',
        reference: 'CPE — Los Diez Mandamientos (#10)',
      },
      {
        id: 'q4-2',
        question: 'Si una tarima muy alta bloquea su visibilidad hacia el frente, ¿cómo debe desplazarse?',
        options: [
          'Asomando la cabeza por fuera del pórtico lateral.',
          'Conduciendo en reversa mirando en la dirección del desplazamiento (o con guía señalero).',
          'Elevando la tarima a 2.5 metros para ver por debajo.',
          'Acelerando rápido tocando el claxon continuamente.',
        ],
        correctIndex: 1,
        explanation:
          'Nunca saque el cuerpo de la cabina ni viaje con carga elevada. Si la carga obstruye la vista frontal, circule en reversa mirando hacia atrás.',
        reference: 'OSHA 1910.178(n)(6) / CPE Mandamiento #3',
      },
      {
        id: 'q4-3',
        question: '¿A qué altura aproximada deben mantenerse las horquillas durante el traslado?',
        options: [
          'Rozando el piso a 0 cm para estabilizar el mástil.',
          'Bajas y seguras, entre 15 cm y 25 cm del suelo, ligeramente inclinadas atrás.',
          'A 1.20 metros para esquivar obstáculos del piso.',
          'A la altura del primer nivel del rack destino.',
        ],
        correctIndex: 1,
        explanation:
          'Circular con horquillas a 15–25 cm del suelo e inclinadas ligeramente atrás mantiene el centro de gravedad bajo y evita golpes contra baches.',
        reference: 'CPE — Puntos #6, #8 y Mandamientos #4, #5',
      },
      {
        id: 'q4-4',
        question: '¿Quién tiene siempre el derecho de paso dentro de los pasillos de la bodega?',
        options: [
          'El montacargas cargado porque pesa más y tarda en frenar.',
          'Los peatones siempre tienen el derecho de paso.',
          'Quien llegue primero al cruce de pasillo.',
          'El montacargas vacío porque circula más rápido.',
        ],
        correctIndex: 1,
        explanation:
          'El Mandamiento #1 es absoluto: los peatones siempre tienen el derecho de paso; el operador debe ceder y detenerse por completo.',
        reference: 'CPE — Los Diez Mandamientos (#1)',
      },
    ],
  },

  // =========================================================================
  // MÓDULO 5
  // =========================================================================
  {
    id: 5,
    code: 'MÓD-05',
    title: 'Riesgos Operativos, Rampas, Zona Húmeda y Estibado Multinivel',
    subtitle: 'Factores de seguridad, las 8 faltas comunes en planta, superficies resbaladizas, rampas y racks.',
    status: 'ready',
    estimatedMinutes: 35,
    cpeCoverage: 'Factores de seguridad (pág. 19), 8 Faltas Comunes (pág. 20) y Maniobras Críticas',
    practiceMissionTitle: 'Transporte en Rampa 10% y Estibado en Altura',
    linkedMissionId: 'm3-ramp-delivery',
    labType: 'plant-audit',
    sections: [
      {
        id: 'sec-5-1',
        code: '5.1',
        title: 'Factores de Seguridad y Auditoría de Faltas en Planta',
        lessons: [
          {
            id: 'l-5-1',
            code: 'L5.1',
            title: 'Los 8 Factores de Seguridad en la Operación',
            durationMin: 6,
            summary:
              'Cada maniobra exige evaluar simultáneamente ocho variables que determinan si el traslado es seguro o riesgoso.',
            keyPoints: [
              'Entorno y control: Visibilidad, Tipo de superficie, Tracción y Velocidad.',
              'Características de la carga: Peso, Altura de la carga, Estabilidad de la carga y Tipo de material (frágil, líquido, químico, irregular).',
              'En superficies húmedas o aceitosas la tracción cae drásticamente: la distancia de frenado se duplica y los giros cerrados provocan derrape.',
            ],
            cpeHighlight:
              'Procedimiento Seguro CPE: disminuya la velocidad en superficies húmedas o resbaladizas y verifique que la carga esté estable antes de moverla.',
          },
          {
            id: 'l-5-2',
            code: 'L5.2',
            title: 'Laboratorio Interactivo: Auditoría Inversa de las 8 Faltas Comunes',
            durationMin: 9,
            summary:
              'El manual CPE recopila las 8 infracciones más detectadas en auditorías reales de plantas industriales. Entrena tu ojo crítico identificándolas y corrigiéndolas.',
            keyPoints: [
              'Faltas de disciplina y equipo: (1) No usar el Check List, (4) No usar el cinturón de seguridad, (6) Exceso de velocidad.',
              'Faltas de almacén y estiba: (2) Altura no adecuada de las estibas, (3) Pasillos obstruidos, (5) Montacargas y material en áreas restringidas (salidas/extintores), (7) Mal acomodo de materiales, (8) Iluminación obstruida.',
              'Un operador profesional también reporta condiciones inseguras de bodega antes de provocar un accidente.',
            ],
            cpeHighlight:
              'Completa el laboratorio de Auditoría Inversa abajo encontrando las 8 faltas de seguridad en la planta simulada.',
            labType: 'plant-audit',
          },
        ],
      },
      {
        id: 'sec-5-2',
        code: '5.2',
        title: 'Operación en Rampas y Estibado Multinivel en Racks',
        lessons: [
          {
            id: 'l-5-3',
            code: 'L5.3',
            title: 'Regla de Oro en Rampas: Carga Siempre Cuesta Arriba',
            durationMin: 7,
            summary:
              'Las rampas y muelles inclinados son el escenario con mayor tasa de volcamientos si no se respeta la orientación de la carga y la prohibición de giro.',
            keyPoints: [
              'CON CARGA: ascienda de frente (horquillas hacia arriba) y descienda EN REVERSA, manteniendo siempre la carga orientada cuesta arriba.',
              'SIN CARGA: ascienda en reversa y descienda de frente (horquillas cuesta abajo) para mantener el contrapeso pesado hacia arriba.',
              'Mandamiento #8: NUNCA gire ni atraviese en diagonal sobre una rampa, con carga o sin carga; alinee el montacargas completamente antes de ingresar a la pendiente.',
            ],
            cpeHighlight:
              'Practica esta maniobra en la Misión 03 del Simulador 3D subiendo la rampa del 10 % con PAL-02 (1,450 kg) hacia MUELLE 01.',
            hasLinkedPractice: true,
            linkedMissionId: 'm3-ramp-delivery',
          },
          {
            id: 'l-5-4',
            code: 'L5.4',
            title: 'Secuencia Profesional de Estibado en Racks Multinivel',
            durationMin: 7,
            summary:
              'Estibar en altura exige precisión milimétrica, uso de freno de servicio y movimientos hidráulicos suaves con el equipo totalmente detenido.',
            keyPoints: [
              '1. Aproxime en ángulo recto frente a la bahía y detenga el equipo por completo.',
              '2. Nivele el mástil a posición vertical (0°) y eleve las horquillas ligeramente por encima de la viga del rack (ej. 1.40 m en RACK B2).',
              '3. Avance en Modo Precisión (Shift) hasta centrar la tarima, deténgase, descienda suavemente hasta asentar el peso y retroceda en línea recta mirando atrás.',
              '4. Una vez despejado el rack, deténgase y baje las horquillas a altura de traslado (0.18 m) antes de volver a circular.',
            ],
            cpeHighlight:
              'En el Simulador 3D usa la Cámara Carro Horquillas [C], la Guía Láser [G] y Shift (Modo Precisión) para dominar el estibado en RACK B2.',
            hasLinkedPractice: true,
            linkedMissionId: 'm2-rack-stowing',
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'q5-1',
        question: '¿Cómo debe descender una rampa cuando transporta una tarima cargada?',
        options: [
          'De frente, tocando el freno intermitentemente.',
          'En reversa, manteniendo siempre la carga cuesta arriba.',
          'En zigzag suave para disminuir la pendiente efectiva.',
          'Con las horquillas elevadas a 1 metro para no raspar el piso.',
        ],
        correctIndex: 1,
        explanation:
          'Con carga en rampa se sube de frente y se baja en reversa para evitar que el peso caiga hacia adelante o se deslice de las horquillas.',
        reference: 'OSHA 1910.178(n)(7) / CPE Mód. 5',
      },
      {
        id: 'q5-2',
        question: '¿Cuándo está permitido girar un montacargas sobre una rampa inclinada?',
        options: [
          'Solo cuando circula sin carga y a menos de 3 km/h.',
          'Nunca, ni con carga ni sin carga (Mandamiento #8).',
          'Únicamente si la rampa tiene piso seco.',
          'Cuando el mástil está inclinado completamente atrás.',
        ],
        correctIndex: 1,
        explanation:
          'El Mandamiento #8 prohíbe absolutamente girar en rampas o pendientes, pues la inclinación lateral saca el CG del triángulo de estabilidad.',
        reference: 'CPE — Los Diez Mandamientos (#8)',
      },
      {
        id: 'q5-3',
        question: '¿Cuál de las siguientes NO es una buena práctica, sino una de las 8 faltas comunes detectadas en planta según CPE?',
        options: [
          'Verificar la iluminación antes de estibar.',
          'Apilar estibas obstruyendo luminarias, pasillos o áreas restringidas.',
          'Usar el check list diario antes del turno.',
          'Disminuir la velocidad en zona húmeda.',
        ],
        correctIndex: 1,
        explanation:
          'CPE señala explícitamente entre las 8 faltas más comunes: altura inadecuada de estibas, pasillos obstruidos, material en áreas restringidas e iluminación obstruida.',
        reference: 'CPE — Faltas de Seguridad Comúnmente Detectadas',
      },
      {
        id: 'q5-4',
        question: 'Al terminar de colocar una tarima en el Nivel 2 de un rack y retroceder para despejar, ¿qué debe hacer antes de conducir por el pasillo?',
        options: [
          'Bajar las horquillas mientras gira rápidamente hacia el pasillo.',
          'Detenerse por completo, descender las horquillas a 15–25 cm y luego iniciar la marcha.',
          'Mantener las horquillas a 1.35 m si va a recoger otra tarima pronto.',
          'Desabrochar el cinturón para ver mejor hacia atrás.',
        ],
        correctIndex: 1,
        explanation:
          'Debe detenerse para bajar las horquillas (Mandamiento #10) y nunca trasladarse con el mástil elevado (Mandamiento #4).',
        reference: 'CPE — Mandamientos #4 y #10',
      },
    ],
  },

  // =========================================================================
  // MÓDULO 6
  // =========================================================================
  {
    id: 6,
    code: 'MÓD-06',
    title: 'Sistema Oleohidráulico y Simbología Normalizada',
    subtitle: 'Aceite comprimido, los 10 componentes hidráulicos CPE, circuitos presión/retorno y simbología ISO.',
    status: 'ready',
    estimatedMinutes: 30,
    cpeCoverage: 'Objetivo CPE #6 y Oleohidráulica / Circuitos Hidráulicos (págs. 21–26)',
    practiceMissionTitle: 'Laboratorio Interactivo de Circuito Oleohidráulico',
    labType: 'hydraulics',
    sections: [
      {
        id: 'sec-6-1',
        code: '6.1',
        title: 'Fundamentos de Oleohidráulica y Ciclo de Presión',
        lessons: [
          {
            id: 'l-6-1',
            code: 'L6.1',
            title: 'Definición de Oleohidráulica y Principio de Elevación',
            durationMin: 6,
            summary:
              'La oleohidráulica es el medio de transmisión energética que utiliza aceites minerales incompresibles sometidos a presión para multiplicar la fuerza y levantar toneladas con suavidad.',
            keyPoints: [
              'El aceite se aspira del depósito/cárter a baja presión a través de una válvula antirretorno (chequeo) y la bomba lo impulsa a alta presión hacia el cilindro de elevación.',
              'Durante el ciclo ascendente, la presión del aceite empuja el émbolo del cilindro (hidromotor rectilíneo) venciendo el peso de la carga.',
              'En el descenso, el distribuidor abre la línea de retorno de baja presión devolviendo el fluido al tanque de manera controlada por un regulador de caudal.',
            ],
            cpeHighlight:
              'Un aceite contaminado, con aire o por debajo del nivel del depósito provoca cavitación en la bomba, movimientos bruscos y desgaste prematuro de sellos.',
          },
        ],
      },
      {
        id: 'sec-6-2',
        code: '6.2',
        title: 'Los 10 Componentes Hidráulicos y Simbología Normalizada',
        lessons: [
          {
            id: 'l-6-2',
            code: 'L6.2',
            title: 'Los 10 Componentes del Sistema Hidráulico CPE',
            durationMin: 8,
            summary:
              'El curso CPE detalla diez elementos esenciales que trabajan coordinadamente para elevar, sostener e inclinar el mástil de forma segura.',
            keyPoints: [
              'Generación y acondicionamiento: (1) Fluido hidráulico, (2) Acumulador, (3) Filtros, (4) Bomba hidráulica, (5) Motor eléctrico/térmico y Depósito/Cárter con respiradero y mangueras.',
              'Control, protección y medición: (6) Válvula de seguridad (limitadora de presión), (7) Manómetro, (8) Distribuidor (válvulas de vías 4/3 accionadas por palanca).',
              'Control fino y actuación: (9) Válvulas auxiliares (regulación, descarga, reguladores de caudal y antirretorno/check) y (10) Cilindros (hidromotor rectilíneo de elevación e inclinación).',
            ],
            cpeHighlight:
              'La válvula de seguridad (#4 en los planos CPE) protege todo el circuito: si la carga supera la presión tarada, desvía el aceite al tanque evitando la rotura de mangueras o de la bomba.',
          },
          {
            id: 'l-6-3',
            code: 'L6.3',
            title: 'Laboratorio Interactivo: Circuito Hidráulico Animado y Simbología',
            durationMin: 10,
            summary:
              'Opera en vivo el circuito oleohidráulico normalizado del manual CPE (elementos 1 al 7): acciona la palanca 4/3, ajusta el regulador de caudal, provoca una sobrecarga para activar la válvula de alivio y diagnostica fallas.',
            keyPoints: [
              'Símbolo 1: Bomba + Motor (M). Símbolo 2: Depósito/Cárter. Símbolo 3: Válvula antirretorno (impide retroceso de aceite a la bomba).',
              'Símbolo 4: Válvula limitadora de presión (seguridad). Símbolo 5: Cilindro hidráulico de doble efecto bajo fuerza F.',
              'Símbolo 6: Distribuidor 4/3 de accionamiento por palanca (posiciones a, 0, b). Símbolo 7: Válvula estranguladora reguladora de caudal (controla velocidad de descenso).',
            ],
            cpeHighlight:
              'Nunca busque fugas hidráulicas pasando la mano desnuda sobre mangueras presurizadas: un chorro fino a alta presión puede perforar la piel (lesión por inyección hidráulica).',
            labType: 'hydraulics',
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'q6-1',
        question: '¿Cómo define el curso CPE la oleohidráulica?',
        options: [
          'Un sistema mecánico de engranajes lubricados con grasa.',
          'Un medio de transmisión energética utilizando técnicas con aceites comprimidos.',
          'El uso de aire comprimido para accionar los frenos del montacargas.',
          'Un circuito eléctrico de alta tensión para el mástil.',
        ],
        correctIndex: 1,
        explanation:
          'La oleohidráulica transmite potencia mecánica mediante fluido oleoso presurizado en un circuito cerrado de bomba, válvulas y cilindros.',
        reference: 'CPE — Componentes Hidráulicos (pág. 21)',
      },
      {
        id: 'q6-2',
        question: '¿Qué función cumple la válvula de seguridad / limitadora de presión (#4 en el circuito CPE)?',
        options: [
          'Acelerar la velocidad de bajada de las horquillas.',
          'Filtrar las partículas metálicas del cárter.',
          'Abrir un retorno al depósito cuando la presión excede el límite seguro para proteger el circuito.',
          'Convertir la energía eléctrica en movimiento rotativo.',
        ],
        correctIndex: 2,
        explanation:
          'Cuando la carga F genera sobrepresión, la válvula limitadora abre contra su resorte tarado y alivia el flujo de vuelta al depósito.',
        reference: 'CPE — Circuitos Hidráulicos (págs. 24–26)',
      },
      {
        id: 'q6-3',
        question: '¿Para qué sirve la válvula reguladora de caudal / estranguladora (#7) conectada al cilindro?',
        options: [
          'Para regular la velocidad con la que sube o desciende el pistón del cilindro.',
          'Para impedir que el motor eléctrico gire en sentido contrario.',
          'Para medir la temperatura del aceite.',
          'Para almacenar reserva de aceite bajo presión.',
        ],
        correctIndex: 0,
        explanation:
          'El regulador de caudal restringe de manera ajustable el paso de aceite, evitando que una carga pesada caiga bruscamente al bajar las horquillas.',
        reference: 'CPE — Objetivo #6 y Circuito Hidráulico (#7)',
      },
      {
        id: 'q6-4',
        question: '¿Qué función realiza la válvula de chequeo / antirretorno (#3) a la salida de la bomba?',
        options: [
          'Permite el flujo en un solo sentido, impidiendo que la presión de la carga devuelva aceite hacia la bomba.',
          'Libera aire atmosférico dentro del cilindro.',
          'Invierte la dirección del pistón al accionar la palanca.',
          'Desconecta la batería en caso de emergencia.',
        ],
        correctIndex: 0,
        explanation:
          'La válvula antirretorno (de bola y resorte) deja pasar aceite desde la bomba hacia el circuito, pero se cierra automáticamente ante presión inversa.',
        reference: 'CPE — Ciclo Hidráulico y Válvula Antirretorno (#3)',
      },
    ],
  },

  // =========================================================================
  // MÓDULO 7 (Fase 4)
  // =========================================================================
  {
    id: 7,
    code: 'MÓD-07',
    title: 'Evaluación Final Pro y Reporte de Desempeño',
    subtitle: 'Examen teórico integrador (30 preguntas) + Prueba práctica 3D sin ayudas + Certificado PDF descargable.',
    status: 'upcoming',
    estimatedMinutes: 40,
    cpeCoverage: 'Certificación ponderada: 40% Teoría / 15% Inspección / 45% Práctica 3D',
    practiceMissionTitle: 'Prueba Práctica Integral Sin Ayudas Visuales',
    sections: [],
    quiz: [],
  },
];

export const INSPECTION_CHECKLIST: InspectionItem[] = [
  {
    id: 'chk-forks',
    phase: 'key-off',
    equipment: 'both',
    category: 'Estructura',
    label: 'Horquillas, mástil y cadenas sin fisuras, dobleces ni pasadores sueltos',
    faultSample: 'Fisura visible en el talón de la horquilla izquierda y pasador de seguro flojo.',
  },
  {
    id: 'chk-tires',
    phase: 'key-off',
    equipment: 'both',
    category: 'Rodaje',
    label: 'Llantas motrices y directrices sin cortes, desgaste extremo ni presión baja',
    faultSample: 'Desprendimiento severo de caucho en rueda directriz trasera derecha.',
  },
  {
    id: 'chk-leaks',
    phase: 'key-off',
    equipment: 'both',
    category: 'Fluidos',
    label: 'Ausencia total de derrames o fugas de aceite hidráulico debajo del equipo',
    faultSample: 'Charco fresco de aceite hidráulico goteando bajo el cilindro de inclinación.',
  },
  {
    id: 'chk-rops',
    phase: 'key-off',
    equipment: 'both',
    category: 'Cabina',
    label: 'Pórtico de seguridad, cinturón, extintor y espejo retrovisor firmes y limpios',
    faultSample: 'Hebilla del cinturón de seguridad trabada y extintor descargado.',
  },
  {
    id: 'chk-elec-battery',
    phase: 'key-off',
    equipment: 'electric',
    category: 'Eléctrico',
    label: 'Nivel correcto de agua de batería y contactos eléctricos sin sulfatación',
    faultSample: 'Celdas de batería secas y conector principal con sulfatación severa.',
  },
  {
    id: 'chk-ic-fluids',
    phase: 'key-off',
    equipment: 'combustion',
    category: 'Combustión',
    label: 'Filtros, nivel de aceite de motor, anticongelante y depósito hidráulico en rango',
    faultSample: 'Nivel de aceite de motor por debajo del mínimo y manguera de combustible agrietada.',
  },
  {
    id: 'chk-brakes',
    phase: 'key-on',
    equipment: 'both',
    category: 'Frenado',
    label: 'Freno de servicio y freno de emergencia responden con firmeza sin recorrido excesivo',
    faultSample: 'Pedal de freno esponjoso que llega al fondo sin detener firmemente el equipo.',
  },
  {
    id: 'chk-horn-lights',
    phase: 'key-on',
    equipment: 'both',
    category: 'Señalización',
    label: 'Claxon (H), girofaro, luces frontales y alarma audible de reversa operativos',
    faultSample: 'Claxon inoperativo y alarma audible de reversa sin sonido.',
  },
  {
    id: 'chk-hydraulics',
    phase: 'key-on',
    equipment: 'both',
    category: 'Hidráulica',
    label: 'Elevación, descenso e inclinación del mástil suaves, sin tirones ni caídas de presión',
    faultSample: 'El carro porta-horquillas desciende lentamente solo por fuga interna de válvula.',
  },
];
