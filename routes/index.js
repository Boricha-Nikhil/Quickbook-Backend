import { Router } from 'express';
import authRoutes from './authRoutes.js';
import customerRoutes from './customerRoutes.js';
import invoiceRoutes from './invoiceRoutes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/customers', customerRoutes);
router.use('/invoices', invoiceRoutes);

router.get('/health', (_req, res) =>
  res.json({ success: true, message: 'OK', timestamp: new Date().toISOString() })
);

export default router;
