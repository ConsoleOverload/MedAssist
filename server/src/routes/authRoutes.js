import express from 'express';
import {
  changePassword,
  getMe,
  login,
  logout,
  refreshToken,
  register,
} from '../controllers/authController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { loginRateLimit, passwordRateLimit, registerRateLimit } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { changePasswordBody, loginBody, registerBody } from '../validators/accountValidators.js';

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

router.post(
  '/change-password',
  authenticate,
  passwordRateLimit,
  validate({ body: changePasswordBody }),
  asyncHandler(changePassword)
);

export default router;
