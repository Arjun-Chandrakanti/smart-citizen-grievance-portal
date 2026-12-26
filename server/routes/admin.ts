import { Router } from 'express';
import crypto from 'crypto';
import { db, resolveAccountStatus } from '../db.ts';
import { authMiddleware, requireRole, hashPassword, type AuthenticatedRequest } from '../auth.ts';
import { predictComplaintAssignment } from '../services/aiAssignment.ts';

const router = Router();

// All admin routes require authenticated ADMIN role
router.use(authMiddleware);
router.use(requireRole(['ADMIN']));

// Admin dashboard statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await db.getAdminStats();
    return res.json(stats);
  } catch (err) {
    console.error('Error fetching admin stats:', err);
    return res.status(500).json({ error: 'Failed to load system statistics.' });
  }
});

// View all grievances with optional search and filters
router.get('/grievances', async (req, res) => {
  try {
    const { status, categoryId, departmentId, search } = req.query;
    const list = await db.getAllGrievances({
      status: typeof status === 'string' ? status : undefined,
      categoryId: typeof categoryId === 'string' ? categoryId : undefined,
      departmentId: typeof departmentId === 'string' ? departmentId : undefined,
      search: typeof search === 'string' ? search : undefined
    });

    return res.json(list);
  } catch (err) {
    console.error('Error fetching grievances for admin:', err);
    return res.status(500).json({ error: 'Failed to load grievances.' });
  }
});

// View full grievance details for admin
router.get('/grievances/:id', async (req, res) => {
  try {
    const grievance = await db.findGrievanceById(req.params.id);
    if (!grievance) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }
    return res.json(grievance);
  } catch (err) {
    console.error('Error fetching grievance details:', err);
    return res.status(500).json({ error: 'Failed to load grievance details.' });
  }
});

// Get or calculate AI Assignment Recommendation for a Grievance
router.get('/grievances/:id/ai-recommend', async (req: AuthenticatedRequest, res) => {
  try {
    const grievance = await db.findGrievanceById(req.params.id);
    if (!grievance) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }

    const cached = db.getAiAssignment(grievance.id);
    if (cached) {
      return res.json(cached);
    }

    const prediction = await predictComplaintAssignment({
      description: grievance.description,
      locationAddress: grievance.locationAddress,
      wardArea: grievance.wardArea,
      departmentId: grievance.departmentId,
      categoryId: grievance.categoryId
    });

    db.setAiAssignment(grievance.id, prediction);
    return res.json(prediction);
  } catch (err: any) {
    console.error('Error getting AI recommendation for grievance:', err);
    return res.status(500).json({ error: err.message || 'Failed to generate AI recommendation.' });
  }
});

// Assign or Reassign Officer to a Grievance
router.post('/grievances/:id/assign', async (req: AuthenticatedRequest, res) => {
  try {
    const { officerId, remarks } = req.body;

    if (!officerId) {
      return res.status(400).json({ error: 'Please select a registered Officer to assign.' });
    }

    const updated = await db.assignOfficer(req.params.id, officerId, req.user!.id, remarks);
    if (!updated) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }

    return res.json({
      message: 'Officer assigned successfully.',
      grievance: updated
    });
  } catch (err: any) {
    console.error('Error assigning officer:', err);
    return res.status(400).json({ error: err.message || 'Failed to assign officer.' });
  }
});

// Update grievance status by admin (e.g. Under Review, Closed)
router.patch('/grievances/:id/status', async (req: AuthenticatedRequest, res) => {
  try {
    const { status, remarks } = req.body;
    const updated = await db.updateGrievanceStatus(req.params.id, status, req.user!.id, remarks);
    if (!updated) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }

    return res.json({ message: `Status updated to ${status}.`, grievance: updated });
  } catch (err: any) {
    console.error('Error updating status by admin:', err);
    return res.status(500).json({ error: err.message || 'Failed to update status.' });
  }
});

// Reassign grievance department (Preserves original public tracking ID and logs history)
router.patch('/grievances/:id/department', async (req: AuthenticatedRequest, res) => {
  try {
    const { departmentId, remarks } = req.body;
    if (!departmentId) {
      return res.status(400).json({ error: 'Target department ID is required.' });
    }

    const updated = await db.reassignGrievanceDepartment(req.params.id, departmentId, req.user!.id, remarks);
    if (!updated) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }

    return res.json({ 
      message: `Grievance transferred to ${updated.departmentName}. Original tracking ID ${updated.trackingId} preserved.`, 
      grievance: updated 
    });
  } catch (err: any) {
    console.error('Error reassigning department by admin:', err);
    return res.status(400).json({ error: err.message || 'Failed to transfer department.' });
  }
});

