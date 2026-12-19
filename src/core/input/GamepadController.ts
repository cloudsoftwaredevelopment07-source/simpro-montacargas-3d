import { liveWorldState } from '../sim/liveWorldState';

export const GAMEPAD_RADIAL_DEADZONE = 0.06;

export interface GamepadFrameInput {
  connected: boolean;
  gamepadId: string | null;
  /** Proporcional [-1 = izquierda, +1 = derecha] tras deadzone radial 6% */
  steerAxis: number;
  /** Proporcional [+1 = giro izquierda, -1 = giro derecha] listo para cinemática Ackermann */
  steerCommand: number;
  /** Proporcional [-1..1] eje analógico inclinación de mástil (+ atrás, - adelante) */
  tiltCommand: number;
  /** Proporcional [-1..1] eje analógico elevación de horquillas (+ subir, - bajar) */
  liftCommand: number;
  /** Gatillo derecho RT [0..1] acelerador avance proporcional */
  forwardThrottle: number;
  /** Gatillo izquierdo LT [0..1] reversa / freno proporcional */
  reverseThrottle: number;
  /** LB / RB desplazador lateral izquierdo / derecho */
  sideShiftLeft: boolean;
  sideShiftRight: boolean;
  /** X / Square mantenido: claxon */
  hornHeld: boolean;
  /** Eventos discretos por flanco de subida (edge-triggered) */
  edgeActionF: boolean;
  edgeAutoLevelN: boolean;
  edgeCycleCameraC: boolean;
  edgeSeatbeltB: boolean;
  edgePauseP: boolean;
  /** Indica si hay entrada analógica activa en este frame */
  hasActiveInput: boolean;
}

const IDLE_FRAME: GamepadFrameInput = {
  connected: false,
  gamepadId: null,
  steerAxis: 0,
  steerCommand: 0,
  tiltCommand: 0,
  liftCommand: 0,
  forwardThrottle: 0,
  reverseThrottle: 0,
  sideShiftLeft: false,
  sideShiftRight: false,
  hornHeld: false,
  edgeActionF: false,
  edgeAutoLevelN: false,
  edgeCycleCameraC: false,
  edgeSeatbeltB: false,
  edgePauseP: false,
  hasActiveInput: false,
};

/** Buffer mutable reutilizado a 60 FPS para evitar asignaciones en GC */
const frameBuffer: GamepadFrameInput = { ...IDLE_FRAME };

const prevButtons = {
  b0: false,
  b1: false,
  b2: false,
  b3: false,
  b8: false,
  b9: false,
};

/**
 * Aplica deadzone radial del 6% a un par de ejes (stick 2D) reescalando suavemente [0..1].
 */
function applyRadialDeadzone(
  rawX: number,
  rawY: number,
  deadzone = GAMEPAD_RADIAL_DEADZONE
): [number, number] {
  const x = Number.isFinite(rawX) ? rawX : 0;
  const y = Number.isFinite(rawY) ? rawY : 0;
  const mag = Math.hypot(x, y);
  if (mag <= deadzone) {
    return [0, 0];
  }
  const clampedMag = Math.min(1, mag);
  const scaled = (clampedMag - deadzone) / (1 - deadzone);
  const factor = scaled / mag;
  return [
    Math.max(-1, Math.min(1, x * factor)),
    Math.max(-1, Math.min(1, y * factor)),
  ];
}

function applyTriggerDeadzone(rawVal: number, deadzone = 0.04): number {
  if (!Number.isFinite(rawVal) || rawVal <= deadzone) return 0;
  return Math.min(1, (rawVal - deadzone) / (1 - deadzone));
}

function isButtonPressed(gp: Gamepad, index: number): boolean {
  const btn = gp.buttons[index];
  if (!btn) return false;
  return Boolean(btn.pressed || btn.value > 0.5);
}

function getButtonValue(gp: Gamepad, index: number): number {
  const btn = gp.buttons[index];
  if (!btn) return 0;
  if (typeof btn.value === 'number' && btn.value > 0) return btn.value;
  return btn.pressed ? 1 : 0;
}

