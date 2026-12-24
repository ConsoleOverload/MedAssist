import { createHash, randomInt } from 'crypto';
import { Patient } from '../models/Patient.js';

// Someone registered at the front desk already has a record. Reception checks who they are and
// hands them a one-time code; signing up with it links the new account to that record.

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ'; // no 0/O, 1/I/L or U/V to mix up
const LENGTH = 8;
const VALID_DAYS = 7;

const hashOf = (code) => createHash('sha256').update(code.toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex');

/** Returns { code, expiresAt }, or null when the patient has an account. Replaces any earlier code. */
export const issueSignUpCode = async (patientId) => {
  const characters = Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  const code = `${characters.slice(0, 4)}-${characters.slice(4)}`;
  const expiresAt = new Date(Date.now() + VALID_DAYS * 24 * 60 * 60 * 1000);
  const patient = await Patient.findOneAndUpdate(
    { _id: patientId, isActive: true, userId: null },
    { $set: { signUpCode: { hash: hashOf(code), expiresAt } } }
  ).lean();
  return patient && { code, expiresAt };
};

/**
 * Links a new account to the record a code was made for, and uses the code up. The date of birth
 * must match too, so a lost slip of paper is not enough. Returns the patient, or null.
 */
export const claimRecord = ({ code, dateOfBirth, userId }) =>
  Patient.findOneAndUpdate(
    {
      'signUpCode.hash': hashOf(code),
      'signUpCode.expiresAt': { $gt: new Date() },
      dateOfBirth: new Date(dateOfBirth),
      isActive: true,
      userId: null,
    },
    { $set: { userId }, $unset: { signUpCode: '' } },
    { returnDocument: 'after' }
  ).lean();
