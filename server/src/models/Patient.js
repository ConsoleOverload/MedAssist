import mongoose from 'mongoose';
import { BLOOD_GROUPS, GENDERS } from '../constants/domain.js';
import { withRequestKey } from '../services/createOnce.js';
import { buildSearchKeys } from '../services/patientSearchService.js';

const patientSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    mrn: {
      type: String,
      required: [true, 'Medical Record Number (MRN) is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
    },
    dateOfBirth: {
      type: Date,
      required: [true, 'Date of birth is required'],
    },
    gender: {
      type: String,
      enum: GENDERS,
      required: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      index: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    address: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      country: { type: String, default: 'India' },
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      default: 'Unknown',
    },
    allergies: [
      {
        type: String,
        trim: true,
      },
    ],
    emergencyContact: {
      name: { type: String, default: '' },
      relationship: { type: String, default: '' },
      phone: { type: String, default: '' },
    },
    medicalHistory: [
      {
        type: String,
        trim: true,
      },
    ],
    // Derived from the fields above; see services/patientSearchService.js.
    searchKeys: { type: [String], default: undefined, select: false },
    // Links an online account to this record; see services/signUpCodeService.js.
    signUpCode: {
      type: new mongoose.Schema({ hash: { type: String }, expiresAt: { type: Date } }, { _id: false }),
      default: undefined,
      select: false,
    },
    insuranceProvider: {
      type: String,
      default: '',
    },
    insurancePolicyNumber: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

patientSchema.index({ userId: 1 }, { sparse: true });
patientSchema.index({ isActive: 1, createdAt: -1 });
patientSchema.index({ searchKeys: 1 });
patientSchema.index({ 'signUpCode.hash': 1 }, { sparse: true });

patientSchema.plugin(withRequestKey);

patientSchema.pre('save', function setSearchKeys() {
  this.searchKeys = buildSearchKeys(this);
});

patientSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

export const Patient = mongoose.model('Patient', patientSchema);
