import { useEffect, useRef } from 'react';
import { usePlatformStore } from '../store/usePlatformStore';
import { soundEngine } from '../core/audio/SoundEngine';
import { liveWorldState } from '../core/sim/liveWorldState';

export interface ControlInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  forkUp: boolean;
  forkDown: boolean;
  tiltBack: boolean;
  tiltForward: boolean;
  sideShiftLeft: boolean;
  sideShiftRight: boolean;
  brake: boolean;
  precision: boolean;
  horn: boolean;
}

const DEFAULT_KEYS: ControlInputState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  forkUp: false,
  forkDown: false,
  tiltBack: false,
  tiltForward: false,
  sideShiftLeft: false,
  sideShiftRight: false,
  brake: false,
  precision: false,
  horn: false,
};

/**
 * Hook de entrada de teclado Elite a 60 FPS sin re-renders.
 * Incluye desplazador lateral hidráulico (Z/X) y radar táctico (V).
 */
export function useKeyboardInput(active: boolean) {
  const keysRef = useRef<ControlInputState>({ ...DEFAULT_KEYS });

  useEffect(() => {
    if (!active) {
      keysRef.current = { ...DEFAULT_KEYS };
      soundEngine.stopHorn();
      soundEngine.stopContinuousLoops();
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      soundEngine.unlock();
      const store = usePlatformStore.getState();
      const code = e.code;

      if (!e.repeat) {
        if (code === 'KeyP' || code === 'Escape') {
          e.preventDefault();
          store.togglePause();
          return;
        }
        if (code === 'KeyI') {
          e.preventDefault();
          store.toggleInspectionModal();
          return;
        }
        if (code === 'KeyM') {
          e.preventDefault();
          store.toggleMissionSelector();
          return;
        }
        if (store.isPaused || store.isInspectionOpen || store.isMissionSelectorOpen) return;

        if (code === 'KeyC') {
          e.preventDefault();
          store.cycleCamera();
          return;
        }
        if (code === 'KeyT') {
          e.preventDefault();
          store.toggleStabilityOverlay();
          return;
        }
        if (code === 'KeyG') {
          e.preventDefault();
          store.toggleLaserGuide();
          return;
        }
        if (code === 'KeyV') {
          e.preventDefault();
          store.toggleMiniMap();
          return;
        }
        if (code === 'KeyB') {
          e.preventDefault();
          store.toggleSeatbelt();
          return;
        }
        if (code === 'KeyF') {
          e.preventDefault();
          liveWorldState.pendingCoupleToggle = true;
          return;
        }
      }

      if (store.isPaused || store.isInspectionOpen || store.isMissionSelectorOpen) return;

      switch (code) {
        case 'KeyW':
          keysRef.current.forward = true;
          break;
        case 'KeyS':
          keysRef.current.backward = true;
          break;
        case 'KeyA':
          keysRef.current.left = true;
          break;
        case 'KeyD':
          keysRef.current.right = true;
          break;
        case 'ArrowUp':
          e.preventDefault();
          keysRef.current.forkUp = true;
          break;
        case 'ArrowDown':
          e.preventDefault();
          keysRef.current.forkDown = true;
          break;
        case 'KeyQ':
          keysRef.current.tiltBack = true;
          break;
        case 'KeyE':
          keysRef.current.tiltForward = true;
          break;
        case 'KeyZ':
          keysRef.current.sideShiftLeft = true;
          break;
        case 'KeyX':
          keysRef.current.sideShiftRight = true;
          break;
        case 'Space':
          e.preventDefault();
          keysRef.current.brake = true;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          keysRef.current.precision = true;
          break;
        case 'KeyH':
          if (!keysRef.current.horn) {
            keysRef.current.horn = true;
            soundEngine.startHorn();
          }
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
          keysRef.current.forward = false;
          break;
        case 'KeyS':
          keysRef.current.backward = false;
          break;
        case 'KeyA':
          keysRef.current.left = false;
          break;
        case 'KeyD':
          keysRef.current.right = false;
          break;
        case 'ArrowUp':
          keysRef.current.forkUp = false;
          break;
        case 'ArrowDown':
          keysRef.current.forkDown = false;
          break;
        case 'KeyQ':
          keysRef.current.tiltBack = false;
          break;
        case 'KeyE':
          keysRef.current.tiltForward = false;
          break;
        case 'KeyZ':
          keysRef.current.sideShiftLeft = false;
          break;
        case 'KeyX':
          keysRef.current.sideShiftRight = false;
          break;
        case 'Space':
          keysRef.current.brake = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          keysRef.current.precision = false;
          break;
        case 'KeyH':
          keysRef.current.horn = false;
          soundEngine.stopHorn();
          break;
      }
    };

    const handleBlur = () => {
      keysRef.current = { ...DEFAULT_KEYS };
      soundEngine.stopHorn();
      soundEngine.stopContinuousLoops();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      soundEngine.stopHorn();
      soundEngine.stopContinuousLoops();
    };
  }, [active]);

  return keysRef;
}
