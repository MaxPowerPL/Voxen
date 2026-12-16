const $ = selector => document.querySelector(selector);
const api = window.voxenAPI;
const { svg } = window.VoxenIcons;
const Overlays = window.VoxenOverlays;

// TODO: zastąpić docelowym RBAC — ustaw true/false, aby przetestować widok właściciela lub zwykłego członka
const TEMP_OWNER_OVERRIDE = null;

function isCurrentServerOwner(server, currentUser) {
  if (TEMP_OWNER_OVERRIDE !== null) return Boolean(TEMP_OWNER_OVERRIDE);
  if (!server || !currentUser) return false;
  if (server.owner_id === currentUser.id) return true;
  return state.members.some(m => m.user_id === currentUser.id && m.role === "owner");
}

const state = {
  user: null,
  token: null,
  servers: [],
  currentServer: null,
  currentChannel: null,
  currentConversation: "Unity Bot",
  viewMode: "chat", // "chat" | "friends"
  friendsFilter: "online",
  friendsQuery: "",
  channelSearch: "",
  channelSort: "position", // "position" | "name" | "name_desc" | "topic"
  channelFavOnly: false,
  bookmarks: [],
  messages: [],
  members: [],
  roles: [],
  membersDrawerOpen: true,
  micMuted: false,
  deafened: false,
  activeThreadId: null,
  typingUsers: new Map(),
  userRgbConfig: null,
  navHistory: [],
  navIndex: -1,
  folderCollapsed: false
};

const RGB_COLORS = [
  "#ff3333", "#dc143c", "#ff6b6b", "#ff7a00", "#ffaa00", "#ffd700", "#f1e600", "#84ff00",
  "#23a55a", "#00c853", "#00c7a3", "#00d9ff", "#38bdf8", "#3385ff", "#4169e1", "#1d4ed8",
  "#7c3aed", "#a855f7", "#d946ef", "#ff2d95"
];

const DM_CONTACTS = [
  { name: "Wincekk", status: "online", custom: "Gra w Apex Legends", isBot: false },
  { name: "Maxi3049", status: "idle", custom: "Zaraz wracam", isBot: false },
  { name: "Nemeczek", status: "online", custom: "Słucha muzyki", isBot: false },
  { name: "Unity Bot", status: "online", custom: "System Voxen Engine", isBot: true },
  { name: "Kapi", status: "dnd", custom: "Nie przeszkadzać — kodowanie", isBot: false },
  { name: "Chaos", status: "offline", custom: "Ostatnio widziany wczoraj", isBot: false },
  { name: "Ekipa Voxen", status: "online", custom: "3 członków • czat grupowy", isGroup: true, members: ["W", "N"] }
];

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function getInitials(name) {
  const clean = String(name || "V").trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

// ---------------------------------------------------------------------------
// Static Chrome Hydration & Window Controls
// ---------------------------------------------------------------------------
function hydrateStaticIcons() {
  $("#nav-back").innerHTML = svg("arrowLeft", 14);
  $("#nav-forward").innerHTML = svg("arrowRight", 14);
  $("#win-min").innerHTML = svg("winMin", 14);
  $("#win-max").innerHTML = svg("winMax", 13);
  $("#win-close").innerHTML = svg("winClose" in window.VoxenIcons.ICONS ? "winClose" : "x", 14);

  $("#add-server-btn").innerHTML = svg("plus", 20);
  $("#bookmark-panel").innerHTML = svg("bookmark", 16);
  $("#channel-search-icon").innerHTML = svg("search", 14);
  $("#channel-sort-btn").innerHTML = svg("sort", 15);
  $("#channel-fav-filter-btn").innerHTML = svg("star", 15);

  $("#dock-mic-btn").innerHTML = svg("mic", 16);
  $("#dock-deafen-btn").innerHTML = svg("headphones", 16);
  $("#settings-button").innerHTML = svg("settings", 16);

  $("#history-search-icon").innerHTML = svg("search", 14);
  $("#friends-search-icon").innerHTML = svg("search", 14);
  $("#pinned-button").innerHTML = svg("pin", 16);
  $("#bookmarks-header-button").innerHTML = svg("bookmark", 16);
  $("#analytics-button").innerHTML = svg("barChart", 16);
  $("#roles-button").innerHTML = svg("palette", 16);
  $("#activity-button").innerHTML = svg("activity", 16);
  $("#members-button").innerHTML = svg("userPlus", 16);
  $("#toggle-members-drawer").innerHTML = svg("users", 16);

  $("#attach-button").innerHTML = svg("plus", 18);
  $("#emoji-button").innerHTML = svg("smile", 18);
  $("#send-button").innerHTML = svg("send", 17);
  $("#thread-close-btn").innerHTML = svg("x", 16);
  $("#thread-reply-send").innerHTML = svg("send", 16);
  $("#modal-close").innerHTML = svg("x", 18);
}

function initWindowControls() {
  if (!api.windowControls) return;
  $("#win-min").addEventListener("click", () => api.windowControls.minimize());
  $("#win-max").addEventListener("click", async () => {
    const isMax = await api.windowControls.maximize();
    $("#win-max").innerHTML = svg(isMax ? "winRestore" : "winMax", 13);
  });
  $("#win-close").addEventListener("click", () => api.windowControls.close());
  api.windowControls.onMaximizeChange(isMax => {
    $("#win-max").innerHTML = svg(isMax ? "winRestore" : "winMax", 13);
  });
}

function updateTitlebarBreadcrumb(parts) {
  const el = $("#titlebar-breadcrumb");
  el.innerHTML = parts.map((p, idx) => {
    const isLast = idx === parts.length - 1;
    return `<span class="sep">${idx === 0 ? "•" : "›"}</span><span class="${isLast ? "current" : ""}">${escapeHtml(p)}</span>`;
  }).join("");
}

function pushNavState(entry) {
  const current = state.navHistory[state.navIndex];
  if (current && JSON.stringify(current) === JSON.stringify(entry)) return;
  state.navHistory = state.navHistory.slice(0, state.navIndex + 1);
  state.navHistory.push(entry);
  state.navIndex = state.navHistory.length - 1;
  updateNavButtons();
}

function updateNavButtons() {
  $("#nav-back").disabled = state.navIndex <= 0;
  $("#nav-forward").disabled = state.navIndex >= state.navHistory.length - 1;
}

$("#nav-back").addEventListener("click", () => {
  if (state.navIndex > 0) {
    state.navIndex -= 1;
    restoreNavEntry(state.navHistory[state.navIndex]);
    updateNavButtons();
  }
});
$("#nav-forward").addEventListener("click", () => {
  if (state.navIndex < state.navHistory.length - 1) {
    state.navIndex += 1;
    restoreNavEntry(state.navHistory[state.navIndex]);
    updateNavButtons();
  }
});

async function restoreNavEntry(entry) {
  if (!entry) return;
  if (entry.type === "friends") {
    openFriendsDashboard(false);
  } else if (entry.type === "dm") {
    await selectConversation(entry.name, false);
  } else if (entry.type === "channel") {
    const server = state.servers.find(s => s.id === entry.serverId);
    if (server) {
      await selectServer(server, false);
      const channels = await api.app.channels(server.id);
      const ch = channels.find(c => c.id === entry.channelId) || channels[0];
      if (ch) await selectChannel(server, ch, false);
    }
  }
}

// ---------------------------------------------------------------------------
// Modal Helpers
// ---------------------------------------------------------------------------
function showModal(title, html, iconName = null) {
  $("#modal-title").innerHTML = `${iconName ? svg(iconName, 18) : ""}<span>${escapeHtml(title)}</span>`;
  $("#modal-content").innerHTML = html;
  $("#modal-backdrop").hidden = false;
}
function hideModal() {
  $("#modal-backdrop").hidden = true;
}
$("#modal-close").addEventListener("click", hideModal);
$("#modal-backdrop").addEventListener("click", event => {
  if (event.target === $("#modal-backdrop")) hideModal();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !$("#modal-backdrop").hidden) hideModal();
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && state.user) {
    event.preventDefault();
    openQuickSwitcher();
  }
});

