import { Router } from 'express';
import {
  deltaSync,
  fullSync,
  getCustomers,
} from '../controllers/customerController.js';

const router = Router();

router.get('/', getCustomers);
router.get('/full-sync', fullSync);
router.get('/delta-sync', deltaSync);

export default router;
