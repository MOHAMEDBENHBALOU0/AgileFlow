const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { env } = require('./env');
const { AppError } = require('../utils/appError');

const MIME_BY_EXTENSION = Object.freeze({
  '.pdf': new Set(['application/pdf']),
  '.png': new Set(['image/png']),
  '.jpg': new Set(['image/jpeg']),
  '.jpeg': new Set(['image/jpeg']),
  '.doc': new Set(['application/msword']),
  '.docx': new Set(['application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  '.xls': new Set(['application/vnd.ms-excel']),
  '.xlsx': new Set(['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']),
  '.ppt': new Set(['application/vnd.ms-powerpoint']),
  '.pptx': new Set(['application/vnd.openxmlformats-officedocument.presentationml.presentation']),
  '.txt': new Set(['text/plain']),
  '.csv': new Set(['text/csv', 'application/csv', 'application/vnd.ms-excel'])
});

// Names some phones report for the same types. The extension and the file
// signature are still checked, and the standard name is stored.
const MIME_ALIASES = Object.freeze({
  '.pdf': ['application/x-pdf'],
  '.jpg': ['image/jpg', 'image/pjpeg'],
  '.jpeg': ['image/jpg', 'image/pjpeg'],
  '.docx': ['application/zip', 'application/x-zip-compressed'],
  '.xlsx': ['application/zip', 'application/x-zip-compressed'],
  '.pptx': ['application/zip', 'application/x-zip-compressed'],
  '.csv': ['text/comma-separated-values', 'text/x-csv', 'text/plain']
});

const uploadDirectory = path.resolve(__dirname, '../..', env.uploads.directory);
fs.mkdirSync(uploadDirectory, { recursive: true });

function extensionOf(name) {
  return path.extname(name || '').toLowerCase();
}

// Multipart file names arrive as raw bytes read as latin1. Turn them back into UTF-8
// so accents survive, and keep names that really were latin1.
function decodeOriginalName(name) {
  if (!/^[\u0000-\u00ff]*$/.test(name) || !/[\u0080-\u00ff]/.test(name)) return name;
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(name, 'latin1')); } catch { return name; }
}

function hasSameExtension(first, second) {
  return extensionOf(first) === extensionOf(second);
}

function sanitizeOriginalName(name) {
  const safe = path.basename(String(name || 'file'))
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/]/g, '_')
    .trim();
  const extension = path.extname(safe);
  return safe.length > 255 ? `${safe.slice(0, 255 - extension.length)}${extension}` : (safe || 'file');
}

function isAllowedFile(file) {
  const extension = extensionOf(file.originalname);
  const allowed = MIME_BY_EXTENSION[extension];
  if (!allowed) return false;
  const mimeType = String(file.mimetype || '').toLowerCase();
  const genericMime = !mimeType || ['application/octet-stream', 'application/binary', 'binary/octet-stream'].includes(mimeType);
  if (genericMime) {
    file.mimetype = [...allowed][0];
    return true;
  }
  if (MIME_ALIASES[extension]?.includes(mimeType)) {
    file.mimetype = [...allowed][0];
    return true;
  }
  return allowed.has(mimeType);
}

function fileFilter(req, file, callback) {
  file.originalname = decodeOriginalName(file.originalname);
  if (!isAllowedFile(file)) {
    return callback(new AppError(422, 'Unsupported file type or MIME type', 'INVALID_FILE_TYPE'));
  }
  return callback(null, true);
}

const storage = multer.diskStorage({
  destination: (req, file, callback) => callback(null, uploadDirectory),
  filename: (req, file, callback) => {
    const extension = extensionOf(file.originalname);
    callback(null, `${crypto.randomUUID()}${extension}`);
  }
});

const uploadSingle = multer({
  storage,
  limits: {
    // The parser refuses a file once it reaches the limit, so allow the exact maximum.
    fileSize: env.uploads.maxFileSize + 1,
    files: 1
  },
  fileFilter
}).single('file');

function uploadMiddleware(req, res, next) {
  uploadSingle(req, res, (error) => {
    if (!error) return next();
    if (req.file && req.file.path) fs.promises.unlink(req.file.path).catch(() => {});
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      error.statusCode = 413;
      error.code = 'FILE_TOO_LARGE';
      error.message = 'File exceeds the maximum allowed size';
    } else if (error instanceof multer.MulterError && error.code === 'LIMIT_UNEXPECTED_FILE') {
      error.statusCode = 422;
      error.code = 'ONE_FILE_ONLY';
      error.message = 'Only one file may be uploaded per request';
    }
    return next(error);
  });
}

function storagePath(storageKey) {
  if (typeof storageKey !== 'string' || !storageKey || path.isAbsolute(storageKey)) return null;
  const resolved = path.resolve(uploadDirectory, storageKey);
  const relative = path.relative(uploadDirectory, resolved);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return null;
  return resolved;
}

async function validateStoredFile(filePath, originalName) {
  const extension = extensionOf(originalName);
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(16);
    const result = await handle.read(buffer, 0, buffer.length, 0);
    const header = buffer.subarray(0, result.bytesRead);
    // UTF-16 text, which Excel and Notepad can write, starts with a byte order mark.
    const isText = !header.includes(0) || (header[0] === 0xff && header[1] === 0xfe) || (header[0] === 0xfe && header[1] === 0xff);
    const signatures = {
      '.pdf': header.slice(0, 5).toString() === '%PDF-',
      '.png': header.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
      '.jpg': header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff,
      '.jpeg': header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff,
      '.doc': header[0] === 0xd0 && header[1] === 0xcf && header[2] === 0x11 && header[3] === 0xe0,
      '.xls': header[0] === 0xd0 && header[1] === 0xcf && header[2] === 0x11 && header[3] === 0xe0,
      '.ppt': header[0] === 0xd0 && header[1] === 0xcf && header[2] === 0x11 && header[3] === 0xe0,
      '.docx': header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04,
      '.xlsx': header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04,
      '.pptx': header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04,
      '.txt': isText,
      '.csv': isText
    };
    return Boolean(signatures[extension]);
  } finally {
    await handle.close();
  }
}

module.exports = { MIME_BY_EXTENSION, uploadDirectory, uploadMiddleware, hasSameExtension, sanitizeOriginalName, storagePath, validateStoredFile };
