import express from 'express';
import {
  getDoctorById,
  getDoctorSlots,
  listDoctors,
  updateAvailability,
} from '../controllers/doctorController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { can } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { availabilityBody, doctorListQuery, slotsQuery } from '../validators/scheduleValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  can('doctors.view'),
  validate({ query: doctorListQuery }),
  asyncHandler(listDoctors)
);
router.get(
  '/:id',
  can('doctors.view'),
  validate({ params: idParams }),
  asyncHandler(getDoctorById)
);
router.get(
  '/:id/slots',
  can('doctors.view'),
  validate({ params: idParams, query: slotsQuery }),
  asyncHandler(getDoctorSlots)
);
router.put(
  '/:id/availability',
  can('schedules.manage'),
  validate({ params: idParams, body: availabilityBody }),
  asyncHandler(updateAvailability)
);

export default router;
