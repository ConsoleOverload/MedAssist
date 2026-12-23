import { ClinicService } from '../models/ClinicService.js';
import { Department } from '../models/Department.js';
import { recordAudit } from '../services/auditService.js';
import { notFound } from '../utils/AppError.js';
import { sendSuccess } from '../utils/response.js';

// Departments and services are deactivated rather than deleted, so old records keep their links.

export const listDepartments = async (req, res) => {
  const departments = await Department.find({ isActive: true }).sort({ name: 1 }).lean();
  return sendSuccess(res, departments);
};

export const createDepartment = async (req, res) => {
  const department = await Department.create(req.body);
  await recordAudit(req, {
    action: 'DEPARTMENT_CREATE',
    resourceType: 'Department',
    resourceId: department._id,
    details: { code: department.code },
  });
  return sendSuccess(res, department, 'Department created', 201);
};

export const updateDepartment = async (req, res) => {
  const department = await Department.findByIdAndUpdate(req.params.id, req.body, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!department) throw notFound('Department');
  await recordAudit(req, {
    action: 'DEPARTMENT_UPDATE',
    resourceType: 'Department',
    resourceId: department._id,
    details: { fields: Object.keys(req.body) },
  });
  return sendSuccess(res, department, 'Department updated');
};

export const deleteDepartment = async (req, res) => {
  const department = await Department.findByIdAndUpdate(req.params.id, { isActive: false });
  if (!department) throw notFound('Department');
  await recordAudit(req, {
    action: 'DEPARTMENT_DEACTIVATE',
    resourceType: 'Department',
    resourceId: department._id,
  });
  return sendSuccess(res, null, 'Department deactivated');
};

export const listServices = async (req, res) => {
  const { departmentId, category } = req.query;
  const filter = { isActive: true };
  if (departmentId) filter.departmentId = departmentId;
  if (category) filter.category = category;

  const services = await ClinicService.find(filter)
    .populate('departmentId', 'name code')
    .sort({ category: 1, name: 1 })
    .lean();
  return sendSuccess(res, services);
};

export const createService = async (req, res) => {
  const service = await ClinicService.create(req.body);
  await recordAudit(req, {
    action: 'SERVICE_CREATE',
    resourceType: 'ClinicService',
    resourceId: service._id,
    details: { code: service.code, fee: service.fee },
  });
  return sendSuccess(res, service, 'Service created', 201);
};

export const updateService = async (req, res) => {
  const service = await ClinicService.findByIdAndUpdate(req.params.id, req.body, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!service) throw notFound('Service');
  await recordAudit(req, {
    action: 'SERVICE_UPDATE',
    resourceType: 'ClinicService',
    resourceId: service._id,
    details: { fields: Object.keys(req.body), fee: service.fee },
  });
  return sendSuccess(res, service, 'Service updated');
};

export const deleteService = async (req, res) => {
  const service = await ClinicService.findByIdAndUpdate(req.params.id, { isActive: false });
  if (!service) throw notFound('Service');
  await recordAudit(req, {
    action: 'SERVICE_DEACTIVATE',
    resourceType: 'ClinicService',
    resourceId: service._id,
  });
  return sendSuccess(res, null, 'Service deactivated');
};
