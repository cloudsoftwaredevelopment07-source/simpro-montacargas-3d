import type {
  ReplayBufferRecord,
  ReplayEventPin,
  ReplayPoseFrame,
} from '../../types/platform';

export const REPLAY_FRAME_STRIDE = 12;
export const MAX_REPLAY_FRAMES = 9000; // 15 min @ 10 Hz

export interface ReplaySampleInput {
  tSec: number;
  x: number;
  y?: number;
  z: number;
  yawRad: number;
  speedMs?: number;
  steerAngleRad?: number;
  steeringAngleDeg?: number;
  forkHeightM: number;
  mastTiltDeg: number;
  sideShiftM?: number;
  mastSwayOffsetM?: number;
  hasLoad?: boolean;
  palletSlipM?: number;
}

function lerp(a: number, b: number, alpha: number): number {
  return a + (b - a) * alpha;
}

function lerpAngleShortestArc(aRad: number, bRad: number, alpha: number): number {
  const twoPi = Math.PI * 2;
  let delta = (bRad - aRad) % twoPi;
  if (delta > Math.PI) delta -= twoPi;
  if (delta < -Math.PI) delta += twoPi;
  return aRad + delta * alpha;
}

export class ReplayRecorder {
  private readonly buffer = new Float32Array(MAX_REPLAY_FRAMES * REPLAY_FRAME_STRIDE);
  private headIndex = 0;
  private frameCount = 0;
  private lastRecordedTSec = -Infinity;
  private events: ReplayEventPin[] = [];
  private pinSeq = 0;

  reset(): void {
    this.headIndex = 0;
    this.frameCount = 0;
    this.lastRecordedTSec = -Infinity;
    this.events = [];
    this.pinSeq = 0;
  }

  private slotOffset(logicalIndex: number): number {
    const physicalSlot = (this.headIndex + logicalIndex) % MAX_REPLAY_FRAMES;
    return physicalSlot * REPLAY_FRAME_STRIDE;
  }

  recordSampleIfDue(sample: ReplaySampleInput): boolean {
    if (!Number.isFinite(sample.tSec)) return false;

    if (
      this.frameCount > 0 &&
      sample.tSec >= this.lastRecordedTSec &&
      sample.tSec - this.lastRecordedTSec < 0.095
    ) {
      return false;
    }

    let writeSlot: number;
    if (this.frameCount < MAX_REPLAY_FRAMES) {
      writeSlot = (this.headIndex + this.frameCount) % MAX_REPLAY_FRAMES;
      this.frameCount += 1;
    } else {
      writeSlot = this.headIndex;
      this.headIndex = (this.headIndex + 1) % MAX_REPLAY_FRAMES;
    }

    const base = writeSlot * REPLAY_FRAME_STRIDE;
    const steerRad =
      sample.steerAngleRad !== undefined
        ? sample.steerAngleRad
        : ((sample.steeringAngleDeg ?? 0) * Math.PI) / 180;

    this.buffer[base] = sample.tSec;
    this.buffer[base + 1] = sample.x;
    this.buffer[base + 2] = sample.y ?? 0.05;
    this.buffer[base + 3] = sample.z;
    this.buffer[base + 4] = sample.yawRad;
    this.buffer[base + 5] = sample.speedMs ?? 0;
    this.buffer[base + 6] = steerRad;
    this.buffer[base + 7] = sample.forkHeightM;
    this.buffer[base + 8] = sample.mastTiltDeg;
    this.buffer[base + 9] = sample.sideShiftM ?? 0;
    this.buffer[base + 10] = sample.mastSwayOffsetM ?? 0;
    this.buffer[base + 11] = sample.hasLoad ? Math.max(0, sample.palletSlipM ?? 0) : -1;

    this.lastRecordedTSec = sample.tSec;
    return true;
  }

  addEvent(pin: Omit<ReplayEventPin, 'id'> & { id?: string }): void {
    this.pinSeq += 1;
    const id = pin.id ?? `replay-pin-${this.pinSeq}`;
    this.events.push({
      ...pin,
      id,
    });
  }

  getFrameCount(): number {
    return this.frameCount;
  }

  getDurationSec(): number {
    if (this.frameCount === 0) return 0;
    const lastOffset = this.slotOffset(this.frameCount - 1);
    return Math.max(0, Number(this.buffer[lastOffset].toFixed(2)));
  }

  getEvents(): ReplayEventPin[] {
    return [...this.events];
  }

  private readFrameAtLogicalIndex(logicalIndex: number): ReplayPoseFrame {
    const base = this.slotOffset(logicalIndex);
    const encodedLoad = this.buffer[base + 11];
    return {
      tSec: this.buffer[base],
      x: this.buffer[base + 1],
      y: this.buffer[base + 2],
      z: this.buffer[base + 3],
      yawRad: this.buffer[base + 4],
      speedMs: this.buffer[base + 5],
      steerAngleRad: this.buffer[base + 6],
      forkHeightM: this.buffer[base + 7],
      mastTiltDeg: this.buffer[base + 8],
      sideShiftM: this.buffer[base + 9],
      mastSwayOffsetM: this.buffer[base + 10],
      hasLoad: encodedLoad >= 0,
      palletSlipM: encodedLoad >= 0 ? encodedLoad : 0,
    };
  }