// ---------------------------------------------------------------------------
// Auth Flow (Login / Register)
// ---------------------------------------------------------------------------
function switchLoginTab(register) {
  $("#login-tab").classList.toggle("active", !register);
  $("#register-tab").classList.toggle("active", register);
  $("#login-form").hidden = register;
  $("#register-form").hidden = !register;
}
$("#login-tab").addEventListener("click", () => switchLoginTab(false));
$("#register-tab").addEventListener("click", () => switchLoginTab(true));

$("#login-form").addEventListener("submit", async event => {
  event.preventDefault();
  const email = $("#login-email").value.trim();
  const password = $("#login-password").value;
  const result = await api.auth.login(email, password);
  if (!result.ok) {
    $("#login-error").textContent = result.error;
    return;
  }
  state.token = result.token;
  openApp(result.user);
});

$("#register-form").addEventListener("submit", async event => {
  event.preventDefault();
  const username = $("#register-username").value.trim();
  const email = $("#register-email").value.trim();
  const password = $("#register-password").value;
  const confirm = $("#register-confirm").value;
  if (password !== confirm) {
    $("#register-error").textContent = "Hasła nie są identyczne!";
    return;
  }
  const result = await api.auth.register(username, email, password);
  if (!result.ok) {
    $("#register-error").textContent = result.error;
    return;
  }
  state.token = result.token;
  openApp(result.user);
});

async function openApp(user) {
  state.user = user;
  $("#login-view").hidden = true;
  $("#app-view").hidden = false;
  $("#titlebar-nav").hidden = false;
  $("#bottom-username").textContent = user.username;
  $("#bottom-avatar").textContent = getInitials(user.username);
  updateUserDockStatus(user.status || "online", user.custom_status);

  state.servers = await api.app.servers();
  state.bookmarks = await api.app.bookmarks(user.username);
  renderServers();
  await selectConversation("Unity Bot");
  api.network.authenticate(user.email);
  startRgbIfNeeded();
}

async function restoreSession() {
  const restored = await api.auth.restore();
  if (restored.ok) openApp(restored.user);
}

function updateUserDockStatus(status, customStatus) {
  const ring = $("#bottom-status-ring");
  ring.className = `status-ring ${status || "online"}`;
  const labels = { online: "Dostępny", idle: "Zaraz wracam", dnd: "Nie przeszkadzać", offline: "Niewidoczny" };
  $("#bottom-status").textContent = customStatus || labels[status] || status || "Dostępny";
}

// ---------------------------------------------------------------------------
// Server Rail (Safe Icon Rendering + Server Folder + Tooltips)
// ---------------------------------------------------------------------------
function isBrokenOrPathIcon(iconVal) {
  if (!iconVal) return true;
  const str = String(iconVal).trim();
  return str.includes("assets") || str.includes("/") || str.includes("\\") || /\.(png|ico|jpg|jpeg|svg|webp)$/i.test(str);
}

function createServerButton(server) {
  const wrap = document.createElement("div");
  wrap.className = `rail-item-wrap ${state.currentServer?.id === server.id ? "active" : ""}`;

  const pill = document.createElement("span");
  pill.className = "rail-pill";

  const btn = document.createElement("button");
  btn.className = "server-icon";
  btn.setAttribute("data-tooltip", server.name);

  if (!isBrokenOrPathIcon(server.icon)) {
    btn.textContent = server.icon;
  } else {
    // Clean monogram fallback — prevents raw "assets," text leak
    btn.textContent = getInitials(server.name);
  }

  btn.addEventListener("click", () => selectServer(server));
  wrap.append(pill, btn);
  return wrap;
}

function renderServers() {
  const list = $("#server-list");
  list.innerHTML = "";
  $("#home-rail-wrap").classList.toggle("active", !state.currentServer);

  const primary = state.servers.slice(0, 2);
  const grouped = state.servers.slice(2);

  for (const server of primary) {
    list.appendChild(createServerButton(server));
  }

  if (grouped.length > 0) {
    const folder = document.createElement("div");
    folder.className = `server-folder ${state.folderCollapsed ? "collapsed" : ""}`;

    const toggle = document.createElement("button");
    toggle.className = "server-folder-toggle";
    toggle.setAttribute("data-tooltip", "Moje serwery do gier");
    toggle.innerHTML = svg("folder", 20);
    toggle.addEventListener("click", () => {
      state.folderCollapsed = !state.folderCollapsed;
      renderServers();
    });

    const items = document.createElement("div");
    items.className = "server-folder-items";
    for (const s of grouped) {
      items.appendChild(createServerButton(s));
    }

    folder.append(toggle, items);
    list.appendChild(folder);
  }
}

$("#home-server").addEventListener("click", () => selectConversation("Unity Bot"));

$("#add-server-btn").addEventListener("click", () => {
  showModal("Dodaj lub utwórz serwer", `
    <p style="color:var(--text-secondary);margin-top:0;">Utwórz nową przestrzeń dla swojej społeczności lub dołącz za pomocą zaproszenia.</p>
    <div style="display:flex;flex-direction:column;gap:10px;">
      <label style="font-size:12px;color:var(--text-secondary);font-weight:600;">Nazwa nowego serwera
        <input id="new-server-name" class="vx-input" style="width:100%;margin-top:6px;" placeholder="np. Centrum Graczy">
      </label>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px;">
        <button class="btn btn-secondary" id="cancel-new-server" type="button">Anuluj</button>
        <button class="btn btn-primary" id="confirm-new-server" type="button">Utwórz serwer</button>
      </div>
    </div>
  `, "plus");
  $("#cancel-new-server").onclick = hideModal;
  $("#confirm-new-server").onclick = () => {
    const name = $("#new-server-name").value.trim();
    if (!name) return;
    const fakeServer = { id: Date.now(), name, icon: getInitials(name) };
    state.servers.push(fakeServer);
    renderServers();
    hideModal();
  };
});

// ---------------------------------------------------------------------------
// Server & Channel Navigation
// ---------------------------------------------------------------------------
async function selectServer(server, pushNav = true) {
  state.currentServer = server;
  state.currentChannel = null;
  state.viewMode = "chat";
  renderServers();

  $("#server-name").textContent = server.name;
  $("#dm-tools").hidden = true;
  $("#dm-list").hidden = true;
  $("#channel-tools").hidden = false;
  $("#channel-list").hidden = false;
  $("#friends-view").hidden = true;
  $("#message-scroll").hidden = false;
  $("#composer").hidden = false;

  updateServerActionButtons(true);
  await Promise.all([
    renderChannels(server.id),
    refreshMembersSidebar(server.id)
  ]);
  updateHeaderVisibility("server");

  const channels = await api.app.channels(server.id);
  if (channels.length) await selectChannel(server, channels[0], pushNav);
  startRgbIfNeeded();
}

function updateServerActionButtons(inServer) {
  updateHeaderVisibility(inServer ? "server" : "dm");
}

function updateHeaderVisibility(contextType) {
  const isServer = contextType === "server" && Boolean(state.currentServer);
  const isOwner = isServer && isCurrentServerOwner(state.currentServer, state.user);

  document.querySelectorAll('[data-visibility="server-owner"]').forEach(el => {
    el.hidden = !isOwner;
    el.disabled = !isOwner;
  });
  document.querySelectorAll('[data-visibility="server-member"]').forEach(el => {
    el.hidden = !isServer;
    el.disabled = !isServer;
  });

  if (!isServer) {
    $("#member-sidebar").hidden = true;
  } else {
    $("#member-sidebar").hidden = !state.membersDrawerOpen;
    $("#toggle-members-drawer").classList.toggle("active", state.membersDrawerOpen);
  }
}

function sortChannelsList(channels) {
  const copy = [...channels];
  if (state.channelSort === "name") {
    copy.sort((a, b) => a.name.localeCompare(b.name, "pl"));
  } else if (state.channelSort === "name_desc") {
    copy.sort((a, b) => b.name.localeCompare(a.name, "pl"));
  } else if (state.channelSort === "topic") {
    copy.sort((a, b) => (a.topic || "").localeCompare(b.topic || "", "pl"));
  }
  return copy;
}

