import { Router } from 'express';
import {
  createChatMessage,
  createChatSchema,
  getChatHistory,
} from '../controllers/chatController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const chatRouter = Router();

chatRouter.get('/:matchId', getChatHistory);

chatRouter.post('/:matchId', authenticate, validate(createChatSchema), createChatMessage);

export { chatRouter };
