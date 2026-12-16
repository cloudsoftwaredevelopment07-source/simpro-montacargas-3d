import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BallCollider, CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { StabilityEngine } from '../../core/stability/StabilityEngine';
import { OshaAuditor } from '../../core/osha/OshaAuditor';
import { soundEngine } from '../../core/audio/SoundEngine';
import { getIndustrialTextures } from '../../core/graphics/ProceduralTextures';
import { liveWorldState } from '../../core/sim/liveWorldState';
import { STORAGE_BAYS } from '../../data/missions';
import { usePlatformStore } from '../../store/usePlatformStore';
import type { ControlInputState } from '../../hooks/useKeyboardInput';

interface ForkliftRigProps {
  keysRef: MutableRefObject<ControlInputState>;
}

const START_POS: [number, number, number] = [0, 0.05, 11.5];
const RAMP_SLOPE_RAD = Math.atan2(1.0, 10.0);
const OVERHEAD_BEAM_Z = -3.6;
const OVERHEAD_CLEARANCE_M = 2.6;

export function ForkliftRig({ keysRef }: ForkliftRigProps) {
  const bodyRef = useRef<RapierRigidBody | null>(null);
  const visualGroupRef = useRef<THREE.Group>(null);
  const mastPivotRef = useRef<THREE.Group>(null);
  const innerMastRef = useRef<THREE.Group>(null);
  const carriageRef = useRef<THREE.Group>(null);
  const sideShiftRef = useRef<THREE.Group>(null);
  const steeringWheelRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Group>(null);
  const frontLeftWheelRef = useRef<THREE.Mesh>(null);
  const frontRightWheelRef = useRef<THREE.Mesh>(null);
  const rearLeftWheelSteerRef = useRef<THREE.Group>(null);
  const rearRightWheelSteerRef = useRef<THREE.Group>(null);
  const rearLeftWheelSpinRef = useRef<THREE.Mesh>(null);
  const rearRightWheelSpinRef = useRef<THREE.Mesh>(null);
  const cgSphereRef = useRef<THREE.Mesh>(null);

  const auditorRef = useRef(new OshaAuditor());
  const simStateRef = useRef({
    speedMs: 0,
    steerAngle: 0,
    forkHeightM: 0.18,
    mastTiltDeg: 3,
    sideShiftM: 0,
    lastHudSync: 0,
    wetZoneCrossedClean: false,
    rampClimbedClean: false,
    honkedAtIntersection: false,
  });

  const textures = useMemo(() => getIndustrialTextures(), []);
  const { camera } = useThree();
  const cameraTarget = useMemo(() => new THREE.Vector3(), []);
  const desiredCamPos = useMemo(() => new THREE.Vector3(), []);
  const tempQuat = useMemo(() => new THREE.Quaternion(), []);
  const tempForward = useMemo(() => new THREE.Vector3(), []);
  const tempRight = useMemo(() => new THREE.Vector3(), []);
  const tempPos = useMemo(() => new THREE.Vector3(), []);
  const tempForkWorld = useMemo(() => new THREE.Vector3(), []);
  const tempEuler = useMemo(() => new THREE.Euler(), []);

  const cameraMode = usePlatformStore((s) => s.cameraMode);
  const showStabilityOverlay = usePlatformStore((s) => s.showStabilityOverlay);
  const showLaserGuide = usePlatformStore((s) => s.showLaserGuide);
  const attachedPalletId = usePlatformStore((s) => s.telemetry.attachedPalletId);
  const pallets = usePlatformStore((s) => s.pallets);
  const stabilityStatus = usePlatformStore((s) => s.telemetry.stability.status);
  const seatbeltFastened = usePlatformStore((s) => s.telemetry.seatbeltFastened);
  const braking = usePlatformStore((s) => s.telemetry.braking);
  const reversing = usePlatformStore((s) => s.telemetry.reversing);
  const nearbyPalletCanEngage = usePlatformStore((s) => s.telemetry.nearbyPalletCanEngage);
  const nearbyBayAligned = usePlatformStore((s) => s.telemetry.nearbyBayAligned);
  const equipmentPowerType = usePlatformStore((s) => s.equipmentPowerType);
  const resetSignal = usePlatformStore((s) => s.resetSignal);

  const attachedPallet = useMemo(
    () => pallets.find((p) => p.id === attachedPalletId) ?? null,
    [pallets, attachedPalletId]
  );

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    body.setTranslation({ x: START_POS[0], y: START_POS[1], z: START_POS[2] }, true);
    body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    simStateRef.current = {
      speedMs: 0,
      steerAngle: 0,
      forkHeightM: 0.18,
      mastTiltDeg: 3,
      sideShiftM: 0,
      lastHudSync: 0,
      wetZoneCrossedClean: false,
      rampClimbedClean: false,
      honkedAtIntersection: false,
    };
    auditorRef.current.reset();
    liveWorldState.pendingCoupleToggle = false;
    liveWorldState.collisionShake = 0;
  }, [resetSignal]);

  const stabilityTriangleGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.8);
    shape.lineTo(-0.56, 0.85);
    shape.lineTo(0.56, 0.85);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);

  const handleCollisionEnter = (payload: { other: { rigidBodyObject?: { name?: string } } }) => {
    const otherName = payload.other.rigidBodyObject?.name ?? '';
    if (!otherName.startsWith('obstacle-')) return;

    const now = performance.now();
    const absSpeed = Math.abs(simStateRef.current.speedMs);
    if (absSpeed < 0.7 || now - liveWorldState.lastImpactMs < 900) return;

    liveWorldState.lastImpactMs = now;
    liveWorldState.collisionShake = Math.min(0.24, 0.08 + absSpeed * 0.05);
    soundEngine.playImpact(Math.min(1.6, absSpeed / 1.5));

    const label = otherName.includes('rack')
      ? 'estantería (rack industrial)'
      : otherName.includes('bollard')
        ? 'bolardo protector de acero'
        : 'muro perimetral';

    const violation = auditorRef.current.createDiscreteViolation(
      'COLLISION_IMPACT',
      `Impacto detectado contra ${label} a ${(absSpeed * 3.6).toFixed(1)} km/h. Use Modo Precisión [Shift] en maniobras cerradas.`,
      now
    );
    if (violation) {
      usePlatformStore.getState().registerViolations([violation]);
    }
  };

  useFrame((state, rawDelta) => {
    const body = bodyRef.current;
    if (!body) return;

    const store = usePlatformStore.getState();
    const delta = Math.min(rawDelta, 0.05);
    const keys = keysRef.current;
    const sim = simStateRef.current;

    const isFrozen =
      store.isPaused ||
      store.isInspectionOpen ||
      store.isMissionSelectorOpen ||
      store.taggedOut ||
      Boolean(store.missionCompletedModal);

    if (isFrozen) {
      body.setLinvel({ x: 0, y: body.linvel().y, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      soundEngine.updateMotor(0, store.equipmentPowerType, true);
      soundEngine.updateHydraulics(false, true);
      liveWorldState.pendingCoupleToggle = false;
      return;
    }

    const pos = body.translation();
    const rot = body.rotation();
    tempQuat.set(rot.x, rot.y, rot.z, rot.w);
    tempForward.set(0, 0, -1).applyQuaternion(tempQuat).normalize();
    tempRight.set(1, 0, 0).applyQuaternion(tempQuat).normalize();
    tempEuler.setFromQuaternion(tempQuat, 'YXZ');

    const inWetZone = pos.x > -4.1 && pos.x < 4.1 && pos.z > -2.8 && pos.z < 2.2;
    const inIntersectionZone = pos.x > -3.6 && pos.x < 3.6 && pos.z >= 3.0 && pos.z <= 5.8;
    const inRampZone = pos.x > 9.1 && pos.x < 13.9 && pos.z >= -5.1 && pos.z <= 5.1;
    const inParkingZone = pos.x > -2.4 && pos.x < 2.4 && pos.z >= -13.0 && pos.z <= -8.6;
    const inRestrictedZone = pos.x > 4.8 && pos.x < 8.4 && pos.z > 12.2 && pos.z < 15.8;

    const uphillDot = -tempForward.z;
    const crossSlopeDot = -tempRight.z;
    const rampPitchDeg = inRampZone ? THREE.MathUtils.radToDeg(RAMP_SLOPE_RAD) * uphillDot : 0;
    const rampRollDeg = inRampZone ? THREE.MathUtils.radToDeg(RAMP_SLOPE_RAD) * crossSlopeDot : 0;
    const rampFacingUphill = uphillDot > 0.25;

    const maxForwardMs = keys.precision ? 1.1 : 3.6;
    const maxReverseMs = keys.precision ? 0.9 : 2.6;
    const accel = keys.precision ? 2.4 : 4.2;
    const friction = inWetZone ? 1.15 : 3.4;

    if (keys.brake) {
      const brakeForce = inWetZone ? 3.2 : 9.0;
      sim.speedMs = THREE.MathUtils.damp(sim.speedMs, 0, brakeForce, delta);
    } else if (keys.forward) {
      sim.speedMs = Math.min(maxForwardMs, sim.speedMs + accel * delta);
    } else if (keys.backward) {
      sim.speedMs = Math.max(-maxReverseMs, sim.speedMs - accel * delta);
    } else {
      sim.speedMs = THREE.MathUtils.damp(sim.speedMs, 0, friction, delta);
      if (Math.abs(sim.speedMs) < 0.02) sim.speedMs = 0;
    }

    if (sim.speedMs < -0.25) {
      soundEngine.playReverseBeep(performance.now());
    }

    const maxSteer = 0.68;
    const targetSteer = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    sim.steerAngle = THREE.MathUtils.damp(
      sim.steerAngle,
      targetSteer * maxSteer,
      targetSteer !== 0 ? 7.5 : 9.5,
      delta
    );

    const liftSpeed = keys.precision ? 0.32 : 0.88;
    const tiltSpeed = keys.precision ? 5 : 11;
    const shiftSpeed = keys.precision ? 0.14 : 0.34;
    let isOperatingHydraulics = false;

    if (keys.forkUp) {
      sim.forkHeightM = Math.min(3.5, sim.forkHeightM + liftSpeed * delta);
      isOperatingHydraulics = true;
    }
    if (keys.forkDown) {
      sim.forkHeightM = Math.max(0.1, sim.forkHeightM - liftSpeed * delta);
      isOperatingHydraulics = true;
    }
    if (keys.tiltBack) {
      sim.mastTiltDeg = Math.min(10, sim.mastTiltDeg + tiltSpeed * delta);
      isOperatingHydraulics = true;
    }
    if (keys.tiltForward) {
      sim.mastTiltDeg = Math.max(-5, sim.mastTiltDeg - tiltSpeed * delta);
      isOperatingHydraulics = true;
    }
    if (keys.sideShiftLeft) {
      sim.sideShiftM = Math.max(-0.24, sim.sideShiftM - shiftSpeed * delta);
      isOperatingHydraulics = true;
    }
    if (keys.sideShiftRight) {
      sim.sideShiftM = Math.min(0.24, sim.sideShiftM + shiftSpeed * delta);
      isOperatingHydraulics = true;
    }

    soundEngine.updateMotor(sim.speedMs, store.equipmentPowerType, false);
    soundEngine.updateHydraulics(isOperatingHydraulics, false);

    const innerStageLift = Math.max(0, sim.forkHeightM - 1.15);
    const mastTopHeightM = pos.y + 2.25 + innerStageLift;
    const nearOverheadHazard =
      pos.x > -4.2 &&
      pos.x < 4.2 &&
      Math.abs(pos.z - OVERHEAD_BEAM_Z) < 2.2 &&
      mastTopHeightM > OVERHEAD_CLEARANCE_M;

    if (
      pos.x > -4.15 &&
      pos.x < 4.15 &&
      Math.abs(pos.z - OVERHEAD_BEAM_Z) < 0.72 &&
      mastTopHeightM > OVERHEAD_CLEARANCE_M
    ) {
      const pushDir = pos.z >= OVERHEAD_BEAM_Z ? 1 : -1;
      body.setTranslation({ x: pos.x, y: pos.y, z: OVERHEAD_BEAM_Z + pushDir * 0.78 }, true);
      sim.speedMs = -Math.sign(sim.speedMs || 1) * 0.4;
      liveWorldState.collisionShake = 0.24;
      soundEngine.playImpact(1.4);

      const v = auditorRef.current.createDiscreteViolation(
        'OVERHEAD_CLEARANCE_STRIKE',
        `El mástil (${mastTopHeightM.toFixed(2)} m) golpeó el pórtico de altura máxima (2.60 m). Descienda las horquillas antes de cruzar.`,
        performance.now()
      );
      if (v) store.registerViolations([v]);
    }

    const vx = tempForward.x * sim.speedMs;
    const vz = tempForward.z * sim.speedMs;
    const currentLinvel = body.linvel();
    let vy = currentLinvel.y;

    if (inRampZone) {
      const expectedFloorY = THREE.MathUtils.clamp((5.0 - pos.z) / 10.0, 0, 1.0);
      if (Math.abs(pos.y - expectedFloorY) < 0.3) {
        vy = -0.1 * vz + (expectedFloorY - pos.y) * 6.0;
      }
    }

    body.setLinvel({ x: vx, y: vy, z: vz }, true);

    const wheelbase = 1.65;
    const angularVelY =
      Math.abs(sim.speedMs) > 0.05
        ? (sim.speedMs / wheelbase) * Math.tan(sim.steerAngle) * 1.15
        : 0;
    body.setAngvel({ x: 0, y: angularVelY, z: 0 }, true);

    if (innerMastRef.current) innerMastRef.current.position.y = innerStageLift;
    if (carriageRef.current) carriageRef.current.position.y = sim.forkHeightM;
    if (sideShiftRef.current) sideShiftRef.current.position.x = sim.sideShiftM;
    if (mastPivotRef.current) mastPivotRef.current.rotation.x = THREE.MathUtils.degToRad(sim.mastTiltDeg);
    if (rearLeftWheelSteerRef.current && rearRightWheelSteerRef.current) {
      rearLeftWheelSteerRef.current.rotation.y = -sim.steerAngle;
      rearRightWheelSteerRef.current.rotation.y = -sim.steerAngle;
    }
    if (steeringWheelRef.current) steeringWheelRef.current.rotation.y = sim.steerAngle * 3.8;

    const frontSpinDelta = (-sim.speedMs * delta) / 0.34;
    const rearSpinDelta = (-sim.speedMs * delta) / 0.25;
    if (frontLeftWheelRef.current) frontLeftWheelRef.current.rotation.x += frontSpinDelta;
    if (frontRightWheelRef.current) frontRightWheelRef.current.rotation.x += frontSpinDelta;
    if (rearLeftWheelSpinRef.current) rearLeftWheelSpinRef.current.rotation.x += rearSpinDelta;
    if (rearRightWheelSpinRef.current) rearRightWheelSpinRef.current.rotation.x += rearSpinDelta;
    if (beaconRef.current) beaconRef.current.rotation.y += delta * 11;

    const loadMassKg = store.telemetry.hasLoad ? store.telemetry.loadWeightKg : 0;
    const stability = StabilityEngine.calculate({
      truckMassKg: 3400,
      loadMassKg,
      forkHeightM: sim.forkHeightM,
      mastTiltDeg: sim.mastTiltDeg,
      loadCenterM: store.telemetry.loadCenterM,
      speedMs: sim.speedMs,
      angularVelRadS: angularVelY,
      rampPitchDeg,
      rampRollDeg,
    });

    if (visualGroupRef.current) {
      const targetPitch = inRampZone ? RAMP_SLOPE_RAD * uphillDot : 0;
      const targetRoll =
        THREE.MathUtils.clamp(-stability.cgX * 0.11, -0.25, 0.25) +
        (inRampZone ? RAMP_SLOPE_RAD * crossSlopeDot : 0);

      visualGroupRef.current.rotation.x = THREE.MathUtils.damp(
        visualGroupRef.current.rotation.x,
        targetPitch,
        9,
        delta
      );
      visualGroupRef.current.rotation.z = THREE.MathUtils.damp(
        visualGroupRef.current.rotation.z,
        targetRoll,
        9,
        delta
      );
    }

    if (cgSphereRef.current) {
      const localZ = 0.8 - stability.cgZ * 1.65;
      const localX = stability.cgX * 0.56;
      cgSphereRef.current.position.set(localX, 0.08, localZ);
    }

    tempPos.set(pos.x, pos.y, pos.z);
    tempForkWorld
      .set(sim.sideShiftM, sim.forkHeightM + 0.12, -1.72)
      .applyQuaternion(tempQuat)
      .add(tempPos);

    liveWorldState.forkliftPos.x = pos.x;
    liveWorldState.forkliftPos.y = pos.y;
    liveWorldState.forkliftPos.z = pos.z;
    liveWorldState.forkliftYaw = tempEuler.y;
    liveWorldState.sideShiftM = sim.sideShiftM;
    liveWorldState.forkTipWorldPos.x = tempForkWorld.x;
    liveWorldState.forkTipWorldPos.y = tempForkWorld.y;
    liveWorldState.forkTipWorldPos.z = tempForkWorld.z;

    const pedestrianDistanceM = Math.hypot(
      pos.x - liveWorldState.pedestrianPos.x,
      pos.z - liveWorldState.pedestrianPos.z
    );

    let nearbyPalletId: string | null = null;
    let nearbyPalletCanEngage = false;
    let nearbyPalletReason: string | null = null;
    let nearbyBayId: string | null = null;
    let nearbyBayAligned = false;

    const currentAttachedId = store.telemetry.attachedPalletId;

    if (!currentAttachedId) {
      let bestDist = 2.3;
      for (const p of store.pallets) {
        if (p.state === 'attached') continue;
        const horizDist = Math.hypot(
          p.position[0] - tempForkWorld.x,
          p.position[2] - tempForkWorld.z
        );
        if (horizDist < bestDist) {
          bestDist = horizDist;
          nearbyPalletId = p.id;
          const forkWorldY = pos.y + sim.forkHeightM;
          const heightDiff = Math.abs(forkWorldY - (p.position[1] + 0.16));
          const lowSpeed = Math.abs(sim.speedMs) < 0.45;

          if (!lowSpeed) {
            nearbyPalletReason = 'Detenga el equipo para acoplar horquillas';
          } else if (heightDiff > 0.28) {
            nearbyPalletReason = `Nivele horquillas a ${(p.position[1] + 0.15).toFixed(2)} m`;
          } else if (horizDist > 1.25) {
            nearbyPalletReason = 'Acerque horquillas o ajuste desplazador lateral [Z/X]';
          } else {
            nearbyPalletCanEngage = true;
            nearbyPalletReason = null;
          }
        }
      }
    } else {
      let bestBayDist = 2.6;
      for (const bay of STORAGE_BAYS) {
        const horizDist = Math.hypot(
          bay.position[0] - tempForkWorld.x,
          bay.position[2] - tempForkWorld.z
        );
        if (horizDist < bestBayDist) {
          bestBayDist = horizDist;
          nearbyBayId = bay.id;
          const forkWorldY = pos.y + sim.forkHeightM;
          const heightOk = Math.abs(forkWorldY - (bay.position[1] + 0.14)) < 0.34;
          const distOk = horizDist < 1.35;
          const slowOk = Math.abs(sim.speedMs) < 0.45;
          nearbyBayAligned = heightOk && distOk && slowOk;
        }
      }
    }

    if (liveWorldState.pendingCoupleToggle) {
      liveWorldState.pendingCoupleToggle = false;
      if (!currentAttachedId && nearbyPalletId && nearbyPalletCanEngage) {
        const targetPallet = store.pallets.find((p) => p.id === nearbyPalletId);
        if (targetPallet) {
          if (targetPallet.isOverloadTrap || targetPallet.weightKg > stability.effectiveCapacityKg) {
            store.registerViolations([
              {
                id: `OVERLOAD_DERATING-${performance.now()}`,
                code: 'OVERLOAD_DERATING',
                title: `Sobrecarga Bloqueada: ${targetPallet.weightKg} kg`,
                detail: `La tarima ${targetPallet.code} (centro de carga ${targetPallet.loadCenterM}m) supera la capacidad efectiva (${stability.effectiveCapacityKg} kg). Rechace cargas fuera de placa.`,
                normReference: 'CPE Punto #1 — Límites de Carga y Derating',
                severity: 'critical',
                pointsDeducted: 12,
                timestamp: performance.now(),
              },
            ]);
          } else {
            store.attachPallet(targetPallet.id);
          }
        }
      } else if (currentAttachedId && Math.abs(sim.speedMs) < 0.45) {
        if (nearbyBayId && nearbyBayAligned) {
          const bay = STORAGE_BAYS.find((b) => b.id === nearbyBayId)!;
          store.releasePallet(currentAttachedId, [...bay.position], tempEuler.y, bay.id);
        } else if (sim.forkHeightM <= 0.35) {
          const floorY = inRampZone
            ? THREE.MathUtils.clamp((5.0 - tempForkWorld.z) / 10.0, 0, 1.0)
            : pos.y > 0.7
              ? 1.0
              : 0.0;
          store.releasePallet(
            currentAttachedId,
            [
              Number(tempForkWorld.x.toFixed(2)),
              Number(floorY.toFixed(2)),
              Number(tempForkWorld.z.toFixed(2)),
            ],
            tempEuler.y,
            null
          );
        } else {
          store.registerViolations([
            {
              id: `DROP_HEIGHT-${performance.now()}`,
              code: 'FORKS_TOO_HIGH_MOVING',
              title: 'Descarga No Segura en Altura',
              detail:
                'Alinee con una Bahía de Rack o baje las horquillas al piso (< 0.35 m) antes de soltar la tarima.',
              normReference: 'CPE Estibado Seguro',
              severity: 'warning',
              pointsDeducted: 4,
              timestamp: performance.now(),
            },
          ]);
        }
      }
    }

    if (liveWorldState.collisionShake > 0.002) {
      liveWorldState.collisionShake = THREE.MathUtils.damp(
        liveWorldState.collisionShake,
        0,
        12,
        delta
      );
    } else {
      liveWorldState.collisionShake = 0;
    }

    if (store.cameraMode !== 'orbit') {
      if (store.cameraMode === 'third-person') {
        const offset = new THREE.Vector3(0, 3.35, 5.7).applyQuaternion(tempQuat);
        desiredCamPos.copy(tempPos).add(offset);
        cameraTarget.copy(tempPos).add(new THREE.Vector3(0, 1.15, -1.2).applyQuaternion(tempQuat));
      } else if (store.cameraMode === 'cabin') {
        const offset = new THREE.Vector3(0, 1.52, 0.14).applyQuaternion(tempQuat);
        desiredCamPos.copy(tempPos).add(offset);
        cameraTarget.copy(tempPos).add(new THREE.Vector3(0, 1.22, -5.5).applyQuaternion(tempQuat));
      } else if (store.cameraMode === 'forks') {
        const offset = new THREE.Vector3(
          0.46 + sim.sideShiftM,
          sim.forkHeightM + 0.56,
          -0.85
        ).applyQuaternion(tempQuat);
        desiredCamPos.copy(tempPos).add(offset);
        cameraTarget
          .copy(tempPos)
          .add(
            new THREE.Vector3(sim.sideShiftM, sim.forkHeightM + 0.15, -4.6).applyQuaternion(
              tempQuat
            )
          );
      } else if (store.cameraMode === 'top-down') {
        desiredCamPos.set(pos.x, 16.5, pos.z + 2.2);
        cameraTarget.set(pos.x, 0, pos.z);
      }

      if (liveWorldState.collisionShake > 0) {
        const s = liveWorldState.collisionShake;
        desiredCamPos.x += (Math.random() - 0.5) * s;
        desiredCamPos.y += (Math.random() - 0.5) * s;
      }

      camera.position.lerp(desiredCamPos, 1 - Math.exp(-7.5 * delta));
      camera.lookAt(cameraTarget);
    }

    const nowMs = state.clock.elapsedTime * 1000;
    if (nowMs - sim.lastHudSync > 65) {
      sim.lastHudSync = nowMs;
      const speedKmh = Number((sim.speedMs * 3.6).toFixed(1));

      const nextTelemetry = {
        ...store.telemetry,
        speedKmh,
        rawSpeedMs: sim.speedMs,
        steeringAngleDeg: Math.round(THREE.MathUtils.radToDeg(sim.steerAngle)),
        forkHeightM: Number(sim.forkHeightM.toFixed(2)),
        mastTiltDeg: Number(sim.mastTiltDeg.toFixed(1)),
        sideShiftM: Number(sim.sideShiftM.toFixed(2)),
        mastTopHeightM: Number(mastTopHeightM.toFixed(2)),
        forkliftYawRad: tempEuler.y,
        braking: keys.brake,
        reversing: sim.speedMs < -0.15,
        precisionMode: keys.precision,
        inWetZone,
        inIntersectionZone,
        inRampZone,
        inParkingZone,
        inRestrictedZone,
        nearOverheadHazard,
        rampFacingUphill,
        rampPitchDeg: Number(rampPitchDeg.toFixed(1)),
        pedestrianDistanceM: Number(pedestrianDistanceM.toFixed(2)),
        honking: keys.horn,
        nearbyPalletId,
        nearbyPalletCanEngage,
        nearbyPalletReason,
        nearbyBayId,
        nearbyBayAligned,
        position: [Number(pos.x.toFixed(1)), Number(pos.y.toFixed(1)), Number(pos.z.toFixed(1))] as [
          number,
          number,
          number,
        ],
        stability,
      };

      store.updateTelemetry(nextTelemetry);

      const newViolations = auditorRef.current.evaluate({
        telemetry: nextTelemetry,
        isOperatingHydraulics,
        inspectionCompleted: store.inspectionCompleted,
        nowMs: performance.now(),
      });
      if (newViolations.length > 0) {
        store.registerViolations(newViolations);
      }

      // Evaluación de misiones (M1, M2, M3 y Examen de Certificación M4)
      const mId = store.activeMissionId;
      if (inIntersectionZone && keys.horn) {
        sim.honkedAtIntersection = true;
      }
      if (inWetZone && Math.abs(speedKmh) > 0.6 && Math.abs(speedKmh) <= 4.5) {
        sim.wetZoneCrossedClean = true;
      }

      if (mId === 'm1-safety-circuit') {
        if (store.inspectionCompleted) store.markMissionStep('s-preop');
        if (nextTelemetry.seatbeltFastened) store.markMissionStep('s-belt');
        if (sim.honkedAtIntersection) store.markMissionStep('s-horn');
        if (sim.wetZoneCrossedClean && pos.z < -3.0) store.markMissionStep('s-wet');
        if (inParkingZone && Math.abs(speedKmh) < 0.3 && sim.forkHeightM <= 0.28) {
          store.markMissionStep('s-park');
        }
      } else if (mId === 'm2-rack-stowing') {
        if (store.inspectionCompleted && nextTelemetry.seatbeltFastened) {
          store.markMissionStep('s-prep');
        }
        if (currentAttachedId === 'PAL-01') {
          store.markMissionStep('s-pickup');
          if (pos.z < -2.5 && sim.forkHeightM <= 0.32) store.markMissionStep('s-transport');
        }
        const pal1 = store.pallets.find((p) => p.id === 'PAL-01');
        if (pal1?.placedBayId === 'BAY-B2') store.markMissionStep('s-stow');
      } else if (mId === 'm3-ramp-delivery') {
        if (store.inspectionCompleted && nextTelemetry.seatbeltFastened) {
          store.markMissionStep('s-prep');
        }
        if (currentAttachedId === 'PAL-02') {
          store.markMissionStep('s-pickup');
          if (inRampZone && rampFacingUphill && Math.abs(nextTelemetry.steeringAngleDeg) <= 10) {
            sim.rampClimbedClean = true;
          }
          if (sim.rampClimbedClean && pos.z < -5.2 && pos.y >= 0.85) {
            store.markMissionStep('s-ramp');
          }
        }
        const pal2 = store.pallets.find((p) => p.id === 'PAL-02');
        if (pal2?.placedBayId === 'DOCK-01') store.markMissionStep('s-dock');
      } else if (mId === 'm4-pro-certification') {
        if (store.inspectionCompleted && nextTelemetry.seatbeltFastened) {
          store.markMissionStep('c-prep');
        }
        if (sim.honkedAtIntersection && sim.wetZoneCrossedClean) {
          store.markMissionStep('c-horn');
        }
        const pal1 = store.pallets.find((p) => p.id === 'PAL-01');
        const pal2 = store.pallets.find((p) => p.id === 'PAL-02');
        if (pal1?.placedBayId === 'BAY-B2') store.markMissionStep('c-rack');
        if (pal2?.placedBayId === 'DOCK-01') store.markMissionStep('c-ramp');
        if (
          pal1?.placedBayId === 'BAY-B2' &&
          pal2?.placedBayId === 'DOCK-01' &&
          inParkingZone &&
          Math.abs(speedKmh) < 0.3 &&
          sim.forkHeightM <= 0.28
        ) {
          store.markMissionStep('c-park');
        }
      }
    }
  });

  const cgColor =
    stabilityStatus === 'SAFE'
      ? '#10B981'
      : stabilityStatus === 'CAUTION'
        ? '#F59E0B'
        : '#EF4444';

  const laserColor = nearbyPalletCanEngage || nearbyBayAligned ? '#10B981' : '#F59E0B';

  return (
    <RigidBody
      ref={bodyRef}
      type="dynamic"
      colliders={false}
      position={START_POS}
      enabledRotations={[false, true, false]}
      linearDamping={2.0}
      angularDamping={5}
      ccd
      onCollisionEnter={handleCollisionEnter}
    >
      <BallCollider args={[0.28]} position={[-0.56, 0.28, -0.82]} friction={0} restitution={0} />
      <BallCollider args={[0.28]} position={[0.56, 0.28, -0.82]} friction={0} restitution={0} />
      <BallCollider args={[0.25]} position={[-0.52, 0.25, 0.8]} friction={0} restitution={0} />
      <BallCollider args={[0.25]} position={[0.52, 0.25, 0.8]} friction={0} restitution={0} />
      <CuboidCollider args={[0.64, 0.42, 1.08]} position={[0, 0.82, 0.05]} friction={0.1} />

      <group ref={visualGroupRef}>
        {/* Chasis Principal */}
        <mesh position={[0, 0.48, 0.08]} castShadow receiveShadow>
          <boxGeometry args={[1.22, 0.48, 1.98]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.32} metalness={0.28} />
        </mesh>
        <mesh position={[0, 0.28, 0.08]} castShadow>
          <boxGeometry args={[1.26, 0.16, 1.45]} />
          <meshStandardMaterial color="#1E293B" roughness={0.6} metalness={0.4} />
        </mesh>
        {[-0.625, 0.625].map((x, idx) => (
          <mesh key={idx} position={[x, 0.56, 0.24]}>
            <boxGeometry args={[0.02, 0.1, 1.25]} />
            <meshStandardMaterial color="#0F172A" roughness={0.5} />
          </mesh>
        ))}

        {/* Contrapeso */}
        <mesh position={[0, 0.58, 1.04]} castShadow receiveShadow>
          <boxGeometry args={[1.26, 0.72, 0.44]} />
          <meshStandardMaterial color="#1E293B" roughness={0.48} metalness={0.45} />
        </mesh>
        <mesh position={[0, 0.86, 1.0]} castShadow>
          <boxGeometry args={[1.18, 0.18, 0.36]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.35} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0.28, 1.27]}>
          <boxGeometry args={[1.24, 0.12, 0.06]} />
          <meshStandardMaterial map={textures.hazardYellow} roughness={0.5} />
        </mesh>

        {/* Luces Traseras Reactivas */}
        {[-0.46, 0.46].map((x, idx) => (
          <group key={`tail-${idx}`} position={[x, 0.82, 1.27]}>
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.16, 0.08, 0.03]} />
              <meshStandardMaterial
                color={braking ? '#EF4444' : '#7F1D1D'}
                emissive={braking ? '#EF4444' : '#450A0A'}
                emissiveIntensity={braking ? 2.4 : 0.4}
              />
            </mesh>
            <mesh position={[idx === 0 ? 0.14 : -0.14, 0, 0]}>
              <boxGeometry args={[0.09, 0.08, 0.03]} />
              <meshStandardMaterial
                color={reversing ? '#FFFFFF' : '#475569'}
                emissive={reversing ? '#E0F2FE' : '#000000'}
                emissiveIntensity={reversing ? 2.5 : 0}
              />
            </mesh>
          </group>
        ))}

        {/* Tanque LP y Escape en modo Combustión */}
        {equipmentPowerType === 'combustion' && (
          <group>
            <mesh position={[0, 1.06, 1.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.16, 0.16, 0.72, 14]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.6} roughness={0.3} />
            </mesh>
            <mesh position={[-0.48, 1.38, 0.92]} castShadow>
              <cylinderGeometry args={[0.045, 0.045, 1.1, 10]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
            </mesh>
          </group>
        )}

        {/* Cabina y Operador */}
        <mesh position={[0, 0.84, 0.34]} castShadow>
          <boxGeometry args={[0.88, 0.24, 0.88]} />
          <meshStandardMaterial color="#0F172A" roughness={0.75} />
        </mesh>
        <mesh position={[0, 1.18, 0.62]} castShadow>
          <boxGeometry args={[0.5, 0.46, 0.12]} />
          <meshStandardMaterial color="#1E293B" roughness={0.8} />
        </mesh>

        {cameraMode !== 'cabin' && (
          <group position={[0, 1.02, 0.36]}>
            <mesh position={[0, 0.26, 0.08]} castShadow>
              <boxGeometry args={[0.38, 0.46, 0.22]} />
              <meshStandardMaterial color="#84CC16" roughness={0.6} />
            </mesh>
            {seatbeltFastened && (
              <mesh position={[0, 0.22, -0.04]} rotation={[0, 0, -0.55]}>
                <boxGeometry args={[0.055, 0.5, 0.03]} />
                <meshStandardMaterial color="#F97316" emissive="#EA580C" emissiveIntensity={0.4} />
              </mesh>
            )}
            <mesh position={[0, 0.6, 0.08]} castShadow>
              <sphereGeometry args={[0.12, 12, 12]} />
              <meshStandardMaterial color="#FDBA74" />
            </mesh>
            <mesh position={[0, 0.68, 0.08]} castShadow>
              <sphereGeometry args={[0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color="#FACC15" roughness={0.28} />
            </mesh>
          </group>
        )}

        {/* Volante Animado */}
        <group position={[0, 1.06, -0.36]} rotation={[0.38, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.04, 0.055, 0.54, 12]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
          <group ref={steeringWheelRef} position={[0, 0.28, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.16, 0.024, 10, 20]} />
              <meshStandardMaterial color="#0F172A" />
            </mesh>
            <mesh position={[0.12, 0.03, 0]}>
              <cylinderGeometry args={[0.018, 0.018, 0.06, 8]} />
              <meshStandardMaterial color="#F59E0B" />
            </mesh>
          </group>
        </group>

        {/* Pórtico ROPS + Extintor + Espejo + LEDs */}
        {[
          [-0.54, 1.38, -0.46],
          [0.54, 1.38, -0.46],
          [-0.54, 1.38, 0.82],
          [0.54, 1.38, 0.82],
        ].map(([x, y, z], idx) => (
          <mesh key={idx} position={[x, y, z]} castShadow>
            <boxGeometry args={[0.075, 1.32, 0.075]} />
            <meshStandardMaterial color="#1E293B" metalness={0.55} roughness={0.38} />
          </mesh>
        ))}
        <mesh position={[0, 2.04, 0.18]} castShadow>
          <boxGeometry args={[1.18, 0.07, 1.38]} />
          <meshStandardMaterial color="#1E293B" metalness={0.55} roughness={0.38} />
        </mesh>
        <mesh position={[-0.48, 1.15, 0.72]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 0.34, 10]} />
          <meshStandardMaterial color="#DC2626" roughness={0.35} metalness={0.3} />
        </mesh>
        <mesh position={[0.38, 1.88, -0.42]}>
          <boxGeometry args={[0.18, 0.09, 0.04]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.9} roughness={0.1} />
        </mesh>
        {[-0.46, 0.46].map((x, idx) => (
          <group key={`headlight-${idx}`} position={[x, 1.9, -0.5]}>
            <mesh>
              <boxGeometry args={[0.12, 0.09, 0.08]} />
              <meshStandardMaterial color="#F8FAFC" emissive="#E0F2FE" emissiveIntensity={2.2} />
            </mesh>
            <mesh position={[0, -0.42, -1.8]} rotation={[Math.PI / 2.25, 0, 0]}>
              <coneGeometry args={[0.72, 3.4, 12, 1, true]} />
              <meshBasicMaterial
                color="#E0F2FE"
                transparent
                opacity={0.05}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        ))}
        <group ref={beaconRef} position={[0, 2.17, 0.72]}>
          <mesh>
            <cylinderGeometry args={[0.075, 0.09, 0.16, 12]} />
            <meshStandardMaterial
              color="#F59E0B"
              emissive="#F59E0B"
              emissiveIntensity={1.9}
              transparent
              opacity={0.88}
            />
          </mesh>
          <mesh position={[0.04, 0, 0]}>
            <boxGeometry args={[0.04, 0.12, 0.05]} />
            <meshBasicMaterial color="#FEF3C7" />
          </mesh>
        </group>

        {/* Ruedas */}
        <mesh
          ref={frontLeftWheelRef}
          position={[-0.64, 0.34, -0.82]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.34, 0.34, 0.24, 18]} />
          <meshStandardMaterial color="#0F172A" roughness={0.88} />
        </mesh>
        <mesh
          ref={frontRightWheelRef}
          position={[0.64, 0.34, -0.82]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.34, 0.34, 0.24, 18]} />
          <meshStandardMaterial color="#0F172A" roughness={0.88} />
        </mesh>
        <group ref={rearLeftWheelSteerRef} position={[-0.56, 0.25, 0.8]}>
          <mesh ref={rearLeftWheelSpinRef} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.25, 0.25, 0.18, 16]} />
            <meshStandardMaterial color="#0F172A" roughness={0.88} />
          </mesh>
        </group>
        <group ref={rearRightWheelSteerRef} position={[0.56, 0.25, 0.8]}>
          <mesh ref={rearRightWheelSpinRef} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.25, 0.25, 0.18, 16]} />
            <meshStandardMaterial color="#0F172A" roughness={0.88} />
          </mesh>
        </group>

        {/* Mástil Telescópico + Desplazador Lateral */}
        <group ref={mastPivotRef} position={[0, 0.2, -1.04]}>
          {[-0.4, 0.4].map((x, idx) => (
            <mesh key={`outer-rail-${idx}`} position={[x, 1.02, 0]} castShadow>
              <boxGeometry args={[0.1, 2.05, 0.14]} />
              <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[0, 2.02, 0]}>
            <boxGeometry args={[0.88, 0.08, 0.12]} />
            <meshStandardMaterial color="#1E293B" metalness={0.6} />
          </mesh>

          <group ref={innerMastRef} position={[0, 0, -0.02]}>
            {[-0.3, 0.3].map((x, idx) => (
              <mesh key={`inner-rail-${idx}`} position={[x, 1.02, 0]} castShadow>
                <boxGeometry args={[0.075, 2.02, 0.1]} />
                <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
              </mesh>
            ))}
            <mesh position={[0, 0.98, 0.04]}>
              <cylinderGeometry args={[0.052, 0.052, 1.95, 14]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.9} roughness={0.15} />
            </mesh>
            {[-0.14, 0.14].map((x, idx) => (
              <mesh key={`chain-${idx}`} position={[x, 1.0, -0.02]}>
                <boxGeometry args={[0.024, 1.96, 0.024]} />
                <meshStandardMaterial color="#64748B" metalness={0.8} roughness={0.4} />
              </mesh>
            ))}
          </group>

          <group ref={carriageRef} position={[0, 0.18, -0.09]}>
            <mesh position={[0, 0.12, 0.02]}>
              <boxGeometry args={[1.02, 0.14, 0.05]} />
              <meshStandardMaterial color="#1E293B" metalness={0.6} />
            </mesh>

            <group ref={sideShiftRef} position={[0, 0, 0]}>
              <mesh position={[0, 0.34, 0]} castShadow>
                <boxGeometry args={[1.06, 0.68, 0.055]} />
                <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.4} />
              </mesh>

              {[-0.32, 0.32].map((x, idx) => (
                <group key={`fork-${idx}`} position={[x, 0, 0]}>
                  <mesh position={[0, 0.2, -0.05]} castShadow>
                    <boxGeometry args={[0.12, 0.42, 0.05]} />
                    <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.28} />
                  </mesh>
                  <mesh position={[0, 0.02, -0.62]} castShadow>
                    <boxGeometry args={[0.12, 0.048, 1.18]} />
                    <meshStandardMaterial color="#64748B" metalness={0.8} roughness={0.25} />
                  </mesh>
                  <mesh position={[0, 0.022, -1.16]}>
                    <boxGeometry args={[0.122, 0.05, 0.12]} />
                    <meshStandardMaterial color="#F59E0B" roughness={0.4} />
                  </mesh>
                  {showLaserGuide && (
                    <mesh position={[0, 0.03, -2.12]}>
                      <boxGeometry args={[0.018, 0.018, 1.88]} />
                      <meshBasicMaterial color={laserColor} transparent opacity={0.78} />
                    </mesh>
                  )}
                </group>
              ))}

              {attachedPallet && (
                <group position={[0, 0.05, -0.68]}>
                  <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
                    <boxGeometry args={[1.18, 0.12, 1.08]} />
                    <meshStandardMaterial map={textures.woodPallet} roughness={0.85} />
                  </mesh>
                  <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
                    <boxGeometry args={[1.04, 0.88, 0.96]} />
                    <meshStandardMaterial
                      map={textures.crateCardboard}
                      color={attachedPallet.color}
                      roughness={0.62}
                    />
                  </mesh>
                </group>
              )}
            </group>
          </group>
        </group>

        {showStabilityOverlay && (
          <group position={[0, 0.04, 0]}>
            <mesh
              geometry={stabilityTriangleGeometry}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.01, 0]}
            >
              <meshBasicMaterial
                color={cgColor}
                transparent
                opacity={0.22}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
            <mesh ref={cgSphereRef} position={[0, 0.08, 0.2]}>
              <sphereGeometry args={[0.12, 16, 16]} />
              <meshStandardMaterial color={cgColor} emissive={cgColor} emissiveIntensity={1.8} />
            </mesh>
          </group>
        )}
      </group>
    </RigidBody>
  );
}