function filterChannelItem(channel) {
  if (state.channelSearch) {
    const q = state.channelSearch.toLowerCase();
    if (!channel.name.toLowerCase().includes(q) && !(channel.topic || "").toLowerCase().includes(q)) {
      return false;
    }
  }
  if (state.channelFavOnly) {
    return state.bookmarks.some(b => b.channel_id === channel.id);
  }
  return true;
}

async function renderChannels(serverId) {
  state.bookmarks = await api.app.bookmarks(state.user.username);
  const grouped = await api.app.groupedChannels(serverId);
  const list = $("#channel-list");
  list.innerHTML = "";

  for (const [key, value] of Object.entries(grouped)) {
    if (key !== "uncategorized") {
      const visibleChannels = sortChannelsList(value.channels).filter(filterChannelItem);
      const catBtn = document.createElement("button");
      catBtn.className = "category-row";
      catBtn.innerHTML = `${svg(value.category.collapsed ? "chevronRight" : "chevronDown", 13)}<span>${escapeHtml(value.category.name)}</span>`;
      catBtn.addEventListener("click", async () => {
        await api.app.setCategoryCollapsed(value.category.id, !value.category.collapsed);
        await renderChannels(serverId);
      });
      list.appendChild(catBtn);
      if (!value.category.collapsed) {
        for (const ch of visibleChannels) list.appendChild(createChannelRow(ch, serverId));
      }
    }
  }
  const uncat = sortChannelsList(grouped.uncategorized || []).filter(filterChannelItem);
  for (const ch of uncat) list.appendChild(createChannelRow(ch, serverId));
}

function createChannelRow(channel, serverId) {
  const row = document.createElement("div");
  const isActive = state.currentChannel?.id === channel.id;
  row.className = `channel-row ${isActive ? "active" : ""}`;

  const btn = document.createElement("button");
  btn.className = "channel-row-btn";
  const iconName = channel.channel_type === "voice" ? "volume" : "hash";
  btn.innerHTML = `${svg(iconName, 16)}<span>${escapeHtml(channel.name)}</span>`;
  btn.addEventListener("click", () => selectChannel(state.currentServer, channel));

  const isStarred = state.bookmarks.some(item => item.channel_id === channel.id);
  const star = document.createElement("button");
  star.className = `channel-star ${isStarred ? "starred" : ""}`;
  star.innerHTML = svg(isStarred ? "starFilled" : "star", 14);
  star.setAttribute("data-tooltip", isStarred ? "Usuń z zakładek" : "Dodaj do zakładek");
  star.addEventListener("click", async event => {
    event.stopPropagation();
    await api.app.bookmarkToggle(channel.id, state.user.username);
    await renderChannels(serverId);
  });

  row.append(btn, star);
  return row;
}

$("#channel-search").addEventListener("input", e => {
  state.channelSearch = e.target.value.trim();
  if (state.currentServer) renderChannels(state.currentServer.id);
});

$("#channel-sort-btn").addEventListener("click", e => {
  Overlays.showDropdownMenu(e.currentTarget, [
    { value: "position", label: "Pozycja domyślna" },
    { value: "name", label: "Nazwa A–Z" },
    { value: "name_desc", label: "Nazwa Z–A" },
    { value: "topic", label: "Temat kanału" }
  ], state.channelSort, val => {
    state.channelSort = val;
    if (state.currentServer) renderChannels(state.currentServer.id);
  });
});

$("#channel-fav-filter-btn").addEventListener("click", () => {
  state.channelFavOnly = !state.channelFavOnly;
  $("#channel-fav-filter-btn").classList.toggle("active", state.channelFavOnly);
  if (state.currentServer) renderChannels(state.currentServer.id);
});

async function selectChannel(server, channel, pushNav = true) {
  state.currentChannel = channel;
  state.currentConversation = `${server.name}#${channel.name}`;
  state.viewMode = "chat";
  $("#friends-view").hidden = true;
  $("#message-scroll").hidden = false;
  $("#composer").hidden = false;

  const isVoice = channel.channel_type === "voice";
  $("#chat-title-icon").innerHTML = svg(isVoice ? "volume" : "hash", 18);
  $("#chat-title").textContent = channel.name;
  $("#chat-topic").textContent = channel.topic || "";
  $("#chat-topic").hidden = !channel.topic;

  updateTitlebarBreadcrumb([server.name, `# ${channel.name}`]);
  if (pushNav) pushNavState({ type: "channel", serverId: server.id, channelId: channel.id });

  await renderChannels(server.id);

  if (isVoice) {
    await api.app.voiceJoin(channel.id, state.user.username, state.micMuted, state.deafened);
    const participants = await api.app.voiceParticipants(channel.id);
    renderVoiceDock(channel, participants.length);
    state.messages = [];
    renderMessages();
  } else {
    $("#voice-status").hidden = true;
    await api.app.markRead(state.currentConversation, state.user.username);
    await loadHistory();
  }
}

function renderVoiceDock(channel, count) {
  const dock = $("#voice-status");
  dock.hidden = false;
  dock.innerHTML = `
    <div class="voice-status-meta">
      <div class="voice-status-title">${svg("volume", 14)} Połączono z głosem</div>
      <div class="voice-status-sub">${escapeHtml(channel.name)} • ${count} uczestników</div>
    </div>
    <button class="voice-leave-btn" id="voice-leave-btn" data-tooltip="Rozłącz">${svg("phoneOff", 15)}</button>
  `;
  $("#voice-leave-btn").onclick = async () => {
    await api.app.voiceLeave(channel.id, state.user.username);
    dock.hidden = true;
  };
}

// ---------------------------------------------------------------------------
// DM Mode & Friends Dashboard
// ---------------------------------------------------------------------------
async function selectConversation(name, pushNav = true) {
  state.currentServer = null;
  state.currentChannel = null;
  state.currentConversation = name;
  state.viewMode = "chat";

  renderServers();
  $("#server-name").textContent = "Znajomi";
  $("#dm-tools").hidden = false;
  $("#dm-list").hidden = false;
  $("#channel-tools").hidden = true;
  $("#channel-list").hidden = true;
  $("#friends-view").hidden = true;
  $("#message-scroll").hidden = false;
  $("#composer").hidden = false;
  updateServerActionButtons(false);

  const contact = DM_CONTACTS.find(c => c.name === name);
  $("#chat-title-icon").innerHTML = svg(contact?.isBot ? "bot" : contact?.isGroup ? "users" : "at", 18);
  $("#chat-title").textContent = name;
  $("#chat-topic").textContent = contact?.custom || "";
  $("#chat-topic").hidden = !contact?.custom;

  updateTitlebarBreadcrumb(["Znajomi", name]);
  if (pushNav) pushNavState({ type: "dm", name });

  renderDMList();
  await loadHistory();
  startRgbIfNeeded();
}

function openFriendsDashboard(pushNav = true) {
  state.currentServer = null;
  state.currentChannel = null;
  state.viewMode = "friends";

  renderServers();
  $("#server-name").textContent = "Znajomi";
  $("#dm-tools").hidden = false;
  $("#dm-list").hidden = false;
  $("#channel-tools").hidden = true;
  $("#channel-list").hidden = true;
  $("#friends-view").hidden = false;
  $("#message-scroll").hidden = true;
  $("#composer").hidden = true;
  updateServerActionButtons(false);

  $("#chat-title-icon").innerHTML = svg("users", 18);
  $("#chat-title").textContent = "Znajomi";
  $("#chat-topic").hidden = true;

  updateTitlebarBreadcrumb(["Znajomi", "Panel znajomych"]);
  if (pushNav) pushNavState({ type: "friends" });

  renderDMList();
  renderFriendsList();
}

