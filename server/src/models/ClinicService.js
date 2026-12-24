import mongoose from 'mongoose';
import { SERVICE_CATEGORIES } from '../constants/domain.js';

const clinicServiceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
    },
    code: {
      type: String,
      required: [true, 'Service code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
    },
    category: {
      type: String,
      enum: SERVICE_CATEGORIES,
      default: 'consultation',
    },
    fee: {
      type: Number,
      required: [true, 'Fee is required'],
      min: 0,
    },
    durationMinutes: {
      type: Number,
      default: 30,
      min: 5,
    },
    description: {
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
  }
);

clinicServiceSchema.index({ isActive: 1, category: 1, name: 1 });
clinicServiceSchema.index({ departmentId: 1 });

export const ClinicService = mongoose.model('ClinicService', clinicServiceSchema);
