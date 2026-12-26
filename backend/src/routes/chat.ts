import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';

const chatRouter = Router();

chatRouter.get('/:matchId', (_req, res) => {
  res.status(501).json({ error: 'Chat endpoint not implemented yet' });
});

chatRouter.post('/:matchId', authenticate, (_req, res) => {
  res.status(501).json({ error: 'Chat endpoint not implemented yet' });
});

export { chatRouter };
