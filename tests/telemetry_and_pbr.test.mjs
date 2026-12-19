import test from 'node:test';
import assert from 'node:assert/strict';

import { heightMapToNormalData } from '../src/core/graphics/ProceduralTextures.ts';
import { TelemetryEngine } from '../src/core/telemetry/TelemetryEngine.ts';
import { ReplayRecorder } from '../src/core/telemetry/ReplayRecorder.ts';
import {
  buildXApiStatement,
  formatIso8601Duration,
} from '../src/core/reports/TelemetryExporter.ts';

test('Sobel OpenGL (+Y up) produces exact RGB (128, 128, 255) for a flat height matrix and negative nx for +X slope', () => {
  const size = 8;
  const flat = new Float32Array(size * size).fill(0.5);
  const rgba = heightMapToNormalData(flat, size, 2.0);

  assert.equal(rgba.length, size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const base = i * 4;
    assert.equal(rgba[base], 128, `Pixel ${i} R must be 128`);
    assert.equal(rgba[base + 1], 128, `Pixel ${i} G must be 128`);
    assert.equal(rgba[base + 2], 255, `Pixel ${i} B must be 255`);
    assert.equal(rgba[base + 3], 255, `Pixel ${i} A must be 255`);
  }

  // Also check Uint8Array constant input
  const flatU8 = new Uint8Array(size * size).fill(128);
  const rgbaU8 = heightMapToNormalData(flatU8, size, 2.0);
  assert.deepEqual([rgbaU8[0], rgbaU8[1], rgbaU8[2], rgbaU8[3]], [128, 128, 255, 255]);

  // Increasing height toward +X must tilt normal toward -X (R < 128)
  const rampX = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      rampX[y * size + x] = x / (size - 1);
    }
  }
  const rampNormals = heightMapToNormalData(rampX, size, 2.5);
  const centerIdx = (4 * size + 4) * 4;
  assert.ok(rampNormals[centerIdx] < 128, `Expected R < 128 on +X slope, got ${rampNormals[centerIdx]}`);
});

test('4-pillar TelemetryEngine stays bounded in [0, 100], outputs 35+ KPIs, and forces success=false on Fatal Error', () => {
  const engine = new TelemetryEngine();
  engine.reset('m6-dock-trailer');

  for (let i = 0; i < 60; i++) {
    engine.step({
      dt: 0.2,
      tSec: (i + 1) * 0.2,
      x: 0,
      z: 16 - i * 0.25,
      speedMs: 1.5,
      forkHeightM: 0.18,
      mastTiltDeg: 3.5,
      hasLoad: true,
      loadWeightKg: 1200,
      stabilityMarginPercent: 86,
      zmpMarginM: 0.35,
      ltr: 0.1,
      instantPowerKw: 4.5,
      seatbeltFastened: true,
      surfaceMu: 0.72,
    });
  }
  engine.recordPickup(3.2, 1.5, 0, 10, 4.0);
  engine.recordStow(4.2, 2.1, 0, -23.8, 11.5);
  engine.recordHornAtIntersection();
  engine.recordDockChockCompliance(true);

  const okSummary = engine.buildSessionSummary({
    missionId: 'm6-dock-trailer',
    missionCode: 'M6',
    missionTitle: 'M6: Andén y Carga de Tráiler',
    operatorName: 'Operador CPE',
    operatorCode: 'SIMPRO-TEST-01',
  });

  assert.ok(okSummary.compositeScore >= 0 && okSummary.compositeScore <= 100);
  assert.ok(okSummary.kpis.length >= 35, `Expected >= 35 KPIs, got ${okSummary.kpis.length}`);
  assert.equal(okSummary.hadFatalError, false);
  assert.equal(okSummary.success, true);

  // Now inject Fatal Error and ensure success: false in both summary and xAPI statement
  engine.recordFatalError('FATAL_DROPPED_LOAD', 'Tarima cayó de las horquillas.');
  const fatalSummary = engine.buildSessionSummary({
    missionId: 'm6-dock-trailer',
    missionCode: 'M6',
    missionTitle: 'M6: Andén y Carga de Tráiler',
    operatorName: 'Operador CPE',
    operatorCode: 'SIMPRO-TEST-01',
  });

  assert.ok(fatalSummary.compositeScore >= 0 && fatalSummary.compositeScore <= 100);
  assert.equal(fatalSummary.hadFatalError, true);
  assert.equal(fatalSummary.success, false);

  const xapiOk = buildXApiStatement(okSummary);
  assert.equal(xapiOk.actor.objectType, 'Agent');
  assert.equal(xapiOk.verb.id, 'http://adlnet.gov/expapi/verbs/completed');
  assert.equal(xapiOk.object.id, 'https://simpro-montacargas.local/missions/m6-dock-trailer');
  assert.equal(xapiOk.result.score.min, 0);
  assert.equal(xapiOk.result.score.max, 100);
  assert.equal(xapiOk.result.score.raw, okSummary.compositeScore);
  assert.equal(xapiOk.result.score.scaled, Number((okSummary.compositeScore / 100).toFixed(2)));
  assert.equal(xapiOk.result.success, true);
  assert.match(xapiOk.result.duration, /^PT\d+/);
  assert.equal(formatIso8601Duration(222), 'PT3M42S');
  assert.ok(xapiOk.result.extensions['https://simpro-montacargas.local/xapi/pillars']);
  assert.ok(xapiOk.result.extensions['https://simpro-montacargas.local/xapi/kpis']);
  assert.equal(xapiOk.result.extensions['https://simpro-montacargas.local/xapi/kpis'].fatalError, null);

  const xapiFatal = buildXApiStatement(fatalSummary);
  assert.equal(xapiFatal.result.success, false);
  assert.equal(
    xapiFatal.result.extensions['https://simpro-montacargas.local/xapi/kpis'].fatalError,
    'FATAL_DROPPED_LOAD'
  );
});

test('ReplayRecorder stores 10 Hz frames and smoothly interpolates pose', () => {
  const recorder = new ReplayRecorder();
  recorder.recordSampleIfDue({
    tSec: 0,
    x: 0,
    y: 0.05,
    z: 16,
    yawRad: 0,
    forkHeightM: 0.2,
    mastTiltDeg: 3,
    hasLoad: true,
    palletSlipM: 0.0,
  });
  recorder.recordSampleIfDue({
    tSec: 1.0,
    x: 2,
    y: 0.05,
    z: 12,
    yawRad: 0.4,
    forkHeightM: 1.2,
    mastTiltDeg: 1,
    hasLoad: true,
    palletSlipM: 0.1,
  });

  const mid = recorder.samplePoseAtTime(0.5);
  assert.ok(mid !== null);
  assert.ok(Math.abs(mid.x - 1.0) < 1e-4);
  assert.ok(Math.abs(mid.z - 14.0) < 1e-4);
  assert.ok(Math.abs(mid.forkHeightM - 0.7) < 1e-4);
  assert.ok(Math.abs(mid.palletSlipM - 0.05) < 1e-4);
  assert.equal(mid.hasLoad, true);
});
