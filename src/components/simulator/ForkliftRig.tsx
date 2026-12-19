import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BallCollider, CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { StabilityEngine, type MastSwayState } from '../../core/stability/StabilityEngine';
import { OshaAuditor, computeSifMetrics, type DynamicAgentPose } from '../../core/osha/OshaAuditor';
import {
  computeAckermannGeometry,
  computeCurveAssistMaxSpeedMs,
  computeSteerSensitivityLimitRad,
} from '../../core/physics/ForkliftKinematics';
import {
  applyFaultModifiers,
  computeLiftSpeedMs,
  getSurfaceDynamics,
  stepEnergyConsumption,
  stepPalletSlip,
} from '../../core/physics/LoadAndEnergyModel';
import { soundEngine } from '../../core/audio/SoundEngine';
import { getIndustrialTextures } from '../../core/graphics/ProceduralTextures';
import { pollGamepadInput } from '../../core/input/GamepadController';
import { liveWorldState } from '../../core/sim/liveWorldState';
import { activeTelemetrySession } from '../../core/telemetry/TelemetryEngine';
import { replayRecorder } from '../../core/telemetry/ReplayRecorder';
import { STORAGE_BAYS } from '../../data/missions';
import { usePlatformStore } from '../../store/usePlatformStore';
import type { ControlInputState } from '../../hooks/useKeyboardInput';
import type { SurfaceType } from '../../types/platform';

interface ForkliftRigProps {
  keysRef: MutableRefObject<ControlInputState>;
}

const START_POS: [number, number, number] = [0, 0.05, 16.5];
const RAMP_X = 13.8;
const RAMP_SLOPE_RAD = Math.atan2(1.0, 10.0);
const OVERHEAD_BEAM_Z = -4.2;
const OVERHEAD_CLEARANCE_M = 2.6;

function normalizeAngleDiffDeg(radA: number, radB: number): number {
  let d = ((radA - radB) * 180) / Math.PI;
  d = ((d + 180) % 360 + 360) % 360 - 180;
  return Math.abs(d);
}

function getBayExpectedYaw(approachAxis: 'negX' | 'posX' | 'negZ' | 'posZ'): number {
  // Forward of forklift at yaw=0 is -Z.
  switch (approachAxis) {
    case 'negZ':
      return 0;
    case 'posZ':
      return Math.PI;
    case 'negX':
      return Math.PI / 2;
    case 'posX':
      return -Math.PI / 2;
  }
}

