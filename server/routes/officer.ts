import { Router } from 'express';
import { db } from '../db.ts';
import { authMiddleware, requireRole, type AuthenticatedRequest } from '../auth.ts';
import type { GrievanceStatus } from '../../src/types.ts';

const router = Router();

// All officer routes require authenticated OFFICER role
router.use(authMiddleware);
router.use(requireRole(['OFFICER']));

// Helper to get officer authorized department
async function getOfficerDepartmentId(req: AuthenticatedRequest): Promise<string | undefined> {
  if (req.user?.departmentId) return req.user.departmentId;
  const profile = await db.findProfileById(req.user!.id);
  return profile?.departmentId;
}

// Officer dashboard stats
router.get('/stats', async (req: AuthenticatedRequest, res) => {
  try {
    const deptId = await getOfficerDepartmentId(req);
    const stats = await db.getOfficerStats(req.user!.id, deptId);
    return res.json(stats);
  } catch (err) {
    console.error('Error fetching officer stats:', err);
    return res.status(500).json({ error: 'Failed to load officer statistics' });
  }
});

// Officer assigned grievances list (within authorized department scope)
router.get('/grievances', async (req: AuthenticatedRequest, res) => {
  try {
    const deptId = await getOfficerDepartmentId(req);
    const grievances = await db.getOfficerGrievances(req.user!.id, deptId);
    return res.json(grievances);
  } catch (err) {
    console.error('Error fetching assigned grievances:', err);
    return res.status(500).json({ error: 'Failed to load assigned grievances.' });
  }
});

// View specific assigned grievance details (strictly within authorized department scope)
router.get('/grievances/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const grievance = await db.findGrievanceById(req.params.id);
    if (!grievance) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }

    const deptId = await getOfficerDepartmentId(req);
    const isAssigned = grievance.assignedOfficerId === req.user!.id;
    const isWithinDeptScope = deptId && grievance.departmentId === deptId;

    // Security check: Must be assigned to this officer OR within authorized department scope
    if (!isAssigned && !isWithinDeptScope) {
      return res.status(403).json({ error: 'Access denied. You can only access grievances within your authorized department scope.' });
    }

    return res.json(grievance);
  } catch (err) {
    console.error('Error fetching assigned grievance details:', err);
    return res.status(500).json({ error: 'Failed to load grievance details.' });
  }
});

// Update grievance status and action progress
router.post('/grievances/:id/status', async (req: AuthenticatedRequest, res) => {
  try {
    const { newStatus, remarks, resolutionEvidenceUrl, resolutionNotes } = req.body;

    const allowedStatuses: GrievanceStatus[] = ['IN PROGRESS', 'RESOLVED'];
    if (!allowedStatuses.includes(newStatus)) {
      return res.status(400).json({ 
        error: `Officers can update status to 'IN PROGRESS' or 'RESOLVED'. Received: ${newStatus}` 
      });
    }

    const grievance = await db.findGrievanceById(req.params.id);
    if (!grievance) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }

    const deptId = await getOfficerDepartmentId(req);
    const isAssigned = grievance.assignedOfficerId === req.user!.id;
    const isWithinDeptScope = deptId && grievance.departmentId === deptId;

    if (!isAssigned && !isWithinDeptScope) {
      return res.status(403).json({ error: 'Access denied. You can only update grievances within your authorized department scope.' });
    }

    if (newStatus === 'RESOLVED' && !resolutionNotes && !remarks) {
      return res.status(400).json({ error: 'Please provide resolution remarks explaining the work completed.' });
    }

    const updated = await db.updateOfficerStatus({
      grievanceId: grievance.id,
      officerId: req.user!.id,
      newStatus,
      remarks: remarks || resolutionNotes,
      resolutionEvidenceUrl,
      resolutionNotes
    });

    return res.json({
      message: `Grievance status updated to ${newStatus}.`,
      grievance: updated
    });
  } catch (err: any) {
    console.error('Error updating status:', err);
    return res.status(500).json({ error: err.message || 'Failed to update grievance status.' });
  }
});

// Add an inspection or progress remark
router.post('/grievances/:id/remarks', async (req: AuthenticatedRequest, res) => {
  try {
    const { remarkText } = req.body;
    if (!remarkText || !remarkText.trim()) {
      return res.status(400).json({ error: 'Remark text cannot be empty.' });
    }

    const grievance = await db.findGrievanceById(req.params.id);
    if (!grievance) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }

    if (grievance.assignedOfficerId !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied. Grievance is not assigned to you.' });
    }

    const remark = await db.addRemark({
      grievanceId: grievance.id,
      authorId: req.user!.id,
      authorName: req.user!.fullName,
      authorRole: 'OFFICER',
      remarkText: remarkText.trim()
    });

    return res.status(201).json({
      message: 'Remark recorded successfully.',
      remark
    });
  } catch (err: any) {
    console.error('Error adding remark:', err);
    return res.status(500).json({ error: err.message || 'Failed to record remark.' });
  }
});

export default router;
