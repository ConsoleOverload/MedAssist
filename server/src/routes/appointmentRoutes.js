import express from 'express';
import { ROLES } from '../constants/index.js';
import {
  bookAppointment,
  getWaitingQueue,
  listAppointments,
  updateAppointmentStatus,
} from '../controllers/appointmentController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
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
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST, ROLES.PATIENT),
  validate({ query: appointmentListQuery }),
  asyncHandler(listAppointments)
);
router.get(
  '/queue',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST),
  validate({ query: queueQuery }),
  asyncHandler(getWaitingQueue)
);
router.post(
  '/book',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST, ROLES.PATIENT),
  validate({ body: bookAppointmentBody }),
  asyncHandler(bookAppointment)
);
router.patch(
  '/:id/status',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST, ROLES.PATIENT),
  validate({ params: idParams, body: appointmentStatusBody }),
  asyncHandler(updateAppointmentStatus)
);

export default router;
