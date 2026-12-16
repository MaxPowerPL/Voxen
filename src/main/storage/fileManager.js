const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const sharp = require("sharp");

class FileManager {
  static MAX_FILE_SIZE = 25 * 1024 * 1024;

  constructor(rootDir) {
    this.rootDir = rootDir;
    this.storageDir = path.join(rootDir, "voxen_attachments");
    fs.mkdirSync(this.storageDir, { recursive: true });
  }

  validate(filePath) {
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      return { valid: false, error: "Plik nie istnieje." };
    }
    const size = fs.statSync(filePath).size;
    if (!size) return { valid: false, error: "Plik jest pusty." };
    if (size > FileManager.MAX_FILE_SIZE) {
      return { valid: false, error: "Plik przekracza maksymalny rozmiar 25 MB." };
    }
    return { valid: true, error: "" };
  }

  async store(filePath) {
    const validation = this.validate(filePath);
    if (!validation.valid) throw new Error(validation.error);
    const source = path.resolve(filePath);
    const ext = path.extname(source).toLowerCase();
    const filename = `${crypto.randomUUID().replaceAll("-", "")}${ext}`;
    const destination = path.join(this.storageDir, filename);
    fs.copyFileSync(source, destination);

    const mime = this.guessMime(source);
    const fileType = mime.startsWith("image/") ? "image" : "file";
    let thumbnailPath = null;
    if (fileType === "image") {
      try {
        const thumbName = `${path.parse(filename).name}_thumb.png`;
        const thumbPath = path.join(this.storageDir, thumbName);
        await sharp(destination).resize(320, 320, { fit: "inside" }).png().toFile(thumbPath);
        thumbnailPath = path.relative(this.rootDir, thumbPath);
      } catch {}
    }
    return {
      filename,
      original_name: path.basename(source),
      file_type: fileType,
      file_size: fs.statSync(destination).size,
      mime_type: mime,
      file_path: path.relative(this.rootDir, destination),
      thumbnail_path: thumbnailPath
    };
  }

  guessMime(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const map = {
      ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
      ".gif": "image/gif", ".webp": "image/webp", ".txt": "text/plain",
      ".pdf": "application/pdf", ".json": "application/json"
    };
    return map[ext] || "application/octet-stream";
  }

  resolve(relativePath) {
    if (!relativePath) return null;
    return path.isAbsolute(relativePath)
      ? relativePath
      : path.resolve(this.rootDir, relativePath.replace(/\\/g, path.sep));
  }
}

module.exports = FileManager;
