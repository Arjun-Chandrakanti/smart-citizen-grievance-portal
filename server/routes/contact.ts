import { Router } from 'express';
import { db } from '../db.ts';
import { authMiddleware, requireRole, type AuthenticatedRequest } from '../auth.ts';
import type { ContactMessageStatus } from '../../src/types.ts';

const router = Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Public Endpoint: Submit Contact Message
 * POST /api/contact
 * No authentication required
 */
router.post('/', async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;

    // 1. Validation
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Name is required.' });
    }

    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    if (!subject || typeof subject !== 'string' || !subject.trim()) {
      return res.status(400).json({ error: 'Subject is required.' });
    }

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    // 2. Store contact message in Supabase / Database
    const created = await db.createContactMessage({
      name: name.trim(),
      email: cleanEmail,
      subject: subject.trim(),
      message: message.trim()
    });

    return res.status(201).json({
      success: true,
      message: 'Your message has been sent successfully.',
      id: created.id
    });
  } catch (err: any) {
    console.error('[Contact Submit Error]:', err?.message || err);
    return res.status(500).json({ error: 'Failed to send message. Please try again later.' });
  }
});

/**
 * Admin Only: Get Contact Messages List
 * GET /api/contact
 * Optional filter: ?status=UNREAD|READ|RESOLVED
 */
router.get('/', authMiddleware, requireRole(['ADMIN']), async (req: AuthenticatedRequest, res) => {
  try {
    const { status } = req.query;
    let statusFilter: ContactMessageStatus | undefined = undefined;

    if (status && typeof status === 'string') {
      const upper = status.toUpperCase();
      if (['UNREAD', 'READ', 'RESOLVED'].includes(upper)) {
        statusFilter = upper as ContactMessageStatus;
      }
    }

    const messages = await db.getContactMessages(statusFilter);
    return res.json(messages);
  } catch (err: any) {
    console.error('[Admin Get Contact Messages Error]:', err?.message || err);
    return res.status(500).json({ error: 'Failed to retrieve contact messages.' });
  }
});

/**
 * Admin Only: Update Contact Message Status
 * PATCH /api/contact/:id/status
 * Body: { status: 'READ' | 'RESOLVED' }
 */
router.patch('/:id/status', authMiddleware, requireRole(['ADMIN']), async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'Message ID is required.' });
    }

    if (!status || typeof status !== 'string') {
      return res.status(400).json({ error: 'Status is required.' });
    }

    const upperStatus = status.trim().toUpperCase();
    if (upperStatus !== 'READ' && upperStatus !== 'RESOLVED') {
      return res.status(400).json({ error: 'Invalid status. Only READ and RESOLVED are allowed.' });
    }

    const updated = await db.updateContactMessageStatus(id, upperStatus as 'READ' | 'RESOLVED');
    if (!updated) {
      return res.status(404).json({ error: 'Contact message not found.' });
    }

    return res.json({
      success: true,
      message: updated
    });
  } catch (err: any) {
    console.error('[Admin Update Contact Status Error]:', err?.message || err);
    return res.status(500).json({ error: 'Failed to update message status.' });
  }
});

export default router;
