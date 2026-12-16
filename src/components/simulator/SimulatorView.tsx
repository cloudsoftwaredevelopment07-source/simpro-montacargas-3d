import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { useKeyboardInput } from '../../hooks/useKeyboardInput';
import { WarehouseScene } from './WarehouseScene';
import { SimulatorHUD } from './SimulatorHUD';
import { InspectionModal } from './InspectionModal';
import { PauseModal } from './PauseModal';
import { MissionPanel } from './MissionPanel';

export function SimulatorView() {
  const keysRef = useKeyboardInput(true);

  return (
    <div className="relative w-full h-full bg-slate-950 overflow-hidden">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [0, 4.5, 17], fov: 55, near: 0.1, far: 140 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <Suspense fallback={null}>
          <WarehouseScene keysRef={keysRef} />
        </Suspense>
      </Canvas>

      <SimulatorHUD />
      <InspectionModal />
      <MissionPanel />
      <PauseModal />
    </div>
  );
}
