import { Notification } from '../models/Notification.js';
import { publishToUser } from '../services/liveService.js';
import { notFound } from '../utils/AppError.js';
import { sendSuccess } from '../utils/response.js';

export const getMyNotifications = async (req, res) => {
  const { userId } = req.user;
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ userId }).sort({ createdAt: -1 }).limit(30).lean(),
    Notification.countDocuments({ userId, isRead: false }),
  ]);
  return sendSuccess(res, { notifications, unreadCount });
};

export const markAsRead = async (req, res) => {
  const { id } = req.params;
  const { userId } = req.user;
  const changes = { isRead: true, readAt: new Date() };

  if (id === 'all') {
    await Notification.updateMany({ userId, isRead: false }, changes);
    publishToUser(userId, 'notifications');
    return sendSuccess(res, null, 'All notifications marked as read');
  }

  const notification = await Notification.findOneAndUpdate({ _id: id, userId }, changes, { returnDocument: 'after' });
  if (!notification) throw notFound('Notification');
  publishToUser(userId, 'notifications');
  return sendSuccess(res, notification, 'Notification marked as read');
};
