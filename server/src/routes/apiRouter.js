import express from 'express';
import mongoose from 'mongoose';
import { apiRateLimit } from '../middleware/rateLimit.js';
import appointmentRoutes from './appointmentRoutes.js';
import attentionRoutes from './attentionRoutes.js';
import auditRoutes from './auditRoutes.js';
import authRoutes from './authRoutes.js';
import billingRoutes from './billingRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import departmentRoutes from './departmentRoutes.js';
import doctorRoutes from './doctorRoutes.js';
import encounterRoutes from './encounterRoutes.js';
import eventRoutes from './eventRoutes.js';
import labRoutes from './labRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import patientRoutes from './patientRoutes.js';
import prescriptionRoutes from './prescriptionRoutes.js';
import serviceRoutes from './serviceRoutes.js';
import userRoutes from './userRoutes.js';

const apiRouter = express.Router();

apiRouter.use(apiRateLimit);

apiRouter.get('/health', (req, res) => {
  const isConnected = mongoose.connection.readyState === 1;
  res.status(isConnected ? 200 : 503).json({
    status: isConnected ? 'healthy' : 'unavailable',
    timestamp: new Date().toISOString(),
    service: 'MedAssist API',
    version: '1.0.0',
  });
});

apiRouter.use('/auth', authRoutes);
apiRouter.use('/users', userRoutes);
apiRouter.use('/patients', patientRoutes);
apiRouter.use('/doctors', doctorRoutes);
apiRouter.use('/departments', departmentRoutes);
apiRouter.use('/services', serviceRoutes);
apiRouter.use('/appointments', appointmentRoutes);
apiRouter.use('/encounters', encounterRoutes);
apiRouter.use('/prescriptions', prescriptionRoutes);
apiRouter.use('/lab', labRoutes);
apiRouter.use('/billing', billingRoutes);
apiRouter.use('/notifications', notificationRoutes);
apiRouter.use('/attention', attentionRoutes);
apiRouter.use('/audit', auditRoutes);
apiRouter.use('/dashboard', dashboardRoutes);
apiRouter.use('/events', eventRoutes);

export default apiRouter;
