import { Router } from 'express';
import { db } from '../db.ts';
import { authMiddleware, type AuthenticatedRequest } from '../auth.ts';

const router = Router();

router.use(authMiddleware);

// Get user notifications
router.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const notifications = await db.getUserNotifications(req.user!.id);
    return res.json(notifications);
  } catch (err) {
    console.error('Error fetching notifications:', err);
    return res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

// Mark single notification as read
router.patch('/:id/read', async (req: AuthenticatedRequest, res) => {
  try {
    const success = await db.markNotificationRead(req.params.id, req.user!.id);
    return res.json({ success });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update notification.' });
  }
});

// Mark all notifications as read
router.post('/read-all', async (req: AuthenticatedRequest, res) => {
  try {
    await db.markAllNotificationsRead(req.user!.id);
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update notifications.' });
  }
});

export default router;