export function ForkliftRig({ keysRef }: ForkliftRigProps) {
  const bodyRef = useRef<RapierRigidBody | null>(null);
  const visualGroupRef = useRef<THREE.Group>(null);
  const mastPivotRef = useRef<THREE.Group>(null);
  const mastSwayGroupRef = useRef<THREE.Group>(null);
  const innerMastRef = useRef<THREE.Group>(null);
  const carriageRef = useRef<THREE.Group>(null);
  const sideShiftRef = useRef<THREE.Group>(null);
  const attachedPalletGroupRef = useRef<THREE.Group>(null);
  const steeringWheelRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Group>(null);
  const frontLeftWheelRef = useRef<THREE.Mesh>(null);
  const frontRightWheelRef = useRef<THREE.Mesh>(null);
  const rearLeftWheelSteerRef = useRef<THREE.Group>(null);
  const rearRightWheelSteerRef = useRef<THREE.Group>(null);
  const rearLeftWheelSpinRef = useRef<THREE.Mesh>(null);
  const rearRightWheelSpinRef = useRef<THREE.Mesh>(null);
  const cgSphereRef = useRef<THREE.Mesh>(null);
  const blueSpotGroupRef = useRef<THREE.Group>(null);
  const tailSweepGroupRef = useRef<THREE.Group>(null);

  const auditorRef = useRef(new OshaAuditor());
  const swayStateRef = useRef<MastSwayState>({ offsetM: 0, velocityMs: 0 });
  const replayTimeRef = useRef(0);
  const lastReplaySyncRef = useRef(0);
  const prevReplayActiveRef = useRef(false);

  const simStateRef = useRef({
    speedMs: 0,
    prevSpeedMs: 0,
    lateralSlipVelMs: 0,
    steerAngle: 0,
    forkHeightM: 0.18,
    mastTiltDeg: 3,
    sideShiftM: 0,
    palletSlipM: 0,
    batteryOrFuelPercent: 100,
    cumulativeEnergyWh: 0,
    lastHudSync: 0,
    lastHarshEventMs: 0,
    tipoverAccumSec: 0,
    fatalTriggered: false,
    wetZoneCrossedClean: false,
    rampClimbedClean: false,
    honkedAtIntersection: false,
    autoLevelUsed: false,
    reverseWithTallLoadDistM: 0,
    enteredDriveInAligned: false,
    enteredColdClean: false,
    hornPressedThisRun: false,
    faultLoadSecured: false,
    faultParkedSafe: false,
    replayHasLoad: false,
    replayPalletSlipM: 0,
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
  const tempOffset = useMemo(() => new THREE.Vector3(), []);
  const tempTargetOffset = useMemo(() => new THREE.Vector3(), []);
  const tempAgents = useMemo<DynamicAgentPose[]>(
    () => [
      { id: 'ped-1', kind: 'pedestrian', x: 0, z: 0, vx: 0, vz: 0 },
      { id: 'ped-2', kind: 'pedestrian', x: 0, z: 0, vx: 0, vz: 0 },
      { id: 'ai-fork', kind: 'ai-forklift', x: 0, z: 0, vx: 0, vz: 0 },
    ],
    []
  );

  const cameraMode = usePlatformStore((s) => s.cameraMode);
  const showStabilityOverlay = usePlatformStore((s) => s.showStabilityOverlay);
  const showLaserGuide = usePlatformStore((s) => s.showLaserGuide);
  const mastTransparentMode = usePlatformStore((s) => s.mastTransparentMode);
  const attachedPalletId = usePlatformStore((s) => s.telemetry.attachedPalletId);
  const pallets = usePlatformStore((s) => s.pallets);
  const stabilityStatus = usePlatformStore((s) => s.telemetry.stability.status);
  const sasEngaged = usePlatformStore((s) => s.telemetry.stability.sasEngaged);
  const seatbeltFastened = usePlatformStore((s) => s.telemetry.seatbeltFastened);
  const braking = usePlatformStore((s) => s.telemetry.braking);
  const reversing = usePlatformStore((s) => s.telemetry.reversing);
  const nearbyPalletCanEngage = usePlatformStore((s) => s.telemetry.nearbyPalletCanEngage);
  const nearbyBayAligned = usePlatformStore((s) => s.telemetry.nearbyBayAligned);
  const equipmentPowerType = usePlatformStore((s) => s.equipmentPowerType);
  const resetSignal = usePlatformStore((s) => s.resetSignal);
  const replayActive = usePlatformStore((s) => s.replayPlayback.isActive);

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
      prevSpeedMs: 0,
      lateralSlipVelMs: 0,
      steerAngle: 0,
      forkHeightM: 0.18,
      mastTiltDeg: 3,
      sideShiftM: 0,
      palletSlipM: 0,
      batteryOrFuelPercent: 100,
      cumulativeEnergyWh: 0,
      lastHudSync: 0,
      lastHarshEventMs: 0,
      tipoverAccumSec: 0,
      fatalTriggered: false,
      wetZoneCrossedClean: false,
      rampClimbedClean: false,
      honkedAtIntersection: false,
      autoLevelUsed: false,
      reverseWithTallLoadDistM: 0,
      enteredDriveInAligned: false,
      enteredColdClean: false,
      hornPressedThisRun: false,
      faultLoadSecured: false,
      faultParkedSafe: false,
      replayHasLoad: false,
      replayPalletSlipM: 0,
    };
    swayStateRef.current = { offsetM: 0, velocityMs: 0 };
    replayTimeRef.current = 0;
    auditorRef.current.reset();
    liveWorldState.pendingCoupleToggle = false;
    liveWorldState.pendingDockToggle = false;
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

  const stabilitySasGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.52, -0.8);
    shape.lineTo(0.52, -0.8);
    shape.lineTo(0.56, 0.85);
    shape.lineTo(-0.56, 0.85);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);

  const tailSweepGeometry = useMemo(() => {
    return new THREE.RingGeometry(0.95, 1.55, 24, 1, Math.PI * 0.15, Math.PI * 0.7);
  }, []);

  const handleCollisionEnter = (payload: { other: { rigidBodyObject?: { name?: string } } }) => {
    const store = usePlatformStore.getState();
    if (store.replayPlayback.isActive || store.isDebriefingOpen) return;

    const otherName = payload.other.rigidBodyObject?.name ?? '';
    if (!otherName.startsWith('obstacle-')) return;

    const now = performance.now();
    const absSpeed = Math.abs(simStateRef.current.speedMs);
    if (absSpeed < 0.5 || now - liveWorldState.lastImpactMs < 850) return;

    liveWorldState.lastImpactMs = now;
    liveWorldState.collisionShake = Math.min(0.28, 0.08 + absSpeed * 0.055);
    soundEngine.playImpact(Math.min(1.8, absSpeed / 1.4));

    const label = otherName.includes('rack')
      ? 'estantería (rack industrial)'
      : otherName.includes('bollard')
        ? 'bolardo protector de acero'
        : 'muro / estructura perimetral';

    const gForce = Math.max(1.05, Number((absSpeed * 1.85).toFixed(2)));
    const fx = liveWorldState.forkliftPos.x;
    const fz = liveWorldState.forkliftPos.z;
    const elapsedSec = activeTelemetrySession.getElapsedSec();

    activeTelemetrySession.recordImpactG(gForce, fx, fz, elapsedSec);
    replayRecorder.addEvent({
      tSec: Number(elapsedSec.toFixed(2)),
      x: Number(fx.toFixed(2)),
      z: Number(fz.toFixed(2)),
      type: gForce >= 6 ? 'IMPACT_6G' : gForce >= 4 ? 'IMPACT_4G' : 'IMPACT_1G',
      severity: gForce >= 4 ? 'critical' : 'warning',
      label: `Impacto ${gForce.toFixed(1)}G`,
      detail: `Contacto contra ${label} a ${(absSpeed * 3.6).toFixed(1)} km/h.`,
    });

    const impactEval = auditorRef.current.evaluateImpactG(gForce, label, now, [fx, fz]);
    if (impactEval.violation) {
      store.registerViolations([impactEval.violation]);
    }
    if (impactEval.supervisorLockSec > 0) {
      store.triggerSupervisorLock(impactEval.supervisorLockSec);
    }

    // Also keep backward-compatible discrete collision notice throttled
    const discrete = auditorRef.current.createDiscreteViolation(
      'COLLISION_IMPACT',
      `Impacto detectado contra ${label} a ${(absSpeed * 3.6).toFixed(1)} km/h (${gForce.toFixed(1)}G). Use Modo Precisión [Shift] en maniobras cerradas.`,
      now,
      [fx, fz]
    );
    if (discrete && !impactEval.violation) {
      store.registerViolations([discrete]);
    }
  };

  useFrame((state, rawDelta) => {
    const body = bodyRef.current;
    if (!body) return;

    const store = usePlatformStore.getState();
    const delta = Math.min(rawDelta, 0.05);
    const keys = keysRef.current;
    const sim = simStateRef.current;

    // ------------------------------------------------------------------------
    // MODO RECORD & REPLAY 3D (Interpolación 10 Hz + cambio libre de cámara)
    // ------------------------------------------------------------------------
    if (store.replayPlayback.isActive) {
      if (!prevReplayActiveRef.current) {
        replayTimeRef.current = store.replayPlayback.currentTimeSec;
        prevReplayActiveRef.current = true;
      }

      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      soundEngine.stopContinuousLoops();

      // Detect external scrub/pin jump
      if (Math.abs(store.replayPlayback.currentTimeSec - replayTimeRef.current) > 0.18) {
        replayTimeRef.current = store.replayPlayback.currentTimeSec;
      }

      const maxDur = Math.max(0.1, store.replayPlayback.durationSec);
      if (store.replayPlayback.isPlaying) {
        replayTimeRef.current += delta * store.replayPlayback.speedMultiplier;
        if (replayTimeRef.current >= maxDur) {
          replayTimeRef.current = maxDur;
          store.setReplayPlaying(false);
          store.seekReplayTime(maxDur);
        } else if (state.clock.elapsedTime * 1000 - lastReplaySyncRef.current > 75) {
          lastReplaySyncRef.current = state.clock.elapsedTime * 1000;
          store.seekReplayTime(Number(replayTimeRef.current.toFixed(2)));
        }
      }

      const pose = replayRecorder.samplePoseAtTime(replayTimeRef.current);
      if (pose) {
        tempEuler.set(0, pose.yawRad, 0, 'YXZ');
        tempQuat.setFromEuler(tempEuler);
        body.setTranslation({ x: pose.x, y: pose.y, z: pose.z }, true);
        body.setRotation(
          { x: tempQuat.x, y: tempQuat.y, z: tempQuat.z, w: tempQuat.w },
          true
        );

        const ack = computeAckermannGeometry(pose.steerAngleRad);
        const innerLift = Math.max(0, pose.forkHeightM - 1.15);
        if (innerMastRef.current) innerMastRef.current.position.y = innerLift;
        if (carriageRef.current) carriageRef.current.position.y = pose.forkHeightM;
        if (sideShiftRef.current) sideShiftRef.current.position.x = pose.sideShiftM;
        if (mastPivotRef.current) {
          mastPivotRef.current.rotation.x = THREE.MathUtils.degToRad(pose.mastTiltDeg);
        }
        if (mastSwayGroupRef.current) {
          mastSwayGroupRef.current.position.x = pose.mastSwayOffsetM;
        }
        if (rearLeftWheelSteerRef.current && rearRightWheelSteerRef.current) {
          rearLeftWheelSteerRef.current.rotation.y = -ack.leftWheelRad;
          rearRightWheelSteerRef.current.rotation.y = -ack.rightWheelRad;
        }
        if (steeringWheelRef.current) {
          steeringWheelRef.current.rotation.y = pose.steerAngleRad * 3.8;
        }
        if (attachedPalletGroupRef.current) {
          attachedPalletGroupRef.current.position.z = -0.68 - pose.palletSlipM;
        }
        if (beaconRef.current) beaconRef.current.rotation.y += delta * 10;

        tempPos.set(pose.x, pose.y, pose.z);
        liveWorldState.forkliftPos.x = pose.x;
        liveWorldState.forkliftPos.y = pose.y;
        liveWorldState.forkliftPos.z = pose.z;
        liveWorldState.forkliftYaw = pose.yawRad;

        sim.replayHasLoad = pose.hasLoad;
        sim.replayPalletSlipM = pose.palletSlipM;

        if (store.cameraMode !== 'orbit') {
          const effectiveReverseLook =
            store.quickReverseCameraActive || store.cameraMode === 'reverse';
          if (effectiveReverseLook) {
            tempOffset.set(0, 1.62, 0.45).applyQuaternion(tempQuat);
            tempTargetOffset.set(0, 1.05, 6.5).applyQuaternion(tempQuat);
            desiredCamPos.copy(tempPos).add(tempOffset);
            cameraTarget.copy(tempPos).add(tempTargetOffset);
          } else if (store.cameraMode === 'third-person') {
            tempOffset.set(0, 3.6, 6.2).applyQuaternion(tempQuat);
            tempTargetOffset.set(0, 1.15, -1.2).applyQuaternion(tempQuat);
            desiredCamPos.copy(tempPos).add(tempOffset);
            cameraTarget.copy(tempPos).add(tempTargetOffset);
          } else if (store.cameraMode === 'cabin') {
            tempOffset.set(0, 1.52, 0.14).applyQuaternion(tempQuat);
            tempTargetOffset.set(0, 1.22, -5.5).applyQuaternion(tempQuat);
            desiredCamPos.copy(tempPos).add(tempOffset);
            cameraTarget.copy(tempPos).add(tempTargetOffset);
          } else if (store.cameraMode === 'forks') {
            tempOffset
              .set(0.46 + pose.sideShiftM, pose.forkHeightM + 0.56, -0.85)
              .applyQuaternion(tempQuat);
            tempTargetOffset
              .set(pose.sideShiftM, pose.forkHeightM + 0.15, -4.6)
              .applyQuaternion(tempQuat);
            desiredCamPos.copy(tempPos).add(tempOffset);
            cameraTarget.copy(tempPos).add(tempTargetOffset);
          } else if (store.cameraMode === 'top-down') {
            desiredCamPos.set(pose.x, 18.0, pose.z + 2.4);
            cameraTarget.set(pose.x, 0, pose.z);
          }
          camera.position.lerp(desiredCamPos, 1 - Math.exp(-9 * delta));
          camera.lookAt(cameraTarget);
        }
      }
      return;
    }

    if (prevReplayActiveRef.current) {
      prevReplayActiveRef.current = false;
    }

    // ------------------------------------------------------------------------
    // CONGELACIÓN POR PAUSA / MODALES / DEBRIEFING / ERROR FATAL
    // ------------------------------------------------------------------------
    const isFrozen =
      store.isPaused ||
      store.isInspectionOpen ||
      store.isMissionSelectorOpen ||
      store.isDebriefingOpen ||
      store.taggedOut ||
      sim.fatalTriggered ||
      Boolean(store.missionCompletedModal);

    if (isFrozen) {
      body.setLinvel({ x: 0, y: body.linvel().y, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      soundEngine.updateMotor(0, store.equipmentPowerType, true);
      soundEngine.updateHydraulics(false, true);
      soundEngine.updateTireSkid(0, true);
      soundEngine.updateHydraulicFaultStrain(false, true);
      liveWorldState.pendingCoupleToggle = false;
      liveWorldState.pendingDockToggle = false;
      return;
    }

    // ------------------------------------------------------------------------
    // LECTURA HÍBRIDA TECLADO + WEB GAMEPAD API (60 FPS sin re-renders)
    // ------------------------------------------------------------------------
    const gp = pollGamepadInput();
    if (gp.edgeCycleCameraC) store.cycleCamera();
    if (gp.edgeSeatbeltB) store.toggleSeatbelt();
    if (gp.edgePauseP) store.togglePause();
    if (gp.edgeAutoLevelN) store.triggerAutoLevelForks(true);
    if (gp.edgeActionF) {
      if (
        store.telemetry.nearDockZone &&
        !store.telemetry.nearbyPalletCanEngage &&
        !store.telemetry.nearbyBayAligned
      ) {
        liveWorldState.pendingDockToggle = true;
      } else {
        liveWorldState.pendingCoupleToggle = true;
      }
    }

    const activeHorn = keys.horn || gp.hornHeld;
    if (activeHorn) {
      sim.hornPressedThisRun = true;
    }

    const pos = body.translation();
    const rot = body.rotation();
    tempQuat.set(rot.x, rot.y, rot.z, rot.w);
    tempForward.set(0, 0, -1).applyQuaternion(tempQuat).normalize();
    tempRight.set(1, 0, 0).applyQuaternion(tempQuat).normalize();
    tempEuler.setFromQuaternion(tempQuat, 'YXZ');

    // Detección de las 8 zonas operativas y superficie/fricción μ
    const inColdStorageZone = pos.x > 19.0 && pos.x < 30.5 && pos.z > 2.0 && pos.z < 16.0;
    const inWetZone = pos.x > -4.2 && pos.x < 4.2 && pos.z > -2.5 && pos.z < 2.5;
    const onDockPlate = pos.x > -2.4 && pos.x < 2.4 && pos.z > -20.4 && pos.z < -17.8;
    const inTrailerZone = pos.x > -2.0 && pos.x < 2.0 && pos.z < -19.5 && pos.z > -27.5;
    const nearDockZone = pos.x > -4.0 && pos.x < 4.0 && pos.z < -15.5 && pos.z > -20.2;
    const inDriveInZone = pos.x > -25.2 && pos.x < -21.8 && pos.z > -16.0 && pos.z < -8.2;
    const inRampZone = pos.x > 11.3 && pos.x < 16.3 && pos.z >= -5.1 && pos.z <= 5.1;
    const inIntersectionZone =
      (pos.x > -4.2 && pos.x < 4.2 && pos.z >= 3.2 && pos.z <= 6.2) ||
      (pos.x > -4.8 && pos.x < 4.8 && pos.z >= -8.3 && pos.z <= -5.2);
    const inParkingZone = pos.x > -2.6 && pos.x < 2.6 && pos.z >= 20.4 && pos.z <= 25.2;
    const inRestrictedZone = pos.x > 6.5 && pos.x < 10.5 && pos.z > 18.0 && pos.z < 22.0;

    let surfaceType: SurfaceType = 'dry-concrete';
    if (inColdStorageZone) surfaceType = 'cold-storage-frost';
    else if (inWetZone) surfaceType = 'wet-floor';
    else if (onDockPlate) surfaceType = 'steel-dockplate';

    const surface = getSurfaceDynamics(surfaceType);
    const faultMods = applyFaultModifiers(store.activeFault);

    const uphillDot = -tempForward.z;
    const crossSlopeDot = -tempRight.z;
    const rampPitchDeg = inRampZone ? THREE.MathUtils.radToDeg(RAMP_SLOPE_RAD) * uphillDot : 0;
    const rampRollDeg = inRampZone ? THREE.MathUtils.radToDeg(RAMP_SLOPE_RAD) * crossSlopeDot : 0;
    const rampFacingUphill = uphillDot > 0.25;

    // Bloqueo de supervisor (>6G) basado en Date.now() y Freno de Parqueo [K]
    const supervisorLockRemainingSec = Math.max(
      0,
      (store.supervisorLockUntilMs - Date.now()) / 1000
    );
    const driveLocked = store.parkingBrakeSet || supervisorLockRemainingSec > 0;

    const currentAttachedId = store.telemetry.attachedPalletId;
    const currentPalletObj = currentAttachedId
      ? store.pallets.find((p) => p.id === currentAttachedId) ?? null
      : null;
    const baseLoadMassKg = currentPalletObj
      ? currentPalletObj.weightKg + (currentPalletObj.hiddenExtraMassKg ?? 0)
      : 0;
    const effectiveLoadMassKg =
      store.telemetry.hasLoad
        ? baseLoadMassKg + faultMods.hiddenExtraLoadKg
        : 0;

    // Dirección trasera con sensibilidad dependiente de velocidad (Linde Steer Control)
    const steerLimitRad = computeSteerSensitivityLimitRad(sim.speedMs, gp.hasActiveInput);
    const rawSteerInput =
      Math.abs(gp.steerCommand) > 0.01
        ? gp.steerCommand
        : (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    sim.steerAngle = THREE.MathUtils.damp(
      sim.steerAngle,
      rawSteerInput * steerLimitRad,
      rawSteerInput !== 0 ? 7.8 : 9.8,
      delta
    );
    const ackermann = computeAckermannGeometry(sim.steerAngle);

    // Aceleración, frenado, Linde Curve Assist y tracción por superficie μ
    const curveAssist = computeCurveAssistMaxSpeedMs(
      sim.steerAngle,
      store.telemetry.hasLoad,
      store.activeAssistsEnabled
    );
    const nominalMaxFwd = keys.precision ? 1.15 : 3.8;
    const nominalMaxRev = keys.precision ? 0.92 : 2.75;
    const maxForwardMs = Math.min(nominalMaxFwd, curveAssist.maxSpeedMs);
    const maxReverseMs = Math.min(nominalMaxRev, curveAssist.maxSpeedMs);

    const driveAccelMs2 = Math.min(keys.precision ? 2.1 : 3.8, surface.maxDriveAccelMs2);
    const serviceBrakeDecelMs2 = surface.maxBrakeDecelMs2 * faultMods.brakeEffectiveness;
    const coastFrictionMs2 = Math.max(0.75, surface.mu * 2.2);

    const throttleFwd = gp.forwardThrottle > 0 ? gp.forwardThrottle : keys.forward ? 1 : 0;
    const throttleRev = gp.reverseThrottle > 0 ? gp.reverseThrottle : keys.backward ? 1 : 0;
    const isBraking = keys.brake || driveLocked;

    sim.prevSpeedMs = sim.speedMs;

    if (isBraking) {
      const decel = driveLocked
        ? Math.max(4.5, surface.maxBrakeDecelMs2)
        : serviceBrakeDecelMs2;
      if (Math.abs(sim.speedMs) <= decel * delta) {
        sim.speedMs = 0;
      } else {
        sim.speedMs -= Math.sign(sim.speedMs) * decel * delta;
      }
    } else if (throttleFwd > 0 && throttleRev === 0) {
      const target = maxForwardMs * throttleFwd;
      if (sim.speedMs < target) {
        sim.speedMs = Math.min(target, sim.speedMs + driveAccelMs2 * throttleFwd * delta);
      } else {
        // Reducción suave cuando Linde Curve Assist limita la curva
        sim.speedMs = THREE.MathUtils.damp(sim.speedMs, target, 4.5, delta);
      }
    } else if (throttleRev > 0 && throttleFwd === 0) {
      const target = -maxReverseMs * throttleRev;
      if (sim.speedMs > target) {
        sim.speedMs = Math.max(target, sim.speedMs - driveAccelMs2 * throttleRev * delta);
      } else {
        sim.speedMs = THREE.MathUtils.damp(sim.speedMs, target, 4.5, delta);
      }
    } else {
      if (Math.abs(sim.speedMs) <= coastFrictionMs2 * delta) {
        sim.speedMs = 0;
      } else {
        sim.speedMs -= Math.sign(sim.speedMs) * coastFrictionMs2 * delta;
      }
    }

    const longitudinalAccelMs2 =
      delta > 1e-4 ? (sim.speedMs - sim.prevSpeedMs) / delta : 0;

    if (sim.speedMs < -0.25) {
      soundEngine.playReverseBeep(performance.now());
    }

    // Estabilidad previa rápida para consultar bloqueo hidráulico de Linde Load Management
    const angularVelY =
      Math.abs(sim.speedMs) > 0.04
        ? (sim.speedMs / 1.65) * Math.tan(sim.steerAngle) * 1.12
        : 0;
    const lateralAccelMs2 = sim.speedMs * angularVelY;

    // Oscilación elástica amortiguada del mástil (semi-implícita estable)
    const mastExcitation = Math.abs(lateralAccelMs2) * 0.65 * Math.sign(lateralAccelMs2 || 1) +
      longitudinalAccelMs2 * 0.35;
    swayStateRef.current = StabilityEngine.stepMastSway(
      swayStateRef.current,
      sim.forkHeightM,
      effectiveLoadMassKg,
      mastExcitation,
      delta
    );

    const stability = StabilityEngine.calculate({
      truckMassKg: 3400,
      loadMassKg: effectiveLoadMassKg,
      forkHeightM: sim.forkHeightM,
      mastTiltDeg: sim.mastTiltDeg,
      loadCenterM: store.telemetry.loadCenterM,
      speedMs: sim.speedMs,
      angularVelRadS: angularVelY,
      rampPitchDeg,
      rampRollDeg,
      longitudinalAccelMs2,
      sideShiftM: sim.sideShiftM,
      palletLateralComM: currentPalletObj?.lateralComOffsetM ?? 0,
      sasActive: store.activeAssistsEnabled,
      activeAssistsEnabled: store.activeAssistsEnabled,
      mastSwayOffsetM: swayStateRef.current.offsetM,
      lowTireTiltBiasDeg: faultMods.lateralTiltBiasDeg,
    });

    // Hidráulica electro-hidráulica real + SAS Active Mast Control + Auto-Nivelación [N] + Fallas
    const sasMastCtrl = StabilityEngine.computeSasMastControl(
      sim.forkHeightM,
      effectiveLoadMassKg,
      store.activeAssistsEnabled
    );
    const liftSpeedBase = computeLiftSpeedMs(effectiveLoadMassKg, keys.precision);
    const tiltSpeed = (keys.precision ? 4.8 : 10.5) * sasMastCtrl.tiltSpeedFactor;
    const shiftSpeed = keys.precision ? 0.14 : 0.34;
    let isOperatingHydraulics = false;
    let isLiftingUp = false;

    const liftCmd = gp.liftCommand !== 0 ? gp.liftCommand : (keys.forkUp ? 1 : 0) - (keys.forkDown ? 1 : 0);
    const tiltCmd = gp.tiltCommand !== 0 ? gp.tiltCommand : (keys.tiltBack ? 1 : 0) - (keys.tiltForward ? 1 : 0);
    const shiftCmd =
      (keys.sideShiftRight || gp.sideShiftRight ? 1 : 0) -
      (keys.sideShiftLeft || gp.sideShiftLeft ? 1 : 0);

    const overloadLiftLocked =
      store.activeAssistsEnabled &&
      stability.loadAssistState === 'LOCKED_OVERLOAD' &&
      sim.forkHeightM >= 0.45;

    if (liftCmd > 0.05 && !overloadLiftLocked) {
      sim.forkHeightM = Math.min(3.5, sim.forkHeightM + liftSpeedBase * liftCmd * delta);
      isOperatingHydraulics = true;
      isLiftingUp = true;
    } else if (liftCmd < -0.05) {
      sim.forkHeightM = Math.max(0.1, sim.forkHeightM + liftSpeedBase * Math.abs(liftCmd) * -1 * 1.15 * delta);
      isOperatingHydraulics = true;
    }

    // Falla HYDRAULIC_PRESSURE_DROP: descenso involuntario lento del mástil
    if (faultMods.mastSinkRateMs > 0 && sim.forkHeightM > 0.1) {
      sim.forkHeightM = Math.max(0.1, sim.forkHeightM - faultMods.mastSinkRateMs * delta);
    }

    if (Math.abs(tiltCmd) > 0.05) {
      if (store.autoLevelRequested) {
        store.triggerAutoLevelForks(false);
      }
      sim.mastTiltDeg = THREE.MathUtils.clamp(
        sim.mastTiltDeg + tiltCmd * tiltSpeed * delta,
        sasMastCtrl.maxForwardTiltDeg,
        10
      );
      isOperatingHydraulics = true;
    } else if (store.autoLevelRequested) {
      sim.autoLevelUsed = true;
      sim.mastTiltDeg = THREE.MathUtils.damp(sim.mastTiltDeg, 0, 7.5, delta);
      isOperatingHydraulics = true;
      if (Math.abs(sim.mastTiltDeg) < 0.15) {
        sim.mastTiltDeg = 0;
        store.triggerAutoLevelForks(false);
      }
    } else if (sim.mastTiltDeg < sasMastCtrl.maxForwardTiltDeg) {
      sim.mastTiltDeg = THREE.MathUtils.damp(
        sim.mastTiltDeg,
        sasMastCtrl.maxForwardTiltDeg,
        5,
        delta
      );
    }

    if (shiftCmd !== 0) {
      sim.sideShiftM = THREE.MathUtils.clamp(
        sim.sideShiftM + shiftCmd * shiftSpeed * delta,
        -0.24,
        0.24
      );
      isOperatingHydraulics = true;
    }

    // Consumo energético electro-hidráulico (kW / Wh / %)
    const energy = stepEnergyConsumption({
      truckMassKg: 3400,
      loadMassKg: effectiveLoadMassKg,
      speedMs: sim.speedMs,
      accelMs2: longitudinalAccelMs2,
      rampPitchDeg,
      isLiftingUp,
      isOperatingAuxHydraulics: isOperatingHydraulics && !isLiftingUp,
      liftSpeedMs: liftSpeedBase,
      powerType: store.equipmentPowerType,
      currentBatteryPercent: sim.batteryOrFuelPercent,
      cumulativeEnergyWh: sim.cumulativeEnergyWh,
      dt: delta,
    });
    sim.batteryOrFuelPercent = energy.batteryOrFuelPercent;
    sim.cumulativeEnergyWh = energy.cumulativeEnergyWh;

    // Derrape lateral en superficies de baja fricción (zona húmeda / cámara fría)
    const tireGripCapMs2 = surface.mu * 9.81;
    const isLowMuSlipping =
      surface.mu <= 0.35 &&
      Math.abs(sim.speedMs) > 0.7 &&
      Math.abs(lateralAccelMs2) > tireGripCapMs2 * 0.6;
    const slipRatio = isLowMuSlipping
      ? Math.min(1.4, Math.abs(lateralAccelMs2) / Math.max(0.4, tireGripCapMs2))
      : 0;

    if (isLowMuSlipping) {
      const targetSlip = Math.sign(lateralAccelMs2) * Math.min(0.65, (0.38 - surface.mu) * 2.2 * Math.abs(sim.speedMs));
      sim.lateralSlipVelMs = THREE.MathUtils.damp(sim.lateralSlipVelMs, targetSlip, 4.5, delta);
    } else {
      sim.lateralSlipVelMs = THREE.MathUtils.damp(sim.lateralSlipVelMs, 0, 8.0, delta);
    }

    // Audio industrial reactivo
    soundEngine.updateMotor(sim.speedMs, store.equipmentPowerType, false);
    soundEngine.updateHydraulics(isOperatingHydraulics, false);
    soundEngine.updateTireSkid(slipRatio, false);
    soundEngine.updateHydraulicFaultStrain(
      store.activeFault !== 'NONE' || overloadLiftLocked,
      false
    );
    if (sim.forkHeightM <= 0.115 && Math.abs(sim.speedMs) > 0.65) {
      soundEngine.playForkScrape(Math.min(1.4, Math.abs(sim.speedMs) / 2.2));
    }

    // Deslizamiento físico de la tarima sobre horquillas (madera-acero μ=0.38)
    const forwardDecelMs2 = sim.speedMs > 0.1 ? Math.max(0, -longitudinalAccelMs2) : 0;
    const slipRes = stepPalletSlip({
      currentSlipM: sim.palletSlipM,
      forwardDecelMs2,
      rampPitchDeg,
      mastTiltDeg: sim.mastTiltDeg,
      hasLoad: store.telemetry.hasLoad,
      dt: delta,
    });
    sim.palletSlipM = slipRes.palletSlipM;

    if (slipRes.droppedFatal && !sim.fatalTriggered) {
      sim.fatalTriggered = true;
      const reason = `Deslizamiento de tarima (${sim.palletSlipM.toFixed(2)} m > 0.42 m) por frenado brusco o inclinación frontal del mástil.`;
      const fatalV = auditorRef.current.createFatalViolation(
        'FATAL_DROPPED_LOAD',
        reason,
        performance.now(),
        [pos.x, pos.z]
      );
      store.registerViolations([fatalV]);
      store.openDebriefing({ code: 'FATAL_DROPPED_LOAD', reason });
      return;
    }

    // Detección de Error Fatal: Volcamiento sostenido
    if (
      stability.status === 'TIPOVER' &&
      (stability.zmpMarginM < -0.04 || Math.abs(stability.ltr) >= 0.99)
    ) {
      sim.tipoverAccumSec += delta;
      if (sim.tipoverAccumSec > 0.45 && !sim.fatalTriggered) {
        sim.fatalTriggered = true;
        const reason =
          stability.warningReason ?? 'Centro de gravedad fuera del polígono de estabilidad.';
        const fatalV = auditorRef.current.createFatalViolation(
          'FATAL_OVERTURN',
          reason,
          performance.now(),
          [pos.x, pos.z]
        );
        store.registerViolations([fatalV]);
        store.openDebriefing({ code: 'FATAL_OVERTURN', reason });
        return;
      }
    } else {
      sim.tipoverAccumSec = Math.max(0, sim.tipoverAccumSec - delta * 2);
    }

    // Pórtico de altura máxima 2.60 m en z = -4.2
    const innerStageLift = Math.max(0, sim.forkHeightM - 1.15);
    const mastTopHeightM = pos.y + 2.25 + innerStageLift;
    const nearOverheadHazard =
      pos.x > -4.35 &&
      pos.x < 4.35 &&
      Math.abs(pos.z - OVERHEAD_BEAM_Z) < 2.2 &&
      mastTopHeightM > OVERHEAD_CLEARANCE_M;

    if (
      pos.x > -4.25 &&
      pos.x < 4.25 &&
      Math.abs(pos.z - OVERHEAD_BEAM_Z) < 0.72 &&
      mastTopHeightM > OVERHEAD_CLEARANCE_M
    ) {
      const pushDir = pos.z >= OVERHEAD_BEAM_Z ? 1 : -1;
      body.setTranslation({ x: pos.x, y: pos.y, z: OVERHEAD_BEAM_Z + pushDir * 0.78 }, true);
      sim.speedMs = -Math.sign(sim.speedMs || 1) * 0.4;
      liveWorldState.collisionShake = 0.26;
      soundEngine.playImpact(1.45);

      const v = auditorRef.current.createDiscreteViolation(
        'OVERHEAD_CLEARANCE_STRIKE',
        `El mástil (${mastTopHeightM.toFixed(2)} m) golpeó el pórtico aéreo (2.60 m). Descienda las horquillas antes de cruzar.`,
        performance.now(),
        [pos.x, pos.z]
      );
      if (v) store.registerViolations([v]);
    }

    // Aplicación física de velocidad en Rapier
    const vx = tempForward.x * sim.speedMs + tempRight.x * sim.lateralSlipVelMs;
    const vz = tempForward.z * sim.speedMs + tempRight.z * sim.lateralSlipVelMs;
    let vy = body.linvel().y;

    if (inRampZone) {
      const expectedFloorY = THREE.MathUtils.clamp((5.0 - pos.z) / 10.0, 0, 1.0);
      if (Math.abs(pos.y - expectedFloorY) < 0.32) {
        vy = -0.1 * vz + (expectedFloorY - pos.y) * 6.0;
      }
    }

    body.setLinvel({ x: vx, y: vy, z: vz }, true);
    body.setAngvel({ x: 0, y: angularVelY, z: 0 }, true);

    // Animaciones 3D a 60 FPS (sin re-renders)
    if (innerMastRef.current) innerMastRef.current.position.y = innerStageLift;
    if (carriageRef.current) carriageRef.current.position.y = sim.forkHeightM;
    if (sideShiftRef.current) sideShiftRef.current.position.x = sim.sideShiftM;
    if (mastPivotRef.current) {
      mastPivotRef.current.rotation.x = THREE.MathUtils.degToRad(sim.mastTiltDeg);
    }
    if (mastSwayGroupRef.current) {
      mastSwayGroupRef.current.position.x = swayStateRef.current.offsetM;
    }
    if (attachedPalletGroupRef.current) {
      attachedPalletGroupRef.current.position.z = -0.68 - sim.palletSlipM;
    }

    if (rearLeftWheelSteerRef.current && rearRightWheelSteerRef.current) {
      rearLeftWheelSteerRef.current.rotation.y = -ackermann.leftWheelRad;
      rearRightWheelSteerRef.current.rotation.y = -ackermann.rightWheelRad;
    }
    if (steeringWheelRef.current) steeringWheelRef.current.rotation.y = sim.steerAngle * 3.8;

    const frontSpinDelta = (-sim.speedMs * delta) / 0.34;
    const rearSpinDelta = (-sim.speedMs * delta) / 0.25;
    if (frontLeftWheelRef.current) frontLeftWheelRef.current.rotation.x += frontSpinDelta;
    if (frontRightWheelRef.current) frontRightWheelRef.current.rotation.x += frontSpinDelta;
    if (rearLeftWheelSpinRef.current) rearLeftWheelSpinRef.current.rotation.x += rearSpinDelta;
    if (rearRightWheelSpinRef.current) rearRightWheelSpinRef.current.rotation.x += rearSpinDelta;
    if (beaconRef.current) beaconRef.current.rotation.y += delta * 11;

    // BlueSpot™ ground projection (3.5 m adelante o atrás según sentido de marcha)
    if (blueSpotGroupRef.current) {
      const targetZ = sim.speedMs < -0.15 ? 4.4 : -4.4;
      blueSpotGroupRef.current.position.z = THREE.MathUtils.damp(
        blueSpotGroupRef.current.position.z,
        targetZ,
        8,
        delta
      );
    }

    // Arco dinámico de barrido trasero del contrapeso cuando |steeringAngleDeg| > 15°
    const steerDeg = THREE.MathUtils.radToDeg(sim.steerAngle);
    if (tailSweepGroupRef.current) {
      const showSweep = Math.abs(steerDeg) > 15;
      tailSweepGroupRef.current.visible = showSweep;
      if (showSweep) {
        const sweepScale = Math.min(2.1, 1.0 + ackermann.tailProtrusionM * 0.65);
        tailSweepGroupRef.current.scale.set(sweepScale, 1, sweepScale);
        tailSweepGroupRef.current.rotation.y = sim.steerAngle > 0 ? 0.35 : -0.35;
      }
    }

    if (visualGroupRef.current) {
      const targetPitch =
        (inRampZone ? RAMP_SLOPE_RAD * uphillDot : 0) +
        THREE.MathUtils.clamp(-longitudinalAccelMs2 * 0.012, -0.04, 0.04);
      const targetRoll =
        THREE.MathUtils.clamp(-stability.cgX * 0.11, -0.24, 0.24) +
        (inRampZone ? RAMP_SLOPE_RAD * crossSlopeDot : 0) +
        THREE.MathUtils.degToRad(faultMods.lateralTiltBiasDeg * 0.55);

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

    // SIF & detección de atropello contra 2 peatones y montacargas IA
    tempAgents[0].x = liveWorldState.pedestrianPos.x;
    tempAgents[0].z = liveWorldState.pedestrianPos.z;
    tempAgents[0].vx = liveWorldState.pedestrianVel.vx;
    tempAgents[0].vz = liveWorldState.pedestrianVel.vz;
    tempAgents[1].x = liveWorldState.pedestrian2Pos.x;
    tempAgents[1].z = liveWorldState.pedestrian2Pos.z;
    tempAgents[1].vx = liveWorldState.pedestrian2Vel.vx;
    tempAgents[1].vz = liveWorldState.pedestrian2Vel.vz;
    tempAgents[2].x = liveWorldState.aiForkliftPos.x;
    tempAgents[2].z = liveWorldState.aiForkliftPos.z;
    tempAgents[2].vx = liveWorldState.aiForkliftVel.vx;
    tempAgents[2].vz = liveWorldState.aiForkliftVel.vz;

    const sif = computeSifMetrics({
      forkliftX: pos.x,
      forkliftZ: pos.z,
      forkliftYawRad: tempEuler.y,
      speedMs: sim.speedMs,
      surfaceMu: surface.mu,
      agents: tempAgents,
    });

    if (sif.sifLevel === 'HIGH') {
      soundEngine.playSifPulseAlert(true, performance.now());
    }
    if (sif.pedestrianStrike && !sim.fatalTriggered) {
      sim.fatalTriggered = true;
      const reason = 'Contacto físico con peatón en pasillo de bodega (Evento SIF Fatal).';
      const fatalV = auditorRef.current.createFatalViolation(
        'FATAL_PEDESTRIAN_STRIKE',
        reason,
        performance.now(),
        [pos.x, pos.z]
      );
      store.registerViolations([fatalV]);
      store.openDebriefing({ code: 'FATAL_PEDESTRIAN_STRIKE', reason });
      return;
    }

    const pedestrianDistanceM = Math.min(
      Math.hypot(pos.x - liveWorldState.pedestrianPos.x, pos.z - liveWorldState.pedestrianPos.z),
      Math.hypot(pos.x - liveWorldState.pedestrian2Pos.x, pos.z - liveWorldState.pedestrian2Pos.z)
    );
    const aiForkliftDistanceM = Math.hypot(
      pos.x - liveWorldState.aiForkliftPos.x,
      pos.z - liveWorldState.aiForkliftPos.z
    );

    // Registro continuo en TelemetryEngine y ReplayRecorder (10 Hz)
    const elapsedSec = activeTelemetrySession.getElapsedSec() + delta;
    activeTelemetrySession.step({
      dt: delta,
      tSec: elapsedSec,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      yawRad: tempEuler.y,
      speedMs: sim.speedMs,
      reversing: sim.speedMs < -0.15,
      braking: isBraking,
      forkHeightM: sim.forkHeightM,
      mastTiltDeg: sim.mastTiltDeg,
      sideShiftM: sim.sideShiftM,
      hydraulicsActive: isOperatingHydraulics,
      hasLoad: store.telemetry.hasLoad,
      loadWeightKg: effectiveLoadMassKg,
      palletSlipM: sim.palletSlipM,
      stabilityMarginPercent: stability.marginPercent,
      zmpMarginM: stability.zmpMarginM,
      ltr: stability.ltr,
      longitudinalAccelMs2,
      lateralAccelMs2,
      sasEngaged: stability.sasEngaged,
      curveAssistActive: curveAssist.isLimiting && store.activeAssistsEnabled,
      loadAssistState: stability.loadAssistState,
      instantPowerKw: energy.instantPowerKw,
      energyDeltaWh: energy.deltaEnergyWh,
      sifRiskLevel: sif.sifLevel,
      minTtcSec: sif.minTtcSec,
      seatbeltFastened: store.telemetry.seatbeltFastened,
      surfaceMu: surface.mu,
      surfaceType,
      tireSlipRatio: slipRatio,
      isLowMuSlipping,
    });

    if (
      Math.hypot(longitudinalAccelMs2, lateralAccelMs2) > 0.38 * 9.81 &&
      performance.now() - sim.lastHarshEventMs > 2500
    ) {
      sim.lastHarshEventMs = performance.now();
      activeTelemetrySession.recordHarshEvent(
        Math.abs(longitudinalAccelMs2) >= Math.abs(lateralAccelMs2) ? 'braking' : 'cornering'
      );
    }

    replayRecorder.recordSampleIfDue({
      tSec: elapsedSec,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      yawRad: tempEuler.y,
      speedMs: sim.speedMs,
      steerAngleRad: sim.steerAngle,
      forkHeightM: sim.forkHeightM,
      mastTiltDeg: sim.mastTiltDeg,
      sideShiftM: sim.sideShiftM,
      mastSwayOffsetM: swayStateRef.current.offsetM,
      hasLoad: store.telemetry.hasLoad,
      palletSlipM: sim.palletSlipM,
    });

    // Proximidad a tarimas y bahías
    let nearbyPalletId: string | null = null;
    let nearbyPalletCanEngage = false;
    let nearbyPalletReason: string | null = null;
    let nearbyPalletDistM = 99;
    let nearbyPalletAngDeg = 0;

    let nearbyBayId: string | null = null;
    let nearbyBayAligned = false;
    let nearbyBayDistM = 99;
    let nearbyBayAngDeg = 0;

    if (!currentAttachedId) {
      let bestDist = 2.4;
      for (const p of store.pallets) {
        if (p.state === 'attached') continue;
        const horizDist = Math.hypot(
          p.position[0] - tempForkWorld.x,
          p.position[2] - tempForkWorld.z
        );
        if (horizDist < bestDist) {
          bestDist = horizDist;
          nearbyPalletId = p.id;
          nearbyPalletDistM = horizDist;
          nearbyPalletAngDeg = normalizeAngleDiffDeg(tempEuler.y, p.rotationY);
          const forkWorldY = pos.y + sim.forkHeightM;
          const heightDiff = Math.abs(forkWorldY - (p.position[1] + 0.16));
          const lowSpeed = Math.abs(sim.speedMs) < 0.45;

          if (!lowSpeed) {
            nearbyPalletReason = 'Detenga el equipo para acoplar horquillas';
          } else if (heightDiff > 0.3) {
            nearbyPalletReason = `Nivele horquillas a ${(p.position[1] + 0.15).toFixed(2)} m`;
          } else if (horizDist > 1.35) {
            nearbyPalletReason = 'Acerque horquillas o ajuste desplazador lateral [Z/X]';
          } else {
            nearbyPalletCanEngage = true;
            nearbyPalletReason = null;
          }
        }
      }
    } else {
      let bestBayDist = 2.7;
      for (const bay of STORAGE_BAYS) {
        const horizDist = Math.hypot(
          bay.position[0] - tempForkWorld.x,
          bay.position[2] - tempForkWorld.z
        );
        if (horizDist < bestBayDist) {
          bestBayDist = horizDist;
          nearbyBayId = bay.id;
          nearbyBayDistM = horizDist;
          nearbyBayAngDeg = normalizeAngleDiffDeg(tempEuler.y, getBayExpectedYaw(bay.approachAxis));
          const forkWorldY = pos.y + sim.forkHeightM;
          const heightOk = Math.abs(forkWorldY - (bay.position[1] + 0.14)) < 0.36;
          const distOk = horizDist < 1.45;
          const slowOk = Math.abs(sim.speedMs) < 0.45;
          nearbyBayAligned = heightOk && distOk && slowOk;
        }
      }
    }

    // Solicitud discreta de cuñas y plancha de andén [F]
    if (liveWorldState.pendingDockToggle) {
      liveWorldState.pendingDockToggle = false;
      if (nearDockZone) {
        store.toggleDockSecurement();
      }
    }

    // Solicitud discreta de acople / estiba [F]
    if (liveWorldState.pendingCoupleToggle) {
      liveWorldState.pendingCoupleToggle = false;
      if (!currentAttachedId && nearbyPalletId && nearbyPalletCanEngage) {
        const targetPallet = store.pallets.find((p) => p.id === nearbyPalletId);
        if (targetPallet) {
          if (
            targetPallet.isOverloadTrap ||
            targetPallet.weightKg > stability.effectiveCapacityKg
          ) {
            store.registerViolations([
              {
                id: `OVERLOAD_DERATING-${performance.now()}`,
                code: 'OVERLOAD_DERATING',
                title: `Sobrecarga Bloqueada: ${targetPallet.weightKg} kg`,
                detail: `La tarima ${targetPallet.code} (centro ${targetPallet.loadCenterM}m) supera la capacidad efectiva (${stability.effectiveCapacityKg} kg). Rechace cargas fuera de placa.`,
                normReference: 'CPE Punto #1 — Límites de Carga y Derating',
                severity: 'critical',
                pointsDeducted: 12,
                timestamp: performance.now(),
                worldPos: [pos.x, pos.z],
              },
            ]);
          } else {
            sim.palletSlipM = 0;
            const errCm = Number(Math.min(28, nearbyPalletDistM * 18).toFixed(1));
            const errDeg = Number(Math.min(18, nearbyPalletAngDeg * 0.5).toFixed(1));
            activeTelemetrySession.recordPickup(errCm, errDeg, pos.x, pos.z, elapsedSec);
            store.updateTelemetry({
              lastStackingHorizErrorCm: errCm,
              lastStackingAngularErrorDeg: errDeg,
            });
            store.attachPallet(targetPallet.id);
          }
        }
      } else if (currentAttachedId && Math.abs(sim.speedMs) < 0.45) {
        if (nearbyBayId && nearbyBayAligned) {
          const bay = STORAGE_BAYS.find((b) => b.id === nearbyBayId)!;
          const errCm = Number(Math.min(25, nearbyBayDistM * 16).toFixed(1));
          const errDeg = Number(Math.min(18, nearbyBayAngDeg * 0.45).toFixed(1));
          activeTelemetrySession.recordStow(errCm, errDeg, bay.position[0], bay.position[2], elapsedSec);
          store.updateTelemetry({
            lastStackingHorizErrorCm: errCm,
            lastStackingAngularErrorDeg: errDeg,
          });
          sim.palletSlipM = 0;
          store.releasePallet(currentAttachedId, [...bay.position], tempEuler.y, bay.id);
        } else if (sim.forkHeightM <= 0.35) {
          const floorY = inRampZone
            ? THREE.MathUtils.clamp((5.0 - tempForkWorld.z) / 10.0, 0, 1.0)
            : pos.y > 0.7
              ? 1.0
              : 0.0;
          sim.palletSlipM = 0;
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
              worldPos: [pos.x, pos.z],
            },
          ]);
        }
      }
    }

    // Seguimiento de distancia en reversa con carga alta (M3)
    if (currentPalletObj?.isTallLoad && sim.speedMs < -0.2) {
      sim.reverseWithTallLoadDistM += Math.abs(sim.speedMs) * delta;
    }

    // Sacudida de cámara tras impacto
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

    // Cámaras (incluye cámara trasera / reversa con R o cameraMode === 'reverse')
    if (store.cameraMode !== 'orbit') {
      const effectiveReverseLook =
        store.quickReverseCameraActive || store.cameraMode === 'reverse';
      if (effectiveReverseLook) {
        tempOffset.set(0, 1.62, 0.45).applyQuaternion(tempQuat);
        tempTargetOffset.set(0, 1.05, 6.5).applyQuaternion(tempQuat);
        desiredCamPos.copy(tempPos).add(tempOffset);
        cameraTarget.copy(tempPos).add(tempTargetOffset);
      } else if (store.cameraMode === 'third-person') {
        tempOffset.set(0, 3.55, 6.1).applyQuaternion(tempQuat);
        tempTargetOffset.set(0, 1.15, -1.2).applyQuaternion(tempQuat);
        desiredCamPos.copy(tempPos).add(tempOffset);
        cameraTarget.copy(tempPos).add(tempTargetOffset);
      } else if (store.cameraMode === 'cabin') {
        tempOffset.set(0, 1.52, 0.14).applyQuaternion(tempQuat);
        tempTargetOffset.set(0, 1.22, -5.5).applyQuaternion(tempQuat);
        desiredCamPos.copy(tempPos).add(tempOffset);
        cameraTarget.copy(tempPos).add(tempTargetOffset);
      } else if (store.cameraMode === 'forks') {
        tempOffset
          .set(0.46 + sim.sideShiftM, sim.forkHeightM + 0.56, -0.85)
          .applyQuaternion(tempQuat);
        tempTargetOffset
          .set(sim.sideShiftM, sim.forkHeightM + 0.15, -4.6)
          .applyQuaternion(tempQuat);
        desiredCamPos.copy(tempPos).add(tempOffset);
        cameraTarget.copy(tempPos).add(tempTargetOffset);
      } else if (store.cameraMode === 'top-down') {
        desiredCamPos.set(pos.x, 18.0, pos.z + 2.4);
        cameraTarget.set(pos.x, 0, pos.z);
      }

      if (liveWorldState.collisionShake > 0) {
        const s = liveWorldState.collisionShake;
        desiredCamPos.x += (Math.random() - 0.5) * s;
        desiredCamPos.y += (Math.random() - 0.5) * s;
      }

      camera.position.lerp(desiredCamPos, 1 - Math.exp(-7.8 * delta));
      camera.lookAt(cameraTarget);
    }

    // ------------------------------------------------------------------------
    // SINCRONIZACIÓN CON ZUSTAND (~13 Hz, nunca 60 FPS)
    // ------------------------------------------------------------------------
    const nowMs = state.clock.elapsedTime * 1000;
    if (nowMs - sim.lastHudSync > 75) {
      sim.lastHudSync = nowMs;
      const speedKmh = Number((sim.speedMs * 3.6).toFixed(1));

      const nextTelemetry = {
        ...store.telemetry,
        speedKmh,
        rawSpeedMs: sim.speedMs,
        steeringAngleDeg: Math.round(steerDeg),
        forkHeightM: Number(sim.forkHeightM.toFixed(2)),
        mastTiltDeg: Number(sim.mastTiltDeg.toFixed(1)),
        sideShiftM: Number(sim.sideShiftM.toFixed(2)),
        mastTopHeightM: Number(mastTopHeightM.toFixed(2)),
        forkliftYawRad: tempEuler.y,
        braking: isBraking,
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
        honking: activeHorn,
        nearbyPalletId,
        nearbyPalletCanEngage,
        nearbyPalletReason,
        nearbyBayId,
        nearbyBayAligned,
        position: [
          Number(pos.x.toFixed(1)),
          Number(pos.y.toFixed(1)),
          Number(pos.z.toFixed(1)),
        ] as [number, number, number],
        stability,
        surfaceType,
        surfaceFrictionMu: surface.mu,
        inColdStorageZone,
        inTrailerZone,
        inDriveInZone,
        nearDockZone,
        dockChocksPlaced: store.dockChocksPlaced,
        dockPlateDeployed: store.dockPlateDeployed,
        parkingBrakeSet: store.parkingBrakeSet,
        activeAssistsEnabled: store.activeAssistsEnabled,
        curveAssistActive: curveAssist.isLimiting && store.activeAssistsEnabled,
        curveSpeedCapKmh: Number(Math.min(18, curveAssist.maxSpeedMs * 3.6).toFixed(1)),
        mastTransparentMode: store.mastTransparentMode,
        autoLevelActive: store.autoLevelRequested,
        quickReverseLook: store.quickReverseCameraActive,
        activeFault: store.activeFault,
        supervisorLockRemainingSec: Number(supervisorLockRemainingSec.toFixed(1)),
        palletSlipM: Number(sim.palletSlipM.toFixed(3)),
        batteryOrFuelPercent: Number(sim.batteryOrFuelPercent.toFixed(1)),
        instantPowerKw: Number(energy.instantPowerKw.toFixed(2)),
        cumulativeEnergyWh: Number(sim.cumulativeEnergyWh.toFixed(1)),
        gamepadConnected: liveWorldState.gamepadConnected,
        gamepadId: liveWorldState.gamepadId,
        aiForkliftDistanceM: Number(aiForkliftDistanceM.toFixed(2)),
        minTtcSec: Number(sif.minTtcSec.toFixed(1)),
        sifRiskLevel: sif.sifLevel,
        tailProtrusionM: Number(ackermann.tailProtrusionM.toFixed(2)),
        turningRadiusM: Number.isFinite(ackermann.turningRadiusM)
          ? Number(ackermann.turningRadiusM.toFixed(2))
          : 0,
        rearWheelAnglesRad: [ackermann.leftWheelRad, ackermann.rightWheelRad] as [number, number],
      };

      store.updateTelemetry(nextTelemetry);

      const newViolations = auditorRef.current.evaluate({
        telemetry: nextTelemetry,
        isOperatingHydraulics,
        inspectionCompleted: store.inspectionCompleted,
        nowMs: performance.now(),
        isTallLoadBlockingForwardView: Boolean(currentPalletObj?.isTallLoad),
        dynamicAgents: tempAgents,
        longitudinalAccelMs2,
        lateralAccelMs2,
        surfaceMu: surface.mu,
      });
      if (newViolations.length > 0) {
        store.registerViolations(newViolations);
      }

      // Evaluación progresiva de las 10 Misiones + Examen Integral 3D
      const mId = store.activeMissionId;
      if (inIntersectionZone && activeHorn) {
        if (!sim.honkedAtIntersection) {
          activeTelemetrySession.recordHornAtIntersection();
        }
        sim.honkedAtIntersection = true;
      }
      if (inWetZone && Math.abs(speedKmh) > 0.5 && Math.abs(speedKmh) <= 4.5) {
        sim.wetZoneCrossedClean = true;
      }

      const pal = (id: string) => store.pallets.find((p) => p.id === id);

      if (mId === 'm1-safety-circuit') {
        if (store.inspectionCompleted) store.markMissionStep('s-preop');
        if (nextTelemetry.seatbeltFastened) store.markMissionStep('s-belt');
        if (sim.honkedAtIntersection) store.markMissionStep('s-horn');
        if (sim.wetZoneCrossedClean && pos.z < -2.6) store.markMissionStep('s-wet');
        if (inParkingZone && Math.abs(speedKmh) < 0.3 && sim.forkHeightM <= 0.28) {
          store.markMissionStep('s-park');
        }
      } else if (mId === 'm2-wide-leveling') {
        if (store.inspectionCompleted && nextTelemetry.seatbeltFastened) {
          store.markMissionStep('m2-prep');
        }
        if (sim.autoLevelUsed || Math.abs(sim.mastTiltDeg) <= 0.3) {
          store.markMissionStep('m2-level');
        }
        if (currentAttachedId === 'PAL-04') store.markMissionStep('m2-pickup');
        if (pal('PAL-04')?.placedBayId === 'BAY-A1') store.markMissionStep('m2-stow');
      } else if (mId === 'm3-obstructed-reverse') {
        if (store.inspectionCompleted && nextTelemetry.seatbeltFastened) {
          store.markMissionStep('m3-prep');
        }
        if (currentAttachedId === 'PAL-05') store.markMissionStep('m3-pickup');
        if (sim.reverseWithTallLoadDistM >= 10) store.markMissionStep('m3-reverse');
        if (pal('PAL-05')?.placedBayId === 'BAY-B1') store.markMissionStep('m3-stow');
      } else if (mId === 'm2-rack-stowing') {
        if (store.inspectionCompleted && nextTelemetry.seatbeltFastened) {
          store.markMissionStep('s-prep');
        }
        if (currentAttachedId === 'PAL-01') {
          store.markMissionStep('s-pickup');
          if (pos.z < -4.5 && sim.forkHeightM <= 0.32) store.markMissionStep('s-transport');
        }
        if (pal('PAL-01')?.placedBayId === 'BAY-B2') store.markMissionStep('s-stow');
      } else if (mId === 'm5-drive-in') {
        if (store.inspectionCompleted && nextTelemetry.seatbeltFastened) {
          store.markMissionStep('m5-prep');
        }
        if (currentAttachedId === 'PAL-06') store.markMissionStep('m5-pickup');
        if (inDriveInZone) {
          sim.enteredDriveInAligned = true;
          store.markMissionStep('m5-enter');
        }
        if (pal('PAL-06')?.placedBayId === 'DRIVEIN-01' && pos.z > -8.2) {
          store.markMissionStep('m5-stow');
        }
      } else if (mId === 'm6-dock-trailer') {
        if (store.inspectionCompleted && nextTelemetry.seatbeltFastened) {
          store.markMissionStep('m6-prep');
        }
        if (store.dockChocksPlaced && store.dockPlateDeployed) {
          store.markMissionStep('m6-chocks');
        }
        if (currentAttachedId === 'PAL-07') store.markMissionStep('m6-pickup');
        if (pal('PAL-07')?.placedBayId === 'TRAILER-01') store.markMissionStep('m6-stow');
      } else if (mId === 'm3-ramp-delivery') {
        if (store.inspectionCompleted && nextTelemetry.seatbeltFastened) {
          store.markMissionStep('s-prep');
        }
        if (currentAttachedId === 'PAL-02') {
          store.markMissionStep('s-pickup');
          if (inRampZone && rampFacingUphill && Math.abs(steerDeg) <= 10) {
            sim.rampClimbedClean = true;
          }
          if (sim.rampClimbedClean && pos.z < -5.2 && pos.y >= 0.85) {
            store.markMissionStep('s-ramp');
          }
        }
        if (pal('PAL-02')?.placedBayId === 'DOCK-01') store.markMissionStep('s-dock');
      } else if (mId === 'm8-cold-wet') {
        if (store.inspectionCompleted && nextTelemetry.seatbeltFastened) {
          store.markMissionStep('m8-prep');
        }
        if (currentAttachedId === 'PAL-08') store.markMissionStep('m8-pickup');
        if (inColdStorageZone) {
          sim.enteredColdClean = true;
          store.markMissionStep('m8-cold-entry');
        }
        if (pal('PAL-08')?.placedBayId === 'COLD-01') store.markMissionStep('m8-stow');
      } else if (mId === 'm9-live-traffic-sif') {
        if (store.inspectionCompleted && nextTelemetry.seatbeltFastened) {
          store.markMissionStep('m9-prep');
        }
        if (currentAttachedId === 'PAL-09') store.markMissionStep('m9-pickup');
        if (sim.honkedAtIntersection || sim.hornPressedThisRun) {
          store.markMissionStep('m9-horn');
        }
        if (pal('PAL-09')?.placedBayId === 'BAY-A3') store.markMissionStep('m9-stow');
      } else if (mId === 'm10-fault-crisis') {
        if (nextTelemetry.seatbeltFastened) store.markMissionStep('m10-belt');
        if (pal('PAL-10')?.placedBayId === 'STAGE-01' || (currentAttachedId === 'PAL-10' && sim.forkHeightM <= 0.28)) {
          sim.faultLoadSecured = true;
          store.markMissionStep('m10-safe-load');
        }
        if (
          inParkingZone &&
          Math.abs(speedKmh) < 0.3 &&
          sim.forkHeightM <= 0.28 &&
          store.parkingBrakeSet
        ) {
          sim.faultParkedSafe = true;
          store.markMissionStep('m10-park-brake');
        }
        if (store.activeFault === 'NONE' && store.taggedOut) {
          store.markMissionStep('m10-tagout');
        }
      } else if (mId === 'm4-pro-certification') {
        if (store.inspectionCompleted && nextTelemetry.seatbeltFastened) {
          store.markMissionStep('c-prep');
        }
        if (sim.honkedAtIntersection && sim.wetZoneCrossedClean) {
          store.markMissionStep('c-horn');
        }
        if (pal('PAL-01')?.placedBayId === 'BAY-B2') store.markMissionStep('c-rack');
        if (pal('PAL-02')?.placedBayId === 'DOCK-01') store.markMissionStep('c-ramp');
        if (
          pal('PAL-01')?.placedBayId === 'BAY-B2' &&
          pal('PAL-02')?.placedBayId === 'DOCK-01' &&
          inParkingZone &&
          Math.abs(speedKmh) < 0.3 &&
          sim.forkHeightM <= 0.28 &&
          store.parkingBrakeSet
        ) {
          store.markMissionStep('c-park');
        }
      }
    }
  });

  const cgColor = sasEngaged
    ? '#38BDF8'
    : stabilityStatus === 'SAFE'
      ? '#10B981'
      : stabilityStatus === 'CAUTION'
        ? '#F59E0B'
        : '#EF4444';

  const laserColor = nearbyPalletCanEngage || nearbyBayAligned ? '#10B981' : '#F59E0B';
  const showTransparentMast = mastTransparentMode;
  const mastOpacity = showTransparentMast ? 0.28 : 1;

  const displayedAttachedPallet = attachedPallet ?? (replayActive && simStateRef.current.replayHasLoad
    ? pallets[0]
    : null);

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
          <meshStandardMaterial
            map={textures.hazardYellow.map}
            normalMap={textures.hazardYellow.normalMap}
            roughnessMap={textures.hazardYellow.roughnessMap}
            roughness={0.5}
          />
        </mesh>

        {/* Luces Traseras Reactivas */}
        {[-0.46, 0.46].map((x, idx) => (
          <group key={`tail-${idx}`} position={[x, 0.82, 1.27]}>
            <mesh>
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

        {cameraMode !== 'cabin' && cameraMode !== 'reverse' && (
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

        {/* Pórtico ROPS (Postes frontales semitransparentes en modo O) */}
        {[
          { p: [-0.54, 1.38, -0.46] as [number, number, number], front: true },
          { p: [0.54, 1.38, -0.46] as [number, number, number], front: true },
          { p: [-0.54, 1.38, 0.82] as [number, number, number], front: false },
          { p: [0.54, 1.38, 0.82] as [number, number, number], front: false },
        ].map((post, idx) => (
          <mesh key={idx} position={post.p} castShadow={!showTransparentMast}>
            <boxGeometry args={[0.075, 1.32, 0.075]} />
            <meshStandardMaterial
              color="#1E293B"
              metalness={0.55}
              roughness={0.38}
              transparent={post.front && showTransparentMast}
              opacity={post.front ? mastOpacity : 1}
              depthWrite={!(post.front && showTransparentMast)}
            />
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
          <meshStandardMaterial color="#94A3B8" metalness={0.95} roughness={0.08} />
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

        {/* Ruedas Motrices Delanteras y Directrices Traseras Ackermann */}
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
        <group ref={rearLeftWheelSteerRef} position={[-0.52, 0.25, 0.8]}>
          <mesh ref={rearLeftWheelSpinRef} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.25, 0.25, 0.18, 16]} />
            <meshStandardMaterial color="#0F172A" roughness={0.88} />
          </mesh>
        </group>
        <group ref={rearRightWheelSteerRef} position={[0.52, 0.25, 0.8]}>
          <mesh ref={rearRightWheelSpinRef} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.25, 0.25, 0.18, 16]} />
            <meshStandardMaterial color="#0F172A" roughness={0.88} />
          </mesh>
        </group>

        {/* Mástil Telescópico + Oscilación Elástica + Desplazador Lateral + Semitransparencia [O] */}
        <group ref={mastPivotRef} position={[0, 0.2, -1.04]}>
          <group ref={mastSwayGroupRef}>
            {[-0.4, 0.4].map((x, idx) => (
              <mesh key={`outer-rail-${idx}`} position={[x, 1.02, 0]} castShadow={!showTransparentMast}>
                <boxGeometry args={[0.1, 2.05, 0.14]} />
                <meshStandardMaterial
                  map={textures.brushedMetal.map}
                  normalMap={textures.brushedMetal.normalMap}
                  roughnessMap={textures.brushedMetal.roughnessMap}
                  color="#1E293B"
                  metalness={0.65}
                  roughness={0.35}
                  transparent={showTransparentMast}
                  opacity={mastOpacity}
                  depthWrite={!showTransparentMast}
                />
              </mesh>
            ))}
            <mesh position={[0, 2.02, 0]}>
              <boxGeometry args={[0.88, 0.08, 0.12]} />
              <meshStandardMaterial
                color="#1E293B"
                metalness={0.6}
                transparent={showTransparentMast}
                opacity={mastOpacity}
                depthWrite={!showTransparentMast}
              />
            </mesh>

            <group ref={innerMastRef} position={[0, 0, -0.02]}>
              {[-0.3, 0.3].map((x, idx) => (
                <mesh key={`inner-rail-${idx}`} position={[x, 1.02, 0]} castShadow={!showTransparentMast}>
                  <boxGeometry args={[0.075, 2.02, 0.1]} />
                  <meshStandardMaterial
                    color="#334155"
                    metalness={0.7}
                    roughness={0.3}
                    transparent={showTransparentMast}
                    opacity={mastOpacity}
                    depthWrite={!showTransparentMast}
                  />
                </mesh>
              ))}
              <mesh position={[0, 0.98, 0.04]}>
                <cylinderGeometry args={[0.052, 0.052, 1.95, 14]} />
                <meshStandardMaterial
                  color="#CBD5E1"
                  metalness={0.9}
                  roughness={0.15}
                  transparent={showTransparentMast}
                  opacity={mastOpacity}
                  depthWrite={!showTransparentMast}
                />
              </mesh>
              {[-0.14, 0.14].map((x, idx) => (
                <mesh key={`chain-${idx}`} position={[x, 1.0, -0.02]}>
                  <boxGeometry args={[0.024, 1.96, 0.024]} />
                  <meshStandardMaterial
                    color="#64748B"
                    metalness={0.8}
                    roughness={0.4}
                    transparent={showTransparentMast}
                    opacity={mastOpacity}
                    depthWrite={!showTransparentMast}
                  />
                </mesh>
              ))}
            </group>

            <group ref={carriageRef} position={[0, 0.18, -0.09]}>
              <mesh position={[0, 0.12, 0.02]}>
                <boxGeometry args={[1.02, 0.14, 0.05]} />
                <meshStandardMaterial
                  color="#1E293B"
                  metalness={0.6}
                  transparent={showTransparentMast}
                  opacity={mastOpacity}
                  depthWrite={!showTransparentMast}
                />
              </mesh>

              <group ref={sideShiftRef} position={[0, 0, 0]}>
                <mesh position={[0, 0.34, 0]} castShadow={!showTransparentMast}>
                  <boxGeometry args={[1.06, 0.68, 0.055]} />
                  <meshStandardMaterial
                    color="#334155"
                    metalness={0.55}
                    roughness={0.4}
                    transparent={showTransparentMast}
                    opacity={mastOpacity}
                    depthWrite={!showTransparentMast}
                  />
                </mesh>

                {[-0.32, 0.32].map((x, idx) => (
                  <group key={`fork-${idx}`} position={[x, 0, 0]}>
                    <mesh position={[0, 0.2, -0.05]} castShadow>
                      <boxGeometry args={[0.12, 0.42, 0.05]} />
                      <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.28} />
                    </mesh>
                    <mesh position={[0, 0.02, -0.62]} castShadow>
                      <boxGeometry args={[0.12, 0.048, 1.18]} />
                      <meshStandardMaterial
                        map={textures.brushedMetal.map}
                        normalMap={textures.brushedMetal.normalMap}
                        roughnessMap={textures.brushedMetal.roughnessMap}
                        color="#64748B"
                        metalness={0.82}
                        roughness={0.26}
                      />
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

                {displayedAttachedPallet && (
                  <group ref={attachedPalletGroupRef} position={[0, 0.05, -0.68]}>
                    <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
                      <boxGeometry
                        args={[
                          Math.max(1.18, (displayedAttachedPallet.crateWidthM ?? 1.04) + 0.06),
                          0.12,
                          1.08,
                        ]}
                      />
                      <meshStandardMaterial
                        map={textures.woodPallet.map}
                        normalMap={textures.woodPallet.normalMap}
                        roughnessMap={textures.woodPallet.roughnessMap}
                        roughness={0.85}
                      />
                    </mesh>
                    <mesh
                      position={[
                        displayedAttachedPallet.lateralComOffsetM ?? 0,
                        0.12 + (displayedAttachedPallet.crateHeightM ?? 0.88) / 2,
                        0,
                      ]}
                      castShadow
                      receiveShadow
                    >
                      <boxGeometry
                        args={[
                          displayedAttachedPallet.crateWidthM ?? 1.04,
                          displayedAttachedPallet.crateHeightM ?? 0.88,
                          0.96,
                        ]}
                      />
                      <meshStandardMaterial
                        map={textures.crateCardboard.map}
                        normalMap={textures.crateCardboard.normalMap}
                        roughnessMap={textures.crateCardboard.roughnessMap}
                        color={displayedAttachedPallet.color}
                        roughness={0.62}
                      />
                    </mesh>
                  </group>
                )}
              </group>
            </group>
          </group>
        </group>

        {/* Proyección de Seguridad 1: Haz Azul BlueSpot™ (3.5 m adelante/atrás) */}
        <group ref={blueSpotGroupRef} position={[0, 0.03, -4.4]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.52, 20]} />
            <meshBasicMaterial color="#38BDF8" transparent opacity={0.55} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
            <ringGeometry args={[0.52, 0.72, 20]} />
            <meshBasicMaterial color="#0284C7" transparent opacity={0.32} depthWrite={false} />
          </mesh>
        </group>

        {/* Proyección de Seguridad 2: Líneas Rojas Perimetrales (Red Zone) */}
        {[-0.95, 0.95].map((x, idx) => (
          <mesh key={`redzone-${idx}`} position={[x, 0.025, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.06, 2.75]} />
            <meshBasicMaterial color="#EF4444" transparent opacity={0.65} depthWrite={false} />
          </mesh>
        ))}

        {/* Proyección de Seguridad 3: Arco Dinámico de Barrido Trasero (Tail-Sweep > 15°) */}
        <group ref={tailSweepGroupRef} position={[0, 0.028, 1.05]} visible={false}>
          <mesh geometry={tailSweepGeometry} rotation={[-Math.PI / 2, 0, 0]}>
            <meshBasicMaterial
              color="#F59E0B"
              transparent
              opacity={0.36}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>

        {/* Polígono Dinámico de Estabilidad 3D (Triángulo vs. Toyota SAS™ Bloqueado) */}
        {showStabilityOverlay && (
          <group position={[0, 0.04, 0]}>
            <mesh
              geometry={sasEngaged ? stabilitySasGeometry : stabilityTriangleGeometry}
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
