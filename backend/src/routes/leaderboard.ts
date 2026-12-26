import { Router } from 'express';

const leaderboardRouter = Router();

leaderboardRouter.get('/:matchId', (_req, res) => {
  res.status(501).json({ error: 'Leaderboard endpoint not implemented yet' });
});

export { leaderboardRouter };