/**
 * Lee `navigator.getGamepads()` directamente dentro de `useFrame` a 60 FPS
 * sin disparar re-renders en React.
 *
 * Mapeo estándar W3C Gamepad:
 * - axes[0]: dirección trasera proporcional [-1, 1]
 * - axes[2]: inclinación analógica de mástil [-1, 1]
 * - axes[3]: elevación analógica de horquillas [-1, 1] (arriba = subir, abajo = bajar)
 * - buttons[7] (RT): acelerador proporcional de avance [0, 1]
 * - buttons[6] (LT): reversa / frenado proporcional [0, 1]
 * - buttons[4] / [5] (LB / RB): desplazador lateral izq / der
 * - buttons[0] (A / Cross): acoplar/desacoplar o cuñas de andén [F] (flanco)
 * - buttons[1] (B / Circle): auto-nivelación de horquillas [N] (flanco)
 * - buttons[2] (X / Square): claxon [H] (mantenido)
 * - buttons[3] (Y / Triangle): cambiar cámara [C] (flanco)
 * - buttons[8] (Select / Back): cinturón [B] (flanco)
 * - buttons[9] (Start): pausa [P] (flanco)
 */
export function pollGamepadInput(): GamepadFrameInput {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    liveWorldState.gamepadConnected = false;
    liveWorldState.gamepadId = null;
    return IDLE_FRAME;
  }

  let activePad: Gamepad | null = null;
  const pads = navigator.getGamepads();
  if (pads) {
    for (let i = 0; i < pads.length; i++) {
      const candidate = pads[i];
      if (candidate && candidate.connected) {
        activePad = candidate;
        if (candidate.mapping === 'standard') break;
      }
    }
  }

  if (!activePad) {
    liveWorldState.gamepadConnected = false;
    liveWorldState.gamepadId = null;
    prevButtons.b0 = false;
    prevButtons.b1 = false;
    prevButtons.b2 = false;
    prevButtons.b3 = false;
    prevButtons.b8 = false;
    prevButtons.b9 = false;
    return IDLE_FRAME;
  }

  liveWorldState.gamepadConnected = true;
  liveWorldState.gamepadId = activePad.id || 'Standard W3C Controller';

  const [leftX] = applyRadialDeadzone(activePad.axes[0] ?? 0, activePad.axes[1] ?? 0);
  const [rightX, rightY] = applyRadialDeadzone(activePad.axes[2] ?? 0, activePad.axes[3] ?? 0);

  const forwardThrottle = applyTriggerDeadzone(getButtonValue(activePad, 7));
  const reverseThrottle = applyTriggerDeadzone(getButtonValue(activePad, 6));

  const sideShiftLeft = isButtonPressed(activePad, 4);
  const sideShiftRight = isButtonPressed(activePad, 5);

  const b0 = isButtonPressed(activePad, 0);
  const b1 = isButtonPressed(activePad, 1);
  const b2 = isButtonPressed(activePad, 2);
  const b3 = isButtonPressed(activePad, 3);
  const b8 = isButtonPressed(activePad, 8);
  const b9 = isButtonPressed(activePad, 9);

  frameBuffer.connected = true;
  frameBuffer.gamepadId = liveWorldState.gamepadId;
  frameBuffer.steerAxis = leftX;
  // Izquierda en stick (leftX < 0) => ángulo positivo (+1); Derecha (leftX > 0) => ángulo negativo (-1)
  frameBuffer.steerCommand = -leftX;
  // Stick derecho horizontal o vertical para hidráulica:
  // axes[2]: derecha/atrás inclina mástil; axes[3]: arriba (-1 en W3C) sube horquillas (+1)
  frameBuffer.tiltCommand = -rightX;
  frameBuffer.liftCommand = -rightY;
  frameBuffer.forwardThrottle = forwardThrottle;
  frameBuffer.reverseThrottle = reverseThrottle;
  frameBuffer.sideShiftLeft = sideShiftLeft;
  frameBuffer.sideShiftRight = sideShiftRight;
  frameBuffer.hornHeld = b2;

  frameBuffer.edgeActionF = b0 && !prevButtons.b0;
  frameBuffer.edgeAutoLevelN = b1 && !prevButtons.b1;
  frameBuffer.edgeCycleCameraC = b3 && !prevButtons.b3;
  frameBuffer.edgeSeatbeltB = b8 && !prevButtons.b8;
  frameBuffer.edgePauseP = b9 && !prevButtons.b9;

  prevButtons.b0 = b0;
  prevButtons.b1 = b1;
  prevButtons.b2 = b2;
  prevButtons.b3 = b3;
  prevButtons.b8 = b8;
  prevButtons.b9 = b9;

  frameBuffer.hasActiveInput =
    Math.abs(leftX) > 0 ||
    Math.abs(rightX) > 0 ||
    Math.abs(rightY) > 0 ||
    forwardThrottle > 0 ||
    reverseThrottle > 0 ||
    sideShiftLeft ||
    sideShiftRight ||
    b2;

  return frameBuffer;
}
