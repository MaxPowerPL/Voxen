const { WebSocketServer, WebSocket } = require("ws");
const { PacketType, packet } = require("./protocol");
const crypto = require("crypto");

class MockServer {
  constructor(host = "127.0.0.1", port = 8765) {
    this.host = host;
    this.port = port;
    this.wss = null;
  }

  async start() {
    await new Promise((resolve, reject) => {
      this.wss = new WebSocketServer({ host: this.host, port: this.port }, () => resolve());
      this.wss.on("error", reject);
      this.wss.on("connection", socket => {
        socket.on("message", raw => {
          let message;
          try {
            message = JSON.parse(String(raw));
          } catch {
            return;
          }
          this.handle(socket, message);
        });
      });
    });
  }

  send(socket, message) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }

  handle(socket, message) {
    const type = message.type;
    const payload = message.payload || {};
    if (type === PacketType.AUTH_REQUEST) {
      this.send(socket, packet(PacketType.AUTH_RESPONSE, {
        success: true,
        user: payload.auth_key,
        message: "Pomyślnie uwierzytelniono w sieci Voxen."
      }));
    } else if (type === PacketType.HEARTBEAT_PING) {
      this.send(socket, packet(PacketType.HEARTBEAT_PONG));
    } else if ([
      PacketType.TYPING_START,
      PacketType.TYPING_STOP,
      PacketType.STATUS_UPDATE,
      PacketType.PRESENCE_CHANGE,
      PacketType.REACTION_UPDATE,
      PacketType.MESSAGE_DELETE,
      PacketType.MEMBER_TIMEOUT
    ].includes(type)) {
      for (const client of this.wss.clients) {
        if (client !== socket && client.readyState === WebSocket.OPEN) client.send(JSON.stringify(message));
      }
    } else if (type === PacketType.MESSAGE_SEND) {
      this.send(socket, packet(PacketType.MESSAGE_ACK, {
        message_id: message.id,
        status: "delivered"
      }));
      const recv = packet(PacketType.MESSAGE_RECV, {
        id: message.id,
        sender: payload.sender,
        target: payload.target,
        content: payload.content,
        timestamp: message.timestamp,
        is_dm: payload.is_dm !== false,
        attachments: payload.attachments || []
      });
      for (const client of this.wss.clients) {
        if (client !== socket && client.readyState === WebSocket.OPEN) client.send(JSON.stringify(recv));
      }
      const sender = payload.sender || "";
      const target = payload.target || "";
      if ((target === "Unity Bot" || target === "Wincekk") && payload.content) {
        setTimeout(() => {
          const botName = target === "Wincekk" ? "Wincekk" : "Unity Bot";
          this.send(socket, packet(PacketType.MESSAGE_RECV, {
            id: crypto.randomUUID(),
            sender: botName,
            target: sender,
            content: `🤖 [System Voxen Engine]: Pakiet odebrany pomyślnie. Echo: '${payload.content}'`
          }));
        }, 800);
      }
    }
  }

  async stop() {
    if (!this.wss) return;
    for (const client of this.wss.clients) client.terminate();
    await new Promise(resolve => {
      const timer = setTimeout(resolve, 500);
      this.wss.close(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
}

module.exports = MockServer;
