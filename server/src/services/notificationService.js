import { Notification } from '../models/Notification.js';
import { logger } from '../utils/logger.js';

/** Creates an in-app notification. Failure never blocks the clinical action that caused it. */
export const notify = async ({ userId, title, message, type = 'system', link = '' }) => {
  if (!userId) return;
  try {
    await Notification.create({ userId, title, message, type, link });
  } catch (error) {
    logger.error('Could not create notification', { type, code: error.code });
  }
};