// List real registered officers with workload and account status (no passwordHash)
router.get('/officers', async (req, res) => {
  try {
    const officers = await db.getOfficersWithWorkload();
    const sanitized = officers.map(({ passwordHash, ...rest }: any) => ({
      ...rest,
      accountStatus: resolveAccountStatus(rest)
    }));
    return res.json(sanitized);
  } catch (err) {
    console.error('Error fetching officers:', err);
    return res.status(500).json({ error: 'Failed to load officers.' });
  }
});

// List all portal user accounts with verification and activation status (no passwordHash)
router.get('/users', async (req: AuthenticatedRequest, res) => {
  try {
    const { role, status } = req.query;
    const allProfiles = await db.getAllProfiles();
    let users = allProfiles.map(({ passwordHash, ...rest }) => ({
      ...rest,
      accountStatus: resolveAccountStatus(rest)
    }));

    if (typeof role === 'string' && ['CITIZEN', 'OFFICER', 'ADMIN'].includes(role.toUpperCase())) {
      users = users.filter(u => u.role === role.toUpperCase());
    }
    if (typeof status === 'string' && status.trim() && status.toUpperCase() !== 'ALL') {
      users = users.filter(u => u.accountStatus === status.toUpperCase());
    }

    return res.json(users);
  } catch (err) {
    console.error('Error fetching portal users:', err);
    return res.status(500).json({ error: 'Failed to load portal user accounts.' });
  }
});

// Admin-only account activation/suspension/rejection (CANNOT manually mark email as verified)
router.patch('/users/:id/status', async (req: AuthenticatedRequest, res) => {
  try {
    const targetUserId = req.params.id;
    const { status, reason } = req.body;

    if (!targetUserId) {
      return res.status(400).json({ error: 'User ID is required.' });
    }

    const normalizedStatus = typeof status === 'string' ? status.trim().toUpperCase() : '';

    // Strictly forbid manual email verification by Admin
    if (normalizedStatus === 'EMAIL_VERIFIED' || normalizedStatus === 'PENDING_VERIFICATION') {
      return res.status(403).json({
        error: 'Email verification status cannot be changed manually. Email verification must be confirmed by Supabase Auth.'
      });
    }

    if (!['ACTIVE', 'SUSPENDED', 'REJECTED'].includes(normalizedStatus)) {
      return res.status(400).json({
        error: 'Invalid status. Permitted administrative actions: ACTIVE, SUSPENDED, REJECTED.'
      });
    }

    // Prevent Admin from suspending or rejecting their own account
    if (targetUserId === req.user!.id && normalizedStatus !== 'ACTIVE') {
      return res.status(400).json({
        error: 'You cannot suspend or reject your own administrator account.'
      });
    }

    const targetProfile = await db.findProfileById(targetUserId);
    if (!targetProfile) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    // Prevent activating an account whose email has not been verified by Supabase Auth
    if (normalizedStatus === 'ACTIVE' && targetProfile.isEmailVerified === false) {
      return res.status(400).json({
        error: 'Cannot activate this account until email verification is confirmed by Supabase Auth.'
      });
    }

    const updated = await db.updateUserAccountStatus(
      targetUserId,
      normalizedStatus as 'ACTIVE' | 'SUSPENDED' | 'REJECTED',
      typeof reason === 'string' ? reason : undefined
    );

    if (!updated) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    const { passwordHash, ...safeUser } = updated;
    return res.json({
      message:
        normalizedStatus === 'ACTIVE'
          ? 'Account activated successfully.'
          : normalizedStatus === 'SUSPENDED'
          ? 'Account suspended. User access is now restricted.'
          : 'Account marked as rejected.',
      user: {
        ...safeUser,
        accountStatus: resolveAccountStatus(safeUser)
      }
    });
  } catch (err: any) {
    console.error('Error updating user account status:', err);
    return res.status(500).json({ error: err.message || 'Failed to update account status.' });
  }
});

