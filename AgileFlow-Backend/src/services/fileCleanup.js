const fs = require('fs');
const path = require('path');
const { imageStoragePath, validateImage } = require('../config/imageUpload');
const { storagePath } = require('../config/upload');
const { AppError } = require('../utils/appError');

const IMAGE_PREFIX = '/media/images/';

// The stored file name behind /media/images/<name>, with or without a host in front.
const imageName = (url) => String(url || '').match(/\/media\/images\/([^/?#]+)$/)?.[1];

async function removeFile(filePath) {
  if (!filePath) return;
  try {
    // Retries cover a file that is briefly locked, for example while being downloaded.
    await fs.promises.rm(filePath, { force: true, maxRetries: 5, retryDelay: 100 });
  } catch (error) {
    console.warn(`Stored file ${path.basename(filePath)} could not be removed (${error.code || error.message})`);
  }
}

// The database change is already committed when these run, so a failure here is
// logged instead of being reported to the user as a failed request.
async function removeUnused(values, findReferenced, toPath) {
  const candidates = [...new Set(values.filter(Boolean))];
  if (!candidates.length) return;
  try {
    const used = new Set(findReferenced ? await findReferenced(candidates) : []);
    await Promise.all(candidates.filter((value) => !used.has(value)).map((value) => removeFile(toPath(value))));
  } catch (error) {
    console.warn(`Unused files could not be cleaned up (${error.code || error.message})`);
  }
}

const removeUnusedImages = (repository, urls) => removeUnused(urls.map(imageName), repository.findReferencedImages, imageStoragePath);
const removeUnusedAttachments = (repository, storageKeys) => removeUnused(storageKeys, repository.findReferencedAttachments, storagePath);

// Validates an uploaded image and hands its public path to save(). The new file is
// removed when anything fails, so the previous image stays in place.
async function storeUploadedImage(uploadedFile, save) {
  try {
    if (!uploadedFile) throw new AppError(422, 'Choose an image to upload', 'IMAGE_REQUIRED');
    if (!(await validateImage(uploadedFile.path, uploadedFile.originalname))) {
      throw new AppError(422, 'Image content does not match its declared type', 'INVALID_IMAGE_TYPE');
    }
    return await save(`${IMAGE_PREFIX}${uploadedFile.filename}`);
  } catch (error) {
    await removeFile(uploadedFile?.path);
    throw error;
  }
}

module.exports = { removeUnusedImages, removeUnusedAttachments, storeUploadedImage };
