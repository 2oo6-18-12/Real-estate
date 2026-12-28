const cloud = require('../services/storage');
// Property photos: checked, resized and saved as WebP.
// Image rules adapted from Nasro's backend (services/images.js).
const { randomUUID } = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');
const sharp = require('sharp');

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'uploads');
const MAX_IMAGES = 12;
const MAX_SIZE_MB = 5;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE_MB * 1024 * 1024, files: MAX_IMAGES },
}).array('images', MAX_IMAGES);

const ERRORS = {
  LIMIT_FILE_SIZE: `Each photo must be at most ${MAX_SIZE_MB} MB`,
  LIMIT_FILE_COUNT: `At most ${MAX_IMAGES} photos per property`,
  LIMIT_UNEXPECTED_FILE: `At most ${MAX_IMAGES} photos per property`,
};

function receiveImages(req, res, next) {
  upload(req, res, (err) => {
    if (!err) return next();
    res.status(400).json({ success: false, message: ERRORS[err.code] || 'Invalid upload' });
  });
}

// Saves the uploaded files and returns their names. Throws a 400 error for a bad image.
async function saveImages(files = []) {
  const converted = [];
  for (const file of files) {
    try {
      const image = sharp(file.buffer, { limitInputPixels: 25_000_000 });
      const { format, pages } = await image.metadata();
      if (pages > 1) throw new Error('Animated image');
      if (!['jpeg', 'png', 'webp'].includes(format)) throw new Error('format');
      converted.push(
        await image
          .rotate()
          .resize(1920, 1920, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 85 })
          .toBuffer()
      );
    } catch {
      const err = new Error('Photos must be JPG, PNG or WEBP, up to 25 megapixels');
      err.status = 400;
      throw err;
    }
  }

  const remote = Boolean(process.env.SUPABASE_URL);
  if (!remote) await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const names = [];
  try {
    for (const buffer of converted) {
      const name = randomUUID() + '.webp';
      if (remote) names.push(await cloud.upload(name, buffer));
      else { await fs.writeFile(path.join(UPLOAD_DIR, name), buffer); names.push(name); }
    }
  } catch(error) {
    for (const name of names) {
      if(remote) await cloud.remove(name);
      else await fs.rm(path.join(UPLOAD_DIR,name),{force:true});
    }
    throw error;
  }
  return names;
}

// Deletes our own files only; links to other websites are ignored
async function removeImages(images = []) {
  for (const image of images || []) {
    if(process.env.SUPABASE_URL)await cloud.remove(image).catch(()=>console.error('Could not remove unused cloud image'));
    const match = /\/api\/uploads\/([a-f0-9-]{36}\.webp)$/.exec(image);
    if (match) await fs.rm(path.join(UPLOAD_DIR, match[1]), { force: true }).catch(() => {});
  }
}

module.exports = { UPLOAD_DIR, receiveImages, saveImages, removeImages };
