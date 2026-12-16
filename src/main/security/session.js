const fs = require("fs");
const path = require("path");

class SessionManager {
  constructor(rootDir) {
    this.filePath = path.join(rootDir, ".voxen_session");
  }

  save(token, email) {
    fs.writeFileSync(this.filePath, JSON.stringify({
      token,
      email,
      created_at: new Date().toISOString()
    }, null, 2), "utf8");
  }

  read() {
    try {
      return JSON.parse(fs.readFileSync(this.filePath, "utf8"));
    } catch {
      return null;
    }
  }

  clear() {
    if (fs.existsSync(this.filePath)) fs.unlinkSync(this.filePath);
  }
}

module.exports = SessionManager;