// Create a new Officer account (Administrative process)
router.post('/officers', async (req, res) => {
  try {
    const { fullName, email, mobile, password, departmentId } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ error: 'Full name, email and password are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await db.findProfileByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const departments = await db.getDepartments();
    const department = departmentId ? departments.find(d => d.id === departmentId) : undefined;

    const id = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    const now = new Date().toISOString();

    const officer = await db.createProfile({
      id,
      email: email.trim().toLowerCase(),
      passwordHash,
      fullName: fullName.trim(),
      mobile: mobile?.trim() || '',
      role: 'OFFICER',
      departmentId: department?.id,
      departmentName: department?.name,
      isActive: true,
      isEmailVerified: true,
      createdAt: now
    });

    return res.status(201).json({
      message: 'Officer account created successfully.',
      officer: {
        id: officer.id,
        email: officer.email,
        fullName: officer.fullName,
        mobile: officer.mobile,
        departmentId: officer.departmentId,
        departmentName: officer.departmentName,
        role: officer.role,
        isActive: officer.isActive,
        createdAt: officer.createdAt
      }
    });
  } catch (err: any) {
    console.error('Error creating officer:', err);
    return res.status(500).json({ error: err.message || 'Failed to create officer account.' });
  }
});

// Manage Departments
router.get('/departments', async (req, res) => {
  try {
    const depts = await db.getDepartments();
    return res.json(depts);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load departments.' });
  }
});

router.post('/departments', async (req, res) => {
  try {
    const { name, code, description } = req.body;
    if (!name || !code) {
      return res.status(400).json({ error: 'Department name and code are required.' });
    }
    const dept = await db.createDepartment({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description?.trim()
    });
    return res.status(201).json({ message: 'Department created.', department: dept });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to create department.' });
  }
});

// Manage Categories & SLA
router.get('/categories', async (req, res) => {
  try {
    const cats = await db.getCategories();
    return res.json(cats);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load categories.' });
  }
});

router.post('/categories', async (req, res) => {
  try {
    const { name, departmentId, slaDays, description } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Category name is required.' });
    }
    const departments = await db.getDepartments();
    const department = departmentId ? departments.find(d => d.id === departmentId) : undefined;
    const cat = await db.createCategory({
      name: name.trim(),
      departmentId: department?.id,
      departmentName: department?.name,
      slaDays: parseInt(slaDays, 10) || 5,
      description: description?.trim()
    });
    return res.status(201).json({ message: 'Category created.', category: cat });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to create category.' });
  }
});

router.patch('/categories/:id/sla', async (req, res) => {
  try {
    const { slaDays } = req.body;
    const days = parseInt(slaDays, 10);
    if (isNaN(days) || days < 1) {
      return res.status(400).json({ error: 'Valid SLA turnaround days (at least 1) is required.' });
    }

    const updated = await db.updateCategorySla(req.params.id, days);
    if (!updated) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    return res.json({ message: 'SLA turnaround days updated.', category: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to update category SLA.' });
  }
});

// Comprehensive Reports
router.get('/reports', async (req, res) => {
  try {
    const reports = await db.getReports();
    return res.json(reports);
  } catch (err) {
    console.error('Error generating reports:', err);
    return res.status(500).json({ error: 'Failed to generate reports.' });
  }
});

// ==========================================
// Feedback Reviews & Verification (Admin-only)
// ==========================================

// List all citizen feedback reviews with filtering
router.get('/feedback-reviews', async (req, res) => {
  try {
    const { reviewStatus } = req.query;
    const filter = (typeof reviewStatus === 'string' && ['PENDING', 'VERIFIED', 'REOPENED'].includes(reviewStatus))
      ? (reviewStatus as any)
      : undefined;

    const list = await db.getAllFeedbackReviews(filter);
    return res.json(list);
  } catch (err: any) {
    console.error('Error fetching feedback reviews:', err);
    return res.status(500).json({ error: 'Failed to load feedback reviews.' });
  }
});

// Admin verifies grievance resolution
router.post('/feedback-reviews/:id/verify', async (req: AuthenticatedRequest, res) => {
  try {
    const { remarks } = req.body;
    const result = await db.verifyGrievanceResolution(req.params.id, req.user!.id, remarks);
    return res.json({
      message: 'Resolution verified successfully and grievance closed.',
      ...result
    });
  } catch (err: any) {
    console.error('Error verifying resolution:', err);
    return res.status(400).json({ error: err.message || 'Failed to verify resolution.' });
  }
});

// Admin reopens grievance
router.post('/feedback-reviews/:id/reopen', async (req: AuthenticatedRequest, res) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ error: 'Please provide a reason for reopening this grievance.' });
    }

    const result = await db.reopenGrievance(req.params.id, req.user!.id, reason);
    return res.json({
      message: 'Grievance reopened and assigned officer notified.',
      ...result
    });
  } catch (err: any) {
    console.error('Error reopening grievance:', err);
    return res.status(400).json({ error: err.message || 'Failed to reopen grievance.' });
  }
});

export default router;
