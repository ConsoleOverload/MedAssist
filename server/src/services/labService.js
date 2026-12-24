import { LAB_STATUS } from '../constants/domain.js';
import { LaboratoryOrder } from '../models/LaboratoryOrder.js';
import { AppError, notFound } from '../utils/AppError.js';
import { publishLive } from './liveService.js';

/**
 * The privacy firewall. Every query that returns lab orders to a patient must use this filter,
 * so unreleased or unverified results never leave the database.
 */
export const releasedToPatient = (patientId) => ({
  patientId: patientId ?? null,
  status: LAB_STATUS.RELEASED,
  verifiedAt: { $ne: null },
  verifiedBy: { $ne: null },
});

/**
 * Moves an order to its next lifecycle stage. The current status is part of the update filter,
 * so two people acting at once cannot both succeed or skip a stage.
 */
export const advanceLabOrder = async (id, { from, to, changes, where = {} }) => {
  const order = await LaboratoryOrder.findOneAndUpdate(
    { _id: id, status: { $in: from }, ...where },
    { $set: { ...changes, status: to } },
    { returnDocument: 'after', runValidators: true }
  );
  if (order) {
    publishLive('lab');
    return order;
  }

  const current = await LaboratoryOrder.findById(id).select('status').lean();
  if (!current) throw notFound('Lab order');
  throw new AppError(
    `This order is currently "${current.status.replaceAll('_', ' ')}", so that step is not available. Refresh the queue and try again.`,
    409
  );
};
