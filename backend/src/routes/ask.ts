import { Router } from 'express';
import { askMatch, askMatchSchema } from '../controllers/askController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const askRouter = Router();

askRouter.post('/:matchId', authenticate, validate(askMatchSchema), askMatch);

export { askRouter };
