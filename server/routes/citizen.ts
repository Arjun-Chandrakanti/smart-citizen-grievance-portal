import { Router } from 'express';
import { db } from '../db.ts';
import { authMiddleware, requireRole, type AuthenticatedRequest } from '../auth.ts';
import { predictComplaintAssignment } from '../services/aiAssignment.ts';
import { knnService } from '../ml/knnService.ts';
import { detectDuplicateGrievance } from '../services/duplicateDetection.ts';
import { validateComplaintDescription } from '../services/complaintValidator.ts';

const router = Router();

// All citizen routes require authenticated CITIZEN role
router.use(authMiddleware);
router.use(requireRole(['CITIZEN']));

// Explicit Grievance Classification endpoint for Citizen Form
router.post('/classify', async (req: AuthenticatedRequest, res) => {
  try {
    const { description } = req.body;

    if (!description || typeof description !== 'string') {
      return res.status(400).json({
        success: false,
        isInvalid: true,
        error: 'Your complaint is invalid'
      });
    }

    const trimmed = description.trim();

    // 1. Validate whether description contains meaningful, relevant complaint information
    const validation = validateComplaintDescription(trimmed);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        isInvalid: true,
        error: 'Your complaint is invalid'
      });
    }

    // 2. Minimum length check for meaningful complaints
    if (trimmed.length < 15) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a detailed description (minimum 15 characters) before detecting department.'
      });
    }

    const allDepartments = await db.getDepartments();
    const allCategories = await db.getCategories();

    const knnResult = knnService.classify(description.trim());

    if (!knnResult || knnResult.isLowConfidence) {
      return res.status(200).json({
        success: false,
        isUncertain: true,
        error: 'Could not identify department with certainty. Please select manually.'
      });
    }

    // Validate predicted department exists in Supabase
    const matchedDept = allDepartments.find(d => 
      d.id === knnResult.predictedDepartmentId ||
      d.name.toLowerCase() === knnResult.predictedDepartment.toLowerCase()
    );

    if (!matchedDept) {
      return res.status(200).json({
        success: false,
        error: 'Identified department is not configured in the system. Please select manually.'
      });
    }

    // Validate predicted category exists in Supabase and belongs to predicted department
    const deptCategories = allCategories.filter(c => c.departmentId === matchedDept.id);

    // If category evidence is ambiguous or not decisively identified, return department and prompt manual category selection
    if (knnResult.isCategoryAmbiguous || !knnResult.predictedCategoryId) {
      return res.json({
        success: true,
        departmentId: matchedDept.id,
        departmentName: matchedDept.name,
        categoryId: undefined,
        categoryName: undefined,
        isCategoryAmbiguous: true,
        message: `Department identified as ${matchedDept.name}. Please select the specific category below.`
      });
    }

    let matchedCat = deptCategories.find(c => 
      c.id === knnResult.predictedCategoryId ||
      c.name.toLowerCase() === knnResult.predictedCategory.toLowerCase()
    );

    // If department has only 1 category in Supabase (e.g. Water Supply), map to that category
    if (!matchedCat && deptCategories.length === 1) {
      matchedCat = deptCategories[0];
    }

    if (!matchedCat) {
      return res.json({
        success: true,
        departmentId: matchedDept.id,
        departmentName: matchedDept.name,
        categoryId: undefined,
        categoryName: undefined,
        isCategoryAmbiguous: true,
        message: `Department identified as ${matchedDept.name}. Please select the specific category below.`
      });
    }

    return res.json({
      success: true,
      departmentId: matchedDept.id,
      departmentName: matchedDept.name,
      categoryId: matchedCat.id,
      categoryName: matchedCat.name,
      isCategoryAmbiguous: false
    });
  } catch (err: any) {
    console.error('Error in grievance classification:', err);
    return res.status(500).json({
      success: false,
      error: 'Department identification service temporarily unavailable. Please select manually.'
    });
  }
});

