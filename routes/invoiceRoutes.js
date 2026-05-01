import { Router } from 'express';
import {
  deltaSync,
  fullSync,
  getInvoices,
} from '../controllers/invoiceController.js';

const router = Router();

router.get('/', getInvoices);
router.get('/full-sync', fullSync);
router.get('/delta-sync', deltaSync);

export default router;
