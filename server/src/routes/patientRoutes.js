import express from 'express';
import { ROLES } from '../constants/index.js';
import {
  createPatient,
  getPatientById,
  getPatientCareSummary,
  getPatientTimeline,
  listPatients,
  updatePatient,
} from '../controllers/patientController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authorize, requireOwnPatientRecord } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  createPatientBody,
  patientListQuery,
  timelineQuery,
  updatePatientBody,
} from '../validators/patientValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST),
  validate({ query: patientListQuery }),
  asyncHandler(listPatients)
);
router.post(
  '/',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST),
  validate({ body: createPatientBody }),
  asyncHandler(createPatient)
);
router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST, ROLES.PATIENT),
  validate({ params: idParams }),
  requireOwnPatientRecord,
  asyncHandler(getPatientById)
);
router.put(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST),
  validate({ params: idParams, body: updatePatientBody }),
  asyncHandler(updatePatient)
);
router.get(
  '/:id/care-summary',
  authorize(ROLES.ADMIN, ROLES.DOCTOR),
  validate({ params: idParams }),
  asyncHandler(getPatientCareSummary)
);
router.get(
  '/:id/timeline',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.PATIENT),
  validate({ params: idParams, query: timelineQuery }),
  requireOwnPatientRecord,
  asyncHandler(getPatientTimeline)
);

export default router;
