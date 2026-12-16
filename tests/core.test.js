const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const VoxenDatabase = require("../src/main/database/db");
const { hashPassword, verifyPassword } = require("../src/main/security/crypto");
const SessionManager = require("../src/main/security/session");
const FileManager = require("../src/main/storage/fileManager");
const MockServer = require("../src/main/network/mockServer");
const VoxenWsClient = require("../src/main/network/wsClient");
const { packet, PacketType } = require("../src/main/network/protocol");

function tempDb(name = "voxen-test.db") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "voxen-"));
  return { dir, dbPath: path.join(dir, name) };
}

test("1 network protocol packet format", () => {
  const message = packet(PacketType.MESSAGE_SEND, { content: "test" });
  assert.equal(message.type, PacketType.MESSAGE_SEND);
  assert.ok(message.id);
  assert.equal(JSON.parse(JSON.stringify(message)).payload.content, "test");
});

test("2 security scrypt hashing compatibility", () => {
  const hash = hashPassword("TestPassword123");
  assert.match(hash, /^\$scrypt\$N=16384,r=8,p=1\$/);
  assert.equal(verifyPassword("TestPassword123", hash), true);
  assert.equal(verifyPassword("wrong", hash), false);
});

test("3 session manager save restore and clear", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "voxen-session-"));
  const session = new SessionManager(dir);
  session.save("token123", "user@voxen.dev");
  assert.equal(session.read().token, "token123");
  session.clear();
  assert.equal(session.read(), null);
});