  samplePoseAtTime(tSec: number): ReplayPoseFrame | null {
    if (this.frameCount === 0) return null;
    if (this.frameCount === 1) return this.readFrameAtLogicalIndex(0);

    const firstFrame = this.readFrameAtLogicalIndex(0);
    if (tSec <= firstFrame.tSec) {
      return firstFrame;
    }

    const lastFrame = this.readFrameAtLogicalIndex(this.frameCount - 1);
    if (tSec >= lastFrame.tSec) {
      return lastFrame;
    }

    // Binary search for [lo, lo + 1] bracketing tSec
    let lo = 0;
    let hi = this.frameCount - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1;
      const midT = this.buffer[this.slotOffset(mid)];
      if (midT <= tSec) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    const f0 = this.readFrameAtLogicalIndex(lo);
    const f1 = this.readFrameAtLogicalIndex(lo + 1);
    const span = f1.tSec - f0.tSec;
    const alpha = span > 1e-6 ? Math.max(0, Math.min(1, (tSec - f0.tSec) / span)) : 0;

    const hasLoad =
      f0.hasLoad && f1.hasLoad ? true : alpha < 0.5 ? f0.hasLoad : f1.hasLoad;
    const palletSlipM =
      f0.hasLoad && f1.hasLoad
        ? lerp(f0.palletSlipM, f1.palletSlipM, alpha)
        : alpha < 0.5
          ? f0.palletSlipM
          : f1.palletSlipM;

    return {
      tSec,
      x: lerp(f0.x, f1.x, alpha),
      y: lerp(f0.y, f1.y, alpha),
      z: lerp(f0.z, f1.z, alpha),
      yawRad: lerpAngleShortestArc(f0.yawRad, f1.yawRad, alpha),
      speedMs: lerp(f0.speedMs, f1.speedMs, alpha),
      steerAngleRad: lerp(f0.steerAngleRad, f1.steerAngleRad, alpha),
      forkHeightM: lerp(f0.forkHeightM, f1.forkHeightM, alpha),
      mastTiltDeg: lerp(f0.mastTiltDeg, f1.mastTiltDeg, alpha),
      sideShiftM: lerp(f0.sideShiftM, f1.sideShiftM, alpha),
      mastSwayOffsetM: lerp(f0.mastSwayOffsetM, f1.mastSwayOffsetM, alpha),
      hasLoad,
      palletSlipM,
    };
  }

  exportBufferRecord(sessionId: string): ReplayBufferRecord {
    const frames: number[] = new Array(this.frameCount * REPLAY_FRAME_STRIDE);
    for (let i = 0; i < this.frameCount; i++) {
      const srcBase = this.slotOffset(i);
      const dstBase = i * REPLAY_FRAME_STRIDE;
      for (let k = 0; k < REPLAY_FRAME_STRIDE; k++) {
        frames[dstBase + k] = Number(this.buffer[srcBase + k].toFixed(4));
      }
    }

    return {
      sessionId,
      createdAt: Date.now(),
      sampleRateHz: 10,
      frameCount: this.frameCount,
      stride: REPLAY_FRAME_STRIDE,
      frames,
      events: this.getEvents(),
    };
  }

  loadBufferRecord(record: ReplayBufferRecord): void {
    this.reset();
    const stride = record.stride || REPLAY_FRAME_STRIDE;
    if (stride !== REPLAY_FRAME_STRIDE) return;

    const totalIncomingFrames = Math.min(
      MAX_REPLAY_FRAMES,
      Math.min(record.frameCount, Math.floor(record.frames.length / REPLAY_FRAME_STRIDE))
    );
    const startFrameOffset =
      Math.floor(record.frames.length / REPLAY_FRAME_STRIDE) - totalIncomingFrames;

    for (let i = 0; i < totalIncomingFrames; i++) {
      const srcBase = (startFrameOffset + i) * REPLAY_FRAME_STRIDE;
      const dstBase = i * REPLAY_FRAME_STRIDE;
      for (let k = 0; k < REPLAY_FRAME_STRIDE; k++) {
        this.buffer[dstBase + k] = record.frames[srcBase + k] ?? 0;
      }
    }

    this.headIndex = 0;
    this.frameCount = totalIncomingFrames;
    this.lastRecordedTSec =
      totalIncomingFrames > 0
        ? this.buffer[(totalIncomingFrames - 1) * REPLAY_FRAME_STRIDE]
        : -Infinity;
    this.events = Array.isArray(record.events) ? [...record.events] : [];
    this.pinSeq = this.events.length;
  }
}

export const replayRecorder = new ReplayRecorder();
