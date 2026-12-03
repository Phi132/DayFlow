import { Router } from 'express';
import {
  chatWithNavi,
  generateBlueprintPreview,
  parseNlpSchedule,
} from '../controllers/naviController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticateToken);

router.post('/parse', parseNlpSchedule);
router.post('/chat', chatWithNavi);
router.post('/generate-preview', generateBlueprintPreview);

export default router;
