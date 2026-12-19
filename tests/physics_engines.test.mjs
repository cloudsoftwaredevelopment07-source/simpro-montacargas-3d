import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeAckermannGeometry,
  computeCurveAssistMaxSpeedMs,
} from '../src/core/physics/ForkliftKinematics.ts';
import {
  PALLET_WOOD_STEEL_MU,
  computeMaxSafeBrakingDecelMs2,
  stepPalletSlip,
} from '../src/core/physics/LoadAndEnergyModel.ts';
import { StabilityEngine } from '../src/core/stability/StabilityEngine.ts';

test('Ackermann rear steering at 55° satisfies radius, inner>outer, tail protrusion, and Curve Assist monotonicity', () => {
  const rad55 = (55 * Math.PI) / 180;
  const ack = computeAckermannGeometry(rad55);

  assert.ok(
    ack.turningRadiusM >= 1.12 && ack.turningRadiusM <= 1.2,
    `Expected turningRadiusM in [1.12, 1.20], got ${ack.turningRadiusM}`
  );
  assert.ok(
    ack.deltaInRad > ack.deltaOutRad,
    `Expected deltaInRad (${ack.deltaInRad}) > deltaOutRad (${ack.deltaOutRad})`
  );
  assert.ok(
    ack.tailProtrusionM > 1.0,
    `Expected tailProtrusionM > 1.0 m, got ${ack.tailProtrusionM}`
  );

  const straightEmpty = computeCurveAssistMaxSpeedMs(0.15, false, true);
  const tightEmpty = computeCurveAssistMaxSpeedMs(rad55, false, true);
  const tightLoaded = computeCurveAssistMaxSpeedMs(rad55, true, true);

  assert.ok(
    tightEmpty.maxSpeedMs < straightEmpty.maxSpeedMs,
    'Curve Assist must reduce v_max as steer angle increases'
  );
  assert.ok(
    tightLoaded.maxSpeedMs < tightEmpty.maxSpeedMs,
    'Curve Assist must reduce v_max when carrying a load (0.14g vs 0.22g)'
  );
});

test('Pallet wood-steel slip threshold (μ=0.38) matches physical braking deceleration bounds and fatal drop limit', () => {
  const decelNeg5 = computeMaxSafeBrakingDecelMs2(-5, PALLET_WOOD_STEEL_MU);
  const decelPos6 = computeMaxSafeBrakingDecelMs2(6, PALLET_WOOD_STEEL_MU);

  assert.ok(
    decelNeg5 >= 2.65 && decelNeg5 <= 2.9,
    `Expected decel at -5° in [2.65, 2.90] m/s², got ${decelNeg5}`
  );
  assert.ok(
    decelPos6 >= 4.8 && decelPos6 <= 5.1,
    `Expected decel at +6° in [4.80, 5.10] m/s², got ${decelPos6}`
  );

  let slipM = 0;
  let droppedFatal = false;
  for (let i = 0; i < 400; i++) {
    const res = stepPalletSlip({
      currentSlipM: slipM,
      forwardDecelMs2: 6.5,
      rampPitchDeg: -4,
      mastTiltDeg: -5,
      hasLoad: true,
      dt: 0.05,
    });
    slipM = res.palletSlipM;
    if (res.droppedFatal) {
      droppedFatal = true;
      break;
    }
  }
  assert.equal(droppedFatal, true, 'Sustained excessive braking must trigger fatal dropped load (>0.42m)');
  assert.ok(slipM > 0.42);
});

test('Toyota SAS locked axle increases lateral stability margin by >= 50% vs triangle at cgZ ≈ 0.55', () => {
  const baseInput = {
    truckMassKg: 3400,
    loadMassKg: 520,
    forkHeightM: 2.2,
    mastTiltDeg: 6,
    loadCenterM: 0.6,
    speedMs: 2.0,
    angularVelRadS: 0.45,
  };

  const tri = StabilityEngine.calculate({ ...baseInput, sasActive: false, sasEngaged: false });
  const sas = StabilityEngine.calculate({ ...baseInput, sasActive: true, sasEngaged: true });

  assert.ok(
    tri.cgZ >= 0.50 && tri.cgZ <= 0.60,
    `Expected cgZ near 0.55, got ${tri.cgZ}`
  );
  assert.equal(sas.sasEngaged, true);
  assert.equal(tri.sasEngaged, false);

  const triLateralHalfW = StabilityEngine.FRONT_TRACK_HALF_M * tri.cgZ;
  const sasLateralHalfW =
    StabilityEngine.REAR_TRACK_HALF_M +
    (StabilityEngine.FRONT_TRACK_HALF_M - StabilityEngine.REAR_TRACK_HALF_M) * sas.cgZ;
  const relativeIncrease = (sasLateralHalfW - triLateralHalfW) / triLateralHalfW;

  assert.ok(
    relativeIncrease >= 0.5,
    `Expected >= +50% lateral support width increase with SAS, got ${(relativeIncrease * 100).toFixed(1)}%`
  );
  assert.ok(
    sas.zmpMarginM > tri.zmpMarginM * 1.5,
    `Expected SAS zmpMarginM (${sas.zmpMarginM}) > 1.5x triangle (${tri.zmpMarginM})`
  );
});

test('Elastic mast sway oscillator remains finite, bounded, and NaN-free over 500 steps of dt = 0.05 s', () => {
  let state = { offsetM: 0, velocityMs: 0 };
  for (let i = 0; i < 500; i++) {
    const excitation = i % 50 < 10 ? 4.5 : -2.5;
    state = StabilityEngine.stepMastSway(state, 3.2, 1800, excitation, 0.05);
    assert.ok(Number.isFinite(state.offsetM), `offsetM became non-finite at step ${i}`);
    assert.ok(Number.isFinite(state.velocityMs), `velocityMs became non-finite at step ${i}`);
    assert.ok(Math.abs(state.offsetM) <= 0.18 + 1e-9, `offsetM exceeded bound: ${state.offsetM}`);
  }
});
