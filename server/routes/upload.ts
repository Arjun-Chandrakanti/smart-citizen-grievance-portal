import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { db } from '../db.ts';
import { authMiddleware } from '../auth.ts';
import { isProductionEnv } from '../config.ts';

const router = Router();

const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const ALLOWED_CONTENT_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif'
]);

if (!isProductionEnv() && !fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

router.use(authMiddleware);

// Upload evidence image (Base64 data)
router.post('/', async (req, res) => {
  try {
    const { base64Data, fileName, contentType } = req.body;

    if (!base64Data || typeof base64Data !== 'string') {
      return res.status(400).json({ error: 'Evidence image payload (base64Data) is required.' });
    }

    // Validate MIME type if supplied
    const safeContentType =
      typeof contentType === 'string' && ALLOWED_CONTENT_TYPES.has(contentType.toLowerCase())
        ? contentType.toLowerCase()
        : 'image/jpeg';

    // Clean base64 data header if present
    const cleanBase64 = base64Data.replace(/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i, '');
    const buffer = Buffer.from(cleanBase64, 'base64');

    if (buffer.length === 0) {
      return res.status(400).json({ error: 'Evidence image payload is empty or invalid.' });
    }

    if (buffer.length > 10 * 1024 * 1024) {
      return res.status(400).json({ error: 'File size exceeds maximum allowed limit (10MB).' });
    }

    // Allowlist safe image extensions (prevents HTML/SVG/path traversal uploads)
    const rawExt = typeof fileName === 'string' ? path.extname(path.basename(fileName)).toLowerCase() : '.jpg';
    const ext = ALLOWED_IMAGE_EXTENSIONS.has(rawExt) ? rawExt : '.jpg';
    const uniqueFileName = `evidence-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

    const supabase = db.getSupabaseClient();
    if (supabase) {
      try {
        const { data, error } = await supabase.storage
          .from('grievance-evidence')
          .upload(uniqueFileName, buffer, {
            contentType: safeContentType,
            upsert: false
          });

        if (!error && data) {
          const { data: publicUrlData } = supabase.storage
            .from('grievance-evidence')
            .getPublicUrl(uniqueFileName);

          return res.json({
            url: publicUrlData.publicUrl,
            fileName: uniqueFileName,
            storageType: 'supabase'
          });
        }
        if (error) {
          console.warn('[Upload] Supabase Storage upload error:', error.message);
        }
      } catch (storageErr: any) {
        console.warn('[Upload] Supabase Storage upload failed:', storageErr?.message || storageErr);
      }
    }

    // In production, do not silently store evidence files on ephemeral local disk
    if (isProductionEnv()) {
      return res.status(503).json({
        error: 'Evidence storage service is unavailable. Please ensure Supabase Storage bucket "grievance-evidence" and server credentials are configured.'
      });
    }

    // Development-only local storage fallback with strict path confinement
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    const resolvedPath = path.resolve(UPLOADS_DIR, uniqueFileName);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid upload destination path.' });
    }

    fs.writeFileSync(resolvedPath, buffer);
    console.warn('[Upload] Using development-only local disk fallback at /uploads/' + uniqueFileName);

    return res.json({
      url: `/uploads/${uniqueFileName}`,
      fileName: uniqueFileName,
      storageType: 'local'
    });
  } catch (err: any) {
    console.error('Evidence upload error:', err);
    return res.status(500).json({ error: err.message || 'Evidence upload failed.' });
  }
});

export default router;
