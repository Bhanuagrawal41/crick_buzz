import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';

const predictionsRouter = Router();

predictionsRouter.use(authenticate);

predictionsRouter.post('/', (_req, res) => {
  res.status(501).json({ error: 'Predictions endpoint not implemented yet' });
});

predictionsRouter.get('/:matchId', (_req, res) => {
  res.status(501).json({ error: 'Predictions endpoint not implemented yet' });
});

export { predictionsRouter };
