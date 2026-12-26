import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';

const askRouter = Router();

askRouter.post('/:matchId', authenticate, (_req, res) => {
  res.status(501).json({ error: 'Ask the Match endpoint not implemented yet' });
});

export { askRouter };
