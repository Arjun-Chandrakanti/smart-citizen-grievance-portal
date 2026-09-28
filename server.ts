import 'dotenv/config';
import express from 'express';
import path from 'path';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import authRoutes from './server/routes/auth.ts';
import publicRoutes from './server/routes/public.ts';
import citizenRoutes from './server/routes/citizen.ts';
import officerRoutes from './server/routes/officer.ts';
import adminRoutes from './server/routes/admin.ts';
import notificationRoutes from './server/routes/notifications.ts';
import uploadRoutes from './server/routes/upload.ts';
import { db } from './server/db.ts';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));

  // Static uploads directory
  const uploadsPath = path.join(process.cwd(), 'public', 'uploads');
  app.use('/uploads', express.static(uploadsPath));

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'Smart Citizen Grievance Portal',
      isSupabaseConnected: db.isSupabaseConnected,
      authProvider: 'Secure Email Link Verification',
      timestamp: new Date().toISOString()
    });
  });

  // Supabase & Database info
  app.get('/api/system/status', async (req, res) => {
    try {
      const grievances = await db.getAllGrievances();
      const admins = await db.getProfilesByRole('ADMIN');
      res.json({
        isSupabaseConnected: db.isSupabaseConnected,
        supabaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || null,
        totalGrievances: grievances.length,
        hasAdmin: admins.length > 0,
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve system status' });
    }
  });

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/citizen', citizenRoutes);
  app.use('/api/officer', officerRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/upload', uploadRoutes);

  // Global API error handler
  app.use('/api/*', (req, res) => {
    res.status(404).json({ error: `API endpoint ${req.originalUrl} not found.` });
  });

  // Vite middleware in dev or static files in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Smart Citizen Grievance Portal running at http://0.0.0.0:${PORT}`);
    console.log(`🔐 Authentication: Secure Email Link Verification active`);
  });
}

startServer().catch(err => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
