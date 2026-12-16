const fs = require("fs");
const path = require("path");

class AppController {
  constructor(db, fileManager, notifier) {
    this.db = db;
    this.fileManager = fileManager;
    this.notifier = notifier;
  }

  getInitialState(user) {
    const servers = this.db.getServers();
    return {
      user,
      servers,
      conversations: [
        { name: "Wincekk", status: "online" },
        { name: "Maxi3049", status: "idle" },
        { name: "Nemeczek", status: "online" },
        { name: "Unity Bot", status: "online", is_bot: true },
        { name: "Kapi", status: "dnd" },
        { name: "Chaos", status: "offline" }
      ]
    };
  }

  getServerChannels(serverId) {
    return this.db.getChannels(serverId);
  }
  getGroupedChannels(serverId) {
    return this.db.getGroupedChannels(serverId);
  }
  getHistory(conversation, currentUser, limit = 200) {
    return this.db.getConversationHistory(conversation, currentUser, limit);
  }
  searchHistory(conversation, currentUser, query = "", sender = "", timestamp = "") {
    return this.db.searchMessages(conversation, currentUser, query, sender, timestamp);
  }
  saveMessage(payload) {
    const messageId = this.db.saveMessage(payload);
    return this.db.getConversationHistory(payload.target, payload.sender, 200).find(item => item.id === messageId) || {
      id: messageId,
      sender: payload.sender,
      target: payload.target,
      content: payload.content,
      timestamp: payload.timestamp,
      is_dm: payload.isDm,
      is_own: true
    };
  }
  updateStatus(userId, status, customStatus) {
    this.db.updateUserStatus(userId, status, customStatus);
  }
  toggleReaction(messageId, userName, emoji) {
    return this.db.toggleReaction(messageId, userName, emoji);
  }
  deleteMessage(messageId) {
    return this.db.deleteMessage(messageId);
  }
  pinMessage(messageId, conversation, pinnedBy) {
    return this.db.pinMessage(messageId, conversation, pinnedBy);
  }
  unpinMessage(messageId) {
    return this.db.unpinMessage(messageId);
  }
  getPinned(conversation) {
    return this.db.getPinnedMessages(conversation);
  }
  getThread(rootId) {
    return this.db.getThreadReplies(rootId);
  }
  getRoles(serverId) {
    return this.db.getServerRoles(serverId);
  }
  updateRoleColor(serverId, roleName, color) {
    return this.db.updateRoleColor(serverId, roleName, color);
  }
  toggleRoleRgb(serverId, roleName, isRgb, intervalMs) {
    return this.db.toggleRoleRgb(serverId, roleName, isRgb, intervalMs);
  }
  resolveNickname(serverId, userName) {
    return this.db.resolveNicknameColor(serverId, userName);
  }
  getMembers(serverId) {
    return this.db.getServerMembers(serverId);
  }
  setMemberRole(serverId, userId, roleName, actorId) {
    return this.db.setServerMemberRole(serverId, userId, roleName, actorId);
  }
  getCategories(serverId) {
    return this.db.getCategories(serverId);
  }
  createCategory(serverId, name, position) {
    return this.db.createCategory(serverId, name, position);
  }
  getGroupedChannels(serverId) {
    return this.db.getGroupedChannels(serverId);
  }
  toggleBookmark(channelId, userName) {
    return this.db.toggleChannelBookmark(channelId, userName);
  }
  getBookmarks(userName) {
    return this.db.getChannelBookmarks(userName);
  }
  joinVoice(channelId, userName, muted, deafened) {
    return this.db.joinVoiceChannel(channelId, userName, muted, deafened);
  }
  leaveVoice(channelId, userName) {
    return this.db.leaveVoiceChannel(channelId, userName);
  }
  getVoiceParticipants(channelId) {
    return this.db.getVoiceParticipants(channelId);
  }
  getAnalytics(serverId) {
    return this.db.getServerAnalytics(serverId);
  }
  getActivityLogs(serverId) {
    return this.db.getActivityLogs(serverId);
  }
  getWebhooks(serverId) {
    return this.db.getWebhooks(serverId);
  }
  createWebhook(serverId, name, url, secret, events) {
    return this.db.createWebhook(serverId, name, url, secret, events);
  }
  dispatchWebhook(serverId, eventType, payload) {
    return this.db.dispatchWebhook(serverId, eventType, payload);
  }
  getWebhookDeliveries(serverId) {
    return this.db.getWebhookDeliveries(serverId);
  }
  async saveAttachment(filePath, messageId) {
    const metadata = await this.fileManager.store(filePath);
    metadata.message_id = messageId;
    metadata.id = this.db.saveAttachment(metadata);
    return metadata;
  }
  resolveAttachmentPath(relativePath) {
    return this.fileManager.resolve(relativePath);
  }
  notify(title, body, status = "online") {
    if (status === "dnd") return false;
    this.notifier.notify(title, body);
    return true;
  }
}

module.exports = AppController;
