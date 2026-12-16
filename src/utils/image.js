// The server (and Cloudinary) reject images over 10MB, which camera photos can
// exceed. Large photos are resized/re-encoded in the browser before upload.
const SKIP_BELOW = 2 * 1024 * 1024;
const MAX_SIDE = 2400;
const QUALITY = 0.9;

export const compressImage = async (file) => {
  if (file.size <= SKIP_BELOW || !/^image\/(jpeg|png|webp|bmp)$/.test(file.type)) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; // JPEG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", QUALITY)
    );
    if (!blob || blob.size >= file.size) return file;

    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", {
      type: "image/jpeg",
    });
  } catch {
    // Unreadable by this browser — send as is and let the server explain
    return file;
  }
};
