import { Router } from 'express';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
const router = Router(),
  model = fileURLToPath(new URL('../../ml/xindian/model.py', import.meta.url));
const executable =
  process.env.ML_PYTHON ||
  fileURLToPath(
    new URL(
      '../../ml/.venv/' +
        (process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'),
      import.meta.url
    )
  );
router.post(
  '/',
  rateLimit({ limit: 10, windowMs: 60000 }),
  validate(
    z.strictObject({
      age: z.number().min(0).max(44),
      stationDistance: z.number().min(0).max(6500),
      stores: z.int().min(0).max(10),
      latitude: z.number().min(24.93).max(25.02),
      longitude: z.number().min(121.47).max(121.57),
    })
  ),
  (req, res) => {
    const child = execFile(
      executable,
      [model, 'predict'],
      { timeout: 30000 },
      (error, output) => {
        if (error)
          return res
            .status(503)
            .json({ error: 'Valuation service unavailable' });
        try {
          res.json(JSON.parse(output));
        } catch {
          res.sendStatus(503);
        }
      }
    );
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify(req.input));
  }
);
export default router;
