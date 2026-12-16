import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrbitControls, Text } from '@react-three/drei';
import { CuboidCollider, Physics, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { ForkliftRig } from './ForkliftRig';
import { STORAGE_BAYS } from '../../data/missions';
import { liveWorldState } from '../../core/sim/liveWorldState';
import { getIndustrialTextures } from '../../core/graphics/ProceduralTextures';
import { usePlatformStore } from '../../store/usePlatformStore';
import type { ControlInputState } from '../../hooks/useKeyboardInput';

interface WarehouseSceneProps {
  keysRef: MutableRefObject<ControlInputState>;
}

const RAMP_SLOPE_RAD = Math.atan2(1.0, 10.0);
const RAMP_HYPOT = Math.hypot(10.0, 1.0);

function DynamicPedestrian() {
  const groupRef = useRef<THREE.Group>(null);
  const dirRef = useRef(1);
  const xRef = useRef(-4.4);
  const legLeftRef = useRef<THREE.Mesh>(null);
  const legRightRef = useRef<THREE.Mesh>(null);

  useFrame((state, rawDelta) => {
    const store = usePlatformStore.getState();
    if (store.isPaused || store.isInspectionOpen || store.isMissionSelectorOpen) return;

    const delta = Math.min(rawDelta, 0.05);
    const fx = liveWorldState.forkliftPos.x;
    const fz = liveWorldState.forkliftPos.z;
    const distToForklift = Math.hypot(fx - xRef.current, fz - 6.8);

    const shouldPause = distToForklift < 2.3;
    liveWorldState.pedestrianYielding = shouldPause;

    if (!shouldPause) {
      xRef.current += dirRef.current * 1.35 * delta;
      if (xRef.current > 4.6) dirRef.current = -1;
      if (xRef.current < -4.6) dirRef.current = 1;
    }

    liveWorldState.pedestrianPos.x = xRef.current;
    liveWorldState.pedestrianPos.z = 6.8;

    if (groupRef.current) {
      groupRef.current.position.set(xRef.current, 0, 6.8);
      groupRef.current.rotation.y = dirRef.current > 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    const walkCycle = shouldPause ? 0 : Math.sin(state.clock.elapsedTime * 7) * 0.35;
    if (legLeftRef.current) legLeftRef.current.rotation.x = walkCycle;
    if (legRightRef.current) legRightRef.current.rotation.x = -walkCycle;
  });

  return (
    <group ref={groupRef} position={[-4.4, 0, 6.8]}>
      <mesh ref={legLeftRef} position={[-0.12, 0.42, 0]} castShadow>
        <boxGeometry args={[0.15, 0.82, 0.16]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
      <mesh ref={legRightRef} position={[0.12, 0.42, 0]} castShadow>
        <boxGeometry args={[0.15, 0.82, 0.16]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
      <mesh position={[0, 1.12, 0]} castShadow>
        <boxGeometry args={[0.46, 0.62, 0.24]} />
        <meshStandardMaterial color="#84CC16" emissive="#4D7C0F" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, 1.56, 0]} castShadow>
        <sphereGeometry args={[0.15, 14, 14]} />
        <meshStandardMaterial color="#FDBA74" />
      </mesh>
      <mesh position={[0, 1.66, 0]} castShadow>
        <sphereGeometry args={[0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#FACC15" roughness={0.3} />
      </mesh>
    </group>
  );
}

/** Bolardo amarillo de acero protector de esquinas de rack */
function SafetyBollard({ position }: { position: [number, number, number] }) {
  return (
    <RigidBody type="fixed" name="obstacle-bollard" position={position} colliders={false}>
      <CuboidCollider args={[0.16, 0.5, 0.16]} position={[0, 0.5, 0]} />
      <group>
        <mesh position={[0, 0.5, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 1.0, 12]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.35} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0.86, 0]}>
          <cylinderGeometry args={[0.115, 0.115, 0.12, 12]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[0.32, 0.06, 0.32]} />
          <meshStandardMaterial color="#334155" metalness={0.6} />
        </mesh>
      </group>
    </RigidBody>
  );
}

/** Pórtico de Altura Máxima 2.60 m (CPE Punto #4: ¡Cuidado Arriba!) */
function OverheadClearanceGantry() {
  const textures = useMemo(() => getIndustrialTextures(), []);
  const nearOverheadHazard = usePlatformStore((s) => s.telemetry.nearOverheadHazard);

  return (
    <group position={[0, 0, -3.6]}>
      {/* Columnas laterales del pórtico */}
      {[-4.25, 4.25].map((x, idx) => (
        <RigidBody
          key={idx}
          type="fixed"
          name="obstacle-bollard"
          position={[x, 1.5, 0]}
          colliders={false}
        >
          <CuboidCollider args={[0.16, 1.5, 0.16]} />
          <mesh castShadow>
            <boxGeometry args={[0.26, 3.0, 0.26]} />
            <meshStandardMaterial color="#F59E0B" metalness={0.4} roughness={0.4} />
          </mesh>
        </RigidBody>
      ))}

      {/* Viga Aérea con franjas de peligro (borde inferior a y = 2.60m) */}
      <mesh position={[0, 2.8, 0]} castShadow>
        <boxGeometry args={[8.8, 0.4, 0.36]} />
        <meshStandardMaterial
          map={textures.hazardYellow}
          emissive={nearOverheadHazard ? '#EF4444' : '#000000'}
          emissiveIntensity={nearOverheadHazard ? 0.55 : 0}
        />
      </mesh>
      <Text
        position={[0, 2.8, 0.2]}
        fontSize={0.28}
        color={nearOverheadHazard ? '#FCA5A5' : '#FFFFFF'}
        anchorX="center"
      >
        ALTURA MÁX. 2.60 m · ¡CUIDADO ARRIBA!
      </Text>
      <Text
        position={[0, 2.8, -0.2]}
        rotation={[0, Math.PI, 0]}
        fontSize={0.28}
        color={nearOverheadHazard ? '#FCA5A5' : '#FFFFFF'}
        anchorX="center"
      >
        ALTURA MÁX. 2.60 m · ¡CUIDADO ARRIBA!
      </Text>
    </group>
  );
}

/** Arquitectura Superior de la Nave Industrial (Cerchas de acero + Lámparas High-Bay LED) */
function WarehouseArchitecture() {
  const textures = useMemo(() => getIndustrialTextures(), []);
  return (
    <group>
      {/* Columnas de acero en muros laterales + cerchas transversales del techo */}
      {[-14, -5, 4, 13].map((z, idx) => (
        <group key={idx} position={[0, 0, z]}>
          <mesh position={[-17.5, 4.2, 0]}>
            <boxGeometry args={[0.35, 8.4, 0.35]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[18.5, 4.2, 0]}>
            <boxGeometry args={[0.35, 8.4, 0.35]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
          </mesh>
          {/* Viga / Cercha superior */}
          <mesh position={[0.5, 8.3, 0]}>
            <boxGeometry args={[36.4, 0.32, 0.28]} />
            <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.45} />
          </mesh>
          {/* Luminarias Industriales High-Bay LED */}
          {[-7, 0, 8].map((lx, lIdx) => (
            <group key={lIdx} position={[lx, 7.95, 0]}>
              <mesh>
                <cylinderGeometry args={[0.42, 0.56, 0.22, 12]} />
                <meshStandardMaterial color="#334155" metalness={0.6} />
              </mesh>
              <mesh position={[0, -0.12, 0]}>
                <cylinderGeometry args={[0.48, 0.48, 0.04, 12]} />
                <meshBasicMaterial color="#E0F2FE" />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Cortina metálica industrial de embarque en el muro del Muelle Elevado */}
      <mesh position={[11.5, 3.2, -19.55]}>
        <planeGeometry args={[4.6, 4.2]} />
        <meshStandardMaterial map={textures.dockDoor} roughness={0.5} metalness={0.4} />
      </mesh>
      <Text position={[11.5, 5.65, -19.5]} fontSize={0.42} color="#38BDF8" anchorX="center">
        ANDÉN DE CARGA #01
      </Text>

      {/* Zona Restringida: Salida de Emergencia e Hidrante (CPE Falta Común #5) */}
      <group position={[6.6, 0, 14.0]}>
        <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.6, 3.6]} />
          <meshStandardMaterial
            map={textures.hazardRedWhite}
            transparent
            opacity={0.72}
            roughness={0.7}
          />
        </mesh>
        <Text
          position={[0, 0.03, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.3}
          color="#FEE2E2"
          anchorX="center"
        >
          ÁREA RESTRINGIDA · NO ESTACIONAR
        </Text>
        {/* Gabinete Rojo de Hidrante contra incendios en el muro sur */}
        <mesh position={[0, 1.35, 3.45]} castShadow>
          <boxGeometry args={[0.75, 1.0, 0.28]} />
          <meshStandardMaterial color="#DC2626" roughness={0.35} />
        </mesh>
        <Text
          position={[0, 2.15, 3.45]}
          rotation={[0, Math.PI, 0]}
          fontSize={0.28}
          color="#FCA5A5"
          anchorX="center"
        >
          HIDRANTE / EMERGENCIA
        </Text>
      </group>
    </group>
  );
}

function StockedRack({ position }: { position: [number, number, number] }) {
  const textures = useMemo(() => getIndustrialTextures(), []);
  return (
    <RigidBody type="fixed" name="obstacle-rack" position={position} colliders={false}>
      <CuboidCollider args={[1.1, 2.2, 3.6]} position={[0, 2.2, 0]} />
      <group>
        {[
          [-1.0, 2.2, -3.4],
          [1.0, 2.2, -3.4],
          [-1.0, 2.2, 0],
          [1.0, 2.2, 0],
          [-1.0, 2.2, 3.4],
          [1.0, 2.2, 3.4],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]} castShadow>
            <boxGeometry args={[0.12, 4.4, 0.12]} />
            <meshStandardMaterial color="#1D4ED8" metalness={0.55} roughness={0.38} />
          </mesh>
        ))}
        {[1.3, 2.7, 4.1].map((levelY, lvlIdx) => (
          <group key={lvlIdx}>
            <mesh position={[-1.0, levelY, 0]} castShadow>
              <boxGeometry args={[0.1, 0.14, 7.0]} />
              <meshStandardMaterial color="#EA580C" roughness={0.4} />
            </mesh>
            <mesh position={[1.0, levelY, 0]} castShadow>
              <boxGeometry args={[0.1, 0.14, 7.0]} />
              <meshStandardMaterial color="#EA580C" roughness={0.4} />
            </mesh>
            {[-2.1, 2.1].map((zPos, boxIdx) => (
              <mesh key={boxIdx} position={[0, levelY + 0.52, zPos]} castShadow receiveShadow>
                <boxGeometry args={[1.45, 0.88, 1.35]} />
                <meshStandardMaterial
                  map={textures.crateCardboard}
                  color={lvlIdx % 2 === 0 ? '#B45309' : '#92400E'}
                  roughness={0.78}
                />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </RigidBody>
  );
}

function InteractiveStowingRack() {
  const textures = useMemo(() => getIndustrialTextures(), []);
  const nearbyBayId = usePlatformStore((s) => s.telemetry.nearbyBayId);
  const nearbyBayAligned = usePlatformStore((s) => s.telemetry.nearbyBayAligned);

  return (
    <RigidBody type="fixed" name="obstacle-rack" position={[-6.8, 0, -6.8]} colliders={false}>
      <CuboidCollider args={[0.18, 2.3, 3.6]} position={[-1.1, 2.3, 0]} />
      <CuboidCollider args={[1.0, 2.3, 0.14]} position={[0, 2.3, -3.4]} />
      <CuboidCollider args={[1.0, 2.3, 0.14]} position={[0, 2.3, 3.4]} />

      <group>
        {[
          [-1.0, 2.2, -3.4],
          [1.0, 2.2, -3.4],
          [-1.0, 2.2, 0],
          [1.0, 2.2, 0],
          [-1.0, 2.2, 3.4],
          [1.0, 2.2, 3.4],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]} castShadow>
            <boxGeometry args={[0.12, 4.4, 0.12]} />
            <meshStandardMaterial color="#1D4ED8" metalness={0.55} roughness={0.35} />
          </mesh>
        ))}

        {[1.3, 2.75].map((levelY, idx) => (
          <group key={idx}>
            <mesh position={[-1.0, levelY, 0]} castShadow>
              <boxGeometry args={[0.1, 0.12, 7.0]} />
              <meshStandardMaterial color="#EA580C" roughness={0.4} />
            </mesh>
            <mesh position={[1.0, levelY, 0]} castShadow>
              <boxGeometry args={[0.1, 0.12, 7.0]} />
              <meshStandardMaterial color="#EA580C" roughness={0.4} />
            </mesh>
            {idx === 0 && (
              <mesh position={[0, levelY + 0.04, -1.6]} receiveShadow>
                <boxGeometry args={[1.85, 0.06, 2.8]} />
                <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
              </mesh>
            )}
          </group>
        ))}

        {[-1.7, 1.7].map((zPos, i) => (
          <mesh key={i} position={[0, 3.3, zPos]} castShadow>
            <boxGeometry args={[1.4, 0.9, 1.4]} />
            <meshStandardMaterial map={textures.crateCardboard} color="#92400E" roughness={0.8} />
          </mesh>
        ))}

        {STORAGE_BAYS.filter((b) => b.id.startsWith('BAY')).map((bay) => {
          const isTargeted = nearbyBayId === bay.id;
          const color = isTargeted && nearbyBayAligned ? '#10B981' : '#F59E0B';
          const localZ = bay.position[2] - -6.8;
          return (
            <group key={bay.id} position={[0, bay.position[1] + 0.04, localZ]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[1.6, 1.6]} />
                <meshBasicMaterial color={color} transparent opacity={isTargeted ? 0.35 : 0.16} />
              </mesh>
              <Text
                position={[1.08, 0.45, 0]}
                rotation={[0, Math.PI / 2, 0]}
                fontSize={0.26}
                color={color}
                anchorX="center"
              >
                {bay.code}
              </Text>
            </group>
          );
        })}
      </group>
    </RigidBody>
  );
}

function IndustrialRampAndDock() {
  const textures = useMemo(() => getIndustrialTextures(), []);
  const nearbyBayId = usePlatformStore((s) => s.telemetry.nearbyBayId);
  const nearbyBayAligned = usePlatformStore((s) => s.telemetry.nearbyBayAligned);
  const dockHighlight = nearbyBayId === 'DOCK-01' && nearbyBayAligned ? '#10B981' : '#38BDF8';

  const slabHalfThickness = 0.1;
  const rampCenterY = 0.5 - slabHalfThickness * Math.cos(RAMP_SLOPE_RAD);
  const rampCenterZ = -slabHalfThickness * Math.sin(RAMP_SLOPE_RAD);

  return (
    <group>
      <RigidBody
        type="fixed"
        position={[11.5, rampCenterY, rampCenterZ]}
        rotation={[RAMP_SLOPE_RAD, 0, 0]}
        colliders={false}
      >
        <CuboidCollider args={[2.35, slabHalfThickness, RAMP_HYPOT / 2]} friction={0.2} />
        <mesh receiveShadow castShadow>
          <boxGeometry args={[4.7, slabHalfThickness * 2, RAMP_HYPOT]} />
          <meshStandardMaterial color="#334155" roughness={0.75} metalness={0.18} />
        </mesh>
        {[-2.18, 2.18].map((x, idx) => (
          <mesh key={idx} position={[x, slabHalfThickness + 0.01, 0]}>
            <boxGeometry args={[0.2, 0.02, RAMP_HYPOT]} />
            <meshStandardMaterial map={textures.hazardYellow} />
          </mesh>
        ))}
      </RigidBody>

      {[9.05, 13.95].map((xPos, idx) => (
        <RigidBody
          key={idx}
          type="fixed"
          name="obstacle-bollard"
          position={[xPos, 0.9, -4.2]}
          colliders={false}
        >
          <CuboidCollider args={[0.1, 0.9, 9.4]} />
          <mesh castShadow>
            <boxGeometry args={[0.12, 0.45, 18.8]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.4} metalness={0.3} />
          </mesh>
        </RigidBody>
      ))}

      <RigidBody type="fixed" position={[11.5, 0.5, -9.25]} colliders={false}>
        <CuboidCollider args={[2.55, 0.5, 4.25]} friction={0.2} />
        <mesh receiveShadow castShadow>
          <boxGeometry args={[5.1, 1.0, 8.5]} />
          <meshStandardMaterial color="#1E293B" roughness={0.82} />
        </mesh>
      </RigidBody>

      <RigidBody
        type="fixed"
        name="obstacle-wall"
        position={[11.5, 1.45, -13.55]}
        colliders={false}
      >
        <CuboidCollider args={[2.6, 0.5, 0.15]} />
        <mesh castShadow>
          <boxGeometry args={[5.2, 0.9, 0.24]} />
          <meshStandardMaterial map={textures.hazardYellow} />
        </mesh>
      </RigidBody>

      <group position={[11.5, 1.015, -10.2]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.4, 2.4]} />
          <meshBasicMaterial color={dockHighlight} transparent opacity={0.28} />
        </mesh>
        <Text
          position={[0, 0.04, 1.55]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.34}
          color="#E2E8F0"
        >
          MUELLE 01 (RAMPA 10%)
        </Text>
      </group>

      <Text
        position={[11.5, 0.03, 6.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.38}
        color="#F59E0B"
      >
        RAMPA 10% · NO GIRAR
      </Text>
    </group>
  );
}

function WorldPallets() {
  const textures = useMemo(() => getIndustrialTextures(), []);
  const pallets = usePlatformStore((s) => s.pallets);
  const nearbyPalletId = usePlatformStore((s) => s.telemetry.nearbyPalletId);
  const nearbyPalletCanEngage = usePlatformStore((s) => s.telemetry.nearbyPalletCanEngage);

  return (
    <>
      {pallets
        .filter((p) => p.state !== 'attached')
        .map((p) => {
          const isTarget = nearbyPalletId === p.id;
          const ringColor = p.isOverloadTrap
            ? '#EF4444'
            : isTarget && nearbyPalletCanEngage
              ? '#10B981'
              : '#F59E0B';

          return (
            <group key={p.id} position={p.position} rotation={[0, p.rotationY, 0]}>
              <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.18, 0.12, 1.08]} />
                <meshStandardMaterial map={textures.woodPallet} roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.04, 0.88, 0.96]} />
                <meshStandardMaterial
                  map={textures.crateCardboard}
                  color={p.color}
                  roughness={0.58}
                />
              </mesh>
              <Text
                position={[0, 1.24, 0]}
                fontSize={0.22}
                color={p.isOverloadTrap ? '#FCA5A5' : '#F8FAFC'}
                anchorX="center"
              >
                {`${p.code} · ${p.weightKg} kg`}
              </Text>
              {(isTarget || p.isOverloadTrap) && (
                <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.82, 0.94, 24]} />
                  <meshBasicMaterial color={ringColor} transparent opacity={0.78} />
                </mesh>
              )}
            </group>
          );
        })}
    </>
  );
}

