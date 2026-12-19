import { Suspense, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { useKeyboardInput } from '../../hooks/useKeyboardInput';
import { WarehouseLighting } from './WarehouseLighting';
import { WarehouseScene } from './WarehouseScene';
import { SimulatorHUD } from './SimulatorHUD';
import { ReplayControlBar } from './ReplayControlBar';
import { InspectionModal } from './InspectionModal';
import { PauseModal } from './PauseModal';
import { MissionPanel } from './MissionPanel';
import { DebriefingModal } from './DebriefingModal';

export function SimulatorView() {
  const keysRef = useKeyboardInput(true);
  const [dpr, setDpr] = useState<number>(1.25);

  const clampedDpr = Math.min(1.5, Math.max(1.0, dpr));

  return (
    <div className="relative w-full h-full bg-slate-950 overflow-hidden">
      <Canvas
        shadows
        dpr={clampedDpr}
        camera={{ position: [0, 4.8, 22], fov: 55, near: 0.1, far: 180 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <PerformanceMonitor
          onIncline={() => setDpr(1.5)}
          onDecline={() => setDpr(1.0)}
          flipflops={3}
          onFallback={() => setDpr(1.0)}
        />
        <Suspense fallback={null}>
          <WarehouseLighting />
          <WarehouseScene keysRef={keysRef} />
        </Suspense>
      </Canvas>

      <SimulatorHUD />
      <ReplayControlBar />
      <InspectionModal />
      <MissionPanel />
      <PauseModal />
      <DebriefingModal />
    </div>
  );
}
