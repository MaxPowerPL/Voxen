const Database = require("better-sqlite3");
const crypto = require("crypto");
const hmac = require("crypto");
const path = require("path");
const fs = require("fs");
const { hashPassword, verifyPassword } = require("../security/crypto");

const now = () => new Date().toISOString().replace("T", " ").substring(0, 19);

class VoxenDatabase {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("synchronous = NORMAL");
    this.db.pragma("foreign_keys = ON");
    this.db.pragma("busy_timeout = 5000");
    this.init();
  }

  close() {
    this.db.close();
  }

  tableColumns(table) {
    return this.db.prepare(`PRAGMA table_info(${table})`).all().map(row => row.name);
  }

  init() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL COLLATE NOCASE,
        username TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        security INTEGER DEFAULT 1,
        status TEXT DEFAULT 'online',
        custom_status TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        last_login TEXT
      );
      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token TEXT UNIQUE NOT NULL,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        is_active INTEGER DEFAULT 1
      );
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        packet_id TEXT UNIQUE,
        sender TEXT NOT NULL COLLATE NOCASE,
        target TEXT NOT NULL COLLATE NOCASE,
        content TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        is_dm INTEGER DEFAULT 1,
        is_read INTEGER DEFAULT 1,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS servers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        icon TEXT NOT NULL,
        owner_id INTEGER DEFAULT 1,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS channels (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        topic TEXT DEFAULT '',
        channel_type TEXT DEFAULT 'text',
        position INTEGER DEFAULT 0,
        created_at TEXT NOT NULL,
        UNIQUE(server_id, name)
      );
      CREATE TABLE IF NOT EXISTS channel_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        position INTEGER DEFAULT 0,
        collapsed INTEGER DEFAULT 0,
        created_at TEXT NOT NULL,
        UNIQUE(server_id, name)
      );
      CREATE TABLE IF NOT EXISTS channel_permissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        channel_id INTEGER NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
        role TEXT NOT NULL,
        permission TEXT NOT NULL,
        allowed INTEGER NOT NULL DEFAULT 1,
        UNIQUE(channel_id, role, permission)
      );
      CREATE TABLE IF NOT EXISTS server_members (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role TEXT NOT NULL DEFAULT 'member',
        created_at TEXT NOT NULL,
        UNIQUE(server_id, user_id)
      );
      CREATE TABLE IF NOT EXISTS server_roles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        priority INTEGER NOT NULL DEFAULT 0,
        color TEXT NOT NULL DEFAULT '#5865f2',
        is_rgb INTEGER NOT NULL DEFAULT 0,
        rgb_interval_ms INTEGER NOT NULL DEFAULT 5000,
        created_at TEXT NOT NULL,
        UNIQUE(server_id, name)
      );
      CREATE TABLE IF NOT EXISTS member_timeouts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(server_id, user_id)
      );
      CREATE TABLE IF NOT EXISTS member_activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        actor_id INTEGER,
        target_user_id INTEGER,
        action TEXT NOT NULL,
        details TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS server_webhooks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        url TEXT NOT NULL,
        secret TEXT NOT NULL DEFAULT '',
        events TEXT NOT NULL DEFAULT '*',
        is_active INTEGER DEFAULT 1,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS webhook_deliveries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        webhook_id INTEGER NOT NULL REFERENCES server_webhooks(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        payload TEXT NOT NULL,
        signature TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'queued',
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS attachments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        filename TEXT NOT NULL,
        original_name TEXT NOT NULL,
        file_type TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        mime_type TEXT NOT NULL,
        file_path TEXT NOT NULL,
        thumbnail_path TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS message_reactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        user_name TEXT NOT NULL COLLATE NOCASE,
        emoji TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(message_id, user_name, emoji)
      );
      CREATE TABLE IF NOT EXISTS pinned_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        message_id INTEGER NOT NULL UNIQUE REFERENCES messages(id) ON DELETE CASCADE,
        conversation TEXT NOT NULL,
        pinned_by TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS voice_participants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        channel_id INTEGER NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
        user_name TEXT NOT NULL COLLATE NOCASE,
        muted INTEGER DEFAULT 0,
        deafened INTEGER DEFAULT 0,
        connected_at TEXT NOT NULL,
        UNIQUE(channel_id, user_name)
      );
      CREATE TABLE IF NOT EXISTS channel_bookmarks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        channel_id INTEGER NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
        user_name TEXT NOT NULL COLLATE NOCASE,
        created_at TEXT NOT NULL,
        UNIQUE(channel_id, user_name)
      );
    `);

    // Existing Python schema migrations
    const alter = (table, column, sql) => {
      if (!this.tableColumns(table).includes(column)) this.db.exec(sql);
    };
    alter("users", "status", "ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'online'");
    alter("users", "custom_status", "ALTER TABLE users ADD COLUMN custom_status TEXT DEFAULT ''");
    alter("messages", "is_read", "ALTER TABLE messages ADD COLUMN is_read INTEGER DEFAULT 1");
    alter("messages", "reply_to_message_id", "ALTER TABLE messages ADD COLUMN reply_to_message_id INTEGER REFERENCES messages(id) ON DELETE SET NULL");
    alter("channels", "category_id", "ALTER TABLE channels ADD COLUMN category_id INTEGER REFERENCES channel_categories(id) ON DELETE SET NULL");

    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
      CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_messages_target ON messages(target);
      CREATE INDEX IF NOT EXISTS idx_messages_pair ON messages(sender, target);
      CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at);
      CREATE INDEX IF NOT EXISTS idx_messages_unread ON messages(target, is_read);
      CREATE INDEX IF NOT EXISTS idx_channels_server ON channels(server_id);
      CREATE INDEX IF NOT EXISTS idx_channel_categories_server ON channel_categories(server_id);
      CREATE INDEX IF NOT EXISTS idx_channel_permissions_channel ON channel_permissions(channel_id);
      CREATE INDEX IF NOT EXISTS idx_server_members_server ON server_members(server_id);
      CREATE INDEX IF NOT EXISTS idx_server_roles_server ON server_roles(server_id);
      CREATE INDEX IF NOT EXISTS idx_member_activity_server ON member_activity_logs(server_id);
      CREATE INDEX IF NOT EXISTS idx_voice_participants_channel ON voice_participants(channel_id);
      CREATE INDEX IF NOT EXISTS idx_channel_bookmarks_user ON channel_bookmarks(user_name);
      CREATE INDEX IF NOT EXISTS idx_server_webhooks_server ON server_webhooks(server_id);
      CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_webhook ON webhook_deliveries(webhook_id);
    `);

    this.seedRoles();
  }

  seedRoles() {
    const roles = [
      ["owner", 100, "#f23f43", 0, 5000],
      ["rgb", 95, "#5865f2", 1, 5000],
      ["admin", 80, "#5865f2", 0, 5000],
      ["moderator", 60, "#23a55a", 0, 5000],
      ["member", 10, "#b5bac1", 0, 5000]
    ];
    const insert = this.db.prepare(`
      INSERT OR IGNORE INTO server_roles
      (server_id, name, priority, color, is_rgb, rgb_interval_ms, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const servers = this.db.prepare("SELECT id FROM servers").all();
    const tx = this.db.transaction(() => {
      for (const server of servers) {
        for (const role of roles) insert.run(server.id, ...role, now());
      }
    });
    tx();
  }

  // Auth
  getUserByEmail(email) {
    return this.db.prepare("SELECT * FROM users WHERE email = ?").get(email.trim());
  }
  createUser(email, password, username) {
    email = email.trim();
    if (!email || !password) return { ok: false, error: "Email i hasło są wymagane!" };
    if (!email.includes("@")) return { ok: false, error: "Niepoprawny format adresu email!" };
    if (password.length < 6) return { ok: false, error: "Hasło musi mieć co najmniej 6 znaków!" };
    const uname = username || email.split("@")[0];
    try {
      const result = this.db.prepare(`
        INSERT INTO users (email, username, password_hash, security, created_at)
        VALUES (?, ?, ?, 1, ?)
      `).run(email, uname, hashPassword(password), now());
      return { ok: true, user: this.db.prepare("SELECT id,email,username,status,custom_status,security,last_login,created_at FROM users WHERE id=?").get(result.lastInsertRowid) };
    } catch (error) {
      if (String(error.message).includes("UNIQUE")) return { ok: false, error: "Użytkownik o podanym adresie email już istnieje!" };
      return { ok: false, error: `Błąd bazy danych: ${error.message}` };
    }
  }
  login(email, password) {
    const user = this.getUserByEmail(email);
    if (!user) return { ok: false, error: "Użytkownik nie istnieje!" };
    if (!verifyPassword(password, user.password_hash)) return { ok: false, error: "Nieprawidłowe hasło!" };
    const token = crypto.randomBytes(48).toString("base64url");
    const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().replace("T", " ").substring(0, 19);
    this.db.prepare(`
      INSERT INTO sessions (token, user_id, created_at, expires_at, is_active)
      VALUES (?, ?, ?, ?, 1)
    `).run(token, user.id, now(), expires);
    this.db.prepare("UPDATE users SET last_login=? WHERE id=?").run(now(), user.id);
    const safe = this.db.prepare("SELECT id,email,username,status,custom_status,security,last_login FROM users WHERE id=?").get(user.id);
    return { ok: true, token, user: safe };
  }
  validateSession(token) {
    if (!token) return null;
    return this.db.prepare(`
      SELECT u.id,u.email,u.username,u.status,u.custom_status,u.security,u.last_login
      FROM sessions s JOIN users u ON u.id=s.user_id
      WHERE s.token=? AND s.is_active=1 AND s.expires_at>?
    `).get(token, now()) || null;
  }
  logout(token) {
    if (token) this.db.prepare("UPDATE sessions SET is_active=0 WHERE token=?").run(token);
  }
  updateLastLogin(email) {
    this.db.prepare("UPDATE users SET last_login=? WHERE email=?").run(now(), email);
  }
  updateUserStatus(userId, status, customStatus) {
    this.db.prepare("UPDATE users SET status=?, custom_status=? WHERE id=?").run(status, customStatus || "", userId);
  }

  // Messages
  saveMessage({ sender, target, content, packetId = null, timestamp = null, isDm = true, isRead = true, replyToMessageId = null }) {
    const result = this.db.prepare(`
      INSERT OR IGNORE INTO messages
      (packet_id,sender,target,content,timestamp,is_dm,is_read,created_at,reply_to_message_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      packetId,
      sender,
      target,
      content,
      timestamp || new Date().toTimeString().substring(0, 5),
      isDm ? 1 : 0,
      isRead ? 1 : 0,
      now(),
      replyToMessageId
    );
    return result.lastInsertRowid ? Number(result.lastInsertRowid) : 0;
  }
  getConversationHistory(conversation, currentUser, limit = 200) {
    const conv = String(conversation).trim();
    const user = String(currentUser).trim();
    const rows = this.db.prepare(`
      SELECT id,packet_id,sender,target,content,timestamp,is_dm,created_at,reply_to_message_id
      FROM messages
      WHERE
        (sender=? AND target=?)
        OR (sender=? AND target=?)
        OR (target=? AND is_dm=0)
        OR (target='Direct Messages' AND (sender=? OR target=?))
        OR (sender=? AND target='Direct Messages')
      ORDER BY id ASC
      LIMIT ?
    `).all(user, conv, conv, user, conv, conv, conv, conv, limit);
    return rows.map(row => this.enrichMessage(row, user));
  }
  enrichMessage(row, currentUser) {
    const attachments = this.db.prepare("SELECT * FROM attachments WHERE message_id=? ORDER BY id ASC").all(row.id);
    const reactions = this.db.prepare("SELECT emoji,COUNT(*) count FROM message_reactions WHERE message_id=? GROUP BY emoji ORDER BY MIN(created_at)").all(row.id);
    let replyContext = null;
    if (row.reply_to_message_id) {
      replyContext = this.db.prepare("SELECT id,sender,target,content,timestamp,created_at FROM messages WHERE id=?").get(row.reply_to_message_id) || null;
    }
    const pinned = this.db.prepare("SELECT id FROM pinned_messages WHERE message_id=?").get(row.id);
    return {
      ...row,
      attachments,
      reactions,
      reply_context: replyContext,
      is_pinned: Boolean(pinned),
      is_own: String(row.sender).toLowerCase() === String(currentUser).toLowerCase(),
      is_bot: String(row.sender).toLowerCase().includes("bot")
    };
  }
  searchMessages(conversation, currentUser, query = "", sender = "", timestamp = "", limit = 200) {
    const history = this.getConversationHistory(conversation, currentUser, limit);
    return history.filter(item =>
      (!query || item.content.toLowerCase().includes(query.toLowerCase())) &&
      (!sender || item.sender.toLowerCase().includes(sender.toLowerCase())) &&
      (!timestamp || item.timestamp.includes(timestamp) || item.created_at.includes(timestamp))
    );
  }
  markAsRead(conversation, currentUser) {
    const result = this.db.prepare(`
      UPDATE messages SET is_read=1
      WHERE is_read=0 AND (
        (sender=? AND target=?)
        OR (target=? AND sender!=?)
      )
    `).run(conversation, currentUser, conversation, currentUser);
    return result.changes;
  }
  getUnread(conversation, currentUser) {
    return this.db.prepare(`
      SELECT COUNT(*) count FROM messages
      WHERE is_read=0 AND target=? AND sender!=?
    `).get(conversation, currentUser).count;
  }
  clearConversation(conversation, currentUser) {
    this.db.prepare(`
      DELETE FROM messages
      WHERE (sender=? AND target=?)
         OR (sender=? AND target=?)
         OR target=?
    `).run(currentUser, conversation, conversation, currentUser, conversation);
  }
  deleteMessage(messageId) {
    return this.db.prepare("DELETE FROM messages WHERE id=?").run(messageId).changes > 0;
  }

  // Attachments and reactions
  saveAttachment(metadata) {
    const result = this.db.prepare(`
      INSERT INTO attachments
      (message_id,filename,original_name,file_type,file_size,mime_type,file_path,thumbnail_path,created_at)
      VALUES (?,?,?,?,?,?,?,?,?)
    `).run(
      metadata.message_id,
      metadata.filename,
      metadata.original_name,
      metadata.file_type,
      metadata.file_size,
      metadata.mime_type,
      metadata.file_path,
      metadata.thumbnail_path || null,
      now()
    );
    return Number(result.lastInsertRowid);
  }
  toggleReaction(messageId, userName, emoji) {
    const existing = this.db.prepare(`
      SELECT id FROM message_reactions
      WHERE message_id=? AND user_name=? AND emoji=?
    `).get(messageId, userName, emoji);
    if (existing) {
      this.db.prepare("DELETE FROM message_reactions WHERE id=?").run(existing.id);
      return false;
    }
    this.db.prepare(`
      INSERT INTO message_reactions (message_id,user_name,emoji,created_at)
      VALUES (?, ?, ?, ?)
    `).run(messageId, userName, emoji, now());
    return true;
  }

  // Pins and threads
  pinMessage(messageId, conversation, pinnedBy) {
    const result = this.db.prepare(`
      INSERT INTO pinned_messages (message_id,conversation,pinned_by,created_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(message_id) DO UPDATE SET conversation=excluded.conversation,pinned_by=excluded.pinned_by
    `).run(messageId, conversation, pinnedBy, now());
    return { ok: true, messageId, conversation, pinnedBy };
  }
  unpinMessage(messageId) {
    return this.db.prepare("DELETE FROM pinned_messages WHERE message_id=?").run(messageId).changes > 0;
  }
  isPinned(messageId) {
    return Boolean(this.db.prepare("SELECT id FROM pinned_messages WHERE message_id=?").get(messageId));
  }
  getPinnedMessages(conversation) {
    return this.db.prepare(`
      SELECT m.*, pm.pinned_by, pm.created_at pinned_at
      FROM pinned_messages pm JOIN messages m ON m.id=pm.message_id
      WHERE pm.conversation=?
      ORDER BY pm.id DESC
    `).all(conversation);
  }
  getThreadReplies(rootId) {
    return this.db.prepare(`
      SELECT * FROM messages WHERE reply_to_message_id=? ORDER BY id ASC
    `).all(rootId);
  }

  // Servers and channels
  getServers() {
    return this.db.prepare("SELECT * FROM servers ORDER BY id ASC").all();
  }
  createServer(name, icon = "📁", ownerId = 1) {
    name = name.trim();
    if (!name) return { ok: false, error: "Nazwa serwera nie może być pusta!" };
    try {
      const tx = this.db.transaction(() => {
        const server = this.db.prepare(`
          INSERT INTO servers (name,icon,owner_id,created_at) VALUES (?, ?, ?, ?)
        `).run(name, icon, ownerId, now());
        const serverId = Number(server.lastInsertRowid);
        this.db.prepare(`
          INSERT INTO channels (server_id,name,topic,channel_type,position,created_at)
          VALUES (?, 'ogólny', 'Główny kanał serwera', 'text', 0, ?)
        `).run(serverId, now());
        this.seedServerRoles(serverId);
        if (this.db.prepare("SELECT id FROM users WHERE id=?").get(ownerId)) {
          this.db.prepare(`
            INSERT OR REPLACE INTO server_members (server_id,user_id,role,created_at)
            VALUES (?, ?, 'owner', ?)
          `).run(serverId, ownerId, now());
        }
        return serverId;
      });
      const id = tx();
      return { ok: true, server: this.db.prepare("SELECT * FROM servers WHERE id=?").get(id) };
    } catch (error) {
      return { ok: false, error: String(error.message).includes("UNIQUE") ? "Serwer o takiej nazwie już istnieje!" : `Błąd bazy danych: ${error.message}` };
    }
  }
  seedServerRoles(serverId) {
    const roles = [
      ["owner", 100, "#f23f43", 0, 5000],
      ["rgb", 95, "#5865f2", 1, 5000],
      ["admin", 80, "#5865f2", 0, 5000],
      ["moderator", 60, "#23a55a", 0, 5000],
      ["member", 10, "#b5bac1", 0, 5000]
    ];
    const insert = this.db.prepare(`
      INSERT OR IGNORE INTO server_roles
      (server_id,name,priority,color,is_rgb,rgb_interval_ms,created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const role of roles) insert.run(serverId, ...role, now());
  }
  getChannels(serverId) {
    return this.db.prepare(`
      SELECT id,server_id,name,topic,channel_type,position,category_id
      FROM channels WHERE server_id=? ORDER BY position ASC,id ASC
    `).all(serverId);
  }
  createChannel(serverId, name, topic = "", channelType = "text", categoryId = null, actorId = null) {
    name = name.trim().toLowerCase().replace(/\s+/g, "-").replace("#", "");
    if (!name) return { ok: false, error: "Nazwa kanału nie może być pusta!" };
    if (actorId && !this.canManage(serverId, actorId)) return { ok: false, error: "Brak uprawnień do tworzenia kanałów." };
    try {
      const result = this.db.prepare(`
        INSERT INTO channels (server_id,name,topic,channel_type,position,category_id,created_at)
        VALUES (?, ?, ?, ?, 99, ?, ?)
      `).run(serverId, name, topic, channelType, categoryId, now());
      return { ok: true, channel: this.db.prepare("SELECT * FROM channels WHERE id=?").get(result.lastInsertRowid) };
    } catch (error) {
      return { ok: false, error: "Taki kanał już istnieje na tym serwerze!" };
    }
  }

  // Roles
  getServerRoles(serverId) {
    return this.db.prepare(`
      SELECT * FROM server_roles WHERE server_id=? ORDER BY priority DESC,name ASC
    `).all(serverId).map(role => ({ ...role, is_rgb: Boolean(role.is_rgb) }));
  }
  updateRoleColor(serverId, roleName, color) {
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { ok: false, error: "Kolor musi mieć format HEX, np. #5865f2." };
    const result = this.db.prepare("UPDATE server_roles SET color=? WHERE server_id=? AND name=?").run(color.toLowerCase(), serverId, roleName);
    return result.changes ? { ok: true, color: color.toLowerCase() } : { ok: false, error: "Nie znaleziono roli serwera." };
  }
  toggleRoleRgb(serverId, roleName, isRgb, intervalMs = 5000) {
    if (![5000, 10000].includes(Number(intervalMs))) return { ok: false, error: "Interwał RGB musi wynosić 5000 lub 10000 ms." };
    const result = this.db.prepare(`
      UPDATE server_roles SET is_rgb=?,rgb_interval_ms=? WHERE server_id=? AND name=? 
    `).run(isRgb ? 1 : 0, Number(intervalMs), serverId, roleName);
    return result.changes ? { ok: true, is_rgb: Boolean(isRgb), rgb_interval_ms: Number(intervalMs) } : { ok: false, error: "Nie znaleziono roli serwera." };
  }
  resolveNicknameColor(serverId, userName) {
    if (!serverId) return { color: "#b5bac1", is_rgb: false, rgb_interval_ms: 5000, role: "member", priority: 10 };
    const member = this.db.prepare(`
      SELECT sm.role FROM server_members sm JOIN users u ON u.id=sm.user_id
      WHERE sm.server_id=? AND (u.username=? OR u.email=?)
    `).get(serverId, userName, userName);
    const roleName = member?.role || "member";
    const role = this.db.prepare("SELECT * FROM server_roles WHERE server_id=? AND name=?").get(serverId, roleName);
    if (!role) return { color: "#b5bac1", is_rgb: false, rgb_interval_ms: 5000, role: "member", priority: 10 };
    return { ...role, role: role.name, is_rgb: Boolean(role.is_rgb) };
  }
  getServerMemberRole(serverId, userId) {
    const row = this.db.prepare("SELECT role FROM server_members WHERE server_id=? AND user_id=?").get(serverId, userId);
    if (row) return row.role;
    const server = this.db.prepare("SELECT owner_id FROM servers WHERE id=?").get(serverId);
    return server && server.owner_id === userId ? "owner" : "member";
  }
  setServerMemberRole(serverId, userId, roleName, actorId) {
    if (!["admin", "moderator", "member"].includes(roleName)) return { ok: false, error: "Niepoprawna rola." };
    if (actorId && !["owner", "admin"].includes(this.getServerMemberRole(serverId, actorId))) return { ok: false, error: "Brak uprawnień." };
    this.db.prepare(`
      INSERT INTO server_members (server_id,user_id,role,created_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(server_id,user_id) DO UPDATE SET role=excluded.role
    `).run(serverId, userId, roleName, now());
    return { ok: true, role: roleName };
  }
  getServerMembers(serverId) {
    return this.db.prepare(`
      SELECT sm.user_id,sm.role,sm.created_at,u.username,u.email
      FROM server_members sm JOIN users u ON u.id=sm.user_id
      WHERE sm.server_id=? ORDER BY sm.role ASC,u.username ASC
    `).all(serverId);
  }
  canManage(serverId, userId) {
    return ["owner", "admin"].includes(this.getServerMemberRole(serverId, userId));
  }
  canModerate(serverId, userId) {
    return ["owner", "admin", "moderator"].includes(this.getServerMemberRole(serverId, userId));
  }

  // Channel categories, permissions and bookmarks
  createCategory(serverId, name, position = 0) {
    name = name.trim();
    try {
      const result = this.db.prepare(`
        INSERT INTO channel_categories (server_id,name,position,collapsed,created_at)
        VALUES (?, ?, ?, 0, ?)
      `).run(serverId, name, position, now());
      return { ok: true, category: this.db.prepare("SELECT * FROM channel_categories WHERE id=?").get(result.lastInsertRowid) };
    } catch (error) {
      return { ok: false, error: "Taka kategoria już istnieje na serwerze." };
    }
  }
  getCategories(serverId) {
    return this.db.prepare("SELECT * FROM channel_categories WHERE server_id=? ORDER BY position ASC,name ASC").all(serverId);
  }
  assignChannelCategory(channelId, categoryId) {
    this.db.prepare("UPDATE channels SET category_id=? WHERE id=?").run(categoryId, channelId);
  }
  setCategoryCollapsed(categoryId, collapsed) {
    this.db.prepare("UPDATE channel_categories SET collapsed=? WHERE id=?").run(collapsed ? 1 : 0, categoryId);
  }
  getGroupedChannels(serverId) {
    const categories = this.getCategories(serverId);
    const channels = this.getChannels(serverId);
    const grouped = { uncategorized: [] };
    for (const category of categories) grouped[category.id] = { category, channels: [] };
    for (const channel of channels) {
      if (channel.category_id && grouped[channel.category_id]) grouped[channel.category_id].channels.push(channel);
      else grouped.uncategorized.push(channel);
    }
    return grouped;
  }
  setChannelPermission(channelId, roleName, permission, allowed) {
    if (!["view", "send", "manage"].includes(permission)) return { ok: false, error: "Nieznane uprawnienie." };
    this.db.prepare(`
      INSERT INTO channel_permissions (channel_id,role,permission,allowed)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(channel_id,role,permission) DO UPDATE SET allowed=excluded.allowed
    `).run(channelId, roleName, permission, allowed ? 1 : 0);
    return { ok: true };
  }
  canAccessChannel(channelId, roleName, permission = "view") {
    const override = this.db.prepare(`
      SELECT allowed FROM channel_permissions
      WHERE channel_id=? AND role=? AND permission=?
    `).get(channelId, roleName, permission);
    if (override) return Boolean(override.allowed);
    const defaults = {
      owner: { view: true, send: true, manage: true },
      admin: { view: true, send: true, manage: true },
      moderator: { view: true, send: true, manage: false },
      member: { view: true, send: true, manage: false }
    };
    return Boolean(defaults[roleName]?.[permission]);
  }
  toggleChannelBookmark(channelId, userName) {
    const existing = this.db.prepare("SELECT id FROM channel_bookmarks WHERE channel_id=? AND user_name=?").get(channelId, userName);
    if (existing) {
      this.db.prepare("DELETE FROM channel_bookmarks WHERE id=?").run(existing.id);
      return { ok: true, bookmarked: false };
    }
    this.db.prepare("INSERT INTO channel_bookmarks (channel_id,user_name,created_at) VALUES (?, ?, ?)").run(channelId, userName, now());
    return { ok: true, bookmarked: true };
  }
  isChannelBookmarked(channelId, userName) {
    return Boolean(this.db.prepare("SELECT id FROM channel_bookmarks WHERE channel_id=? AND user_name=?").get(channelId, userName));
  }
  getChannelBookmarks(userName) {
    return this.db.prepare(`
      SELECT cb.id bookmark_id,cb.created_at bookmarked_at,c.id channel_id,c.name channel_name,c.topic,c.channel_type,c.server_id,s.name server_name
      FROM channel_bookmarks cb
      JOIN channels c ON c.id=cb.channel_id
      JOIN servers s ON s.id=c.server_id
      WHERE cb.user_name=? ORDER BY cb.created_at DESC,cb.id DESC
    `).all(userName);
  }

  // Voice
  joinVoiceChannel(channelId, userName, muted = false, deafened = false) {
    const channel = this.db.prepare("SELECT channel_type FROM channels WHERE id=?").get(channelId);
    if (!channel) return { ok: false, error: "Nie znaleziono kanału." };
    if (channel.channel_type !== "voice") return { ok: false, error: "Kanał nie jest kanałem głosowym." };
    this.db.prepare(`
      INSERT INTO voice_participants (channel_id,user_name,muted,deafened,connected_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(channel_id,user_name) DO UPDATE SET muted=excluded.muted,deafened=excluded.deafened
    `).run(channelId, userName, muted ? 1 : 0, deafened ? 1 : 0, now());
    return { ok: true };
  }
  leaveVoiceChannel(channelId, userName) {
    return this.db.prepare("DELETE FROM voice_participants WHERE channel_id=? AND user_name=?").run(channelId, userName).changes > 0;
  }
  getVoiceParticipants(channelId) {
    return this.db.prepare("SELECT * FROM voice_participants WHERE channel_id=? ORDER BY connected_at ASC,id ASC").all(channelId).map(row => ({
      ...row,
      muted: Boolean(row.muted),
      deafened: Boolean(row.deafened)
    }));
  }

  // Webhooks
  createWebhook(serverId, name, url, secret = "", events = "*") {
    if (!/^https?:\/\//i.test(url)) return { ok: false, error: "Niepoprawny adres URL webhooka." };
    const result = this.db.prepare(`
      INSERT INTO server_webhooks (server_id,name,url,secret,events,is_active,created_at)
      VALUES (?, ?, ?, ?, ?, 1, ?)
    `).run(serverId, name, url, secret, events || "*", now());
    return { ok: true, webhook: this.db.prepare("SELECT * FROM server_webhooks WHERE id=?").get(result.lastInsertRowid) };
  }
  getWebhooks(serverId) {
    return this.db.prepare("SELECT * FROM server_webhooks WHERE server_id=? ORDER BY id ASC").all(serverId);
  }
  setWebhookActive(webhookId, active) {
    return this.db.prepare("UPDATE server_webhooks SET is_active=? WHERE id=?").run(active ? 1 : 0, webhookId).changes > 0;
  }
  deleteWebhook(webhookId) {
    return this.db.prepare("DELETE FROM server_webhooks WHERE id=?").run(webhookId).changes > 0;
  }
  dispatchWebhook(serverId, eventType, payload) {
    const body = JSON.stringify({ event: eventType, server_id: serverId, payload }, null, 2);
    const queued = [];
    const webhooks = this.db.prepare("SELECT * FROM server_webhooks WHERE server_id=? AND is_active=1").all(serverId);
    for (const webhook of webhooks) {
      const subscribed = String(webhook.events).split(",").map(value => value.trim());
      if (!subscribed.includes("*") && !subscribed.includes(eventType)) continue;
      const signature = crypto.createHmac("sha256", webhook.secret).update(body).digest("hex");
      this.db.prepare(`
        INSERT INTO webhook_deliveries (webhook_id,event_type,payload,signature,status,created_at)
        VALUES (?, ?, ?, ?, 'queued', ?)
      `).run(webhook.id, eventType, body, signature, now());
      queued.push({ webhook_id: webhook.id, event_type: eventType, signature, status: "queued" });
    }
    return queued;
  }
  getWebhookDeliveries(serverId, limit = 100) {
    return this.db.prepare(`
      SELECT d.*,w.name webhook_name
      FROM webhook_deliveries d JOIN server_webhooks w ON w.id=d.webhook_id
      WHERE w.server_id=? ORDER BY d.id DESC LIMIT ?
    `).all(serverId, limit);
  }

  // Activity logs and analytics
  logActivity(serverId, actorId, action, targetUserId = null, details = "") {
    const result = this.db.prepare(`
      INSERT INTO member_activity_logs (server_id,actor_id,target_user_id,action,details,created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(serverId, actorId, targetUserId, action, details, now());
    return Number(result.lastInsertRowid);
  }
  getActivityLogs(serverId, limit = 200) {
    return this.db.prepare(`
      SELECT l.*,a.username actor_name,t.username target_name
      FROM member_activity_logs l
      LEFT JOIN users a ON a.id=l.actor_id
      LEFT JOIN users t ON t.id=l.target_user_id
      WHERE l.server_id=? ORDER BY l.id DESC LIMIT ?
    `).all(serverId, limit);
  }
  getServerAnalytics(serverId) {
    const server = this.db.prepare("SELECT * FROM servers WHERE id=?").get(serverId);
    if (!server) return { server_id: serverId, server_name: "", member_count: 0, channel_count: 0, message_count: 0, role_counts: {}, activity_count: 0 };
    const memberCount = this.db.prepare("SELECT COUNT(*) count FROM server_members WHERE server_id=?").get(serverId).count;
    const channelCount = this.db.prepare("SELECT COUNT(*) count FROM channels WHERE server_id=?").get(serverId).count;
    const messageCount = this.db.prepare("SELECT COUNT(*) count FROM messages WHERE target LIKE ?").get(`${server.name}#%`).count;
    const roleRows = this.db.prepare("SELECT role,COUNT(*) count FROM server_members WHERE server_id=? GROUP BY role").all(serverId);
    const roleCounts = Object.fromEntries(roleRows.map(row => [row.role, row.count]));
    const activityCount = this.db.prepare("SELECT COUNT(*) count FROM member_activity_logs WHERE server_id=?").get(serverId).count;
    return { server_id: serverId, server_name: server.name, member_count: memberCount, channel_count: channelCount, message_count: messageCount, role_counts: roleCounts, activity_count: activityCount };
  }
}

module.exports = VoxenDatabase;
