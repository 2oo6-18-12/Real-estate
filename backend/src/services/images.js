import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import multer from 'multer';
import sharp from 'sharp';
import { directory, readStore, saveStore } from './store.js';

const folder = join(directory, 'images');
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
}).single('image');

export function receiveImage(req, res, next) {
  upload(req, res, (error) => {
    if (error || !req.file) {
      return res
        .status(error?.code === 'LIMIT_FILE_SIZE' ? 413 : 400)
        .json({ error: 'Provide one image up to 5 MiB' });
    }
    next();
  });
}

const managed = (id) => /^[a-f0-9-]{36}$/.test(id);
export const imagePath = (id) => {
  if (!managed(id)) throw Object.assign(new Error(), { status: 404 });
  return join(folder, id + '.webp');
};
export function removeImage(id) {
  if (!managed(id)) return;
  rmSync(imagePath(id), { force: true });
}

export async function addImage(req, res) {
  let output;
  try {
    const image = sharp(req.file.buffer, {
      limitInputPixels: 25000000,
      failOn: 'warning',
    });
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(req.file.mimetype))
      throw new Error();
    const { format, pages } = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format) || pages > 1)
      throw new Error();
    output = await image
      .rotate()
      .resize(1920, 1920, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    return res
      .status(415)
      .json({ error: 'Expected a static JPEG, PNG or WebP up to 25 MP' });
  }

  // Reload after decoding so concurrent edits and deletes remain effective.
  const store = await readStore();
  const property = store.properties.find((p) => p.id === req.params.id);
  if (!property) return res.sendStatus(404);
  if (property.images.length >= 12) return res.sendStatus(409);
  const id = randomUUID();
  mkdirSync(folder, { recursive: true });
  writeFileSync(imagePath(id), output, { flag: 'wx' });
  property.images.push(id);
  property.updatedAt = new Date().toISOString();
  try {
    await saveStore(store);
  } catch (error) {
    removeImage(id);
    throw error;
  }
  res.status(201).json({ id });
}