function renderDMList() {
  const list = $("#dm-list");
  list.innerHTML = "";

  const friendsNav = document.createElement("button");
  friendsNav.className = `dm-nav-item ${state.viewMode === "friends" ? "active" : ""}`;
  friendsNav.innerHTML = `${svg("users", 17)}<span>Znajomi</span>`;
  friendsNav.addEventListener("click", () => openFriendsDashboard());
  list.appendChild(friendsNav);

  const label = document.createElement("div");
  label.className = "dm-section-label";
  label.innerHTML = `<span>Prywatne wiadomości</span>`;
  list.appendChild(label);

  for (const contact of DM_CONTACTS) {
    const row = document.createElement("div");
    const isActive = state.viewMode === "chat" && contact.name === state.currentConversation;
    row.className = `dm-row ${isActive ? "active" : ""}`;

    const avatarHtml = contact.isGroup
      ? `<div class="avatar-stack">
           <span class="mini" style="background:#e11d48;">${contact.members[0]}</span>
           <span class="mini" style="background:#f97316;">${contact.members[1]}</span>
         </div>`
      : `<div class="avatar-wrap">
           <div class="avatar-circle">${contact.isBot ? svg("bot", 16) : escapeHtml(getInitials(contact.name))}</div>
           <span class="status-ring ${contact.status}"></span>
         </div>`;

    row.innerHTML = `
      ${avatarHtml}
      <div class="dm-row-info">
        <div class="dm-row-name">
          <span>${escapeHtml(contact.name)}</span>
          ${contact.isBot ? `<span class="bot-badge">BOT</span>` : ""}
        </div>
        <div class="dm-row-sub">${escapeHtml(contact.custom)}</div>
      </div>
    `;
    row.addEventListener("click", () => selectConversation(contact.name));
    list.appendChild(row);
  }
}

function renderFriendsList() {
  const container = $("#friends-list");
  const q = state.friendsQuery.toLowerCase();
  const filtered = DM_CONTACTS.filter(c => {
    if (c.isGroup) return false;
    if (state.friendsFilter === "online" && c.status === "offline") return false;
    if (state.friendsFilter === "pending") return false;
    if (q && !c.name.toLowerCase().includes(q)) return false;
    return true;
  });

  if (!filtered.length) {
    container.innerHTML = `<p style="color:var(--text-muted);padding:24px;text-align:center;">Brak znajomych w tej kategorii.</p>`;
    return;
  }

  container.innerHTML = filtered.map(c => `
    <div class="friend-row">
      <div class="friend-row-left">
        <div class="avatar-wrap">
          <div class="avatar-circle">${c.isBot ? svg("bot", 16) : escapeHtml(getInitials(c.name))}</div>
          <span class="status-ring ${c.status}"></span>
        </div>
        <div>
          <div style="font-weight:700;font-size:14px;display:flex;align-items:center;gap:6px;">
            ${escapeHtml(c.name)}
            ${c.isBot ? `<span class="bot-badge">BOT</span>` : ""}
          </div>
          <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(c.custom)}</div>
        </div>
      </div>
      <div class="friend-actions">
        <button class="circle-action-btn" data-friend-msg="${escapeHtml(c.name)}" data-tooltip="Wiadomość">${svg("messageSquare", 16)}</button>
        <button class="circle-action-btn" data-tooltip="Rozmowa głosowa">${svg("phone", 16)}</button>
        <button class="circle-action-btn" data-tooltip="Więcej">${svg("more", 16)}</button>
      </div>
    </div>
  `).join("");

  container.querySelectorAll("[data-friend-msg]").forEach(btn => {
    btn.addEventListener("click", () => selectConversation(btn.dataset.friendMsg));
  });
}

document.querySelectorAll("[data-friend-filter]").forEach(btn => {
  btn.addEventListener("click", () => {
    state.friendsFilter = btn.dataset.friendFilter;
    document.querySelectorAll("[data-friend-filter]").forEach(b => b.classList.toggle("active", b === btn));
    renderFriendsList();
  });
});
$("#friends-search").addEventListener("input", e => {
  state.friendsQuery = e.target.value;
  renderFriendsList();
});
$("#add-friend-btn").addEventListener("click", () => {
  showModal("Dodaj znajomego", `
    <p style="color:var(--text-secondary);margin-top:0;">Wpisz nazwę użytkownika Voxen, aby wysłać zaproszenie.</p>
    <div style="display:flex;gap:8px;">
      <input id="add-friend-input" class="vx-input" style="flex:1;" placeholder="np. Wincekk">
      <button id="send-friend-req" class="btn btn-primary" type="button">Wyślij zaproszenie</button>
    </div>
  `, "userPlus");
  $("#send-friend-req").onclick = hideModal;
});

// Quick Switcher (Ctrl+K)
function openQuickSwitcher() {
  const targets = [
    ...DM_CONTACTS.map(c => ({ label: c.name, sub: "Prywatna wiadomość", type: "dm", name: c.name })),
    ...state.servers.map(s => ({ label: s.name, sub: "Serwer", type: "server", server: s }))
  ];
  showModal("Szybkie przełączanie", `
    <div class="search-field" style="width:100%;height:38px;margin-bottom:12px;">
      ${svg("search", 15)}
      <input id="qs-input" placeholder="Wpisz nazwę kanału, serwera lub znajomego..." autofocus>
    </div>
    <div id="qs-results" style="display:flex;flex-direction:column;gap:4px;max-height:280px;overflow-y:auto;"></div>
  `, "search");

  const renderQs = q => {
    const filtered = targets.filter(t => t.label.toLowerCase().includes(q.toLowerCase()));
    const box = $("#qs-results");
    box.innerHTML = filtered.map((t, i) => `
      <button class="vx-menu-item" data-qs-idx="${i}" type="button">
        <span><strong>${escapeHtml(t.label)}</strong></span>
        <span style="font-size:11px;color:var(--text-muted);">${escapeHtml(t.sub)}</span>
      </button>
    `).join("");
    box.querySelectorAll("[data-qs-idx]").forEach(btn => {
      btn.addEventListener("click", () => {
        const item = filtered[Number(btn.dataset.qsIdx)];
        hideModal();
        if (item.type === "dm") selectConversation(item.name);
        else if (item.type === "server") selectServer(item.server);
      });
    });
  };
  renderQs("");
  $("#qs-input").addEventListener("input", e => renderQs(e.target.value));
}
$("#quick-switcher-btn").addEventListener("click", openQuickSwitcher);

// ---------------------------------------------------------------------------
// Message Feed (Welcome Header, Grouping, Reply Spine, Hover Toolbar)
// ---------------------------------------------------------------------------
async function loadHistory() {
  const history = await api.app.history(state.currentConversation, state.user.username, 200);
  state.messages = history;
  renderMessages();
}

$("#history-search").addEventListener("input", async e => {
  const q = e.target.value.trim();
  if (!q) {
    await loadHistory();
    return;
  }
  const results = await api.app.searchHistory(state.currentConversation, state.user.username, q, "", "");
  state.messages = results;
  renderMessages();
});

function renderMessages() {
  const scroll = $("#message-scroll");
  const welcome = $("#chat-welcome");
  const pool = $("#message-pool");

  const isChannel = Boolean(state.currentChannel);
  const dmContact = !isChannel ? DM_CONTACTS.find(c => c.name === state.currentConversation) : null;
  const isGroup = Boolean(dmContact?.isGroup);
  const title = isChannel ? `# ${state.currentChannel.name}` : state.currentConversation;
  const subtitle = isChannel
    ? `To jest początek kanału ${escapeHtml(title)}.${state.currentChannel.topic ? ` ${escapeHtml(state.currentChannel.topic)}` : ""}`
    : isGroup
      ? `To początek czatu grupowego <strong>${escapeHtml(state.currentConversation)}</strong>.`
      : `To początek Twojej bezpośredniej rozmowy z użytkownikiem ${escapeHtml(state.currentConversation)}.`;

  welcome.innerHTML = `
    <div class="chat-welcome-icon">${svg(isChannel ? "hash" : isGroup ? "users" : "messageSquare", 24)}</div>
    <div class="chat-welcome-text">
      <h2>${isChannel ? `Witamy na kanale ${escapeHtml(title)}` : escapeHtml(title)}</h2>
      <p>${subtitle}</p>
    </div>
  `;

  pool.innerHTML = "";
  let lastDate = null;
  let lastSender = null;

  const visible = state.messages.slice(-200);
  for (const msg of visible) {
    const dateLabel = (msg.created_at || "").slice(0, 10) || "Dzisiaj";
    if (dateLabel !== lastDate) {
      const div = document.createElement("div");
      div.className = "date-divider";
      div.textContent = dateLabel;
      pool.appendChild(div);
      lastDate = dateLabel;
      lastSender = null;
    }

    const isGrouped = lastSender === msg.sender && !msg.reply_context;
    pool.appendChild(createMessageRow(msg, isGrouped));
    lastSender = msg.sender;
  }

  scroll.scrollTop = scroll.scrollHeight;
}

