import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { db } from '../db.ts';
import { authMiddleware } from '../auth.ts';

const router = Router();

const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

router.use(authMiddleware);

// Upload evidence image (Base64 data or multipart)
router.post('/', async (req, res) => {
  try {
    const { base64Data, fileName, contentType } = req.body;

    if (!base64Data) {
      return res.status(400).json({ error: 'Evidence image payload (base64Data) is required.' });
    }

    // Clean base64 data header if present
    const cleanBase64 = base64Data.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');

    if (buffer.length > 10 * 1024 * 1024) {
      return res.status(400).json({ error: 'File size exceeds maximum allowed limit (10MB).' });
    }

    const ext = fileName ? path.extname(fileName) || '.jpg' : '.jpg';
    const uniqueFileName = `evidence-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

    const supabase = db.getSupabaseClient();
    if (supabase) {
      try {
        const { data, error } = await supabase.storage
          .from('grievance-evidence')
          .upload(uniqueFileName, buffer, {
            contentType: contentType || 'image/jpeg',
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
      } catch (storageErr) {
        console.warn('Supabase storage upload failed, falling back to server storage:', storageErr);
      }
    }

    // Local persistent storage fallback
    const localFilePath = path.join(UPLOADS_DIR, uniqueFileName);
    fs.writeFileSync(localFilePath, buffer);

    const publicUrl = `/uploads/${uniqueFileName}`;
    return res.json({
      url: publicUrl,
      fileName: uniqueFileName,
      storageType: 'local'
    });
  } catch (err: any) {
    console.error('Evidence upload error:', err);
    return res.status(500).json({ error: err.message || 'Evidence upload failed.' });
  }
});

export default router;