export function WarehouseScene({ keysRef }: WarehouseSceneProps) {
  const cameraMode = usePlatformStore((s) => s.cameraMode);
  const textures = useMemo(() => getIndustrialTextures(), []);

  return (
    <>
      <color attach="background" args={['#09101E']} />
      <fog attach="fog" args={['#09101E', 38, 84]} />

      <hemisphereLight args={['#DBEAFE', '#1E293B', 1.0]} />
      <directionalLight
        position={[16, 28, 16]}
        intensity={1.55}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={26}
        shadow-camera-bottom={-26}
      />

      {cameraMode === 'orbit' && (
        <OrbitControls makeDefault maxPolarAngle={Math.PI / 2.1} minDistance={3} maxDistance={40} />
      )}

      <Physics gravity={[0, -9.81, 0]}>
        {/* Piso de Concreto Industrial con Textura Procedural */}
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[28, 0.5, 28]} position={[0, -0.5, 0]} friction={0.2} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[56, 56]} />
            <meshStandardMaterial
              map={textures.concreteFloor}
              roughness={0.82}
              metalness={0.08}
            />
          </mesh>
        </RigidBody>

        {/* Demarcación de Pasillo Central */}
        {[-3.5, 3.5].map((x, idx) => (
          <mesh key={idx} position={[x, 0.015, -1]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.16, 28]} />
            <meshBasicMaterial color="#F59E0B" />
          </mesh>
        ))}

        {/* Paso Peatonal Cebra */}
        <group position={[0, 0.016, 6.8]}>
          {[-2.8, -2.0, -1.2, -0.4, 0.4, 1.2, 2.0, 2.8].map((x, idx) => (
            <mesh key={idx} position={[x, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.42, 1.5]} />
              <meshBasicMaterial color="#E2E8F0" transparent opacity={0.82} />
            </mesh>
          ))}
        </group>

        {/* Zona de Cruce de Pasillos */}
        <group position={[0, 0.014, 4.4]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[6.8, 2.8]} />
            <meshBasicMaterial color="#F59E0B" transparent opacity={0.14} />
          </mesh>
          <Text
            position={[0, 0.02, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.34}
            color="#FBBF24"
          >
            CRUCE · CLAXON [H]
          </Text>
        </group>

        {/* Zona Húmeda */}
        <group position={[0, 0.016, -0.3]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[8.2, 5.0]} />
            <meshStandardMaterial
              color="#0EA5E9"
              transparent
              opacity={0.38}
              roughness={0.06}
              metalness={0.45}
            />
          </mesh>
          <Text
            position={[0, 0.02, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.36}
            color="#BAE6FD"
          >
            ZONA HÚMEDA · MÁX 4.5 km/h
          </Text>
          {[
            [-3.9, 0.25, -2.3],
            [3.9, 0.25, -2.3],
            [-3.9, 0.25, 2.3],
            [3.9, 0.25, 2.3],
          ].map(([x, y, z], idx) => (
            <mesh key={idx} position={[x, y, z]} castShadow>
              <coneGeometry args={[0.18, 0.5, 10]} />
              <meshStandardMaterial color="#F97316" roughness={0.4} />
            </mesh>
          ))}
        </group>

        {/* Pórtico de Altura Máxima 2.60 m */}
        <OverheadClearanceGantry />

        {/* Zona Verde de Estacionamiento */}
        <group position={[0, 0.016, -10.8]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[4.6, 4.4]} />
            <meshBasicMaterial color="#10B981" transparent opacity={0.22} />
          </mesh>
          <Text
            position={[0, 0.02, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.35}
            color="#6EE7B7"
          >
            ZONA ESTACIONAMIENTO
          </Text>
        </group>

        {/* Racks + Bolardos Protectores */}
        <StockedRack position={[-6.8, 0, 2.2]} />
        <InteractiveStowingRack />
        <StockedRack position={[6.5, 0, -5.5]} />
        <SafetyBollard position={[-5.4, 0, 6.0]} />
        <SafetyBollard position={[-5.4, 0, -10.4]} />
        <SafetyBollard position={[5.2, 0, -1.7]} />
        <SafetyBollard position={[5.2, 0, -9.3]} />

        {/* Rampa Industrial 10% + Muelle Elevado */}
        <IndustrialRampAndDock />

        {/* Arquitectura Industrial de la Nave + Zona Restringida */}
        <WarehouseArchitecture />

        {/* Peatón Dinámico */}
        <DynamicPedestrian />

        {/* Tarimas Físicas */}
        <WorldPallets />

        {/* Paredes Perimetrales */}
        {[
          { pos: [0, 4.2, -20] as [number, number, number], size: [24, 4.2, 0.4] as [number, number, number] },
          { pos: [0, 4.2, 18] as [number, number, number], size: [24, 4.2, 0.4] as [number, number, number] },
          { pos: [-18, 4.2, 0] as [number, number, number], size: [0.4, 4.2, 22] as [number, number, number] },
          { pos: [19, 4.2, 0] as [number, number, number], size: [0.4, 4.2, 22] as [number, number, number] },
        ].map((wall, idx) => (
          <RigidBody
            key={idx}
            type="fixed"
            name="obstacle-wall"
            position={wall.pos}
            colliders={false}
          >
            <CuboidCollider args={wall.size} />
            <mesh receiveShadow>
              <boxGeometry args={[wall.size[0] * 2, wall.size[1] * 2, wall.size[2] * 2]} />
              <meshStandardMaterial color="#0F172A" roughness={0.92} />
            </mesh>
          </RigidBody>
        ))}

        {/* Montacargas 3D Elite */}
        <ForkliftRig keysRef={keysRef} />
      </Physics>
    </>
  );
}