function createMessageRow(message, isGrouped) {
  const row = document.createElement("div");
  row.className = `message-row ${isGrouped ? "grouped" : ""} ${message.is_pinned ? "pinned" : ""}`;
  row.dataset.messageId = message.id;

  const isBot = Boolean(message.is_bot || message.sender === "Unity Bot");
  const reactions = Array.isArray(message.reactions) ? message.reactions : [];
  const senderRgb = getSenderRgbConfig(message.sender);
  const replyRgb = message.reply_context ? getSenderRgbConfig(message.reply_context.sender) : null;

  row.innerHTML = `
    <div class="message-gutter">
      ${isGrouped
        ? `<span class="gutter-time">${escapeHtml(message.timestamp || "")}</span>`
        : `<button class="message-avatar-btn" type="button">${isBot ? svg("bot", 18) : escapeHtml(getInitials(message.sender))}</button>`
      }
    </div>
    <div class="message-body">
      ${message.reply_context ? `
        <div class="reply-quote-bar">
          <span class="reply-mini-avatar">${escapeHtml(getInitials(message.reply_context.sender))}</span>
          <span class="reply-author ${replyRgb ? "role-rgb" : ""}" style="${replyRgb ? `--rgb-duration:${replyRgb.duration}s;` : ""}">${escapeHtml(message.reply_context.sender)}</span>
          <span class="reply-snippet">${escapeHtml(message.reply_context.content)}</span>
        </div>
      ` : ""}
      ${!isGrouped ? `
        <div class="message-meta">
          <span class="message-sender ${senderRgb ? "role-rgb" : ""}" data-sender-name="${escapeHtml(message.sender)}" style="${senderRgb ? `--rgb-duration:${senderRgb.duration}s;` : `color:${escapeHtml(message.nickname_color || "#f4f4f6")};`}">${escapeHtml(message.sender)}</span>
          ${isBot ? `<span class="bot-badge">BOT</span>` : ""}
          <span class="message-time">${escapeHtml(message.timestamp || "")}</span>
          ${message.is_pinned ? `<span class="pin-tag">${svg("pin", 11)} Przypięta</span>` : ""}
        </div>
      ` : ""}
      <div class="message-content">${escapeHtml(message.content)}</div>
      ${renderAttachmentHtml(message.attachments)}
      ${reactions.length ? `
        <div class="reaction-bar">
          ${reactions.map(r => `
            <button class="reaction-chip ${r.reacted ? "active" : ""}" data-reaction-chip="${escapeHtml(r.emoji)}" type="button">
              <span>${r.emoji}</span>
              <span class="reaction-count">${r.count}</span>
            </button>
          `).join("")}
        </div>
      ` : ""}
    </div>
    <div class="message-hover-toolbar">
      ${["👍", "❤️", "😂"].map(em => `<button class="hover-tool-btn" data-action="reaction" data-emoji="${em}" data-tooltip="Reaguj ${em}" type="button">${em}</button>`).join("")}
      <span class="hover-tool-divider"></span>
      <button class="hover-tool-btn" data-action="reply" data-tooltip="Odpowiedz" type="button">${svg("reply", 15)}</button>
      <button class="hover-tool-btn" data-action="thread" data-tooltip="Otwórz wątek" type="button">${svg("thread", 15)}</button>
      <button class="hover-tool-btn" data-action="pin" data-tooltip="${message.is_pinned ? "Odepnij" : "Przypnij"}" type="button">${svg("pin", 15)}</button>
      <button class="hover-tool-btn" data-action="more" data-tooltip="Więcej" type="button">${svg("more", 15)}</button>
    </div>
  `;

  row.querySelector('[data-action="reply"]').addEventListener("click", () => startReply(message));
  row.querySelector('[data-action="pin"]').addEventListener("click", () => togglePin(message));
  row.querySelector('[data-action="thread"]').addEventListener("click", () => showThread(message));
  row.querySelector('[data-action="more"]').addEventListener("click", e => {
    Overlays.showDropdownMenu(e.currentTarget, [
      { value: "copy", label: "Kopiuj treść wiadomości" },
      { value: "delete", label: "Usuń wiadomość" }
    ], null, async val => {
      if (val === "copy") navigator.clipboard?.writeText(message.content || "");
      if (val === "delete") {
        await api.app.deleteMessage(message.id);
        await loadHistory();
      }
    });
  });
  row.querySelectorAll('[data-action="reaction"], [data-reaction-chip]').forEach(btn => {
    btn.addEventListener("click", () => toggleReaction(message.id, btn.dataset.emoji || btn.dataset.reactionChip));
  });

  // Lightbox for media attachments
  row.querySelectorAll("[data-lightbox-src]").forEach(card => {
    card.addEventListener("click", e => {
      if (e.target.closest("[data-open-file]")) return;
      Overlays.showLightbox(card.dataset.lightboxSrc, card.dataset.lightboxName, card.dataset.openPath, fp => api.app.openAttachment(fp));
    });
  });
  row.querySelectorAll("[data-open-file]").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      api.app.openAttachment(btn.dataset.openFile);
    });
  });

  const avatarBtn = row.querySelector(".message-avatar-btn");
  const senderEl = row.querySelector(".message-sender");
  const openSenderProfile = el => {
    Overlays.showProfilePopover(el, {
      username: message.sender,
      user_id: message.sender === state.user.username ? state.user.id : 100,
      status: "online",
      color: message.nickname_color
    }, {
      isSelf: message.sender === state.user.username,
      onAction: act => {
        if (act === "dm") selectConversation(message.sender);
        if (act === "status") openStatusModal();
      }
    });
  };
  if (avatarBtn) avatarBtn.addEventListener("click", () => openSenderProfile(avatarBtn));
  if (senderEl) senderEl.addEventListener("click", () => openSenderProfile(senderEl));

  return row;
}

function renderAttachmentHtml(attachments = []) {
  if (!attachments || !attachments.length) return "";
  return `<div class="attachments-grid">${attachments.map(item => {
    const resolved = item.file_path?.replace(/\\/g, "/") || "";
    const src = `../../${resolved}`;
    if (item.file_type === "image") {
      return `
        <div class="media-card" data-lightbox-src="${escapeHtml(src)}" data-lightbox-name="${escapeHtml(item.original_name)}" data-open-path="${escapeHtml(item.file_path)}">
          <img src="${escapeHtml(src)}" alt="${escapeHtml(item.original_name)}">
          <div class="media-overlay">
            <button class="media-overlay-btn" data-open-file="${escapeHtml(item.file_path)}" data-tooltip="Otwórz plik" type="button">${svg("download", 14)}</button>
          </div>
        </div>
      `;
    }
    const kb = Math.max(1, Math.round((item.file_size || 1024) / 1024));
    return `
      <div class="file-card">
        <div class="file-card-icon">${svg("file", 18)}</div>
        <div class="file-card-meta">
          <div class="file-card-name">${escapeHtml(item.original_name)}</div>
          <div class="file-card-size">${kb} KB</div>
        </div>
        <button class="icon-square-btn" data-open-file="${escapeHtml(item.file_path)}" data-tooltip="Otwórz" type="button">${svg("download", 15)}</button>
      </div>
    `;
  }).join("")}</div>`;
}

