import { Router } from 'express';
import { db } from '../db.ts';
import { authMiddleware, requireRole, type AuthenticatedRequest } from '../auth.ts';

const router = Router();

// All citizen routes require authenticated CITIZEN role
router.use(authMiddleware);
router.use(requireRole(['CITIZEN']));

// Citizen dashboard stats
router.get('/stats', async (req: AuthenticatedRequest, res) => {
  try {
    const stats = await db.getCitizenStats(req.user!.id);
    return res.json(stats);
  } catch (err) {
    console.error('Error fetching citizen stats:', err);
    return res.status(500).json({ error: 'Failed to load citizen statistics' });
  }
});

// Lodge a new Grievance
router.post('/grievances', async (req: AuthenticatedRequest, res) => {
  try {
    const { categoryId, description, locationAddress, wardArea, latitude, longitude, evidenceUrl } = req.body;

    if (!categoryId) {
      return res.status(400).json({ error: 'Please select a grievance category.' });
    }
    if (!description || description.trim().length < 10) {
      return res.status(400).json({ error: 'Please provide a detailed description (minimum 10 characters).' });
    }
    if (!locationAddress || !locationAddress.trim()) {
      return res.status(400).json({ error: 'Location / Address is required.' });
    }
    if (!wardArea || !wardArea.trim()) {
      return res.status(400).json({ error: 'Ward / Area name is required.' });
    }

    const grievance = await db.createGrievance({
      citizenId: req.user!.id,
      categoryId,
      description: description.trim(),
      locationAddress: locationAddress.trim(),
      wardArea: wardArea.trim(),
      latitude: latitude ? parseFloat(latitude) : undefined,
      longitude: longitude ? parseFloat(longitude) : undefined,
      evidenceUrl: evidenceUrl || undefined
    });

    return res.status(201).json({
      message: 'Grievance lodged successfully.',
      grievance
    });
  } catch (err: any) {
    console.error('Error lodging grievance:', err);
    return res.status(500).json({ error: err.message || 'Failed to submit grievance.' });
  }
});

// Get My Grievances (ONLY belonging to logged-in citizen)
router.get('/grievances', async (req: AuthenticatedRequest, res) => {
  try {
    const grievances = await db.getCitizenGrievances(req.user!.id);
    return res.json(grievances);
  } catch (err) {
    console.error('Error fetching citizen grievances:', err);
    return res.status(500).json({ error: 'Failed to load your grievances.' });
  }
});

// View specific grievance details
router.get('/grievances/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const grievance = await db.findGrievanceById(req.params.id);
    if (!grievance) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }

    // Security check: Must belong to this citizen
    if (grievance.citizenId !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied. You can only view your own grievances.' });
    }

    return res.json(grievance);
  } catch (err) {
    console.error('Error fetching grievance details:', err);
    return res.status(500).json({ error: 'Failed to load grievance details.' });
  }
});

// Submit Citizen Feedback for resolved grievance
router.post('/feedback', async (req: AuthenticatedRequest, res) => {
  try {
    const { grievanceId, rating, comment } = req.body;

    if (!grievanceId) {
      return res.status(400).json({ error: 'Grievance ID is required.' });
    }
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Please provide a valid rating from 1 to 5 stars.' });
    }

    const grievance = await db.findGrievanceById(grievanceId);
    if (!grievance) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }

    if (grievance.citizenId !== req.user!.id) {
      return res.status(403).json({ error: 'You can only provide feedback for your own grievance.' });
    }

    if (grievance.status !== 'RESOLVED' && grievance.status !== 'CLOSED') {
      return res.status(400).json({ error: 'Feedback can only be submitted after the grievance is resolved.' });
    }

    const feedback = await db.submitFeedback({
      grievanceId,
      citizenId: req.user!.id,
      rating: parseInt(rating, 10),
      comment: comment?.trim() || ''
    });

    return res.status(201).json({
      message: 'Thank you! Your feedback has been recorded.',
      feedback
    });
  } catch (err: any) {
    console.error('Error submitting feedback:', err);
    return res.status(500).json({ error: err.message || 'Failed to submit feedback.' });
  }
});

export default router;
