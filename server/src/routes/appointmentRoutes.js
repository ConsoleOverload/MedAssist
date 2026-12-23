import express from 'express';
import {
  bookAppointment,
  getMyWaitTime,
  getWaitingQueue,
  listAppointments,
  updateAppointmentStatus,
} from '../controllers/appointmentController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { can } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  appointmentListQuery,
  appointmentStatusBody,
  bookAppointmentBody,
  queueQuery,
} from '../validators/scheduleValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  can('visits.view'),
  validate({ query: appointmentListQuery }),
  asyncHandler(listAppointments)
);
router.get('/my-wait', can('visits.myWait'), asyncHandler(getMyWaitTime));
router.get(
  '/queue',
  can('visits.queue'),
  validate({ query: queueQuery }),
  asyncHandler(getWaitingQueue)
);
router.post(
  '/book',
  can('visits.book'),
  validate({ body: bookAppointmentBody }),
  asyncHandler(bookAppointment)
);
router.patch(
  '/:id/status',
  can('visits.changeStatus'),
  validate({ params: idParams, body: appointmentStatusBody }),
  asyncHandler(updateAppointmentStatus)
);

export default router;
