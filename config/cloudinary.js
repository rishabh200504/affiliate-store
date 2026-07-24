const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const fs = require('fs');
const path = require('path');

const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;

const isCloudinaryConfigured = Boolean(
  cloudName && cloudName.trim() &&
  apiKey && apiKey.trim() &&
  apiSecret && apiSecret.trim()
);

let storage = null;

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: cloudName.trim(),
    api_key: apiKey.trim(),
    api_secret: apiSecret.trim(),
  });

  storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
      folder: 'affiliate_store_products',
      allowed_formats: ['jpeg', 'jpg', 'png', 'gif', 'webp'],
      transformation: [{ width: 1000, crop: 'limit' }], // auto-resize large images
    },
  });
}

/**
 * Delete image file from Cloudinary (if cloud URL) or local disk (if /uploads URL).
 * @param {string} imageUrl 
 */
async function deleteImage(imageUrl) {
  if (!imageUrl) return;

  if (imageUrl.includes('cloudinary.com')) {
    try {
      // Extract public_id from Cloudinary URL (e.g., folder/filename_without_ext)
      const urlParts = imageUrl.split('/');
      const filenameWithExt = urlParts.pop();
      const folder = urlParts.pop();
      const publicId = `${folder}/${filenameWithExt.substring(0, filenameWithExt.lastIndexOf('.'))}`;
      
      await cloudinary.uploader.destroy(publicId);
    } catch (err) {
      console.error('Error deleting image from Cloudinary:', err.message);
    }
  } else if (imageUrl.startsWith('/uploads/')) {
    try {
      const localPath = path.join(__dirname, '..', imageUrl);
      if (fs.existsSync(localPath)) {
        fs.unlinkSync(localPath);
      }
    } catch (err) {
      console.error('Error deleting local image file:', err.message);
    }
  }
}

module.exports = {
  isCloudinaryConfigured,
  cloudinaryStorage: storage,
  deleteImage,
};
