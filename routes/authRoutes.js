import { Router } from 'express';
import {
  callback,
  connect,
  disconnect,
  status,
} from '../controllers/authController.js';

const router = Router();

router.get('/connect', connect);
router.get('/callback', callback);
router.get('/status', status);
router.post('/disconnect', disconnect);

export default router;
