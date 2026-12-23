// Shared queries that tell which stored files are still used by a remaining row.
// Files are only removed from disk once nothing points at them any more.
function fileReferenceMethods(executor) {
  return {
    // Compared by file name, because older rows can hold a full address instead of a path.
    async findReferencedImages(fileNames) {
      if (!fileNames.length) return [];
      const [rows] = await executor.query(
        `SELECT SUBSTRING_INDEX(image_url, '/', -1) AS name FROM workspaces WHERE SUBSTRING_INDEX(image_url, '/', -1) IN (?)
         UNION SELECT SUBSTRING_INDEX(image_url, '/', -1) FROM projects WHERE SUBSTRING_INDEX(image_url, '/', -1) IN (?)
         UNION SELECT SUBSTRING_INDEX(avatar_url, '/', -1) FROM users WHERE SUBSTRING_INDEX(avatar_url, '/', -1) IN (?)`,
        [fileNames, fileNames, fileNames]
      );
      return rows.map((row) => row.name);
    },

    async findReferencedAttachments(storageKeys) {
      if (!storageKeys.length) return [];
      const [rows] = await executor.query('SELECT DISTINCT storage_key FROM attachments WHERE storage_key IN (?)', [storageKeys]);
      return rows.map((row) => row.storage_key);
    }
  };
}

module.exports = { fileReferenceMethods };
