import { AppError } from '../utils/AppError.js';

// Doctors can read any patient's history, but write only in their own name and their own visits.

/** The signed-in doctor's profile. Never taken from the request, which could name someone else. */
export const requireDoctorId = (user) => {
  if (!user.doctorId) throw new AppError('Your account is not linked to a doctor profile.', 403);
  return user.doctorId;
};

export const requireOwnVisit = (user, { doctorId }) => {
  if (String(doctorId?._id ?? doctorId) !== requireDoctorId(user)) {
    throw new AppError("This visit belongs to another doctor. You can read it in the patient's history.", 403);
  }
};
