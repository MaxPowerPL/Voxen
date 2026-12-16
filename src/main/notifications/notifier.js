const { Notification } = require("electron");

class Notifier {
  notify(title, body) {
    if (!Notification.isSupported()) return false;
    new Notification({ title, body }).show();
    return true;
  }
}

module.exports = Notifier;
