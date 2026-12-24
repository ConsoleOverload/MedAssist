import { z } from 'zod';
import { BLOOD_GROUPS, GENDERS } from '../constants/domain.js';
import {
  dateOfBirth,
  email,
  listQuery,
  notes,
  oneOf,
  optional,
  optionalText,
  requestId,
  text,
} from './common.js';

const tagList = (label) => z.array(text(label, 120)).max(50).optional();

const patientFields = {
  firstName: text('First name', 80),
  lastName: text('Last name', 80),
  dateOfBirth,
  gender: oneOf('Gender', GENDERS),
  phone: text('Phone number', 30),
  email: optional(email),
  address: z
    .object({
      street: notes('Street', 200),
      city: notes('City', 100),
      state: notes('State', 100),
      postalCode: notes('Postal code', 20),
      country: notes('Country', 100),
    })
    .optional(),
  bloodGroup: optional(oneOf('Blood group', BLOOD_GROUPS)),
  allergies: tagList('Allergy'),
  emergencyContact: z
    .object({
      name: notes('Emergency contact name', 120),
      relationship: notes('Relationship', 60),
      phone: notes('Emergency contact phone', 30),
    })
    .optional(),
  medicalHistory: tagList('Condition'),
  insuranceProvider: notes('Insurance provider', 120),
  insurancePolicyNumber: notes('Policy number', 60),
};

export const createPatientBody = z.object({ requestId, ...patientFields });
export const updatePatientBody = z.object(patientFields).partial();
export const patientListQuery = listQuery({ search: optionalText('Search', 100) }, { limit: 20 });
export const timelineQuery = listQuery({}, { limit: 50 });
