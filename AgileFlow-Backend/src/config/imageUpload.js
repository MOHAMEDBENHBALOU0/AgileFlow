const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { env } = require('./env');
const { AppError } = require('../utils/appError');

const imageDirectory = path.resolve(__dirname, '../..', env.images.directory);
fs.mkdirSync(imageDirectory, { recursive: true });
const allowed = new Map([
  ['.png', { mime: 'image/png', signature: (h) => h.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) }],
  ['.jpg', { mime: 'image/jpeg', signature: (h) => h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff }],
  ['.jpeg', { mime: 'image/jpeg', signature: (h) => h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff }],
]);
const extensionOf = (name) => path.extname(String(name || '')).toLowerCase();
function imageFilter(req, file, callback) {
  const rule = allowed.get(extensionOf(file.originalname));
  const mimeType = String(file.mimetype || '').toLowerCase().replace(/^image\/p?jpe?g$/, 'image/jpeg');
  if (!rule || mimeType !== rule.mime) return callback(new AppError(422, 'Only PNG and JPG images are supported', 'INVALID_IMAGE_TYPE'));
  return callback(null, true);
}
const storage = multer.diskStorage({
  destination: (req, file, callback) => callback(null, imageDirectory),
  filename: (req, file, callback) => callback(null, `${crypto.randomUUID()}${extensionOf(file.originalname)}`),
});
const uploadSingle = multer({ storage, limits: { fileSize: env.images.maxFileSize + 1, files: 1 }, fileFilter: imageFilter }).single('image');
function imageUploadMiddleware(req, res, next) {
  uploadSingle(req, res, (error) => {
    if (!error) return next();
    if (req.file?.path) fs.promises.unlink(req.file.path).catch(() => {});
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      error.statusCode = 413; error.code = 'IMAGE_TOO_LARGE'; error.message = 'Image exceeds the maximum allowed size';
    }
    return next(error);
  });
}
async function validateImage(filePath, originalName) {
  const rule = allowed.get(extensionOf(originalName));
  if (!rule) return false;
  const handle = await fs.promises.open(filePath, 'r');
  try { const buffer = Buffer.alloc(16); const result = await handle.read(buffer, 0, buffer.length, 0); return rule.signature(buffer.subarray(0, result.bytesRead)); }
  finally { await handle.close(); }
}
function imageStoragePath(storageKey) {
  if (typeof storageKey !== 'string' || !storageKey || path.isAbsolute(storageKey)) return null;
  const resolved = path.resolve(imageDirectory, storageKey);
  const relative = path.relative(imageDirectory, resolved);
  return !relative || relative.startsWith('..') || path.isAbsolute(relative) ? null : resolved;
}
module.exports = { imageDirectory, imageUploadMiddleware, validateImage, imageStoragePath };
