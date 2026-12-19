/**
 * Estado mutable compartido a 60 FPS entre entidades 3D de la escena
 * (Peatones, Montacargas IA, Montacargas Operador, Tarimas, Andén, Gamepad y Efectos)
 * sin provocar re-renders en React.
 */
export const liveWorldState = {
  pedestrianPos: { x: -4.4, y: 0, z: 6.8 },
  pedestrianVel: { vx: 1.35, vz: 0 },
  pedestrianYielding: false,

  pedestrian2Pos: { x: 7.5, y: 0, z: -11.5 },
  pedestrian2Vel: { vx: 0, vz: 1.2 },
  pedestrian2Yielding: false,

  aiForkliftPos: { x: -16.0, y: 0.05, z: -1.8, yaw: Math.PI / 2 },
  aiForkliftVel: { vx: 1.8, vz: 0 },

  forkliftPos: { x: 0, y: 0.05, z: 11.5 },
  forkliftYaw: 0,
  forkTipWorldPos: { x: 0, y: 0.2, z: 9.8 },
  sideShiftM: 0,

  /** Intensidad temporal de sacudida de cámara por colisión (decae a 0 en useFrame) */
  collisionShake: 0,
  lastImpactMs: 0,

  /** Solicitud discreta de acople/desacople activada por tecla F, Gamepad o botón HUD */
  pendingCoupleToggle: false,
  /** Solicitud discreta de colocación/retiro de cuñas y plancha de andén */
  pendingDockToggle: false,

  /** Estado vivo del Gamepad leído a 60 FPS */
  gamepadConnected: false,
  gamepadId: null as string | null,
};
