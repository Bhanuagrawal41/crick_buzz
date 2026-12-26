import { Router } from 'express';
import { login, loginSchema, signup, signupSchema } from '../controllers/authController.js';
import { validate } from '../middleware/validate.js';

const authRouter = Router();

authRouter.post('/signup', validate(signupSchema), signup);
authRouter.post('/login', validate(loginSchema), login);

export { authRouter };
