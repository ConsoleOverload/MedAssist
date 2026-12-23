import express from 'express';
import { login, register, getMe, refreshToken, logout } from '../controllers/authController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { loginRateLimit, registerRateLimit } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { loginBody, registerBody } from '../validators/accountValidators.js';

const router = express.Router();

router.post('/login', loginRateLimit, validate({ body: loginBody }), asyncHandler(login));
router.post(
  '/register',
  registerRateLimit,
  validate({ body: registerBody }),
  asyncHandler(register)
);
router.post('/refresh', asyncHandler(refreshToken));
router.post('/logout', asyncHandler(logout));
router.get('/me', authenticate, asyncHandler(getMe));

export default router;
