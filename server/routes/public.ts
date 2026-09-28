import { Router } from 'express';
import { db } from '../db.ts';
import { getDispatchedEmails, clearDispatchedEmails } from '../services/email.ts';

const router = Router();

// Public Dynamic Aggregate Statistics from real Supabase database
router.get('/stats', async (req, res) => {
  try {
    const stats = await db.getPublicStats();
    return res.json(stats);
  } catch (err) {
    console.error('Error fetching public stats:', err);
    return res.status(500).json({ error: 'Failed to fetch aggregate statistics' });
  }
});

// Public Grievance Tracker
// Note: CRITICAL security rule: Do NOT expose private citizen details (name, mobile, address)
router.get('/track/:trackingId', async (req, res) => {
  try {
    const trackingId = req.params.trackingId.trim().toUpperCase();
    if (!trackingId) {
      return res.status(400).json({ error: 'Grievance ID is required.' });
    }

    const grievance = await db.findGrievanceByTrackingId(trackingId);
    if (!grievance) {
      return res.status(404).json({ error: 'No grievance found with this ID.' });
    }

    // Return safe public tracking details only
    const publicResult = {
      trackingId: grievance.trackingId,
      categoryName: grievance.categoryName,
      departmentName: grievance.departmentName || 'Civic Administration',
      wardArea: grievance.wardArea,
      submissionDate: grievance.createdAt,
      currentStatus: grievance.status,
      slaDueAt: grievance.slaDueAt,
      slaStatus: grievance.slaStatus,
      statusHistory: (grievance.statusHistory || []).map(h => ({
        status: h.status,
        date: h.createdAt,
        remarks: h.remarks
      }))
    };

    return res.json(publicResult);
  } catch (err) {
    console.error('Error tracking grievance:', err);
    return res.status(500).json({ error: 'Failed to track grievance.' });
  }
});

// Public list of civic complaint categories & SLA days
router.get('/categories', async (req, res) => {
  try {
    const categories = await db.getCategories();
    return res.json(categories);
  } catch (err) {
    console.error('Error fetching categories:', err);
    return res.status(500).json({ error: 'Failed to load complaint categories.' });
  }
});

// Public list of departments
router.get('/departments', async (req, res) => {
  try {
    const departments = await db.getDepartments();
    return res.json(departments);
  } catch (err) {
    console.error('Error fetching departments:', err);
    return res.status(500).json({ error: 'Failed to load departments.' });
  }
});

// Public list of officers for Common Dashboard
// Strictly shows ONLY the designated single active officer: Rajesh Sharma
router.get('/officers', async (req, res) => {
  try {
    const dbOfficers = await db.getProfilesByRole('OFFICER');
    const officer = dbOfficers.find(o => o.email.toLowerCase() === 'chandrakantiarjun1@gmail.com' && o.isActive) ||
      dbOfficers[0];

    const result = [{
      id: officer?.id || 'a0000000-0000-0000-0000-000000000002',
      fullName: 'Rajesh Sharma',
      departmentName: officer?.departmentName || 'Roads & Infrastructure',
      designation: 'Field Inspection & Redressal Officer',
      mobile: officer?.mobile ? (officer.mobile.startsWith('+') ? officer.mobile : `+91 ${officer.mobile}`) : '+91 98765 43211',
      email: 'chandrakantiarjun1@gmail.com'
    }];

    return res.json(result);
  } catch (err) {
    console.error('Error fetching public officers:', err);
    return res.status(500).json({ error: 'Failed to load officers.' });
  }
});

// Civic Mailbox: Access dispatched emails for testing and verification
router.get('/mailbox', (req, res) => {
  try {
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;
    const emails = getDispatchedEmails(to);
    return res.json(emails);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to retrieve dispatched emails.' });
  }
});

router.delete('/mailbox', (req, res) => {
  try {
    clearDispatchedEmails();
    return res.json({ success: true, message: 'Mailbox cleared.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to clear mailbox.' });
  }
});

export default router;
