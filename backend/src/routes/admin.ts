import { Router } from 'express';
import { DEMO_MATCH_ID, simulatorManager } from '../engine/simulator.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { broadcastEvent } from '../ws/server.js';

const adminRouter = Router();

adminRouter.use(authenticate, requireRole('admin'));

adminRouter.post('/simulation/start', async (req, res, next) => {
  try {
    const matchId =
      typeof req.body?.matchId === 'string' && req.body.matchId.trim()
        ? req.body.matchId.trim()
        : DEMO_MATCH_ID;

    const sim = await simulatorManager.start(matchId, {
      onBallPersisted: ({ ball, scoreboard }) => {
        broadcastEvent({ type: 'ball', matchId, payload: { ball, scoreboard } });
      },
    });

    res.status(200).json({
      matchId,
      running: sim.isRunning(),
      scoreboard: sim.getScoreboard(),
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.post('/simulation/stop', (req, res) => {
  const matchId =
    typeof req.body?.matchId === 'string' && req.body.matchId.trim()
      ? req.body.matchId.trim()
      : DEMO_MATCH_ID;

  const stopped = simulatorManager.stop(matchId);
  res.status(200).json({ matchId, stopped });
});

export { adminRouter };
