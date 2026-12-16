/**
 * Estado mutable compartido a 60 FPS entre entidades 3D de la escena
 * (Peatón, Montacargas, Tarimas, Efectos de Impacto) sin provocar re-renders en React.
 */
export const liveWorldState = {
  pedestrianPos: { x: -4.4, y: 0, z: 6.8 },
  pedestrianYielding: false,
  forkliftPos: { x: 0, y: 0.05, z: 11.5 },
  forkliftYaw: 0,
  forkTipWorldPos: { x: 0, y: 0.2, z: 9.8 },
  sideShiftM: 0,
  /** Intensidad temporal de sacudida de cámara por colisión (decae a 0 en useFrame) */
  collisionShake: 0,
  lastImpactMs: 0,
  /** Solicitud discreta de acople/desacople activada por tecla F o botón HUD */
  pendingCoupleToggle: false,
};