// ---------------------------------------------------------------------------
// Reply, Pin, Reactions, Thread Side Panel
// ---------------------------------------------------------------------------
let replyToMessageId = null;
function startReply(message) {
  replyToMessageId = message.id;
  const ctx = $("#reply-context");
  ctx.hidden = false;
  ctx.innerHTML = `
    <div class="reply-context-info">
      ${svg("reply", 14)}
      <span>Odpowiedź dla <strong>${escapeHtml(message.sender)}</strong>: ${escapeHtml(message.content)}</span>
    </div>
    <button class="reply-cancel-btn" id="cancel-reply" type="button">${svg("x", 14)}</button>
  `;
  $("#cancel-reply").addEventListener("click", cancelReply);
  $("#message-input").focus();
}
function cancelReply() {
  replyToMessageId = null;
  $("#reply-context").hidden = true;
  $("#reply-context").innerHTML = "";
}

async function togglePin(message) {
  if (message.is_pinned) await api.app.unpinMessage(message.id);
  else await api.app.pinMessage(message.id, state.currentConversation, state.user.username);
  await loadHistory();
}

async function toggleReaction(messageId, emoji) {
  await api.app.reaction(messageId, state.user.username, emoji);
  await loadHistory();
}

async function showThread(rootMessage) {
  const rootId = typeof rootMessage === "object" ? rootMessage.id : rootMessage;
  state.activeThreadId = rootId;
  const drawer = $("#thread-drawer");
  drawer.hidden = false;
  const replies = await api.app.thread(rootId);
  const body = $("#thread-drawer-body");
  body.innerHTML = replies.length
    ? replies.map(r => `
        <div class="stat-card" style="padding:10px 12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13px;">${escapeHtml(r.sender)}</strong>
            <span class="tabular" style="font-size:10px;color:var(--text-muted);">${escapeHtml(r.timestamp || "")}</span>
          </div>
          <div style="font-size:13px;color:var(--text-secondary);">${escapeHtml(r.content)}</div>
        </div>
      `).join("")
    : `<p style="color:var(--text-muted);text-align:center;margin-top:24px;">Brak odpowiedzi w tym wątku. Napisz pierwszą!</p>`;
}

$("#thread-close-btn").addEventListener("click", () => {
  $("#thread-drawer").hidden = true;
  state.activeThreadId = null;
});
$("#thread-reply-send").addEventListener("click", sendThreadReply);
$("#thread-reply-input").addEventListener("keydown", e => {
  if (e.key === "Enter") {
    e.preventDefault();
    sendThreadReply();
  }
});

async function sendThreadReply() {
  const input = $("#thread-reply-input");
  const content = input.value.trim();
  if (!content || !state.activeThreadId) return;
  await api.app.saveMessage({
    sender: state.user.username,
    target: state.currentConversation,
    content,
    isDm: state.currentChannel === null,
    replyToMessageId: state.activeThreadId
  });
  input.value = "";
  await showThread(state.activeThreadId);
  await loadHistory();
}

// ---------------------------------------------------------------------------
// Composer (Auto-grow Textarea, Emoji Popover, Attachments)
// ---------------------------------------------------------------------------
const msgInput = $("#message-input");
msgInput.addEventListener("input", () => {
  msgInput.style.height = "auto";
  msgInput.style.height = `${Math.min(msgInput.scrollHeight, 140)}px`;
});
msgInput.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});
$("#send-button").addEventListener("click", sendMessage);

async function sendMessage() {
  const content = msgInput.value.trim();
  if (!content) return;
  const isDm = state.currentChannel === null;
  const payload = {
    sender: state.user.username,
    target: state.currentConversation,
    content,
    isDm,
    replyToMessageId
  };
  await api.app.saveMessage(payload);
  api.network.sendMessage({
    target: payload.target,
    content,
    sender: payload.sender,
    isDm
  });
  msgInput.value = "";
  msgInput.style.height = "auto";
  cancelReply();
  await loadHistory();
}

$("#emoji-button").addEventListener("click", e => {
  Overlays.showEmojiPicker(e.currentTarget, emoji => {
    msgInput.value += emoji;
    msgInput.focus();
  });
});

$("#attach-button").addEventListener("click", async () => {
  const filePath = await api.app.chooseAttachment();
  if (!filePath) return;
  const fileName = filePath.split(/[/\\]/).pop() || "Plik";
  const messageId = await api.app.saveMessage({
    sender: state.user.username,
    target: state.currentConversation,
    content: fileName,
    isDm: state.currentChannel === null
  });
  await api.app.saveAttachment(filePath, messageId);
  await loadHistory();
});

// ---------------------------------------------------------------------------
// Right Member Sidebar (Grouped by Role, RGB Support, Context Menu)
// ---------------------------------------------------------------------------
async function refreshMembersSidebar(serverId) {
  const [members, roles] = await Promise.all([
    api.app.members(serverId),
    api.app.roles(serverId)
  ]);
  state.members = members;
  state.roles = roles;
  renderMemberSidebar();
}

function renderMemberSidebar() {
  const sidebar = $("#member-sidebar");
  if (!state.currentServer || !state.membersDrawerOpen) {
    sidebar.hidden = true;
    return;
  }
  sidebar.hidden = false;

  const list = state.members.length ? state.members : [
    { user_id: state.user.id, username: state.user.username, role: "owner" }
  ];

  const roleMap = new Map(state.roles.map(r => [r.name, r]));
  const groups = new Map();
  for (const m of list) {
    const rName = m.role || "member";
    if (!groups.has(rName)) groups.set(rName, []);
    groups.get(rName).push(m);
  }

  sidebar.innerHTML = "";
  for (const [roleName, items] of groups.entries()) {
    const roleMeta = roleMap.get(roleName);
    const title = document.createElement("div");
    title.className = "member-group-title";
    title.textContent = `${roleName} — ${items.length}`;
    sidebar.appendChild(title);

    for (const member of items) {
      const row = document.createElement("div");
      row.className = "member-row";
      const isRgb = Boolean(roleMeta?.is_rgb);
      const color = roleMeta?.color || "#f1f5f9";

      row.innerHTML = `
        <div class="avatar-wrap sm">
          <div class="avatar-circle" style="font-size:11px;">${escapeHtml(getInitials(member.username))}</div>
          <span class="status-ring online" style="width:9px;height:9px;border-width:2px;"></span>
        </div>
        <div class="member-info">
          <div class="member-name ${isRgb ? "role-rgb" : ""}" style="${isRgb ? `--rgb-duration:${(roleMeta.rgb_interval_ms || 5000) / 1000}s;` : `color:${escapeHtml(color)};`}">
            ${escapeHtml(member.username)}
          </div>
          <div class="member-sub">${escapeHtml(roleName)}</div>
        </div>
      `;

      row.addEventListener("click", () => {
        Overlays.showProfilePopover(row, {
          username: member.username,
          user_id: member.user_id,
          status: "online",
          color
        }, {
          isSelf: member.user_id === state.user.id,
          onAction: act => {
            if (act === "dm") selectConversation(member.username);
            if (act === "status") openStatusModal();
          }
        });
      });

      row.addEventListener("contextmenu", e => {
        e.preventDefault();
        Overlays.showMemberContextMenu(e.clientX, e.clientY, member, state.roles, {
          onSetRole: async (m, newRole) => {
            await api.app.setMemberRole(state.currentServer.id, m.user_id, newRole, state.user.id);
            await refreshMembersSidebar(state.currentServer.id);
            startRgbIfNeeded();
          },
          onAction: (act, m) => {
            if (act === "mention") {
              msgInput.value += `@${m.username} `;
              msgInput.focus();
            } else if (act === "profile") {
              row.click();
            }
          }
        });
      });

      sidebar.appendChild(row);
    }
  }
}

$("#toggle-members-drawer").addEventListener("click", () => {
  state.membersDrawerOpen = !state.membersDrawerOpen;
  $("#toggle-members-drawer").classList.toggle("active", state.membersDrawerOpen);
  renderMemberSidebar();
});

