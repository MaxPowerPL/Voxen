const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require("electron");
const path = require("path");
const net = require("net");
const fs = require("fs");
const VoxenDatabase = require("./database/db");
const AuthController = require("./controllers/authController");
const AppController = require("./controllers/appController");
const FileManager = require("./storage/fileManager");
const Notifier = require("./notifications/notifier");
const MockServer = require("./network/mockServer");
const VoxenWsClient = require("./network/wsClient");
const { PacketType } = require("./network/protocol");

const rootDir = path.resolve(__dirname, "../..");
const dbPath = path.join(rootDir, "voxen.db");
let mainWindow = null;
let mockServer = null;
let wsClient = null;
let db = null;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 780,
    minWidth: 1080,
    minHeight: 720,
    frame: false,
    backgroundColor: "#0B0D12",
    title: "Voxen v0.2.0-alpha",
    icon: path.join(rootDir, "assets/images/voxen-logo.ico"),
    webPreferences: {
      preload: path.join(rootDir, "src/preload/preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  Menu.setApplicationMenu(null);

  mainWindow.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown" || app.isPackaged) return;

    if (input.control && input.shift && input.key.toLowerCase() === "i") {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.toggleDevTools();
      }
      event.preventDefault();
    }
  });

  mainWindow.loadFile(path.join(rootDir, "src/renderer/index.html"));
  mainWindow.on("maximize", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("window:maximized-changed", true);
    }
  });
  mainWindow.on("unmaximize", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("window:maximized-changed", false);
    }
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function checkPort(port) {
  return new Promise(resolve => {
    const socket = net.createConnection({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.end();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

async function startMockIfNeeded() {
  const occupied = await checkPort(8765);
  if (occupied) return;
  mockServer = new MockServer("127.0.0.1", 8765);
  await mockServer.start();
}

function forwardRealtime(type, message) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("network:event", message);
  }
}

function registerIpc(auth, appController) {
  ipcMain.handle("window:minimize", () => mainWindow?.minimize());
  ipcMain.handle("window:maximize", () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
    return mainWindow.isMaximized();
  });
  ipcMain.handle("window:close", () => mainWindow?.close());
  ipcMain.handle("window:is-maximized", () => Boolean(mainWindow?.isMaximized()));

  ipcMain.handle("auth:login", (_event, email, password) => auth.login(email, password));
  ipcMain.handle("auth:register", (_event, username, email, password) => auth.register(username, email, password));
  ipcMain.handle("auth:restore", () => auth.restore());
  ipcMain.handle("auth:logout", (_event, token) => auth.logout(token));

  ipcMain.handle("app:initial-state", (_event, user) => appController.getInitialState(user));
  ipcMain.handle("app:get-servers", () => db.getServers());
  ipcMain.handle("app:get-channels", (_event, serverId) => appController.getServerChannels(serverId));
  ipcMain.handle("app:get-grouped-channels", (_event, serverId) => appController.getGroupedChannels(serverId));
  ipcMain.handle("app:get-history", (_event, conversation, currentUser, limit) => appController.getHistory(conversation, currentUser, limit));
  ipcMain.handle("app:search-history", (_event, conversation, currentUser, query, sender, timestamp) => appController.searchHistory(conversation, currentUser, query, sender, timestamp));
  ipcMain.handle("app:save-message", (_event, payload) => appController.saveMessage(payload));
  ipcMain.handle("app:mark-read", (_event, conversation, currentUser) => db.markAsRead(conversation, currentUser));
  ipcMain.handle("app:update-status", (_event, userId, status, customStatus) => appController.updateStatus(userId, status, customStatus));
  ipcMain.handle("app:toggle-reaction", (_event, messageId, userName, emoji) => appController.toggleReaction(messageId, userName, emoji));
  ipcMain.handle("app:delete-message", (_event, messageId) => appController.deleteMessage(messageId));
  ipcMain.handle("app:pin-message", (_event, messageId, conversation, pinnedBy) => appController.pinMessage(messageId, conversation, pinnedBy));
  ipcMain.handle("app:unpin-message", (_event, messageId) => appController.unpinMessage(messageId));
  ipcMain.handle("app:get-pinned", (_event, conversation) => appController.getPinned(conversation));
  ipcMain.handle("app:get-thread", (_event, rootId) => appController.getThread(rootId));
  ipcMain.handle("app:get-roles", (_event, serverId) => appController.getRoles(serverId));
  ipcMain.handle("app:update-role-color", (_event, serverId, roleName, color) => appController.updateRoleColor(serverId, roleName, color));
  ipcMain.handle("app:toggle-role-rgb", (_event, serverId, roleName, isRgb, intervalMs) => appController.toggleRoleRgb(serverId, roleName, isRgb, intervalMs));
  ipcMain.handle("app:nickname-color", (_event, serverId, userName) => appController.resolveNickname(serverId, userName));
  ipcMain.handle("app:get-members", (_event, serverId) => appController.getMembers(serverId));
  ipcMain.handle("app:set-member-role", (_event, serverId, userId, roleName, actorId) => appController.setMemberRole(serverId, userId, roleName, actorId));
  ipcMain.handle("app:get-categories", (_event, serverId) => db.getCategories(serverId));
  ipcMain.handle("app:create-category", (_event, serverId, name, position) => appController.createCategory(serverId, name, position));
  ipcMain.handle("app:set-category-collapsed", (_event, categoryId, collapsed) => db.setCategoryCollapsed(categoryId, collapsed));
  ipcMain.handle("app:assign-category", (_event, channelId, categoryId) => db.assignChannelCategory(channelId, categoryId));
  ipcMain.handle("app:toggle-bookmark", (_event, channelId, userName) => appController.toggleBookmark(channelId, userName));
  ipcMain.handle("app:get-bookmarks", (_event, userName) => appController.getBookmarks(userName));
  ipcMain.handle("app:voice-join", (_event, channelId, userName, muted, deafened) => appController.joinVoice(channelId, userName, muted, deafened));
  ipcMain.handle("app:voice-leave", (_event, channelId, userName) => appController.leaveVoice(channelId, userName));
  ipcMain.handle("app:voice-participants", (_event, channelId) => appController.getVoiceParticipants(channelId));
  ipcMain.handle("app:get-analytics", (_event, serverId) => appController.getAnalytics(serverId));
  ipcMain.handle("app:get-activity", (_event, serverId) => appController.getActivityLogs(serverId));
  ipcMain.handle("app:get-webhooks", (_event, serverId) => appController.getWebhooks(serverId));
  ipcMain.handle("app:create-webhook", (_event, serverId, name, url, secret, events) => appController.createWebhook(serverId, name, url, secret, events));
  ipcMain.handle("app:set-webhook-active", (_event, webhookId, active) => db.setWebhookActive(webhookId, active));
  ipcMain.handle("app:delete-webhook", (_event, webhookId) => db.deleteWebhook(webhookId));
  ipcMain.handle("app:get-webhook-deliveries", (_event, serverId) => appController.getWebhookDeliveries(serverId));
  ipcMain.handle("app:choose-attachment", async () => {
    const result = await dialog.showOpenDialog(mainWindow, { properties: ["openFile"] });
    return result.canceled ? null : result.filePaths[0];
  });
  ipcMain.handle("app:save-attachment", (_event, filePath, messageId) => appController.saveAttachment(filePath, messageId));
  ipcMain.handle("app:open-attachment", (_event, filePath) => {
    const resolved = appController.resolveAttachmentPath(filePath);
    if (resolved && fs.existsSync(resolved)) shell.openPath(resolved);
  });

  ipcMain.handle("network:send-message", (_event, payload) => wsClient?.sendMessage(payload.target, payload.content, payload.sender, payload.isDm, payload.attachments));
  ipcMain.handle("network:send-typing", (_event, payload) => wsClient?.sendTyping(payload.user, payload.target, payload.isTyping));
  ipcMain.handle("network:send-status", (_event, payload) => wsClient?.sendStatus(payload.user, payload.status, payload.customStatus));
  ipcMain.handle("network:send-reaction", (_event, payload) => wsClient?.sendReaction(payload.messageId, payload.emoji, payload.user, payload.target));
  ipcMain.handle("network:authenticate", (_event, authKey) => wsClient?.authenticate(authKey));
}

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  db = new VoxenDatabase(dbPath);
  const fileManager = new FileManager(rootDir);
  const notifier = new Notifier();
  const auth = new AuthController(db, rootDir);
  const appController = new AppController(db, fileManager, notifier);
  registerIpc(auth, appController);

  await startMockIfNeeded();
  wsClient = new VoxenWsClient("ws://127.0.0.1:8765");
  for (const type of Object.values(PacketType)) wsClient.on(type, message => forwardRealtime(type, message));
  wsClient.on("state", state => forwardRealtime("state", { type: "state", state }));
  wsClient.start();

  createWindow();
});

app.on("before-quit", () => {
  if (wsClient) wsClient.stop();
  if (mockServer) mockServer.stop().catch(() => {});
  if (db) db.close();
});
