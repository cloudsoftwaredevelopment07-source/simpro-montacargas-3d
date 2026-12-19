import { useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react';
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
const RAMP_X = 13.8;
const OVERHEAD_GANTRY_Z = -4.2;

interface TransformSpec {
  pos: [number, number, number];
  scale?: [number, number, number];
  rotY?: number;
  color?: string;
}

/**
 * Peatón 1: Cruce peatonal Este-Oeste en z = 7.2 (x ∈ [-5.2, 5.2]).
 * Cede el paso, retrocede medio paso y saluda al acercarse el montacargas o escuchar claxon [H].
 */
function CrosswalkPedestrianEastWest() {
  const groupRef = useRef<THREE.Group>(null);
  const dirRef = useRef(1);
  const xRef = useRef(-4.6);
  const legLeftRef = useRef<THREE.Mesh>(null);
  const legRightRef = useRef<THREE.Mesh>(null);
  const armRightRef = useRef<THREE.Mesh>(null);

  useFrame((state, rawDelta) => {
    const store = usePlatformStore.getState();
    if (
      store.isPaused ||
      store.isInspectionOpen ||
      store.isMissionSelectorOpen ||
      store.isDebriefingOpen ||
      store.replayPlayback?.isActive
    ) {
      return;
    }

    const delta = Math.min(rawDelta, 0.05);
    const fx = liveWorldState.forkliftPos.x;
    const fz = liveWorldState.forkliftPos.z;
    const dist = Math.hypot(fx - xRef.current, fz - 7.2);
    const honkYield = store.telemetry.honking && dist < 8.5;
    const shouldYield = dist < 3.2 || honkYield;

    liveWorldState.pedestrianYielding = shouldYield;

    if (!shouldYield) {
      const speed = 1.32;
      xRef.current += dirRef.current * speed * delta;
      if (xRef.current > 5.2) dirRef.current = -1;
      if (xRef.current < -5.2) dirRef.current = 1;
      liveWorldState.pedestrianVel.vx = dirRef.current * speed;
      liveWorldState.pedestrianVel.vz = 0;
    } else {
      // Pequeño paso atrás preventivo si está muy cerca del carril
      if (dist < 2.5 && Math.abs(fx - xRef.current) > 0.3) {
        const retreatDir = Math.sign(xRef.current - fx);
        xRef.current = THREE.MathUtils.clamp(xRef.current + retreatDir * 0.45 * delta, -5.6, 5.6);
      }
      liveWorldState.pedestrianVel.vx = 0;
      liveWorldState.pedestrianVel.vz = 0;
    }

    liveWorldState.pedestrianPos.x = xRef.current;
    liveWorldState.pedestrianPos.y = 0;
    liveWorldState.pedestrianPos.z = 7.2;

    if (groupRef.current) {
      groupRef.current.position.set(xRef.current, 0, 7.2);
      if (shouldYield) {
        groupRef.current.rotation.y = Math.atan2(fx - xRef.current, fz - 7.2);
      } else {
        groupRef.current.rotation.y = dirRef.current > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    }

    const walkCycle = shouldYield ? 0 : Math.sin(state.clock.elapsedTime * 7.2) * 0.36;
    if (legLeftRef.current) legLeftRef.current.rotation.x = walkCycle;
    if (legRightRef.current) legRightRef.current.rotation.x = -walkCycle;
    if (armRightRef.current) {
      armRightRef.current.rotation.z = shouldYield
        ? -2.35 + Math.sin(state.clock.elapsedTime * 6) * 0.22
        : 0.08;
    }
  });

  return (
    <group ref={groupRef} position={[-4.6, 0, 7.2]}>
      <mesh ref={legLeftRef} position={[-0.12, 0.42, 0]} castShadow>
        <boxGeometry args={[0.15, 0.82, 0.16]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
      <mesh ref={legRightRef} position={[0.12, 0.42, 0]} castShadow>
        <boxGeometry args={[0.15, 0.82, 0.16]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
      <mesh position={[0, 1.12, 0]} castShadow>
        <boxGeometry args={[0.45, 0.62, 0.24]} />
        <meshStandardMaterial color="#84CC16" emissive="#4D7C0F" emissiveIntensity={0.35} />
      </mesh>
      <mesh ref={armRightRef} position={[0.29, 1.24, 0]} castShadow>
        <boxGeometry args={[0.11, 0.52, 0.12]} />
        <meshStandardMaterial color="#84CC16" />
      </mesh>
      <mesh position={[-0.29, 1.12, 0]} castShadow>
        <boxGeometry args={[0.11, 0.52, 0.12]} />
        <meshStandardMaterial color="#84CC16" />
      </mesh>
      <mesh position={[0, 1.56, 0]} castShadow>
        <sphereGeometry args={[0.15, 12, 12]} />
        <meshStandardMaterial color="#FDBA74" />
      </mesh>
      <mesh position={[0, 1.66, 0]} castShadow>
        <sphereGeometry args={[0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#FACC15" roughness={0.3} />
      </mesh>
    </group>
  );
}

/**
 * Peatón 2: Corredor Norte-Sur en x = 8.2 (z ∈ [-4.2, 11.5]).
 * Supervisa ruta hacia Rampa 10% y Cámara Fría; cede el paso ante proximidad o claxon.
 */
function WalkwayPedestrianNorthSouth() {
  const groupRef = useRef<THREE.Group>(null);
  const dirRef = useRef(1);
  const zRef = useRef(-3.2);
  const legLeftRef = useRef<THREE.Mesh>(null);
  const legRightRef = useRef<THREE.Mesh>(null);
  const armRightRef = useRef<THREE.Mesh>(null);

  useFrame((state, rawDelta) => {
    const store = usePlatformStore.getState();
    if (
      store.isPaused ||
      store.isInspectionOpen ||
      store.isMissionSelectorOpen ||
      store.isDebriefingOpen ||
      store.replayPlayback?.isActive
    ) {
      return;
    }

    const delta = Math.min(rawDelta, 0.05);
    const fx = liveWorldState.forkliftPos.x;
    const fz = liveWorldState.forkliftPos.z;
    const dist = Math.hypot(fx - 8.2, fz - zRef.current);
    const honkYield = store.telemetry.honking && dist < 8.5;
    const shouldYield = dist < 3.2 || honkYield;

    liveWorldState.pedestrian2Yielding = shouldYield;

    if (!shouldYield) {
      const speed = 1.22;
      zRef.current += dirRef.current * speed * delta;
      if (zRef.current > 11.5) dirRef.current = -1;
      if (zRef.current < -4.2) dirRef.current = 1;
      liveWorldState.pedestrian2Vel.vx = 0;
      liveWorldState.pedestrian2Vel.vz = dirRef.current * speed;
    } else {
      liveWorldState.pedestrian2Vel.vx = 0;
      liveWorldState.pedestrian2Vel.vz = 0;
    }

    liveWorldState.pedestrian2Pos.x = 8.2;
    liveWorldState.pedestrian2Pos.y = 0;
    liveWorldState.pedestrian2Pos.z = zRef.current;

    if (groupRef.current) {
      groupRef.current.position.set(8.2, 0, zRef.current);
      if (shouldYield) {
        groupRef.current.rotation.y = Math.atan2(fx - 8.2, fz - zRef.current);
      } else {
        groupRef.current.rotation.y = dirRef.current > 0 ? 0 : Math.PI;
      }
    }

    const walkCycle = shouldYield ? 0 : Math.sin(state.clock.elapsedTime * 6.8 + 1.2) * 0.34;
    if (legLeftRef.current) legLeftRef.current.rotation.x = walkCycle;
    if (legRightRef.current) legRightRef.current.rotation.x = -walkCycle;
    if (armRightRef.current) {
      armRightRef.current.rotation.z = shouldYield
        ? -2.35 + Math.sin(state.clock.elapsedTime * 6) * 0.22
        : 0.08;
    }
  });

  return (
    <group ref={groupRef} position={[8.2, 0, -3.2]}>
      <mesh ref={legLeftRef} position={[-0.12, 0.42, 0]} castShadow>
        <boxGeometry args={[0.15, 0.82, 0.16]} />
        <meshStandardMaterial color="#0F172A" />
      </mesh>
      <mesh ref={legRightRef} position={[0.12, 0.42, 0]} castShadow>
        <boxGeometry args={[0.15, 0.82, 0.16]} />
        <meshStandardMaterial color="#0F172A" />
      </mesh>
      <mesh position={[0, 1.12, 0]} castShadow>
        <boxGeometry args={[0.45, 0.62, 0.24]} />
        <meshStandardMaterial color="#F97316" emissive="#C2410C" emissiveIntensity={0.32} />
      </mesh>
      <mesh ref={armRightRef} position={[0.29, 1.24, 0]} castShadow>
        <boxGeometry args={[0.11, 0.52, 0.12]} />
        <meshStandardMaterial color="#F97316" />
      </mesh>
      <mesh position={[-0.29, 1.12, 0]} castShadow>
        <boxGeometry args={[0.11, 0.52, 0.12]} />
        <meshStandardMaterial color="#F97316" />
      </mesh>
      <mesh position={[0, 1.56, 0]} castShadow>
        <sphereGeometry args={[0.15, 12, 12]} />
        <meshStandardMaterial color="#FDBA74" />
      </mesh>
      <mesh position={[0, 1.66, 0]} castShadow>
        <sphereGeometry args={[0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#38BDF8" roughness={0.3} />
      </mesh>
    </group>
  );
}

/**
 * Montacargas Autónomo IA: Patrulla pasillo transversal z = -6.8 (x ∈ [-22, 8]).
 * Actualiza liveWorldState.aiForkliftPos y aiForkliftVel a 60 FPS y cede paso si el operador bloquea su carril.
 */
function AutonomousAiForklift() {
  const groupRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Mesh>(null);
  const xRef = useRef(-16.0);
  const dirRef = useRef(1);
  const speedRef = useRef(1.85);

  useFrame((_, rawDelta) => {
    const store = usePlatformStore.getState();
    if (
      store.isPaused ||
      store.isInspectionOpen ||
      store.isMissionSelectorOpen ||
      store.isDebriefingOpen ||
      store.replayPlayback?.isActive
    ) {
      return;
    }

    const delta = Math.min(rawDelta, 0.05);
    const fx = liveWorldState.forkliftPos.x;
    const fz = liveWorldState.forkliftPos.z;

    const dxToOperator = fx - xRef.current;
    const dzToOperator = Math.abs(fz - -6.8);
    const operatorInFront = dxToOperator * dirRef.current > -0.8 && Math.abs(dxToOperator) < 5.6;
    const laneBlocked = dzToOperator < 2.9 && operatorInFront;

    const targetSpeed = laneBlocked ? 0 : 1.95;
    speedRef.current = THREE.MathUtils.damp(speedRef.current, targetSpeed, laneBlocked ? 7.5 : 3.2, delta);

    xRef.current += dirRef.current * speedRef.current * delta;
    if (xRef.current >= 8.0) {
      xRef.current = 8.0;
      dirRef.current = -1;
    } else if (xRef.current <= -22.0) {
      xRef.current = -22.0;
      dirRef.current = 1;
    }

    // Nuestro modelo local mira hacia -Z cuando yaw=0; dir=+1 (+X) corresponde a yaw = -Math.PI/2
    const yaw = dirRef.current > 0 ? -Math.PI / 2 : Math.PI / 2;

    liveWorldState.aiForkliftPos.x = xRef.current;
    liveWorldState.aiForkliftPos.y = 0.05;
    liveWorldState.aiForkliftPos.z = -6.8;
    liveWorldState.aiForkliftPos.yaw = yaw;
    liveWorldState.aiForkliftVel.vx = dirRef.current * speedRef.current;
    liveWorldState.aiForkliftVel.vz = 0;

    if (groupRef.current) {
      groupRef.current.position.set(xRef.current, 0.05, -6.8);
      groupRef.current.rotation.y = yaw;
    }
    if (beaconRef.current) {
      beaconRef.current.rotation.y += delta * 10;
    }
  });

  return (
    <group ref={groupRef} position={[-16.0, 0.05, -6.8]} rotation={[0, -Math.PI / 2, 0]}>
      {/* Chasis compacto montacargas IA */}
      <mesh position={[0, 0.46, 0.08]} castShadow>
        <boxGeometry args={[1.16, 0.48, 1.86]} />
        <meshStandardMaterial color="#0284C7" roughness={0.34} metalness={0.32} />
      </mesh>
      <mesh position={[0, 0.56, 0.96]} castShadow>
        <boxGeometry args={[1.18, 0.68, 0.4]} />
        <meshStandardMaterial color="#1E293B" roughness={0.5} metalness={0.45} />
      </mesh>
      {/* ROPS superior */}
      <mesh position={[0, 1.96, 0.16]}>
        <boxGeometry args={[1.12, 0.07, 1.32]} />
        <meshStandardMaterial color="#1E293B" metalness={0.55} />
      </mesh>
      {[
        [-0.5, 1.32, -0.44],
        [0.5, 1.32, -0.44],
        [-0.5, 1.32, 0.76],
        [0.5, 1.32, 0.76],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} position={[x, y, z]}>
          <boxGeometry args={[0.07, 1.28, 0.07]} />
          <meshStandardMaterial color="#1E293B" />
        </mesh>
      ))}
      {/* Mástil y tarima transportada */}
      <mesh position={[-0.36, 1.05, -0.96]}>
        <boxGeometry args={[0.09, 1.95, 0.12]} />
        <meshStandardMaterial color="#334155" metalness={0.6} />
      </mesh>
      <mesh position={[0.36, 1.05, -0.96]}>
        <boxGeometry args={[0.09, 1.95, 0.12]} />
        <meshStandardMaterial color="#334155" metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.52, -1.52]} castShadow>
        <boxGeometry args={[0.98, 0.72, 0.92]} />
        <meshStandardMaterial color="#B45309" roughness={0.7} />
      </mesh>
      {/* Baliza ámbar + BlueSpot frontal del vehículo IA */}
      <mesh ref={beaconRef} position={[0, 2.08, 0.66]}>
        <cylinderGeometry args={[0.07, 0.085, 0.15, 10]} />
        <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={2.0} />
      </mesh>
      <mesh position={[0, -0.03, -3.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.36, 16]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * Espejos Convexos Industriales a 45° en esquinas ciegas (capturan el entorno IBL metálico).
 */
function ConvexBlindCornerMirrors() {
  const mirrors: { pos: [number, number, number]; rotY: number }[] = [
    { pos: [-4.5, 3.25, -8.3], rotY: Math.PI * 0.25 },
    { pos: [4.5, 3.25, -8.3], rotY: -Math.PI * 0.25 },
    { pos: [-4.5, 3.25, 5.5], rotY: Math.PI * 0.75 },
    { pos: [18.1, 3.25, 6.2], rotY: -Math.PI * 0.65 },
  ];

  return (
    <group>
      {mirrors.map((m, idx) => (
        <group key={idx} position={m.pos} rotation={[0.24, m.rotY, 0]}>
          {/* Brazo soporte a columna */}
          <mesh position={[0, 0.22, -0.22]} rotation={[0.6, 0, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.55, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
          </mesh>
          {/* Aro perimetral naranja de alta visibilidad */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.46, 0.045, 10, 24]} />
            <meshStandardMaterial color="#F97316" roughness={0.35} />
          </mesh>
          {/* Domo convexo cromado reflectivo (simula espejo parabólico con IBL) */}
          <mesh scale={[1, 1, 0.38]}>
            <sphereGeometry args={[0.45, 22, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial
              color="#F8FAFC"
              metalness={1.0}
              roughness={0.03}
              envMapIntensity={2.5}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Instancias Estáticas Masivas (< 15 draw calls para cientos de elementos repetitivos):
 * Columnas de rack, vigas naranjas, cajas decorativas, bolardos de acero, conos, cerchas y luminarias LED.
 */
function InstancedWarehouseStructures() {
  const textures = useMemo(() => getIndustrialTextures(), []);

  const uprightRef = useRef<THREE.InstancedMesh>(null);
  const beamRef = useRef<THREE.InstancedMesh>(null);
  const crateRef = useRef<THREE.InstancedMesh>(null);
  const bollardPostRef = useRef<THREE.InstancedMesh>(null);
  const bollardCapRef = useRef<THREE.InstancedMesh>(null);
  const coneRef = useRef<THREE.InstancedMesh>(null);
  const trussRef = useRef<THREE.InstancedMesh>(null);
  const lampBodyRef = useRef<THREE.InstancedMesh>(null);
  const lampLensRef = useRef<THREE.InstancedMesh>(null);
  const stripeYellowRef = useRef<THREE.InstancedMesh>(null);
  const stripeWhiteRef = useRef<THREE.InstancedMesh>(null);

  const {
    uprights,
    beams,
    crates,
    bollards,
    cones,
    trusses,
    lamps,
    yellowStripes,
    whiteStripes,
    decorativeRackColliders,
  } = useMemo(() => {
    const up: TransformSpec[] = [];
    const bm: TransformSpec[] = [];
    const cr: TransformSpec[] = [];
    const decColliders: { pos: [number, number, number]; half: [number, number, number] }[] = [];

    // Helper para agregar un módulo de rack selectivo de 3 niveles (largo 7.6 m)
    const addSelectiveRackFrame = (
      cx: number,
      cz: number,
      lengthZ: number,
      isStockedDecorative: boolean,
      skipCrateLevels: number[] = []
    ) => {
      const halfL = lengthZ / 2;
      const zPosts = [-halfL, 0, halfL];
      for (const zp of zPosts) {
        up.push({ pos: [cx - 0.95, 2.3, cz + zp], scale: [0.12, 4.6, 0.12] });
        up.push({ pos: [cx + 0.95, 2.3, cz + zp], scale: [0.12, 4.6, 0.12] });
      }
      const beamLevels = [1.32, 2.72, 4.12];
      beamLevels.forEach((ly, lvlIdx) => {
        bm.push({ pos: [cx - 0.95, ly, cz], scale: [0.1, 0.13, lengthZ + 0.2] });
        bm.push({ pos: [cx + 0.95, ly, cz], scale: [0.1, 0.13, lengthZ + 0.2] });
        if (isStockedDecorative && !skipCrateLevels.includes(lvlIdx)) {
          const colors = ['#B45309', '#92400E', '#0369A1', '#78350F'];
          cr.push({
            pos: [cx, ly + 0.5, cz - halfL * 0.52],
            scale: [1.4, 0.86, 1.35],
            color: colors[(lvlIdx + Math.abs(Math.round(cx))) % colors.length],
          });
          cr.push({
            pos: [cx, ly + 0.5, cz + halfL * 0.52],
            scale: [1.4, 0.86, 1.35],
            color: colors[(lvlIdx + 1 + Math.abs(Math.round(cz))) % colors.length],
          });
        }
      });
      if (isStockedDecorative) {
        decColliders.push({ pos: [cx, 2.3, cz], half: [1.05, 2.3, halfL + 0.12] });
      }
    };

    // 1. Rack Selectivo Interactivo B (-6.8, -12.8, largo 7.8 m)
    addSelectiveRackFrame(-6.8, -12.8, 7.8, false);
    // 2. Rack Selectivo Ancho Interactivo A (-12.5, -0.4, largo 6.6 m)
    addSelectiveRackFrame(-12.5, -0.4, 6.6, false);
    // 3. Racks Selectivos Decorativos con stock
    addSelectiveRackFrame(-13.8, -12.8, 7.8, true);
    addSelectiveRackFrame(5.6, -12.8, 7.4, true);
    addSelectiveRackFrame(-25.5, 4.2, 7.6, true);
    addSelectiveRackFrame(-25.5, 13.8, 7.2, true);

    // 4. Bastidores verticales del Rack Drive-In Profundo (x ∈ [-26.8, -20.2], z ∈ [-15.6, -8.6])
    const driveInXWalls = [-26.7, -24.58, -22.42, -20.3];
    const driveInZPosts = [-15.4, -13.1, -10.8, -8.6];
    for (const dx of driveInXWalls) {
      for (const dz of driveInZPosts) {
        up.push({ pos: [dx, 2.35, dz], scale: [0.13, 4.7, 0.13] });
      }
      // Viga superior de amarre longitudinal
      bm.push({ pos: [dx, 4.55, -12.0], scale: [0.14, 0.16, 7.2] });
    }
    // Cajas estibadas en los carriles laterales decorativos del Drive-In (-25.64 y -21.36)
    for (const sideLaneX of [-25.64, -21.36]) {
      for (const dz of [-14.2, -11.8]) {
        cr.push({ pos: [sideLaneX, 0.52, dz], scale: [1.3, 0.9, 1.25], color: '#1E40AF' });
        cr.push({ pos: [sideLaneX, 1.86, dz], scale: [1.3, 0.9, 1.25], color: '#B45309' });
      }
    }

    // 5. Bolardos amarillos de acero (con colisionador físico en puntos clave)
    const bolPositions: [number, number, number][] = [
      [-5.3, 0, -8.7],
      [-5.3, 0, -17.0],
      [4.3, 0, -8.7],
      [4.3, 0, -16.8],
      [-11.0, 0, 3.2],
      [-11.0, 0, -4.0],
      [-24.6, 0, -8.2],
      [-22.4, 0, -8.2],
      [-2.25, 0, -19.1],
      [2.25, 0, -19.1],
      [18.5, 0, 6.5],
      [18.5, 0, 11.5],
      [7.3, 0, 11.8],
      [9.1, 0, 11.8],
    ];

    // 6. Conos de seguridad vial
    const conePositions: [number, number, number][] = [
      [-4.0, 0.25, -2.35],
      [4.0, 0.25, -2.35],
      [-4.0, 0.25, 2.35],
      [4.0, 0.25, 2.35],
      [6.4, 0.25, 18.0],
      [10.6, 0.25, 18.0],
      [11.2, 0.25, 5.4],
      [16.4, 0.25, 5.4],
    ];

    // 7. Cerchas metálicas superiores y columnas de nave (66 x 56 m)
    const tr: TransformSpec[] = [];
    const lm: [number, number, number][] = [];
    for (const zRow of [-21, -12, -3, 6, 15, 24]) {
      tr.push({ pos: [-32.4, 4.3, zRow], scale: [0.4, 8.6, 0.4] });
      tr.push({ pos: [32.4, 4.3, zRow], scale: [0.4, 8.6, 0.4] });
      tr.push({ pos: [0, 8.5, zRow], scale: [65.2, 0.36, 0.3] });
      for (const lx of [-21, -10, 0, 10, 21]) {
        lm.push([lx, 8.15, zRow]);
      }
    }

    // 8. Líneas viales pintadas en el piso (amarillas de pasillo + blancas de cebra)
    const yStripes: TransformSpec[] = [
      { pos: [-3.8, 0.014, 2.5], scale: [0.16, 1, 42] },
      { pos: [3.8, 0.014, 2.5], scale: [0.16, 1, 42] },
      { pos: [-7.0, 0.014, -8.2], scale: [30.0, 1, 0.14] },
      { pos: [-7.0, 0.014, -5.4], scale: [30.0, 1, 0.14] },
      { pos: [7.45, 0.014, 3.6], scale: [0.12, 1, 16.0] },
      { pos: [8.95, 0.014, 3.6], scale: [0.12, 1, 16.0] },
    ];
    const wStripes: TransformSpec[] = [];
    for (const cx of [-3.0, -2.1, -1.2, -0.3, 0.6, 1.5, 2.4, 3.2]) {
      wStripes.push({ pos: [cx, 0.016, 7.2], scale: [0.44, 1, 1.6] });
    }
    for (const cz of [-2.4, -0.6, 1.2, 3.0, 4.8, 6.6, 8.4, 10.2]) {
      wStripes.push({ pos: [8.2, 0.016, cz], scale: [1.1, 1, 0.42] });
    }

    return {
      uprights: up,
      beams: bm,
      crates: cr,
      bollards: bolPositions,
      cones: conePositions,
      trusses: tr,
      lamps: lm,
      yellowStripes: yStripes,
      whiteStripes: wStripes,
      decorativeRackColliders: decColliders,
    };
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const colorObj = new THREE.Color();

    const applyPool = (mesh: THREE.InstancedMesh | null, list: TransformSpec[], useColor = false) => {
      if (!mesh) return;
      list.forEach((item, idx) => {
        dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
        dummy.rotation.set(0, item.rotY ?? 0, 0);
        const s = item.scale ?? [1, 1, 1];
        dummy.scale.set(s[0], s[1], s[2]);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        if (useColor && item.color) {
          mesh.setColorAt(idx, colorObj.set(item.color));
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (useColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    applyPool(uprightRef.current, uprights);
    applyPool(beamRef.current, beams);
    applyPool(crateRef.current, crates, true);
    applyPool(trussRef.current, trusses);

    if (bollardPostRef.current && bollardCapRef.current) {
      bollards.forEach(([x, y, z], idx) => {
        dummy.position.set(x, y + 0.52, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bollardPostRef.current!.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(x, y + 0.9, z);
        dummy.updateMatrix();
        bollardCapRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      bollardPostRef.current.instanceMatrix.needsUpdate = true;
      bollardCapRef.current.instanceMatrix.needsUpdate = true;
    }

    if (coneRef.current) {
      cones.forEach(([x, y, z], idx) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        coneRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      coneRef.current.instanceMatrix.needsUpdate = true;
    }

    if (lampBodyRef.current && lampLensRef.current) {
      lamps.forEach(([x, y, z], idx) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampBodyRef.current!.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(x, y - 0.13, z);
        dummy.updateMatrix();
        lampLensRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      lampBodyRef.current.instanceMatrix.needsUpdate = true;
      lampLensRef.current.instanceMatrix.needsUpdate = true;
    }

    if (stripeYellowRef.current) {
      yellowStripes.forEach((item, idx) => {
        dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        const s = item.scale ?? [1, 1, 1];
        dummy.scale.set(s[0], s[2], 1);
        dummy.updateMatrix();
        stripeYellowRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      stripeYellowRef.current.instanceMatrix.needsUpdate = true;
    }

    if (stripeWhiteRef.current) {
      whiteStripes.forEach((item, idx) => {
        dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        const s = item.scale ?? [1, 1, 1];
        dummy.scale.set(s[0], s[2], 1);
        dummy.updateMatrix();
        stripeWhiteRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      stripeWhiteRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [uprights, beams, crates, bollards, cones, trusses, lamps, yellowStripes, whiteStripes]);

  return (
    <group>
      {/* Pool 1: Columnas azules de rack */}
      <instancedMesh ref={uprightRef} args={[undefined, undefined, uprights.length]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1D4ED8" metalness={0.58} roughness={0.36} />
      </instancedMesh>

      {/* Pool 2: Vigas naranjas horizontales */}
      <instancedMesh ref={beamRef} args={[undefined, undefined, beams.length]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#EA580C" roughness={0.38} metalness={0.25} />
      </instancedMesh>

      {/* Pool 3: Cajas estibadas PBR */}
      <instancedMesh
        ref={crateRef}
        args={[undefined, undefined, crates.length]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={textures.crateCardboard.map}
          normalMap={textures.crateCardboard.normalMap}
          roughnessMap={textures.crateCardboard.roughnessMap}
          roughness={0.78}
        />
      </instancedMesh>

      {/* Pool 4: Bolardos amarillos de acero */}
      <instancedMesh ref={bollardPostRef} args={[undefined, undefined, bollards.length]} castShadow>
        <cylinderGeometry args={[0.11, 0.11, 1.04, 12]} />
        <meshStandardMaterial color="#F59E0B" roughness={0.34} metalness={0.35} />
      </instancedMesh>
      <instancedMesh ref={bollardCapRef} args={[undefined, undefined, bollards.length]}>
        <cylinderGeometry args={[0.116, 0.116, 0.12, 12]} />
        <meshStandardMaterial color="#0F172A" roughness={0.5} />
      </instancedMesh>

      {/* Pool 5: Conos viales */}
      <instancedMesh ref={coneRef} args={[undefined, undefined, cones.length]} castShadow>
        <coneGeometry args={[0.18, 0.5, 10]} />
        <meshStandardMaterial color="#F97316" roughness={0.42} />
      </instancedMesh>

      {/* Pool 6: Cerchas superiores de acero */}
      <instancedMesh ref={trussRef} args={[undefined, undefined, trusses.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1E293B" metalness={0.62} roughness={0.45} />
      </instancedMesh>

      {/* Pool 7: Luminarias High-Bay LED */}
      <instancedMesh ref={lampBodyRef} args={[undefined, undefined, lamps.length]}>
        <cylinderGeometry args={[0.42, 0.56, 0.22, 12]} />
        <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
      </instancedMesh>
      <instancedMesh ref={lampLensRef} args={[undefined, undefined, lamps.length]}>
        <cylinderGeometry args={[0.48, 0.48, 0.04, 12]} />
        <meshBasicMaterial color="#E0F2FE" />
      </instancedMesh>

      {/* Pool 8: Demarcación vial horizontal */}
      <instancedMesh ref={stripeYellowRef} args={[undefined, undefined, yellowStripes.length]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#F59E0B" />
      </instancedMesh>
      <instancedMesh ref={stripeWhiteRef} args={[undefined, undefined, whiteStripes.length]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#E2E8F0" transparent opacity={0.85} />
      </instancedMesh>

      {/* Colisionadores físicos de racks decorativos y bolardos */}
      {decorativeRackColliders.map((rc, idx) => (
        <RigidBody
          key={`dec-rack-col-${idx}`}
          type="fixed"
          name="obstacle-rack"
          position={rc.pos}
          colliders={false}
        >
          <CuboidCollider args={rc.half} />
        </RigidBody>
      ))}
      {bollards.map((pos, idx) => (
        <RigidBody
          key={`bol-col-${idx}`}
          type="fixed"
          name="obstacle-bollard"
          position={[pos[0], 0.52, pos[2]]}
          colliders={false}
        >
          <CuboidCollider args={[0.15, 0.52, 0.15]} />
        </RigidBody>
      ))}
    </group>
  );
}

/**
 * Zona 1 y 2: Racks Selectivos de 3 Niveles (B1/B2/B3 y A1/A3) + Rack Drive-In Profundo.
 */
function InteractiveRackZones() {
  const textures = useMemo(() => getIndustrialTextures(), []);
  const nearbyBayId = usePlatformStore((s) => s.telemetry.nearbyBayId);
  const nearbyBayAligned = usePlatformStore((s) => s.telemetry.nearbyBayAligned);

  const selectiveBays = STORAGE_BAYS.filter(
    (b) => b.zoneType === 'selective-rack' || b.zoneType === 'drive-in' || b.zoneType === 'floor'
  );

  return (
    <group>
      {/* Colisionadores traseros/laterales del Rack Selectivo B (-6.8, -12.8) */}
      <RigidBody type="fixed" name="obstacle-rack" position={[-6.8, 0, -12.8]} colliders={false}>
        <CuboidCollider args={[0.14, 2.3, 3.9]} position={[-1.02, 2.3, 0]} />
        <CuboidCollider args={[0.98, 2.3, 0.12]} position={[0, 2.3, -3.92]} />
        <CuboidCollider args={[0.98, 2.3, 0.12]} position={[0, 2.3, 3.92]} />
        {/* Parrillas metálicas en Nivel 2 (1.35m) y Nivel 3 (2.75m) */}
        <mesh position={[0, 1.33, 0]} receiveShadow>
          <boxGeometry args={[1.86, 0.05, 7.6]} />
          <meshStandardMaterial
            map={textures.brushedMetal.map}
            normalMap={textures.brushedMetal.normalMap}
            roughnessMap={textures.brushedMetal.roughnessMap}
            metalness={0.65}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, 2.73, 0]} receiveShadow>
          <boxGeometry args={[1.86, 0.05, 7.6]} />
          <meshStandardMaterial
            map={textures.brushedMetal.map}
            normalMap={textures.brushedMetal.normalMap}
            roughnessMap={textures.brushedMetal.roughnessMap}
            metalness={0.65}
            roughness={0.4}
          />
        </mesh>
      </RigidBody>

      {/* Colisionadores traseros/laterales del Rack Ancho A (-12.5, -0.4) */}
      <RigidBody type="fixed" name="obstacle-rack" position={[-12.5, 0, -0.4]} colliders={false}>
        <CuboidCollider args={[0.14, 2.3, 3.35]} position={[-1.02, 2.3, 0]} />
        <CuboidCollider args={[0.98, 2.3, 0.12]} position={[0, 2.3, -3.35]} />
        <CuboidCollider args={[0.98, 2.3, 0.12]} position={[0, 2.3, 3.35]} />
        <mesh position={[0, 2.73, -1.6]} receiveShadow>
          <boxGeometry args={[1.86, 0.05, 3.1]} />
          <meshStandardMaterial
            map={textures.brushedMetal.map}
            normalMap={textures.brushedMetal.normalMap}
            roughnessMap={textures.brushedMetal.roughnessMap}
            metalness={0.65}
            roughness={0.4}
          />
        </mesh>
      </RigidBody>

      {/* Zona 2: Túnel Rack Drive-In Profundo (x = -23.5, z ∈ [-15.6, -8.5]) */}
      <RigidBody type="fixed" name="obstacle-rack" position={[-23.5, 0, -12.0]} colliders={false}>
        {/* Paredes de bastidores que confinan el carril Drive-In (ancho libre interior = 1.98 m) */}
        <CuboidCollider args={[0.09, 2.35, 3.5]} position={[-1.08, 2.35, 0]} />
        <CuboidCollider args={[0.09, 2.35, 3.5]} position={[1.08, 2.35, 0]} />
        {/* Tope de fondo del túnel Drive-In */}
        <CuboidCollider args={[3.3, 2.35, 0.15]} position={[0, 2.35, -3.55]} />
        {/* Bastidores exteriores de carriles adyacentes */}
        <CuboidCollider args={[1.05, 2.35, 3.5]} position={[-2.2, 2.35, 0]} />
        <CuboidCollider args={[1.05, 2.35, 3.5]} position={[2.2, 2.35, 0]} />

        {/* Rieles guía de piso amarillos y ménsulas de carga Drive-In a y = 1.35 m */}
        {[-0.96, 0.96].map((rx, idx) => (
          <group key={idx}>
            <mesh position={[rx, 0.06, 0]}>
              <boxGeometry args={[0.08, 0.12, 6.9]} />
              <meshStandardMaterial color="#F59E0B" metalness={0.4} roughness={0.4} />
            </mesh>
            <mesh position={[rx * 0.88, 1.34, 0]}>
              <boxGeometry args={[0.22, 0.06, 6.9]} />
              <meshStandardMaterial
                map={textures.brushedMetal.map}
                normalMap={textures.brushedMetal.normalMap}
                roughnessMap={textures.brushedMetal.roughnessMap}
                metalness={0.75}
                roughness={0.3}
              />
            </mesh>
          </group>
        ))}

        <Text position={[0, 4.9, 3.55]} fontSize={0.34} color="#60A5FA" anchorX="center">
          RACK DRIVE-IN PROFUNDO · [SHIFT] PRECISIÓN
        </Text>
      </RigidBody>

      {/* Indicadores visuales de bahías interactivas */}
      {selectiveBays.map((bay) => {
        const isTargeted = nearbyBayId === bay.id;
        const color = isTargeted && nearbyBayAligned ? '#10B981' : '#F59E0B';
        const isWide = bay.id === 'BAY-A1';
        return (
          <group key={bay.id} position={[bay.position[0], bay.position[1] + 0.03, bay.position[2]]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1.65, isWide ? 2.35 : 1.65]} />
              <meshBasicMaterial color={color} transparent opacity={isTargeted ? 0.4 : 0.18} />
            </mesh>
            <Text
              position={[bay.zoneType === 'drive-in' ? 0 : 1.1, 0.42, bay.zoneType === 'drive-in' ? 0.85 : 0]}
              rotation={[0, bay.zoneType === 'drive-in' ? 0 : Math.PI / 2, 0]}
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
  );
}

/**
 * Zona 3: Andén Norte de Carga + Caja de Semirremolque Transitable (x = 0, z ∈ [-27.2, -19.5]),
 * Plancha Metálica Diamantada articulada (μ = 0.45), Cuñas de Rueda (Chocks) y Semáforo de Andén.
 */
function LoadingDockAndSemiTrailer() {
  const textures = useMemo(() => getIndustrialTextures(), []);
  const dockChocksPlaced = usePlatformStore((s) => s.dockChocksPlaced);
  const dockPlateDeployed = usePlatformStore((s) => s.dockPlateDeployed);
  const nearDockZone = usePlatformStore((s) => s.telemetry.nearDockZone);
  const nearbyBayId = usePlatformStore((s) => s.telemetry.nearbyBayId);
  const nearbyBayAligned = usePlatformStore((s) => s.telemetry.nearbyBayAligned);

  const dockPlatePivotRef = useRef<THREE.Group>(null);
  const dockSecured = Boolean(dockChocksPlaced && dockPlateDeployed);

  useFrame((_, rawDelta) => {
    if (!dockPlatePivotRef.current) return;
    const delta = Math.min(rawDelta, 0.05);
    const targetRotX = dockPlateDeployed ? 0.0 : 0.62;
    dockPlatePivotRef.current.rotation.x = THREE.MathUtils.damp(
      dockPlatePivotRef.current.rotation.x,
      targetRotX,
      8.5,
      delta
    );
  });

  const trailerBayColor =
    nearbyBayId === 'TRAILER-01' && nearbyBayAligned ? '#10B981' : '#2DD4BF';

  return (
    <group>
      {/* Marco del Portal de Andén en z = -19.5 */}
      {[-1.95, 1.95].map((bx, idx) => (
        <group key={idx}>
          {/* Topes de caucho negro de andén */}
          <mesh position={[bx, 0.45, -19.42]}>
            <boxGeometry args={[0.32, 0.75, 0.22]} />
            <meshStandardMaterial color="#0F172A" roughness={0.92} />
          </mesh>
          {/* Franjas verticales de seguridad en jambas del portal */}
          <mesh position={[bx * 1.06, 1.8, -19.45]}>
            <boxGeometry args={[0.22, 3.6, 0.14]} />
            <meshStandardMaterial
              map={textures.hazardYellow.map}
              normalMap={textures.hazardYellow.normalMap}
              roughnessMap={textures.hazardYellow.roughnessMap}
            />
          </mesh>
        </group>
      ))}

      {/* Semáforo Industrial de Estado del Andén (Rojo = No asegurado / Verde = Asegurado) */}
      <group position={[2.55, 2.55, -19.32]}>
        <mesh>
          <boxGeometry args={[0.34, 0.68, 0.16]} />
          <meshStandardMaterial color="#0F172A" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.15, 0.09]}>
          <circleGeometry args={[0.1, 16]} />
          <meshBasicMaterial color={dockSecured ? '#3F1D1D' : '#EF4444'} />
        </mesh>
        <mesh position={[0, -0.15, 0.09]}>
          <circleGeometry args={[0.1, 16]} />
          <meshBasicMaterial color={dockSecured ? '#10B981' : '#064E3B'} />
        </mesh>
      </group>

      <Text
        position={[0, 4.15, -19.35]}
        fontSize={0.38}
        color={dockSecured ? '#34D399' : '#F87171'}
        anchorX="center"
      >
        {dockSecured
          ? 'ANDÉN #02 ASEGURADO · CUÑAS Y PLANCHA ACTIVAS'
          : 'ANDÉN #02 BLOQUEADO · ASEGURE CUÑAS Y PLANCHA [F]'}
      </Text>

      {nearDockZone && (
        <Text
          position={[0, 1.35, -18.2]}
          fontSize={0.28}
          color={dockSecured ? '#6EE7B7' : '#FDE047'}
          anchorX="center"
        >
          {dockSecured
            ? '[✓] Cuñas Colocadas y Plancha Desplegada ([F] para retirar)'
            : '[F] Colocar Cuñas de Rueda y Desplegar Plancha Metálica'}
        </Text>
      )}

      {/* Plancha Metálica Diamantada Articulada (μ = 0.45) */}
      <group ref={dockPlatePivotRef} position={[0, 0.025, -18.65]}>
        <mesh position={[0, 0.015, -0.75]} receiveShadow castShadow>
          <boxGeometry args={[2.35, 0.04, 1.75]} />
          <meshStandardMaterial
            map={textures.steelDockplate.map}
            normalMap={textures.steelDockplate.normalMap}
            roughnessMap={textures.steelDockplate.roughnessMap}
            metalness={0.78}
            roughness={0.38}
          />
        </mesh>
      </group>

      {/* Caja de Semirremolque 53 ft Transitable (x ∈ [-1.72, 1.72], z ∈ [-27.2, -19.5]) */}
      <group position={[0, 0, -23.35]}>
        {/* Piso interior estriado del tráiler */}
        <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[3.36, 7.7]} />
          <meshStandardMaterial
            map={textures.brushedMetal.map}
            normalMap={textures.brushedMetal.normalMap}
            roughnessMap={textures.brushedMetal.roughnessMap}
            color="#475569"
            metalness={0.55}
            roughness={0.52}
          />
        </mesh>

        {/* Paredes laterales y frontal del tráiler con colisionadores físicos */}
        <RigidBody type="fixed" name="obstacle-wall" position={[-1.74, 1.8, 0]} colliders={false}>
          <CuboidCollider args={[0.08, 1.8, 3.85]} />
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.14, 3.6, 7.7]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.35} roughness={0.55} />
          </mesh>
        </RigidBody>
        <RigidBody type="fixed" name="obstacle-wall" position={[1.74, 1.8, 0]} colliders={false}>
          <CuboidCollider args={[0.08, 1.8, 3.85]} />
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.14, 3.6, 7.7]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.35} roughness={0.55} />
          </mesh>
        </RigidBody>
        <RigidBody type="fixed" name="obstacle-wall" position={[0, 1.8, -3.88]} colliders={false}>
          <CuboidCollider args={[1.8, 1.8, 0.1]} />
          <mesh castShadow receiveShadow>
            <boxGeometry args={[3.6, 3.6, 0.18]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.4} roughness={0.5} />
          </mesh>
        </RigidBody>

        {/* Techo del tráiler + tira LED interior para visibilidad en cabina */}
        <mesh position={[0, 3.62, 0]}>
          <boxGeometry args={[3.62, 0.08, 7.75]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.6} />
        </mesh>
        <mesh position={[0, 3.54, 0]}>
          <boxGeometry args={[0.22, 0.04, 6.4]} />
          <meshBasicMaterial color="#E0F2FE" />
        </mesh>

        {/* Ejes traseros exteriores del tráiler + Cuñas Amarillas visibles cuando dockChocksPlaced = true */}
        {[-1.88, 1.88].map((wx, idx) => (
          <group key={idx} position={[wx, 0.42, 2.35]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.42, 0.42, 0.28, 16]} />
              <meshStandardMaterial color="#0F172A" roughness={0.88} />
            </mesh>
            {dockChocksPlaced && (
              <group position={[0, -0.3, 0.42]}>
                <mesh castShadow>
                  <boxGeometry args={[0.3, 0.22, 0.28]} />
                  <meshStandardMaterial
                    color="#FACC15"
                    emissive="#CA8A04"
                    emissiveIntensity={0.45}
                    roughness={0.35}
                  />
                </mesh>
              </group>
            )}
          </group>
        ))}

        {/* Cuñas indicadoras visibles junto a la boca interior del andén para confirmación directa */}
        {dockChocksPlaced &&
          [-1.5, 1.5].map((cx, idx) => (
            <mesh key={`dock-chock-vis-${idx}`} position={[cx, 0.12, 3.65]} castShadow>
              <boxGeometry args={[0.28, 0.22, 0.34]} />
              <meshStandardMaterial color="#FACC15" emissive="#CA8A04" emissiveIntensity={0.35} />
            </mesh>
          ))}
      </group>

      {/* Bahía objetivo TRAILER-01 en [0, 0.02, -23.8] */}
      <group position={[0, 0.04, -23.8]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.8, 1.8]} />
          <meshBasicMaterial color={trailerBayColor} transparent opacity={0.32} />
        </mesh>
        <Text
          position={[0, 0.03, 1.15]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.26}
          color={trailerBayColor}
          anchorX="center"
        >
          TRÁILER 01 · EXPORTACIÓN
        </Text>
      </group>
    </group>
  );
}

/**
 * Zona 4: Rampa Industrial del 10% y Plataforma Elevada (x = 13.8, z ∈ [-14, 5], DOCK-01).
 */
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
        position={[RAMP_X, rampCenterY, rampCenterZ]}
        rotation={[RAMP_SLOPE_RAD, 0, 0]}
        colliders={false}
      >
        <CuboidCollider args={[2.4, slabHalfThickness, RAMP_HYPOT / 2]} friction={0.25} />
        <mesh receiveShadow castShadow>
          <boxGeometry args={[4.8, slabHalfThickness * 2, RAMP_HYPOT]} />
          <meshStandardMaterial color="#334155" roughness={0.76} metalness={0.18} />
        </mesh>
        {[-2.22, 2.22].map((x, idx) => (
          <mesh key={idx} position={[x, slabHalfThickness + 0.01, 0]}>
            <boxGeometry args={[0.2, 0.02, RAMP_HYPOT]} />
            <meshStandardMaterial
              map={textures.hazardYellow.map}
              normalMap={textures.hazardYellow.normalMap}
              roughnessMap={textures.hazardYellow.roughnessMap}
            />
          </mesh>
        ))}
      </RigidBody>

      {[RAMP_X - 2.5, RAMP_X + 2.5].map((xPos, idx) => (
        <RigidBody
          key={idx}
          type="fixed"
          name="obstacle-bollard"
          position={[xPos, 0.9, -4.5]}
          colliders={false}
        >
          <CuboidCollider args={[0.1, 0.9, 9.5]} />
          <mesh castShadow>
            <boxGeometry args={[0.12, 0.45, 19.0]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.4} metalness={0.3} />
          </mesh>
        </RigidBody>
      ))}

      <RigidBody type="fixed" position={[RAMP_X, 0.5, -9.5]} colliders={false}>
        <CuboidCollider args={[2.55, 0.5, 4.5]} friction={0.25} />
        <mesh receiveShadow castShadow>
          <boxGeometry args={[5.1, 1.0, 9.0]} />
          <meshStandardMaterial color="#1E293B" roughness={0.82} />
        </mesh>
      </RigidBody>

      <RigidBody
        type="fixed"
        name="obstacle-wall"
        position={[RAMP_X, 1.45, -14.05]}
        colliders={false}
      >
        <CuboidCollider args={[2.6, 0.5, 0.15]} />
        <mesh castShadow>
          <boxGeometry args={[5.2, 0.9, 0.24]} />
          <meshStandardMaterial
            map={textures.hazardYellow.map}
            normalMap={textures.hazardYellow.normalMap}
            roughnessMap={textures.hazardYellow.roughnessMap}
          />
        </mesh>
      </RigidBody>

      <group position={[RAMP_X, 1.018, -10.5]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.4, 2.4]} />
          <meshBasicMaterial color={dockHighlight} transparent opacity={0.3} />
        </mesh>
        <Text
          position={[0, 0.04, 1.55]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.32}
          color="#E2E8F0"
        >
          MUELLE 01 (RAMPA 10%)
        </Text>
      </group>

      <Text
        position={[RAMP_X, 0.03, 6.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.36}
        color="#F59E0B"
      >
        RAMPA 10% · CARGA CUESTA ARRIBA
      </Text>
    </group>
  );
}

/**
 * Zona 6: Cámara Fría con Escarcha -18 °C (x ∈ [19.0, 30.5], z ∈ [2.0, 16.0], μ = 0.16).
 * Piso PBR con escarcha, muros térmicos aislados, cortina de tiras PVC animadas al paso y COLD-01.
 */
function ColdStorageChamber() {
  const textures = useMemo(() => getIndustrialTextures(), []);
  const nearbyBayId = usePlatformStore((s) => s.telemetry.nearbyBayId);
  const nearbyBayAligned = usePlatformStore((s) => s.telemetry.nearbyBayAligned);
  const stripsRef = useRef<(THREE.Mesh | null)[]>([]);

  const stripZOffsets = useMemo(
    () => [-1.65, -1.18, -0.71, -0.24, 0.24, 0.71, 1.18, 1.65],
    []
  );

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const fx = liveWorldState.forkliftPos.x;
    const fz = liveWorldState.forkliftPos.z;
    for (let i = 0; i < stripZOffsets.length; i++) {
      const strip = stripsRef.current[i];
      if (!strip) continue;
      const sz = 9.0 + stripZOffsets[i];
      const dx = fx - 19.0;
      const dz = Math.abs(fz - sz);
      const nearDoor = Math.abs(dx) < 2.2 && dz < 0.95;
      const targetAngle = nearDoor ? (dx >= 0 ? -0.72 : 0.72) : 0;
      strip.rotation.z = THREE.MathUtils.damp(strip.rotation.z, targetAngle, 9, delta);
    }
  });

  const coldBayColor = nearbyBayId === 'COLD-01' && nearbyBayAligned ? '#10B981' : '#38BDF8';

  return (
    <group>
      {/* Piso de Escarcha PBR (x ∈ [19.0, 30.5], z ∈ [2.0, 16.0], centro [24.75, 0.018, 9.0]) */}
      <mesh position={[24.75, 0.018, 9.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[11.5, 14.0]} />
        <meshStandardMaterial
          map={textures.coldStorageFrost.map}
          normalMap={textures.coldStorageFrost.normalMap}
          roughnessMap={textures.coldStorageFrost.roughnessMap}
          color="#DBEAFE"
          roughness={0.22}
          metalness={0.18}
        />
      </mesh>

      {/* Muros isotérmicos Norte, Sur, Este y Oeste (con vano de acceso en z ∈ [7.0, 11.0]) */}
      <RigidBody type="fixed" name="obstacle-wall" position={[24.75, 2.2, 2.0]} colliders={false}>
        <CuboidCollider args={[5.8, 2.2, 0.16]} />
        <mesh castShadow receiveShadow>
          <boxGeometry args={[11.6, 4.4, 0.32]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.45} metalness={0.2} />
        </mesh>
      </RigidBody>
      <RigidBody type="fixed" name="obstacle-wall" position={[24.75, 2.2, 16.0]} colliders={false}>
        <CuboidCollider args={[5.8, 2.2, 0.16]} />
        <mesh castShadow receiveShadow>
          <boxGeometry args={[11.6, 4.4, 0.32]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.45} metalness={0.2} />
        </mesh>
      </RigidBody>
      <RigidBody type="fixed" name="obstacle-wall" position={[30.5, 2.2, 9.0]} colliders={false}>
        <CuboidCollider args={[0.16, 2.2, 7.0]} />
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.32, 4.4, 14.0]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.45} metalness={0.2} />
        </mesh>
      </RigidBody>
      {/* Muro Oeste dividido dejando puerta de 4.0 m (z ∈ [7.0, 11.0]) */}
      <RigidBody type="fixed" name="obstacle-wall" position={[19.0, 2.2, 4.5]} colliders={false}>
        <CuboidCollider args={[0.16, 2.2, 2.5]} />
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.32, 4.4, 5.0]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.42} metalness={0.22} />
        </mesh>
      </RigidBody>
      <RigidBody type="fixed" name="obstacle-wall" position={[19.0, 2.2, 13.5]} colliders={false}>
        <CuboidCollider args={[0.16, 2.2, 2.5]} />
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.32, 4.4, 5.0]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.42} metalness={0.22} />
        </mesh>
      </RigidBody>
      {/* Dintel superior de la Cámara Fría */}
      <mesh position={[19.0, 3.9, 9.0]}>
        <boxGeometry args={[0.34, 1.0, 4.0]} />
        <meshStandardMaterial color="#0284C7" roughness={0.35} />
      </mesh>
      {/* Techo térmico de Cámara Fría + luz fría interior */}
      <mesh position={[24.75, 4.42, 9.0]}>
        <boxGeometry args={[11.8, 0.14, 14.2]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.5} />
      </mesh>

      {/* Cortina de tiras PVC translúcidas articuladas desde el dintel (y = 3.4 m) */}
      {stripZOffsets.map((zOff, idx) => (
        <group key={idx} position={[19.0, 3.4, 9.0 + zOff]}>
          <mesh
            ref={(el) => {
              stripsRef.current[idx] = el;
            }}
            position={[0, -1.65, 0]}
          >
            <boxGeometry args={[0.025, 3.3, 0.42]} />
            <meshPhysicalMaterial
              color="#7DD3FC"
              transparent
              opacity={0.34}
              roughness={0.12}
              metalness={0.05}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}

      <Text
        position={[18.8, 3.92, 9.0]}
        rotation={[0, -Math.PI / 2, 0]}
        fontSize={0.32}
        color="#E0F2FE"
        anchorX="center"
      >
        -18 °C CÁMARA FRÍA · ESCARCHA (μ = 0.16)
      </Text>

      {/* Bahía COLD-01 en [25.5, 0, 9.0] */}
      <group position={[25.5, 0.035, 9.0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.0, 2.0]} />
          <meshBasicMaterial color={coldBayColor} transparent opacity={0.32} />
        </mesh>
        <Text
          position={[0, 0.03, 1.3]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.28}
          color={coldBayColor}
          anchorX="center"
        >
          FRÍO 01 (-18 °C)
        </Text>
      </group>
    </group>
  );
}

/**
 * Zona 7: Pórtico Aéreo 2.60 m (z = -4.2) + Zona Restringida Hidrante + Zona Verde Estacionamiento.
 */
function SafetyZonesAndGantry() {
  const textures = useMemo(() => getIndustrialTextures(), []);
  const nearOverheadHazard = usePlatformStore((s) => s.telemetry.nearOverheadHazard);

  return (
    <group>
      {/* Pórtico Aéreo 2.60 m en z = -4.2 */}
      <group position={[0, 0, OVERHEAD_GANTRY_Z]}>
        {[-4.35, 4.35].map((x, idx) => (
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

        <mesh position={[0, 2.8, 0]} castShadow>
          <boxGeometry args={[9.0, 0.4, 0.36]} />
          <meshStandardMaterial
            map={textures.hazardYellow.map}
            normalMap={textures.hazardYellow.normalMap}
            roughnessMap={textures.hazardYellow.roughnessMap}
            emissive={nearOverheadHazard ? '#EF4444' : '#000000'}
            emissiveIntensity={nearOverheadHazard ? 0.6 : 0}
          />
        </mesh>
        <Text
          position={[0, 2.8, 0.2]}
          fontSize={0.27}
          color={nearOverheadHazard ? '#FCA5A5' : '#FFFFFF'}
          anchorX="center"
        >
          ALTURA MÁX. 2.60 m · ¡CUIDADO ARRIBA!
        </Text>
        <Text
          position={[0, 2.8, -0.2]}
          rotation={[0, Math.PI, 0]}
          fontSize={0.27}
          color={nearOverheadHazard ? '#FCA5A5' : '#FFFFFF'}
          anchorX="center"
        >
          ALTURA MÁX. 2.60 m · ¡CUIDADO ARRIBA!
        </Text>
      </group>

      {/* Zona Húmeda (x ∈ [-4.2, 4.2], z ∈ [-2.5, 2.5], μ = 0.28) */}
      <group position={[0, 0.017, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[8.4, 5.0]} />
          <meshStandardMaterial
            color="#0EA5E9"
            normalMap={textures.concreteFloor.normalMap}
            transparent
            opacity={0.4}
            roughness={0.04}
            metalness={0.58}
          />
        </mesh>
        <Text
          position={[0, 0.02, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.34}
          color="#BAE6FD"
        >
          ZONA HÚMEDA (μ = 0.28) · MÁX 4.5 km/h
        </Text>
      </group>

      {/* Cruces de Pasillos con Claxon [H] */}
      <group position={[0, 0.014, 4.7]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[7.4, 2.5]} />
          <meshBasicMaterial color="#F59E0B" transparent opacity={0.14} />
        </mesh>
        <Text position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.32} color="#FBBF24">
          CRUCE SUR · CLAXON [H]
        </Text>
      </group>

      <group position={[0, 0.014, -6.8]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[7.4, 2.6]} />
          <meshBasicMaterial color="#F59E0B" transparent opacity={0.16} />
        </mesh>
        <Text position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.3} color="#FBBF24">
          CRUCE TRÁFICO IA · ESPEJOS · CLAXON [H]
        </Text>
      </group>

      {/* Zona Restringida: Salida de Emergencia e Hidrante ([8.5, 0, 20.0]) */}
      <group position={[8.5, 0, 20.0]}>
        <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.0, 4.0]} />
          <meshStandardMaterial
            map={textures.hazardRedWhite.map}
            normalMap={textures.hazardRedWhite.normalMap}
            roughnessMap={textures.hazardRedWhite.roughnessMap}
            transparent
            opacity={0.74}
            roughness={0.68}
          />
        </mesh>
        <Text
          position={[0, 0.03, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.28}
          color="#FEE2E2"
          anchorX="center"
        >
          ÁREA RESTRINGIDA · HIDRANTE
        </Text>
        <mesh position={[0, 1.4, 7.6]} castShadow>
          <boxGeometry args={[0.8, 1.1, 0.3]} />
          <meshStandardMaterial color="#DC2626" roughness={0.35} />
        </mesh>
      </group>

      {/* Zona Verde de Estacionamiento ([0, 0, 22.8]) */}
      <group position={[0, 0.017, 22.8]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[5.0, 4.6]} />
          <meshBasicMaterial color="#10B981" transparent opacity={0.24} />
        </mesh>
        <Text position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.34} color="#6EE7B7">
          ZONA VERDE · ESTACIONAMIENTO [K]
        </Text>
      </group>
    </group>
  );
}

/**
 * Tarimas en el mundo (soporta cargas anchas 2.15 m, cargas altas 1.62 m y PBR woodPallet/crateCardboard).
 */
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

          const crateW = p.crateWidthM ?? 1.04;
          const crateH = p.crateHeightM ?? 0.88;
          const baseW = Math.max(1.18, crateW + 0.06);

          return (
            <group key={p.id} position={p.position} rotation={[0, p.rotationY, 0]}>
              <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
                <boxGeometry args={[baseW, 0.12, 1.08]} />
                <meshStandardMaterial
                  map={textures.woodPallet.map}
                  normalMap={textures.woodPallet.normalMap}
                  roughnessMap={textures.woodPallet.roughnessMap}
                  roughness={0.85}
                />
              </mesh>
              <mesh position={[p.lateralComOffsetM ?? 0, 0.12 + crateH / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[crateW, crateH, 0.96]} />
                <meshStandardMaterial
                  map={textures.crateCardboard.map}
                  normalMap={textures.crateCardboard.normalMap}
                  roughnessMap={textures.crateCardboard.roughnessMap}
                  color={p.color}
                  roughness={0.6}
                />
              </mesh>
              {p.isWideLoad &&
                [-crateW / 2 + 0.08, crateW / 2 - 0.08].map((wx, idx) => (
                  <mesh key={idx} position={[wx, 0.12 + crateH / 2, 0.485]}>
                    <planeGeometry args={[0.14, crateH * 0.9]} />
                    <meshBasicMaterial map={textures.hazardYellow.map} />
                  </mesh>
                ))}
              <Text
                position={[0, 0.28 + crateH, 0]}
                fontSize={0.22}
                color={p.isOverloadTrap ? '#FCA5A5' : '#F8FAFC'}
                anchorX="center"
              >
                {`${p.code} · ${p.weightKg} kg${p.isWideLoad ? ' [ANCHA]' : ''}${p.isTallLoad ? ' [ALTA]' : ''}`}
              </Text>
              {(isTarget || p.isOverloadTrap) && (
                <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[baseW * 0.56, baseW * 0.65, 24]} />
                  <meshBasicMaterial color={ringColor} transparent opacity={0.8} />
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
      <fog attach="fog" args={['#09101E', 46, 110]} />

      {cameraMode === 'orbit' && (
        <OrbitControls makeDefault maxPolarAngle={Math.PI / 2.08} minDistance={3} maxDistance={62} />
      )}

      <Physics gravity={[0, -9.81, 0]}>
        {/* Piso de Concreto Industrial PBR 66 x 56 m (x ∈ [-33, 33], z ∈ [-28, 28]) */}
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[33, 0.5, 28]} position={[0, -0.5, 0]} friction={0.25} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[66, 56]} />
            <meshStandardMaterial
              map={textures.concreteFloor.map}
              normalMap={textures.concreteFloor.normalMap}
              roughnessMap={textures.concreteFloor.roughnessMap}
              roughness={0.84}
              metalness={0.08}
            />
          </mesh>
        </RigidBody>

        {/* Estructuras Instanciadas de Bajo Draw-Call */}
        <InstancedWarehouseStructures />

        {/* Zonas 1 y 2: Racks Selectivos 3 Niveles + Rack Drive-In Profundo */}
        <InteractiveRackZones />

        {/* Zona 3: Andén de Carga + Semirremolque Transitable + Cuñas + Plancha */}
        <LoadingDockAndSemiTrailer />

        {/* Zona 4: Rampa Industrial 10% + Plataforma Muelle 01 */}
        <IndustrialRampAndDock />

        {/* Zona 6: Cámara Fría -18 °C con Escarcha y Cortinas PVC */}
        <ColdStorageChamber />

        {/* Zonas 5 y 7: Zona Húmeda, Pórtico 2.60m, Hidrante Restringido y Zona Verde */}
        <SafetyZonesAndGantry />

        {/* Zona 8: Espejos Convexos, 2 Peatones Reactivos y Montacargas Autónomo IA */}
        <ConvexBlindCornerMirrors />
        <CrosswalkPedestrianEastWest />
        <WalkwayPedestrianNorthSouth />
        <AutonomousAiForklift />

        {/* Tarimas del Mundo */}
        <WorldPallets />

        {/* Muros Perimetrales de la Nave 66 x 56 m (con apertura de andén en z = -19.5, x ∈ [-2.05, 2.05]) */}
        {[
          // Muro Norte Izquierdo (z = -19.5, x ∈ [-33, -2.05])
          {
            pos: [-17.525, 4.3, -19.5] as [number, number, number],
            size: [15.475, 4.3, 0.35] as [number, number, number],
          },
          // Muro Norte Derecho (z = -19.5, x ∈ [2.05, 33])
          {
            pos: [17.525, 4.3, -19.5] as [number, number, number],
            size: [15.475, 4.3, 0.35] as [number, number, number],
          },
          // Dintel Superior sobre Portal del Tráiler (z = -19.5, y ∈ [3.65, 8.6])
          {
            pos: [0, 6.125, -19.5] as [number, number, number],
            size: [2.05, 2.475, 0.35] as [number, number, number],
          },
          // Muro Fondo Exterior Patio Norte (z = -28)
          {
            pos: [0, 4.3, -28] as [number, number, number],
            size: [33, 4.3, 0.4] as [number, number, number],
          },
          // Muro Sur (z = 28)
          {
            pos: [0, 4.3, 28] as [number, number, number],
            size: [33, 4.3, 0.4] as [number, number, number],
          },
          // Muro Oeste (x = -33)
          {
            pos: [-33, 4.3, 0] as [number, number, number],
            size: [0.4, 4.3, 28] as [number, number, number],
          },
          // Muro Este (x = 33)
          {
            pos: [33, 4.3, 0] as [number, number, number],
            size: [0.4, 4.3, 28] as [number, number, number],
          },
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

        {/* Cortina metálica decorativa de embarque auxiliar en muro norte */}
        <mesh position={[RAMP_X, 3.2, -19.1]}>
          <planeGeometry args={[4.6, 4.2]} />
          <meshStandardMaterial
            map={textures.dockDoor.map}
            normalMap={textures.dockDoor.normalMap}
            roughnessMap={textures.dockDoor.roughnessMap}
            roughness={0.5}
            metalness={0.4}
          />
        </mesh>

        {/* Montacargas 3D v5 Pro */}
        <ForkliftRig keysRef={keysRef} />
      </Physics>
    </>
  );
}