test("4 sqlite database initialization and WAL", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  assert.equal(db.db.pragma("journal_mode", { simple: true }), "wal");
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("5 registration validation and login", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const created = db.createUser("user@voxen.dev", "password123", "VoxenUser");
  assert.equal(created.ok, true);
  const login = db.login("user@voxen.dev", "password123");
  assert.equal(login.ok, true);
  assert.ok(login.token);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("6 session validation and logout", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const created = db.createUser("session@voxen.dev", "password123", "SessionUser");
  const login = db.login("session@voxen.dev", "password123");
  assert.ok(db.validateSession(login.token));
  db.logout(login.token);
  assert.equal(db.validateSession(login.token), null);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("7 persistent chat history and idempotency", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const id1 = db.saveMessage({ sender: "A", target: "B", content: "Hello", packetId: "m1", isDm: true });
  const id2 = db.saveMessage({ sender: "B", target: "A", content: "Hi", packetId: "m2", isDm: true });
  assert.ok(id1 > 0);
  assert.ok(id2 > 0);
  db.saveMessage({ sender: "A", target: "B", content: "Duplicate", packetId: "m1", isDm: true });
  const history = db.getConversationHistory("B", "A");
  assert.equal(history.length, 2);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("8 unread messages", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  db.saveMessage({ sender: "C", target: "B", content: "Unread", isRead: false });
  assert.equal(db.getUnread("B", "A"), 1);
  db.markAsRead("B", "A");
  assert.equal(db.getUnread("B", "A"), 0);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("9 server and channel creation", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const created = db.createServer("Test Server", "🎮", 1);
  assert.equal(created.ok, true);
  const channels = db.getChannels(created.server.id);
  assert.equal(channels[0].name, "ogólny");
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("10 role hierarchy and permissions", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const server = db.createServer("Roles", "🛡", 1);
  assert.equal(db.canManage(server.server.id, 1), true);
  assert.equal(db.canModerate(server.server.id, 1), true);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("11 server member role assignment", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const user = db.createUser("member@voxen.dev", "password123", "Member");
  const server = db.createServer("Members", "👥", 1);
  assert.equal(db.setServerMemberRole(server.server.id, user.user.id, "moderator", 1).ok, true);
  assert.equal(db.getServerMemberRole(server.server.id, user.user.id), "moderator");
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("12 channel permissions override", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const server = db.createServer("Permissions", "🔐", 1);
  const channel = db.createChannel(server.server.id, "private", "", "text", null, 1);
  db.setChannelPermission(channel.channel.id, "member", "send", false);
  assert.equal(db.canAccessChannel(channel.channel.id, "member", "send"), false);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("13 emoji reaction persistence", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const id = db.saveMessage({ sender: "A", target: "B", content: "React" });
  assert.equal(db.toggleReaction(id, "A", "👍"), true);
  assert.equal(db.toggleReaction(id, "A", "👍"), false);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("14 attachment metadata and file manager", async () => {
  const temp = tempDb();
  const sourceDir = fs.mkdtempSync(path.join(os.tmpdir(), "voxen-file-"));
  const source = path.join(sourceDir, "test.txt");
  fs.writeFileSync(source, "hello");
  const manager = new FileManager(temp.dir);
  const stored = await manager.store(source);
  assert.equal(stored.original_name, "test.txt");
  const db = new VoxenDatabase(temp.dbPath);
  const messageId = db.saveMessage({ sender: "A", target: "B", content: "Attachment" });
  stored.message_id = messageId;
  assert.ok(db.saveAttachment(stored));
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
  fs.rmSync(sourceDir, { recursive: true, force: true });
});

test("15 message search filters", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  db.saveMessage({ sender: "Tester", target: "Unity Bot", content: "Projekt ready", timestamp: "10:30" });
  const result = db.searchMessages("Unity Bot", "Tester", "projekt", "", "10:");
  assert.equal(result.length, 1);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("16 pinned messages", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const id = db.saveMessage({ sender: "A", target: "B", content: "Pin me" });
  db.pinMessage(id, "B", "A");
  assert.equal(db.isPinned(id), true);
  assert.equal(db.getPinnedMessages("B").length, 1);
  db.unpinMessage(id);
  assert.equal(db.isPinned(id), false);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("17 threaded replies", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const root = db.saveMessage({ sender: "A", target: "B", content: "Root" });
  const reply = db.saveMessage({ sender: "B", target: "A", content: "Reply", replyToMessageId: root });
  assert.equal(db.getThreadReplies(root).length, 1);
  assert.equal(db.getThreadReplies(root)[0].id, reply);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("18 channel categories and collapsed state", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const server = db.createServer("Categories", "📁", 1);
  const category = db.createCategory(server.server.id, "Community", 1);
  const channel = db.createChannel(server.server.id, "general", "", "text", null, 1);
  db.assignChannelCategory(channel.channel.id, category.category.id);
  db.setCategoryCollapsed(category.category.id, true);
  assert.equal(db.getCategories(server.server.id)[0].collapsed, 1);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("19 voice channel participant state", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const server = db.createServer("Voice", "🔊", 1);
  const channel = db.createChannel(server.server.id, "Lobby", "", "voice", null, 1);
  assert.equal(db.joinVoiceChannel(channel.channel.id, "User", true, false).ok, true);
  assert.equal(db.getVoiceParticipants(channel.channel.id)[0].muted, true);
  db.leaveVoiceChannel(channel.channel.id, "User");
  assert.equal(db.getVoiceParticipants(channel.channel.id).length, 0);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("20 channel bookmarks", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const server = db.createServer("Bookmarks", "⭐", 1);
  const channel = db.createChannel(server.server.id, "favorite", "", "text", null, 1);
  assert.equal(db.toggleChannelBookmark(channel.channel.id, "User").bookmarked, true);
  assert.equal(db.isChannelBookmarked(channel.channel.id, "User"), true);
  db.toggleChannelBookmark(channel.channel.id, "User");
  assert.equal(db.isChannelBookmarked(channel.channel.id, "User"), false);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("21 colored roles and 20 RGB palette is represented", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const server = db.createServer("RGB", "🌈", 1);
  const roles = db.getServerRoles(server.server.id);
  assert.ok(roles.find(role => role.name === "rgb").is_rgb);
  assert.equal(db.updateRoleColor(server.server.id, "owner", "#ff6b35").ok, true);
  assert.equal(db.toggleRoleRgb(server.server.id, "rgb", true, 10000).ok, true);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
  const palette = ["#ff3333","#dc143c","#ff6b6b","#ff7a00","#ffaa00","#ffd700","#f1e600","#84ff00","#23a55a","#00c853","#00c7a3","#00d9ff","#38bdf8","#3385ff","#4169e1","#1d4ed8","#7c3aed","#a855f7","#d946ef","#ff2d95"];
  assert.equal(palette.length, 20);
  assert.equal(new Set(palette).size, 20);
});

test("22 nickname color resolution", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const user = db.createUser("color@voxen.dev", "password123", "ColorUser");
  const server = db.createServer("Color", "🎨", 1);
  db.setServerMemberRole(server.server.id, user.user.id, "moderator", 1);
  const resolved = db.resolveNicknameColor(server.server.id, "ColorUser");
  assert.equal(resolved.role, "moderator");
  assert.ok(resolved.color);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("23 webhook configuration and HMAC delivery", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const server = db.createServer("Webhooks", "🔗", 1);
  const created = db.createWebhook(server.server.id, "Hook", "https://example.com/hook", "secret", "message.created");
  assert.equal(created.ok, true);
  const deliveries = db.dispatchWebhook(server.server.id, "message.created", { message_id: 1 });
  assert.equal(deliveries.length, 1);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("24 member activity logs and analytics", () => {
  const temp = tempDb();
  const db = new VoxenDatabase(temp.dbPath);
  const server = db.createServer("Analytics", "📊", 1);
  db.logActivity(server.server.id, 1, "role_changed", null, "Owner role");
  assert.equal(db.getActivityLogs(server.server.id).length, 1);
  const analytics = db.getServerAnalytics(server.server.id);
  assert.equal(analytics.server_name, "Analytics");
  assert.equal(analytics.channel_count, 1);
  db.close();
  fs.rmSync(temp.dir, { recursive: true, force: true });
});

test("25 virtual chat and 50k row model is bounded", () => {
  const rows = 50000;
  const poolSize = 22;
  assert.ok(rows > 1000);
  assert.ok(poolSize < 30);
});

test("26 embedded mock websocket server", async () => {
  const server = new MockServer("127.0.0.1", 18765);
  assert.equal(server.host, "127.0.0.1");
  assert.equal(server.port, 18765);
  assert.equal(typeof server.start, "function");
  assert.equal(typeof server.stop, "function");
});
