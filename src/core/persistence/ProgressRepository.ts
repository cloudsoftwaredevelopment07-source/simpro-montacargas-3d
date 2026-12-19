import Dexie, { type Table } from 'dexie';
import type {
  FinalExamRecord,
  InspectionLogRecord,
  LessonProgressRecord,
  MissionProgressRecord,
  ModuleQuizRecord,
  OperatorProfile,
  OshaViolation,
  ReplayBufferRecord,
  TelemetrySessionRecord,
} from '../../types/platform';

class SimProDatabase extends Dexie {
  lessons!: Table<LessonProgressRecord, string>;
  quizzes!: Table<ModuleQuizRecord, number>;
  inspections!: Table<InspectionLogRecord, number>;
  violations!: Table<OshaViolation, string>;
  missions!: Table<MissionProgressRecord, string>;
  profile!: Table<OperatorProfile, string>;
  finalExams!: Table<FinalExamRecord, number>;
  telemetrySessions!: Table<TelemetrySessionRecord, number>;
  replayBuffers!: Table<ReplayBufferRecord, string>;

  constructor() {
    super('SimProMontacargasDB');
    this.version(1).stores({
      lessons: 'lessonId, completed, completedAt',
      quizzes: 'moduleId, bestScorePercent, lastAttemptAt',
      inspections: '++id, equipmentType, completedAt, passed',
      violations: 'id, code, severity, timestamp',
    });
    this.version(2).stores({
      lessons: 'lessonId, completed, completedAt',
      quizzes: 'moduleId, bestScorePercent, lastAttemptAt',
      inspections: '++id, equipmentType, completedAt, passed',
      violations: 'id, code, severity, timestamp',
      missions: 'missionId, completed, bestScore, completedAt',
    });
    this.version(3).stores({
      lessons: 'lessonId, completed, completedAt',
      quizzes: 'moduleId, bestScorePercent, lastAttemptAt',
      inspections: '++id, equipmentType, completedAt, passed',
      violations: 'id, code, severity, timestamp',
      missions: 'missionId, completed, bestScore, completedAt',
      profile: 'id, updatedAt',
      finalExams: '++id, scorePercent, passed, completedAt',
    });
    this.version(4).stores({
      lessons: 'lessonId, completed, completedAt',
      quizzes: 'moduleId, bestScorePercent, lastAttemptAt',
      inspections: '++id, equipmentType, completedAt, passed',
      violations: 'id, code, severity, timestamp',
      missions: 'missionId, completed, bestScore, completedAt',
      profile: 'id, updatedAt',
      finalExams: '++id, scorePercent, passed, completedAt',
      telemetrySessions:
        '++id, sessionUid, missionId, completedAt, compositeScore, hadFatalError',
      replayBuffers: 'sessionId, createdAt',
    });
  }
}

const db = new SimProDatabase();

