import { Notification } from '../models/Notification.js';
import { logger } from '../utils/logger.js';
import { publishToUser } from './liveService.js';

/** Creates an in-app notification. Failure never blocks the clinical action that caused it. */
export const notify = async ({ userId, title, message, type = 'system', link = '' }) => {
  if (!userId) return;
  try {
    await Notification.create({ userId, title, message, type, link });
    publishToUser(userId, 'notifications');
  } catch (error) {
    logger.error('Could not create notification', { type, code: error.code });
  }
};
