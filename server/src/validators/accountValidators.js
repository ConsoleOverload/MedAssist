import { z } from 'zod';
import { ALL_ROLES, GENDERS, ROLES, STAFF_ROLES } from '../constants/domain.js';
import {
  dateOfBirth,
  email,
  listQuery,
  newPassword,
  number,
  objectId,
  oneOf,
  optional,
  optionalText,
  text,
} from './common.js';

export const loginBody = z.object({
  email,
  password: z.string('Password is required').min(1, 'Password is required').max(200),
});

export const changePasswordBody = z.object({
  currentPassword: z.string('Enter your current password').min(1, 'Enter your current password').max(200),
  newPassword,
});

export const registerBody = z.object({
  name: text('Full name', 120),
  email,
  password: newPassword,
  phone: text('Phone number', 30),
  dateOfBirth,
  gender: oneOf('Gender', GENDERS),
  signUpCode: optionalText('Sign-up code', 20),
  // Accepted so that asking for another role is refused clearly instead of ignored.
  role: optional(z.literal(ROLES.PATIENT, 'Staff accounts are created by a clinic administrator.')),
});

export const userListQuery = listQuery({
  role: optional(oneOf('Role', ALL_ROLES)),
  type: optional(oneOf('Account type', ['staff', 'patient'])),
  search: optionalText('Search', 100),
});

export const createStaffBody = z
  .object({
    name: text('Full name', 120),
    email,
    password: newPassword,
    role: oneOf('Role', STAFF_ROLES),
    phone: optionalText('Phone number', 30),
    licenseNumber: optionalText('License number', 50),
    departmentId: optional(objectId('Department')),
    specialties: optional(z.array(text('Specialty', 80)).max(10)),
    consultationFee: optional(number('Consultation fee', 0, 100000)),
    roomNumber: optionalText('Room', 30),
  })
  .superRefine((value, ctx) => {
    if (value.role !== ROLES.DOCTOR) return;
    for (const [field, label] of [
      ['licenseNumber', 'License number'],
      ['departmentId', 'Department'],
    ]) {
      if (!value[field]) {
        ctx.addIssue({ code: 'custom', path: [field], message: `${label} is required for doctors` });
      }
    }
  });
