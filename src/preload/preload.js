const { contextBridge, ipcRenderer } = require("electron");

const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld("voxenAPI", {
  windowControls: {
    minimize: () => invoke("window:minimize"),
    maximize: () => invoke("window:maximize"),
    close: () => invoke("window:close"),
    isMaximized: () => invoke("window:is-maximized"),
    onMaximizeChange: listener => {
      const handler = (_event, isMax) => listener(isMax);
      ipcRenderer.on("window:maximized-changed", handler);
      return () => ipcRenderer.removeListener("window:maximized-changed", handler);
    }
  },
  auth: {
    login: (email, password) => invoke("auth:login", email, password),
    register: (username, email, password) => invoke("auth:register", username, email, password),
    restore: () => invoke("auth:restore"),
    logout: token => invoke("auth:logout", token)
  },
  app: {
    initialState: user => invoke("app:initial-state", user),
    servers: () => invoke("app:get-servers"),
    channels: serverId => invoke("app:get-channels", serverId),
    groupedChannels: serverId => invoke("app:get-grouped-channels", serverId),
    history: (conversation, currentUser, limit) => invoke("app:get-history", conversation, currentUser, limit),
    searchHistory: (conversation, currentUser, query, sender, timestamp) => invoke("app:search-history", conversation, currentUser, query, sender, timestamp),
    saveMessage: payload => invoke("app:save-message", payload),
    markRead: (conversation, currentUser) => invoke("app:mark-read", conversation, currentUser),
    updateStatus: (userId, status, customStatus) => invoke("app:update-status", userId, status, customStatus),
    reaction: (messageId, userName, emoji) => invoke("app:toggle-reaction", messageId, userName, emoji),
    deleteMessage: messageId => invoke("app:delete-message", messageId),
    pinMessage: (messageId, conversation, pinnedBy) => invoke("app:pin-message", messageId, conversation, pinnedBy),
    unpinMessage: messageId => invoke("app:unpin-message", messageId),
    pinned: conversation => invoke("app:get-pinned", conversation),
    thread: rootId => invoke("app:get-thread", rootId),
    roles: serverId => invoke("app:get-roles", serverId),
    updateRoleColor: (serverId, roleName, color) => invoke("app:update-role-color", serverId, roleName, color),
    toggleRoleRgb: (serverId, roleName, isRgb, intervalMs) => invoke("app:toggle-role-rgb", serverId, roleName, isRgb, intervalMs),
    nicknameColor: (serverId, userName) => invoke("app:nickname-color", serverId, userName),
    members: serverId => invoke("app:get-members", serverId),
    setMemberRole: (serverId, userId, roleName, actorId) => invoke("app:set-member-role", serverId, userId, roleName, actorId),
    categories: serverId => invoke("app:get-categories", serverId),
    createCategory: (serverId, name, position) => invoke("app:create-category", serverId, name, position),
    setCategoryCollapsed: (categoryId, collapsed) => invoke("app:set-category-collapsed", categoryId, collapsed),
    assignCategory: (channelId, categoryId) => invoke("app:assign-category", channelId, categoryId),
    bookmarkToggle: (channelId, userName) => invoke("app:toggle-bookmark", channelId, userName),
    bookmarks: userName => invoke("app:get-bookmarks", userName),
    voiceJoin: (channelId, userName, muted, deafened) => invoke("app:voice-join", channelId, userName, muted, deafened),
    voiceLeave: (channelId, userName) => invoke("app:voice-leave", channelId, userName),
    voiceParticipants: channelId => invoke("app:voice-participants", channelId),
    analytics: serverId => invoke("app:get-analytics", serverId),
    activityLogs: serverId => invoke("app:get-activity", serverId),
    webhooks: serverId => invoke("app:get-webhooks", serverId),
    createWebhook: (serverId, name, url, secret, events) => invoke("app:create-webhook", serverId, name, url, secret, events),
    setWebhookActive: (webhookId, active) => invoke("app:set-webhook-active", webhookId, active),
    deleteWebhook: webhookId => invoke("app:delete-webhook", webhookId),
    webhookDeliveries: serverId => invoke("app:get-webhook-deliveries", serverId),
    openAttachment: filePath => invoke("app:open-attachment", filePath),
    chooseAttachment: () => invoke("app:choose-attachment"),
    saveAttachment: (filePath, messageId) => invoke("app:save-attachment", filePath, messageId)
  },
  network: {
    sendMessage: payload => invoke("network:send-message", payload),
    sendTyping: payload => invoke("network:send-typing", payload),
    sendStatus: payload => invoke("network:send-status", payload),
    sendReaction: payload => invoke("network:send-reaction", payload),
    authenticate: authKey => invoke("network:authenticate", authKey)
  },
  onRealtime: listener => {
    const handler = (_event, message) => listener(message);
    ipcRenderer.on("network:event", handler);
    return () => ipcRenderer.removeListener("network:event", handler);
  }
});
