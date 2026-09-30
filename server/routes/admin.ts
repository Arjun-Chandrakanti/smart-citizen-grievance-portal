import { Router } from 'express';
import crypto from 'crypto';
import { db } from '../db.ts';
import { authMiddleware, requireRole, hashPassword, type AuthenticatedRequest } from '../auth.ts';
import { getRuntimeSmtpDetails, updateRuntimeSmtpConfig, testSmtpConnection } from '../services/email.ts';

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

// List real registered officers with workload
router.get('/officers', async (req, res) => {
  try {
    const officers = await db.getOfficersWithWorkload();
    return res.json(officers);
  } catch (err) {
    console.error('Error fetching officers:', err);
    return res.status(500).json({ error: 'Failed to load officers.' });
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

// SMTP Email Service Configuration
router.get('/smtp-config', async (req, res) => {
  try {
    const details = getRuntimeSmtpDetails();
    return res.json(details);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to load SMTP configuration.' });
  }
});

router.post('/smtp-config', async (req, res) => {
  try {
    const { host, port, secure, user, pass } = req.body;
    updateRuntimeSmtpConfig({
      host: host ? String(host).trim() : undefined,
      port: port ? parseInt(port, 10) : undefined,
      secure: secure !== undefined ? Boolean(secure) : undefined,
      user: user ? String(user).trim() : undefined,
      pass: pass ? String(pass).trim() : undefined
    });

    const details = getRuntimeSmtpDetails();
    return res.json({
      success: true,
      message: 'SMTP configuration updated successfully.',
      details
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to update SMTP configuration.' });
  }
});

router.post('/test-smtp', async (req, res) => {
  try {
    const result = await testSmtpConnection();
    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: result.error || 'SMTP connection failed.'
      });
    }
    return res.json({
      success: true,
      message: 'SMTP connection verified successfully!'
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || 'SMTP connection test encountered an error.'
    });
  }
});

export default router;