// ---------------------------------------------------------------------------
// Upgraded Modals (Pinned, Bookmarks, Analytics, Members, Activity, Roles, Status)
// ---------------------------------------------------------------------------
$("#pinned-button").addEventListener("click", async () => {
  const pinned = await api.app.pinned(state.currentConversation);
  showModal("Przypięte wiadomości", pinned.length
    ? pinned.map(item => `
        <div class="stat-card" style="margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${escapeHtml(item.sender)}</strong>
            <button class="btn btn-secondary" style="height:26px;font-size:11px;" data-unpin-id="${item.id}" type="button">Odepnij</button>
          </div>
          <div style="color:var(--text-secondary);font-size:13px;">${escapeHtml(item.content)}</div>
        </div>
      `).join("")
    : `<p style="color:var(--text-muted);text-align:center;padding:24px 0;">Brak przypiętych wiadomości na tym kanale.</p>`, "pin");

  document.querySelectorAll("[data-unpin-id]").forEach(btn => {
    btn.addEventListener("click", async () => {
      await api.app.unpinMessage(Number(btn.dataset.unpinId));
      hideModal();
      await loadHistory();
    });
  });
});

async function openBookmarksModal() {
  const bookmarks = await api.app.bookmarks(state.user.username);
  showModal("Zakładki kanałów", bookmarks.length
    ? bookmarks.map(item => `
        <div class="role-editor-row" style="justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="role-dot" style="background:var(--accent);"></span>
            <div>
              <strong>${escapeHtml(item.server_name)}</strong>
              <span style="color:var(--text-muted);"> / # ${escapeHtml(item.channel_name)}</span>
            </div>
          </div>
          <button class="btn btn-primary" data-server="${item.server_id}" data-channel="${escapeHtml(item.channel_name)}" data-type="${escapeHtml(item.channel_type)}" type="button">Przejdź</button>
        </div>
      `).join("")
    : `<p style="color:var(--text-muted);text-align:center;padding:24px 0;">Brak zapisanych zakładek. Kliknij ★ przy kanale, aby dodać.</p>`, "bookmark");

  document.querySelectorAll("#modal-content [data-channel]").forEach(btn => {
    btn.addEventListener("click", () => {
      hideModal();
      const server = state.servers.find(s => s.id === Number(btn.dataset.server));
      if (server) {
        selectServer(server).then(() => selectChannel(server, {
          name: btn.dataset.channel,
          channel_type: btn.dataset.type,
          topic: ""
        }));
      }
    });
  });
}
$("#bookmark-panel").addEventListener("click", openBookmarksModal);
$("#bookmarks-header-button").addEventListener("click", openBookmarksModal);

$("#analytics-button").addEventListener("click", async () => {
  if (!state.currentServer) return;
  const analytics = await api.app.analytics(state.currentServer.id);
  const bars = [35, 58, 42, 76, 64, 90, 72];
  showModal("Analityka serwera", `
    <div class="analytics-grid">
      ${[
        ["Członkowie", analytics.member_count, "users"],
        ["Kanały", analytics.channel_count, "hash"],
        ["Wiadomości", analytics.message_count, "messageSquare"],
        ["Zdarzenia", analytics.activity_count, "activity"]
      ].map(([label, val, ic]) => `
        <div class="stat-card">
          <div class="stat-card-top"><span>${label}</span>${svg(ic, 15)}</div>
          <div class="stat-card-val">${val}</div>
        </div>
      `).join("")}
    </div>
    <div class="sparkline-box">
      <div class="sparkline-title">Aktywność w ostatnich 7 dniach (podgląd)</div>
      <svg width="100%" height="76" viewBox="0 0 280 76" preserveAspectRatio="none">
        ${bars.map((h, i) => `
          <rect x="${i * 40 + 8}" y="${76 - h * 0.72}" width="24" height="${h * 0.72}" rx="4" fill="var(--accent)" opacity="${0.45 + i * 0.08}"/>
        `).join("")}
      </svg>
    </div>
  `, "barChart");
});

$("#members-button").addEventListener("click", async () => {
  if (!state.currentServer) return;
  let members = await api.app.members(state.currentServer.id);
  if (!members.length) {
    members = [{ user_id: state.user.id, username: state.user.username, role: "owner" }];
  }
  const roles = ["owner", "admin", "moderator", "member"];
  const pendingRoles = new Map(members.map(m => [m.user_id, m.role]));

  showModal("Członkowie serwera", `
    <div class="search-field" style="width:100%;margin-bottom:12px;">
      ${svg("search", 14)}
      <input id="members-modal-search" placeholder="Szukaj członka...">
    </div>
    <div id="members-modal-list">
      ${members.map(m => `
        <div class="role-editor-row" data-member-name="${escapeHtml(m.username.toLowerCase())}">
          <div class="avatar-wrap sm">
            <div class="avatar-circle" style="font-size:11px;">${escapeHtml(getInitials(m.username))}</div>
          </div>
          <div style="flex:1;min-width:0;">
            <strong style="font-size:13.5px;">${escapeHtml(m.username)}</strong>
          </div>
          <button class="vx-select-trigger" data-role-select="${m.user_id}" type="button">
            <span>${escapeHtml(m.role)}</span>
            ${svg("chevronDown", 13)}
          </button>
        </div>
      `).join("")}
    </div>
    <div style="display:flex;justify-content:flex-end;margin-top:14px;">
      <button id="save-member-roles" class="btn btn-primary" type="button">Zapisz role</button>
    </div>
  `, "users");

  $("#members-modal-search").addEventListener("input", e => {
    const q = e.target.value.toLowerCase();
    document.querySelectorAll("#members-modal-list [data-member-name]").forEach(row => {
      row.hidden = !row.dataset.memberName.includes(q);
    });
  });

  document.querySelectorAll("[data-role-select]").forEach(btn => {
    btn.addEventListener("click", () => {
      const uid = Number(btn.dataset.roleSelect);
      Overlays.showDropdownMenu(btn, roles.map(r => ({ value: r, label: r })), pendingRoles.get(uid), val => {
        pendingRoles.set(uid, val);
        btn.querySelector("span").textContent = val;
      });
    });
  });

  $("#save-member-roles").addEventListener("click", async () => {
    for (const [uid, role] of pendingRoles.entries()) {
      await api.app.setMemberRole(state.currentServer.id, uid, role, state.user.id);
    }
    hideModal();
    await refreshMembersSidebar(state.currentServer.id);
  });
});

$("#activity-button").addEventListener("click", async () => {
  if (!state.currentServer) return;
  const logs = await api.app.activityLogs(state.currentServer.id);
  const ACTION_LABELS = {
    message_pinned: "Przypięto wiadomość",
    role_updated: "Zmieniono rolę",
    channel_created: "Utworzono kanał"
  };
  showModal("Historia aktywności", logs.length
    ? logs.map(log => `
        <div class="audit-row">
          <span class="audit-badge">${escapeHtml(ACTION_LABELS[log.action] || log.action)}</span>
          <span style="flex:1;font-size:13px;color:var(--text-secondary);">${escapeHtml(log.details)}</span>
          <span class="tabular" style="font-size:11px;color:var(--text-muted);">${escapeHtml(log.created_at)}</span>
        </div>
      `).join("")
    : `<p style="color:var(--text-muted);text-align:center;padding:24px 0;">Brak zarejestrowanych zdarzeń.</p>`, "activity");
});

