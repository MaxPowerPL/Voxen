const SessionManager = require("../security/session");

class AuthController {
  constructor(db, rootDir) {
    this.db = db;
    this.sessions = new SessionManager(rootDir);
  }

  login(email, password) {
    const result = this.db.login(email, password);
    if (result.ok) this.sessions.save(result.token, result.user.email);
    return result;
  }

  register(username, email, password) {
    if (!username || username.length < 3) return { ok: false, error: "Nazwa użytkownika musi mieć co najmniej 3 znaki!" };
    if (!email.includes("@") || !email.includes(".")) return { ok: false, error: "Podaj poprawny adres email!" };
    if (password.length < 6) return { ok: false, error: "Hasło musi mieć co najmniej 6 znaków!" };
    const created = this.db.createUser(email, password, username);
    if (!created.ok) return created;
    return this.login(email, password);
  }

  restore() {
    const local = this.sessions.read();
    if (!local?.token) return { ok: false };
    const user = this.db.validateSession(local.token);
    if (!user) {
      this.sessions.clear();
      return { ok: false };
    }
    return { ok: true, token: local.token, user };
  }

  logout(token) {
    this.db.logout(token);
    this.sessions.clear();
  }
}

module.exports = AuthController;
