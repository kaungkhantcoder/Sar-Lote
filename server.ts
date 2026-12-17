import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  evaluateHeartbeat,
  getLocalDateKey,
  MAX_HEARTBEAT_DELTA_SECONDS,
} from './src/features/streak/streakEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const HeartbeatBodySchema = z.object({
  ownerId: z.string().min(1).max(128).default('guest'),
  boardId: z.string().min(1).max(128),
  timezone: z.string().min(1).max(64).default('UTC'),
  beatId: z.string().min(1).max(128),
  interactedSinceLastBeat: z.boolean(),
  tabVisible: z.boolean().default(true),
  lastInteractionAgeMs: z.number().min(0).max(86_400_000),
  goalMinutes: z.union([z.literal(15), z.literal(30), z.literal(60)]),
  pendingGoalMinutes: z.union([z.literal(15), z.literal(30), z.literal(60)]).optional(),
  currentDaySeconds: z.number().int().min(0).max(86_400).default(0),
  currentDayGoalMet: z.boolean().default(false),
  currentDayRegionUnlockedId: z.number().int().min(0).max(29).nullable().default(null),
  unlockedRegionIds: z.array(z.number().int().min(0).max(29)).max(30).default([]),
  unlockOrder: z.array(z.number().int().min(0).max(29)).max(30).default([]),
});

interface ServerBoardSession {
  localDate: string;
  activeSeconds: number;
  goalMet: boolean;
  regionUnlockedId: number | null;
  lastBeatId: string | null;
  lastBeatAtMs: number | null;
  unlockedRegionIds: number[];
}

const sessionStore = new Map<string, ServerBoardSession>();

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, maxDeltaSeconds: MAX_HEARTBEAT_DELTA_SECONDS });
  });

  app.post('/api/streak/heartbeat', (req, res) => {
    const parsed = HeartbeatBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid heartbeat payload' });
      return;
    }

    const body = parsed.data;
    const nowMs = Date.now();
    const localDate = getLocalDateKey(nowMs, body.timezone);
    const sessionKey = `${body.ownerId}::${body.boardId}`;
    const existing = sessionStore.get(sessionKey);

    const isSameDaySession = existing && existing.localDate === localDate;
    const currentDaySeconds = isSameDaySession
      ? Math.max(existing.activeSeconds, body.currentDaySeconds)
      : body.currentDaySeconds;
    const currentDayGoalMet = isSameDaySession
      ? existing.goalMet || body.currentDayGoalMet
      : body.currentDayGoalMet;
    const currentDayRegionUnlockedId = isSameDaySession
      ? existing.regionUnlockedId ?? body.currentDayRegionUnlockedId
      : body.currentDayRegionUnlockedId;

    const unlockedRegionIds = Array.from(
      new Set([
        ...(existing?.unlockedRegionIds ?? []),
        ...body.unlockedRegionIds,
      ]),
    );

    const result = evaluateHeartbeat({
      boardId: body.boardId,
      timezone: body.timezone,
      beatId: body.beatId,
      serverNowMs: nowMs,
      interactedSinceLastBeat: body.interactedSinceLastBeat,
      tabVisible: body.tabVisible,
      lastInteractionAgeMs: body.lastInteractionAgeMs,
      goalMinutes: body.goalMinutes,
      pendingGoalMinutes: body.pendingGoalMinutes,
      currentDaySeconds,
      currentDayGoalMet,
      currentDayRegionUnlockedId,
      lastBeatId: isSameDaySession ? existing.lastBeatId : null,
      lastBeatAtMs: isSameDaySession ? existing.lastBeatAtMs : null,
      previousDateKey: existing?.localDate ?? localDate,
      unlockedRegionIds,
      unlockOrder: body.unlockOrder,
    });

    sessionStore.set(sessionKey, {
      localDate: result.localDate,
      activeSeconds: result.activeSeconds,
      goalMet: result.goalMet,
      regionUnlockedId:
        result.newlyUnlockedRegionId ?? currentDayRegionUnlockedId,
      lastBeatId: result.accepted ? body.beatId : existing?.lastBeatId ?? null,
      lastBeatAtMs: result.accepted ? nowMs : existing?.lastBeatAtMs ?? null,
      unlockedRegionIds: result.unlockedRegionIds,
    });

    res.json({
      ...result,
      serverNowMs: nowMs,
    });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT ?? 3000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Sar Lote server running on http://0.0.0.0:${port}`);
  });
}

if (process.env.NODE_ENV !== 'test') {
  void startServer();
}
