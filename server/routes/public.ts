import { Router } from 'express';
import { db } from '../db.ts';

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

export default router;
