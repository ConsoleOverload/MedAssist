import express from 'express';
import {
  createPatient,
  createSignUpCode,
  getPatientById,
  getPatientCareSummary,
  getPatientTimeline,
  listPatients,
  updatePatient,
} from '../controllers/patientController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { can, requireOwnPatientRecord } from '../middleware/rbac.js';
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
  can('patients.find'),
  validate({ query: patientListQuery }),
  asyncHandler(listPatients)
);
router.post(
  '/',
  can('patients.register'),
  validate({ body: createPatientBody }),
  asyncHandler(createPatient)
);
router.get(
  '/:id',
  can('patients.view'),
  validate({ params: idParams }),
  requireOwnPatientRecord,
  asyncHandler(getPatientById)
);
router.put(
  '/:id',
  can('patients.update'),
  validate({ params: idParams, body: updatePatientBody }),
  asyncHandler(updatePatient)
);
router.get(
  '/:id/care-summary',
  can('careSummary.view'),
  validate({ params: idParams }),
  asyncHandler(getPatientCareSummary)
);
router.get(
  '/:id/timeline',
  can('history.view'),
  validate({ params: idParams, query: timelineQuery }),
  requireOwnPatientRecord,
  asyncHandler(getPatientTimeline)
);

router.post(
  '/:id/sign-up-code',
  can('patients.invite'),
  validate({ params: idParams }),
  asyncHandler(createSignUpCode)
);

export default router;
