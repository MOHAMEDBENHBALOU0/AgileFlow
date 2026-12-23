const { createUserRepository } = require('../models/userModel');
const { AppError } = require('../utils/appError');
const { publicUser } = require('../utils/authUtils');
const { removeUnusedImages, storeUploadedImage } = require('./fileCleanup');

function createUserService({ repository = createUserRepository() } = {}) {
  async function requireUser(userId) {
    const user = await repository.findUserById(userId);
    if (!user) throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
    return user;
  }

  async function getProfile(userId) {
    return { user: publicUser(await requireUser(userId)) };
  }

  async function uploadAvatar(userId, uploadedFile) {
    const { previous, user } = await storeUploadedImage(uploadedFile, async (avatarUrl) => {
      const current = await requireUser(userId);
      await repository.updateAvatar(userId, avatarUrl);
      return { previous: current.avatar_url, user: { ...current, avatar_url: avatarUrl } };
    });
    await removeUnusedImages(repository, [previous]);
    return { user: publicUser(user) };
  }

  return { getProfile, uploadAvatar };
}

module.exports = { createUserService };
