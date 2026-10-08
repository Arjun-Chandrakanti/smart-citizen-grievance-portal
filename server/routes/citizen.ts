import { Router } from 'express';
import { db } from '../db.ts';
import { authMiddleware, requireRole, type AuthenticatedRequest } from '../auth.ts';
import { predictComplaintAssignment } from '../services/aiAssignment.ts';

const router = Router();

// All citizen routes require authenticated CITIZEN role
router.use(authMiddleware);
router.use(requireRole(['CITIZEN']));

// AI-Assisted Complaint Analysis & Assignment Prediction
router.post('/ai-classify', async (req: AuthenticatedRequest, res) => {
  try {
    const { description, locationAddress, wardArea, departmentId, categoryId } = req.body;

    if (!description || typeof description !== 'string' || description.trim().length < 5) {
      return res.status(400).json({ error: 'Please provide at least 5 characters of complaint description for AI analysis.' });
    }

    const prediction = await predictComplaintAssignment({
      description: description.trim(),
      locationAddress: locationAddress?.trim(),
      wardArea: wardArea?.trim(),
      departmentId,
      categoryId
    });

    return res.json(prediction);
  } catch (err: any) {
    console.error('Error during AI complaint classification:', err);
    return res.status(500).json({ error: err.message || 'AI analysis temporarily unavailable.' });
  }
});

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
    const { departmentId, categoryId, description, locationAddress, wardArea, latitude, longitude, evidenceUrl } = req.body;

    if (!categoryId) {
      return res.status(400).json({ error: 'Please select a grievance category.' });
    }

    const category = await db.findCategoryById(categoryId);
    if (!category) {
      return res.status(400).json({ error: 'Selected grievance category was not found.' });
    }

    const effectiveDeptId = departmentId || category.departmentId;
    if (!effectiveDeptId) {
      return res.status(400).json({ error: 'Please select a department for this grievance.' });
    }

    if (departmentId && category.departmentId && category.departmentId !== departmentId) {
      return res.status(400).json({ error: 'Selected category does not belong to the selected department.' });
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

    // Run AI-Assisted Complaint Assignment Analysis
    let aiAssignment: any = undefined;
    try {
      aiAssignment = await predictComplaintAssignment({
        description: description.trim(),
        locationAddress: locationAddress.trim(),
        wardArea: wardArea.trim(),
        departmentId: effectiveDeptId,
        categoryId
      });
    } catch (aiErr) {
      console.warn('[Citizen] AI assignment prediction warning:', aiErr);
    }

    const grievance = await db.createGrievance({
      citizenId: req.user!.id,
      departmentId: effectiveDeptId,
      categoryId,
      description: description.trim(),
      locationAddress: locationAddress.trim(),
      wardArea: wardArea.trim(),
      latitude: latitude ? parseFloat(latitude) : undefined,
      longitude: longitude ? parseFloat(longitude) : undefined,
      evidenceUrl: evidenceUrl || undefined,
      aiAssignment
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

    const existingFeedback = await db.getGrievanceFeedback(grievanceId);
    if (existingFeedback) {
      return res.status(409).json({ error: 'Feedback has already been submitted for this grievance.' });
    }

    const parsedRating = parseInt(rating, 10);
    const feedback = await db.submitFeedback({
      grievanceId,
      citizenId: req.user!.id,
      rating: parsedRating,
      comment: comment?.trim() || ''
    });

    // Notify administrators of incoming feedback requiring review
    await db.notifyAdmins({
      grievanceId,
      title: 'New Feedback Submitted for Review',
      message: `Citizen ${req.user!.fullName} submitted feedback (${parsedRating}/5 stars) for resolved grievance ${grievance.trackingId}. Administrative review required.`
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