$("#roles-button").addEventListener("click", async () => {
  if (!state.currentServer) return;
  const roles = await api.app.roles(state.currentServer.id);
  showModal("Role i kolory", `
    <div id="roles-studio-list">
      ${roles.map(role => `
        <div class="role-editor-row">
          <div class="role-name-badge ${role.is_rgb ? "role-rgb" : ""}" style="${role.is_rgb ? `--rgb-duration:${(role.rgb_interval_ms || 5000) / 1000}s;` : `color:${escapeHtml(role.color)}`}">
            <span class="role-dot ${role.is_rgb ? "rgb-pill" : ""}" style="background:${escapeHtml(role.color)}"></span>
            <span>${escapeHtml(role.name)}</span>
          </div>
          <input type="color" class="color-picker-btn" value="${escapeHtml(role.color)}" data-role="${escapeHtml(role.name)}">
          <label class="vx-switch">
            <input type="checkbox" ${role.is_rgb ? "checked" : ""} data-rgb="${escapeHtml(role.name)}">
            <span class="vx-switch-track"></span>
            <span>RGB</span>
          </label>
          <span style="flex:1;"></span>
          <button class="vx-select-trigger" data-rgbinterval="${escapeHtml(role.name)}" data-val="${role.rgb_interval_ms || 5000}" type="button">
            <span>${(role.rgb_interval_ms || 5000) / 1000} s</span>
            ${svg("chevronDown", 13)}
          </button>
        </div>
      `).join("")}
    </div>
    <div class="swatches">
      ${RGB_COLORS.map(color => `<button class="swatch" style="background:${color}" data-palette="${color}" type="button"></button>`).join("")}
    </div>
  `, "palette");

  document.querySelectorAll("#modal-content input[type=color]").forEach(input => {
    input.addEventListener("change", async () => {
      await api.app.updateRoleColor(state.currentServer.id, input.dataset.role, input.value);
      await refreshMembersSidebar(state.currentServer.id);
    });
  });

  document.querySelectorAll("#modal-content [data-rgb]").forEach(input => {
    input.addEventListener("change", async () => {
      const intervalBtn = document.querySelector(`[data-rgbinterval="${input.dataset.rgb}"]`);
      const interval = Number(intervalBtn?.dataset.val || 5000);
      await api.app.toggleRoleRgb(state.currentServer.id, input.dataset.rgb, input.checked, interval);
      await refreshMembersSidebar(state.currentServer.id);
      startRgbIfNeeded();
    });
  });

  document.querySelectorAll("#modal-content [data-rgbinterval]").forEach(btn => {
    btn.addEventListener("click", () => {
      const roleName = btn.dataset.rgbinterval;
      const current = btn.dataset.val;
      Overlays.showDropdownMenu(btn, [
        { value: "1000", label: "1 s" },
        { value: "2000", label: "2 s" },
        { value: "5000", label: "5 s" },
        { value: "10000", label: "10 s" }
      ], current, async val => {
        btn.dataset.val = val;
        btn.querySelector("span").textContent = `${Number(val) / 1000} s`;
        const checkbox = document.querySelector(`[data-rgb="${roleName}"]`);
        await api.app.toggleRoleRgb(state.currentServer.id, roleName, checkbox?.checked || false, Number(val));
        await refreshMembersSidebar(state.currentServer.id);
        startRgbIfNeeded();
      });
    });
  });
});

// ---------------------------------------------------------------------------
// RGB Nickname Flowing Gradient (Unified CSS — no setInterval jitter)
// ---------------------------------------------------------------------------
function getSenderRgbConfig(senderName) {
  if (!senderName) return null;
  if (state.currentServer && state.members.length && state.roles.length) {
    const member = state.members.find(m => m.username === senderName);
    if (member) {
      const role = state.roles.find(r => r.name === member.role);
      if (role?.is_rgb) {
        return { is_rgb: true, duration: (role.rgb_interval_ms || 5000) / 1000 };
      }
    }
  }
  if (state.user && senderName === state.user.username && state.userRgbConfig?.is_rgb) {
    return { is_rgb: true, duration: (state.userRgbConfig.rgb_interval_ms || 5000) / 1000 };
  }
  return null;
}

async function startRgbIfNeeded() {
  if (!state.user) return;
  const serverId = state.currentServer?.id || null;
  const config = await api.app.nicknameColor(serverId, state.user.username);
  state.userRgbConfig = config;
  applyNicknameStyling(config);
}

function applyNicknameStyling(config) {
  const bottomEl = $("#bottom-username");
  const durationSec = (config?.rgb_interval_ms || 5000) / 1000;
  if (config?.is_rgb) {
    bottomEl.classList.add("role-rgb");
    bottomEl.style.setProperty("--rgb-duration", `${durationSec}s`);
    bottomEl.style.color = "";
  } else {
    bottomEl.classList.remove("role-rgb");
    bottomEl.style.removeProperty("--rgb-duration");
    bottomEl.style.color = config?.color || "#f4f4f6";
  }

  for (const label of document.querySelectorAll(".message-sender")) {
    const senderName = label.dataset.senderName || label.textContent;
    const rgbCfg = getSenderRgbConfig(senderName);
    if (rgbCfg) {
      label.classList.add("role-rgb");
      label.style.setProperty("--rgb-duration", `${rgbCfg.duration}s`);
      label.style.color = "";
    } else if (senderName === state.user.username && config?.color) {
      label.classList.remove("role-rgb");
      label.style.color = config.color;
    }
  }
}

// ---------------------------------------------------------------------------
// User Dock (Mic, Deafen, Settings, Rich Profile Popover)
// ---------------------------------------------------------------------------
$("#dock-mic-btn").addEventListener("click", () => {
  state.micMuted = !state.micMuted;
  $("#dock-mic-btn").classList.toggle("muted", state.micMuted);
  $("#dock-mic-btn").innerHTML = svg(state.micMuted ? "micOff" : "mic", 16);
});

$("#dock-deafen-btn").addEventListener("click", () => {
  state.deafened = !state.deafened;
  $("#dock-deafen-btn").classList.toggle("muted", state.deafened);
  $("#dock-deafen-btn").innerHTML = svg(state.deafened ? "headphoneOff" : "headphones", 16);
});

function openStatusModal() {
  let selectedStatus = state.user.status || "online";
  const labels = { online: "Dostępny", idle: "Zaraz wracam", dnd: "Nie przeszkadzać", offline: "Niewidoczny" };
  showModal("Ustawienia i status", `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <button id="status-dropdown-btn" class="vx-select-trigger" style="min-width:160px;" type="button">
          <span>${escapeHtml(labels[selectedStatus] || selectedStatus)}</span>
          ${svg("chevronDown", 13)}
        </button>
        <input id="custom-status" class="vx-input" style="flex:1;" placeholder="Niestandardowy status" value="${escapeHtml(state.user.custom_status || "")}">
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button id="save-status" class="btn btn-primary" type="button">Zapisz status</button>
      </div>
    </div>
  `, "settings");

  $("#status-dropdown-btn").addEventListener("click", e => {
    Overlays.showDropdownMenu(e.currentTarget, [
      { value: "online", label: "Dostępny" },
      { value: "idle", label: "Zaraz wracam" },
      { value: "dnd", label: "Nie przeszkadzać" },
      { value: "offline", label: "Niewidoczny" }
    ], selectedStatus, val => {
      selectedStatus = val;
      $("#status-dropdown-btn").querySelector("span").textContent = labels[val];
    });
  });

  $("#save-status").addEventListener("click", async () => {
    const customStatus = $("#custom-status").value;
    await api.app.updateStatus(state.user.id, selectedStatus, customStatus);
    state.user.status = selectedStatus;
    state.user.custom_status = customStatus;
    updateUserDockStatus(selectedStatus, customStatus);
    hideModal();
  });
}

$("#settings-button").addEventListener("click", openStatusModal);

$("#user-dock-profile-btn").addEventListener("click", e => {
  Overlays.showProfilePopover(e.currentTarget, {
    username: state.user.username,
    user_id: state.user.id,
    status: state.user.status || "online",
    custom_status: state.user.custom_status,
    color: $("#bottom-username").style.color || "#f1f5f9"
  }, {
    isSelf: true,
    onAction: async act => {
      if (act === "status" || act === "edit") openStatusModal();
      if (act === "switch") {
        await api.auth.logout(state.token);
        state.user = null;
        state.token = null;
        $("#app-view").hidden = true;
        $("#login-view").hidden = false;
        $("#titlebar-nav").hidden = true;
        updateTitlebarBreadcrumb(["Logowanie"]);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Realtime Events & Boot
// ---------------------------------------------------------------------------
api.onRealtime(message => {
  if (message.type === "message_recv") {
    if (message.payload?.target === state.currentConversation || message.payload?.sender === state.currentConversation) {
      loadHistory();
    }
  }
  if (["reaction_update", "message_delete", "member_timeout"].includes(message.type)) {
    loadHistory();
  }
});

hydrateStaticIcons();
initWindowControls();
restoreSession();
