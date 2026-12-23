import express from 'express';
import { ROLES } from '../constants/index.js';
import {
  getDoctorById,
  getDoctorSlots,
  listDoctors,
  updateAvailability,
} from '../controllers/doctorController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { availabilityBody, doctorListQuery, slotsQuery } from '../validators/scheduleValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST, ROLES.PATIENT),
  validate({ query: doctorListQuery }),
  asyncHandler(listDoctors)
);
router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST, ROLES.PATIENT),
  validate({ params: idParams }),
  asyncHandler(getDoctorById)
);
router.get(
  '/:id/slots',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST, ROLES.PATIENT),
  validate({ params: idParams, query: slotsQuery }),
  asyncHandler(getDoctorSlots)
);
router.put(
  '/:id/availability',
  authorize(ROLES.ADMIN, ROLES.DOCTOR),
  validate({ params: idParams, body: availabilityBody }),
  asyncHandler(updateAvailability)
);

export default router;