// AI-Assisted Complaint Analysis & Assignment Prediction (Internal / Compatibility)
router.post('/ai-classify', async (req: AuthenticatedRequest, res) => {
  try {
    const { description, locationAddress, wardArea, departmentId, categoryId } = req.body;

    if (!description || typeof description !== 'string' || description.trim().length < 5) {
      return res.status(400).json({ error: 'Please provide at least 5 characters of complaint description for analysis.' });
    }

    if (description.length > 4000) {
      return res.status(400).json({ error: 'Complaint description exceeds maximum limit of 4000 characters.' });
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
    console.error('Error during complaint classification:', err);
    return res.status(500).json({ error: err.message || 'Analysis temporarily unavailable.' });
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

// Duplicate Grievance Detection endpoint for Citizen Form
router.post('/check-duplicate', async (req: AuthenticatedRequest, res) => {
  try {
    const {
      description,
      departmentId,
      categoryId,
      locationAddress,
      wardArea,
      latitude,
      longitude,
      locationAccuracy
    } = req.body;

    if (!description || typeof description !== 'string' || description.trim().length < 15) {
      return res.json({ hasDuplicate: false });
    }

    if (!validateComplaintDescription(description.trim()).isValid) {
      return res.json({ hasDuplicate: false });
    }

    let parsedLat: number | undefined = undefined;
    let parsedLng: number | undefined = undefined;

    if (latitude !== undefined && latitude !== null && latitude !== '') {
      parsedLat = typeof latitude === 'number' ? latitude : parseFloat(latitude);
      if (isNaN(parsedLat) || parsedLat < -90 || parsedLat > 90) parsedLat = undefined;
    }

    if (longitude !== undefined && longitude !== null && longitude !== '') {
      parsedLng = typeof longitude === 'number' ? longitude : parseFloat(longitude);
      if (isNaN(parsedLng) || parsedLng < -180 || parsedLng > 180) parsedLng = undefined;
    }

    const checkResult = await detectDuplicateGrievance({
      description: description.trim(),
      departmentId: departmentId && departmentId !== 'AUTO' ? departmentId.trim() : undefined,
      categoryId: categoryId && categoryId !== 'AUTO' ? categoryId.trim() : undefined,
      locationAddress: locationAddress?.trim() || undefined,
      wardArea: wardArea?.trim() || undefined,
      latitude: parsedLat,
      longitude: parsedLng,
      locationAccuracy: locationAccuracy ? Number(locationAccuracy) : undefined
    });

    return res.json(checkResult);
  } catch (err: any) {
    console.error('Error during duplicate check:', err);
    return res.status(500).json({ error: 'Duplicate checking temporarily unavailable.' });
  }
});

// Lodge a new Grievance with strict department, category, duplicate, and meaningful-complaint validation
router.post('/grievances', async (req: AuthenticatedRequest, res) => {
  try {
    const { 
      departmentId, 
      categoryId, 
      description, 
      locationAddress, 
      wardArea, 
      latitude, 
      longitude, 
      evidenceUrl,
      locationAccuracy,
      bypassDuplicateCheck 
    } = req.body;

    if (!description || typeof description !== 'string') {
      return res.status(400).json({ error: 'Your complaint is invalid' });
    }

    const trimmedDesc = description.trim();

    // Meaningful complaint validation (Requirement 5: Submission Protection)
    const descValidation = validateComplaintDescription(trimmedDesc);
    if (!descValidation.isValid) {
      return res.status(400).json({ error: 'Your complaint is invalid' });
    }

    if (trimmedDesc.length < 15) {
      return res.status(400).json({ error: 'Please provide a detailed description (minimum 15 characters).' });
    }
    if (!locationAddress || !locationAddress.trim()) {
      return res.status(400).json({ error: 'Location / Address is required.' });
    }
    if (!wardArea || !wardArea.trim()) {
      return res.status(400).json({ error: 'Ward / Area name is required.' });
    }

    let parsedLat: number | undefined = undefined;
    let parsedLng: number | undefined = undefined;

    if (latitude !== undefined && latitude !== null && latitude !== '') {
      parsedLat = typeof latitude === 'number' ? latitude : parseFloat(latitude);
      if (isNaN(parsedLat) || parsedLat < -90 || parsedLat > 90) {
        return res.status(400).json({ error: 'Latitude must be a valid number between -90 and 90 degrees.' });
      }
    }

    if (longitude !== undefined && longitude !== null && longitude !== '') {
      parsedLng = typeof longitude === 'number' ? longitude : parseFloat(longitude);
      if (isNaN(parsedLng) || parsedLng < -180 || parsedLng > 180) {
        return res.status(400).json({ error: 'Longitude must be a valid number between -180 and 180 degrees.' });
      }
    }

    const finalDeptId = typeof departmentId === 'string' ? departmentId.trim() : '';
    const finalCatId = typeof categoryId === 'string' ? categoryId.trim() : '';

    if (!finalDeptId || finalDeptId === 'AUTO') {
      return res.status(400).json({ error: 'Please select a valid department.' });
    }
    if (!finalCatId || finalCatId === 'AUTO') {
      return res.status(400).json({ error: 'Please select a valid grievance category.' });
    }

    const allDepartments = await db.getDepartments();
    const allCategories = await db.getCategories();

    // Validate department exists in Supabase
    const dept = allDepartments.find(d => d.id === finalDeptId);
    if (!dept) {
      return res.status(400).json({ error: 'Selected department was not found in the database.' });
    }

    // Validate category exists in Supabase
    const category = allCategories.find(c => c.id === finalCatId);
    if (!category) {
      return res.status(400).json({ error: 'Selected grievance category was not found in the database.' });
    }

    // Validate category belongs strictly to the selected department
    if (category.departmentId && category.departmentId !== finalDeptId) {
      return res.status(400).json({ error: 'Selected category does not belong to the selected department.' });
    }

    // Backend duplicate detection recheck to prevent race conditions unless citizen explicitly chooses "Submit Anyway"
    if (bypassDuplicateCheck !== true) {
      const dupCheck = await detectDuplicateGrievance({
        description: description.trim(),
        departmentId: finalDeptId,
        categoryId: finalCatId,
        locationAddress: locationAddress.trim(),
        wardArea: wardArea.trim(),
        latitude: parsedLat,
        longitude: parsedLng,
        locationAccuracy: locationAccuracy ? Number(locationAccuracy) : undefined
      });

      if (dupCheck.hasDuplicate && dupCheck.duplicate) {
        return res.status(409).json({
          isDuplicate: true,
          error: 'A similar complaint has already been submitted from your area.',
          duplicate: dupCheck.duplicate,
          details: dupCheck.details
        });
      }
    }

    // Run AI officer recommendation using existing workload-balancing logic
    let aiAssignment: any = undefined;
    try {
      aiAssignment = await predictComplaintAssignment({
        description: description.trim(),
        locationAddress: locationAddress.trim(),
        wardArea: wardArea.trim(),
        departmentId: finalDeptId,
        categoryId: finalCatId
      });
    } catch (aiErr) {
      console.warn('[Citizen] AI assignment prediction warning:', aiErr);
    }

    const grievance = await db.createGrievance({
      citizenId: req.user!.id,
      departmentId: finalDeptId,
      categoryId: finalCatId,
      description: description.trim(),
      locationAddress: locationAddress.trim(),
      wardArea: wardArea.trim(),
      latitude: parsedLat,
      longitude: parsedLng,
      evidenceUrl: evidenceUrl || undefined,
      aiAssignment
    });

    return res.status(201).json({
      message: 'Your grievance has been submitted successfully.',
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
