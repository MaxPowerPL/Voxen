const crypto = require("crypto");

const PacketType = {
  AUTH_REQUEST: "auth_request",
  AUTH_RESPONSE: "auth_response",
  HEARTBEAT_PING: "heartbeat_ping",
  HEARTBEAT_PONG: "heartbeat_pong",
  MESSAGE_SEND: "message_send",
  MESSAGE_RECV: "message_recv",
  MESSAGE_ACK: "message_ack",
  REACTION_UPDATE: "reaction_update",
  MESSAGE_DELETE: "message_delete",
  MEMBER_TIMEOUT: "member_timeout",
  STATUS_UPDATE: "status_update",
  PRESENCE_CHANGE: "presence_change",
  TYPING_START: "typing_start",
  TYPING_STOP: "typing_stop"
};

function packet(type, payload = {}) {
  return {
    id: crypto.randomUUID(),
    type,
    timestamp: Date.now() / 1000,
    payload
  };
}

module.exports = { PacketType, packet };
