import { Router } from 'express';
import {
  createTask,
  deleteTask,
  listTasks,
  regenerateTaskAI,
  toggleTaskStatus,
  updateTask,
  updateTaskAIDetails,
} from '../controllers/scheduleController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticateToken);

router.get('/', listTasks);
router.post('/', createTask);
router.put('/:id', updateTask);
router.patch('/:id/ai-details', updateTaskAIDetails);
router.patch('/:id/toggle', toggleTaskStatus);
router.delete('/:id', deleteTask);
router.post('/:id/regenerate', regenerateTaskAI);

export default router;
