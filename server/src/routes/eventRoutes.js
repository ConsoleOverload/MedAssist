import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { openConnection } from '../services/liveService.js';

const router = express.Router();

router.get('/', authenticate, openConnection);

export default router;