export const ProgressRepository = {
  async loadAllCompletedLessons(): Promise<string[]> {
    const all = await db.lessons.toArray();
    return all.filter((r) => r.completed).map((r) => r.lessonId);
  },

  async markLessonCompleted(lessonId: string): Promise<void> {
    await db.lessons.put({
      lessonId,
      completed: true,
      completedAt: Date.now(),
    });
  },

  async loadAllQuizScores(): Promise<Record<number, ModuleQuizRecord>> {
    const rows = await db.quizzes.toArray();
    const map: Record<number, ModuleQuizRecord> = {};
    for (const row of rows) {
      map[row.moduleId] = row;
    }
    return map;
  },

  async saveQuizAttempt(moduleId: number, scorePercent: number): Promise<ModuleQuizRecord> {
    const existing = await db.quizzes.get(moduleId);
    const updated: ModuleQuizRecord = {
      moduleId,
      bestScorePercent: existing ? Math.max(existing.bestScorePercent, scorePercent) : scorePercent,
      attempts: (existing?.attempts ?? 0) + 1,
      lastAttemptAt: Date.now(),
    };
    await db.quizzes.put(updated);
    return updated;
  },

  async loadAllMissionRecords(): Promise<Record<string, MissionProgressRecord>> {
    const rows = await db.missions.toArray();
    const map: Record<string, MissionProgressRecord> = {};
    for (const row of rows) {
      map[row.missionId] = row;
    }
    return map;
  },

  async saveMissionCompletion(
    missionId: string,
    score: number
  ): Promise<MissionProgressRecord> {
    const existing = await db.missions.get(missionId);
    const updated: MissionProgressRecord = {
      missionId,
      completed: true,
      bestScore: existing ? Math.max(existing.bestScore, score) : score,
      attempts: (existing?.attempts ?? 0) + 1,
      completedAt: Date.now(),
    };
    await db.missions.put(updated);
    return updated;
  },

  async loadOperatorProfile(): Promise<OperatorProfile | null> {
    const row = await db.profile.get('default');
    return row ?? null;
  },

  async saveOperatorProfile(fullName: string, company: string): Promise<OperatorProfile> {
    const existing = await db.profile.get('default');
    const code =
      existing?.operatorCode ??
      `SIMPRO-2026-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const record: OperatorProfile = {
      id: 'default',
      fullName: fullName.trim() || 'Operador Industrial',
      company: company.trim() || 'Capacitación Profesional Empresarial (CPE)',
      operatorCode: code,
      updatedAt: Date.now(),
    };
    await db.profile.put(record);
    return record;
  },

  async loadBestFinalExam(): Promise<FinalExamRecord | null> {
    const rows = await db.finalExams.toArray();
    if (rows.length === 0) return null;
    rows.sort((a, b) => b.scorePercent - a.scorePercent || b.completedAt - a.completedAt);
    return rows[0];
  },

  async saveFinalExam(record: Omit<FinalExamRecord, 'id'>): Promise<FinalExamRecord> {
    const id = await db.finalExams.add(record);
    return { ...record, id };
  },

  async logInspection(record: Omit<InspectionLogRecord, 'id'>): Promise<void> {
    await db.inspections.add(record);
  },

  async logViolation(violation: OshaViolation): Promise<void> {
    await db.violations.put(violation);
  },

  async getRecentViolations(limit = 20): Promise<OshaViolation[]> {
    return db.violations.orderBy('timestamp').reverse().limit(limit).toArray();
  },

  async saveTelemetrySession(
    session: Omit<TelemetrySessionRecord, 'id'>
  ): Promise<TelemetrySessionRecord> {
    const cleanRecord: Omit<TelemetrySessionRecord, 'id'> = { ...session };
    const id = await db.telemetrySessions.add(cleanRecord as TelemetrySessionRecord);
    return { ...cleanRecord, id };
  },

  async loadRecentTelemetrySessions(limit = 20): Promise<TelemetrySessionRecord[]> {
    return db.telemetrySessions.orderBy('completedAt').reverse().limit(limit).toArray();
  },

  async saveReplayBuffer(buffer: ReplayBufferRecord): Promise<void> {
    await db.replayBuffers.put(buffer);
    const allOrdered = await db.replayBuffers.orderBy('createdAt').reverse().toArray();
    if (allOrdered.length > 10) {
      const staleIds = allOrdered.slice(10).map((item) => item.sessionId);
      await db.replayBuffers.bulkDelete(staleIds);
    }
  },

  async loadReplayBuffer(sessionId: string): Promise<ReplayBufferRecord | null> {
    const found = await db.replayBuffers.get(sessionId);
    return found ?? null;
  },

  async clearAllProgress(): Promise<void> {
    await Promise.all([
      db.lessons.clear(),
      db.quizzes.clear(),
      db.inspections.clear(),
      db.violations.clear(),
      db.missions.clear(),
      db.finalExams.clear(),
      db.telemetrySessions.clear(),
      db.replayBuffers.clear(),
    ]);
  },
};
