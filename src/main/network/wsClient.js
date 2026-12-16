const WebSocket = require("ws");
const { PacketType, packet } = require("./protocol");

class VoxenWsClient {
  constructor(url = "ws://127.0.0.1:8765/ws") {
    this.url = url;
    this.socket = null;
    this.listeners = new Map();
    this.reconnectTimer = null;
    this.reconnectDelay = 1000;
  }

  start() {
    this.socket = new WebSocket(this.url);
    this.socket.on("open", () => {
      this.reconnectDelay = 1000;
      this.emit("state", "CONNECTED");
    });
    this.socket.on("message", raw => {
      try {
        const message = JSON.parse(String(raw));
        this.emit(message.type, message);
      } catch {}
    });
    this.socket.on("close", () => {
      this.emit("state", "DISCONNECTED");
      this.scheduleReconnect();
    });
    this.socket.on("error", () => {
      if (this.socket.readyState === WebSocket.OPEN) this.socket.close();
    });
  }

  scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectDelay = Math.min(this.reconnectDelay * 1.8, 30000);
      this.start();
    }, this.reconnectDelay);
  }

  stop() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    if (this.socket) this.socket.close();
  }

  on(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(listener);
  }

  emit(type, payload) {
    for (const listener of this.listeners.get(type) || []) listener(payload);
  }

  send(type, payload = {}) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify(packet(type, payload)));
    return true;
  }

  authenticate(authKey) {
    return this.send(PacketType.AUTH_REQUEST, { auth_key: authKey, version: "0.1.10-alpha", os: process.platform });
  }
  sendMessage(target, content, sender, isDm = true, attachments = []) {
    return this.send(PacketType.MESSAGE_SEND, { target, content, sender, is_dm: isDm, attachments });
  }
  sendTyping(user, target, isTyping) {
    return this.send(isTyping ? PacketType.TYPING_START : PacketType.TYPING_STOP, { user, target });
  }
  sendStatus(user, status, customStatus = "") {
    return this.send(PacketType.STATUS_UPDATE, { user, status, custom_status: customStatus });
  }
  sendReaction(messageId, emoji, user, target) {
    return this.send(PacketType.REACTION_UPDATE, { message_id: messageId, emoji, user, target });
  }
}

module.exports = VoxenWsClient;
