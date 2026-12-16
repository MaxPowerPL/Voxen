/**
 * Modular overlay primitives for Voxen:
 * Tooltips, Custom Dropdowns, Emoji Picker Popover,
 * Rich User Profile Popover, Context Menu + Cascading Role Flyout, Lightbox.
 */
(function initVoxenOverlays(global) {
  const { svg } = global.VoxenIcons;

  const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);

  function getOverlayRoot() {
    return document.getElementById("overlay-root");
  }

  function closeOverlays() {
    const root = getOverlayRoot();
    if (root) root.innerHTML = "";
  }

  // Close overlays on outside click or Escape
  document.addEventListener("mousedown", e => {
    const root = getOverlayRoot();
    if (!root || !root.children.length) return;
    if (!root.contains(e.target) && !e.target.closest("[data-keep-overlay]")) {
      closeOverlays();
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      closeOverlays();
      const lb = document.getElementById("lightbox-backdrop");
      if (lb && !lb.hidden) lb.hidden = true;
    }
  });

  // ---------------------------------------------------------------------------
  // 1. Floating Directional Tooltips
  // ---------------------------------------------------------------------------
  function initTooltips() {
    const tip = document.getElementById("vx-tooltip");
    if (!tip) return;
    let activeTarget = null;

    document.addEventListener("mouseover", e => {
      const target = e.target.closest("[data-tooltip]");
      if (!target) return;
      activeTarget = target;
      const text = target.getAttribute("data-tooltip");
      if (!text) return;
      tip.textContent = text;
      tip.hidden = false;

      const rect = target.getBoundingClientRect();
      const tipRect = tip.getBoundingClientRect();
      const isRail = Boolean(target.closest(".server-rail"));
      let left, top;
      if (isRail) {
        left = rect.right + 10;
        top = rect.top + (rect.height - tipRect.height) / 2;
      } else {
        left = rect.left + (rect.width - tipRect.width) / 2;
        top = rect.bottom + 8;
        if (top + tipRect.height > window.innerHeight - 8) {
          top = rect.top - tipRect.height - 8;
        }
      }
      left = Math.max(8, Math.min(left, window.innerWidth - tipRect.width - 8));
      top = Math.max(8, Math.min(top, window.innerHeight - tipRect.height - 8));
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    });

    document.addEventListener("mouseout", e => {
      if (activeTarget && !activeTarget.contains(e.relatedTarget)) {
        tip.hidden = true;
        activeTarget = null;
      }
    });
    document.addEventListener("mousedown", () => {
      tip.hidden = true;
    });
  }

  // ---------------------------------------------------------------------------
  // 2. Custom Dark Dropdown Menu
  // ---------------------------------------------------------------------------
  function showDropdownMenu(anchorEl, items, selectedValue, onSelect) {
    closeOverlays();
    const root = getOverlayRoot();
    const rect = anchorEl.getBoundingClientRect();
    const menu = document.createElement("div");
    menu.className = "vx-menu";
    menu.innerHTML = items.map(item => {
      if (item.sep) return `<div class="vx-menu-sep"></div>`;
      const active = item.value === selectedValue;
      return `
        <button class="vx-menu-item ${active ? "active" : ""}" data-val="${esc(item.value)}" type="button">
          <span>${esc(item.label)}</span>
          ${active ? svg("check", 14) : ""}
        </button>
      `;
    }).join("");

    root.appendChild(menu);
    const mRect = menu.getBoundingClientRect();
    const left = Math.min(rect.left, window.innerWidth - mRect.width - 10);
    const top = Math.min(rect.bottom + 6, window.innerHeight - mRect.height - 10);
    menu.style.left = `${Math.max(8, left)}px`;
    menu.style.top = `${Math.max(8, top)}px`;

    menu.querySelectorAll(".vx-menu-item").forEach(btn => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.val;
        closeOverlays();
        onSelect(val);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Emoji Picker Popover (LTR-safe Search, Flags, PL+EN Aliases)
  // ---------------------------------------------------------------------------
  const EMOJI_CATS = {
    "Ostatnie": ["😀", "😂", "❤️", "👍", "🔥", "🚀", "🎉", "😎", "😍", "🤔", "👏", "💯", "✨", "💻", "🎮", "🇵🇱"],
    "Emocje": ["😀", "😃", "😄", "😁", "😅", "😂", "🤣", "😊", "😇", "🙂", "😉", "😍", "🥰", "😘", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🥳", "😏", "😒", "😞", "😔", "😢", "😭", "😤", "😡", "🤯", "😱", "😴", "🤔"],
    "Gesty": ["👍", "👎", "👏", "🙌", "🤝", "🙏", "✌️", "🤞", "🤟", "🤘", "👌", "🤏", "👈", "👉", "👆", "👇", "☝️", "✋", "🤚", "🖐️", "💪", "🫶", "❤️", "💙", "💜", "💚", "💛", "🧡", "🖤", "🤍", "💔", "💯"],
    "Aktywność": ["🎮", "🕹️", "🎲", "🎯", "🏆", "🥇", "⚽", "🏀", "🎵", "🎶", "🎧", "🎤", "💻", "🖥️", "⌨️", "🖱️", "📱", "🚀", "🛸", "⚡", "🔥", "✨", "🌟", "🎉", "🎊", "📌", "📎", "🎨", "📷", "🎬", "☕", "🍕"],
    "Flagi": ["🇵🇱", "🇩🇪", "🇬🇧", "🇺🇸", "🇫🇷", "🇪🇸", "🇮🇹", "🇯🇵", "🇺🇦", "🇨🇦", "🇧🇷", "🇸🇪", "🇳🇴", "🏁", "🏳️", "🏴", "🏳️‍🌈", "🚩"]
  };

  const EMOJI_KEYWORDS = {
    "😀": "usmiech radosc smile happy", "😃": "usmiech smile", "😄": "smiech smile laugh",
    "😅": "pot smiech sweat lol", "😂": "smiech lzy lol haha laugh", "🤣": "smiech rofl haha",
    "😊": "usmiech rumieniec blush", "😍": "serca oczy milosc love heart", "🥰": "milosc love",
    "😎": "okulary cool fajny", "🥳": "impreza urodziny party", "🤔": "mysli hmm think",
    "😢": "smutek placz sad cry", "😭": "placz cry", "😡": "zlosc angry", "🤯": "wybuch mindblown",
    "👍": "kciuk tak ok like thumbs up", "👎": "kciuk nie dislike thumbs down",
    "👏": "brawa brawo clap", "🙌": "hurra rece", "🤝": "uscisk zgoda handshake",
    "🙏": "dzieki prosze pray", "💪": "sila miesnie strong", "❤️": "serce milosc czerwone heart love red",
    "💙": "serce niebieskie blue heart", "💚": "serce zielone green heart", "💔": "zlamane serce broken heart",
    "💯": "sto 100", "🎮": "gra gry pad gaming game", "🕹️": "gra joystick arcade",
    "🏆": "puchar trofeum wygrana trophy win", "🎵": "muzyka nuta music", "🎧": "sluchawki muzyka headphones",
    "💻": "komputer laptop kodowanie pc", "🚀": "rakieta kosmos rocket", "⚡": "blyskawica prond lightning",
    "🔥": "ogien ognia fire lit hot", "✨": "gwiazdki blysk sparkles star", "🌟": "gwiazda star",
    "🎉": "impreza konfetti party", "📌": "pinezka przypnij pin", "🎨": "paleta kolory art",
    "☕": "kawa coffee", "🍕": "pizza jedzenie",
    "🇵🇱": "flaga flagi flag polska poland pl", "🇩🇪": "flaga flagi flag niemcy germany de",
    "🇬🇧": "flaga flagi flag wielka brytania uk gb england", "🇺🇸": "flaga flagi flag usa stany america us",
    "🇫🇷": "flaga flagi flag francja france fr", "🇪🇸": "flaga flagi flag hiszpania spain es",
    "🇮🇹": "flaga flagi flag wlochy italy it", "🇯🇵": "flaga flagi flag japonia japan jp",
    "🇺🇦": "flaga flagi flag ukraina ukraine ua", "🇨🇦": "flaga flagi flag kanada canada ca",
    "🇧🇷": "flaga flagi flag brazylia brazil br", "🇸🇪": "flaga flagi flag szwecja sweden se",
    "🇳🇴": "flaga flagi flag norwegia norway no",
    "🏁": "flaga flagi flag szachownica wyscig checkered", "🏳️": "flaga flagi flag biala white",
    "🏴": "flaga flagi flag czarna black", "🏳️‍🌈": "flaga flagi flag teczowa rainbow",
    "🚩": "flaga flagi flag czerwona red"
  };

  const normalizeText = s => String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  function showEmojiPicker(anchorEl, onPick) {
    closeOverlays();
    const root = getOverlayRoot();
    const rect = anchorEl.getBoundingClientRect();
    const pop = document.createElement("div");
    pop.className = "emoji-popover";

    let currentCat = "Ostatnie";
    let query = "";

    // Build structure ONCE so <input> is never recreated while typing
    pop.innerHTML = `
      <div class="search-field" style="width:100%;">
        ${svg("search", 14)}
        <input id="vx-emoji-search" dir="ltr" autocomplete="off" spellcheck="false" placeholder="Szukaj emoji (np. flaga, ogień)...">
      </div>
      <div class="emoji-tabs" id="vx-emoji-tabs">
        ${Object.keys(EMOJI_CATS).map(cat => `
          <button class="emoji-tab ${cat === currentCat ? "active" : ""}" data-cat="${esc(cat)}" type="button">${esc(cat)}</button>
        `).join("")}
      </div>
      <div class="emoji-grid" id="emoji-grid"></div>
    `;

    const searchInput = pop.querySelector("#vx-emoji-search");
    const tabsWrap = pop.querySelector("#vx-emoji-tabs");
    const gridEl = pop.querySelector("#emoji-grid");

    const updateGrid = () => {
      const normQ = normalizeText(query.trim());
      tabsWrap.querySelectorAll(".emoji-tab").forEach(tab => {
        tab.classList.toggle("active", !normQ && tab.dataset.cat === currentCat);
      });

      let list;
      if (normQ) {
        const all = [...new Set(Object.values(EMOJI_CATS).flat())];
        list = all.filter(em => {
          const kw = normalizeText(EMOJI_KEYWORDS[em] || "");
          return kw.includes(normQ) || em.includes(normQ);
        });
      } else {
        list = EMOJI_CATS[currentCat] || [];
      }

      if (!list.length) {
        gridEl.innerHTML = `<div class="emoji-empty">Brak emoji dla „${esc(query.trim())}”</div>`;
        return;
      }

      gridEl.innerHTML = list.map(em => `<button class="emoji-cell" data-em="${esc(em)}" type="button">${em}</button>`).join("");
      gridEl.querySelectorAll(".emoji-cell").forEach(btn => {
        btn.addEventListener("click", () => {
          const em = btn.dataset.em;
          closeOverlays();
          onPick(em);
        });
      });
    };

    searchInput.addEventListener("input", e => {
      query = e.target.value;
      updateGrid();
    });

    tabsWrap.querySelectorAll(".emoji-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        currentCat = btn.dataset.cat;
        query = "";
        searchInput.value = "";
        updateGrid();
      });
    });

    root.appendChild(pop);
    updateGrid();

    const pRect = pop.getBoundingClientRect();
    const left = Math.min(rect.right - pRect.width, window.innerWidth - pRect.width - 12);
    const top = Math.max(12, rect.top - pRect.height - 10);
    pop.style.left = `${Math.max(12, left)}px`;
    pop.style.top = `${top}px`;
    searchInput.focus();
  }

  // ---------------------------------------------------------------------------
  // 4. Rich User Profile Popover
  // ---------------------------------------------------------------------------
  function showProfilePopover(anchorEl, profile, options = {}) {
    closeOverlays();
    const root = getOverlayRoot();
    const rect = anchorEl.getBoundingClientRect();
    const pop = document.createElement("div");
    pop.className = "profile-popover";

    const initials = (profile.username || "U").slice(0, 2).toUpperCase();
    const status = profile.status || "online";
    const statusLabels = {
      online: "Dostępny",
      idle: "Zaraz wracam",
      dnd: "Nie przeszkadzać",
      offline: "Niewidoczny"
    };

    pop.innerHTML = `
      <div class="profile-banner" style="background:${esc(profile.banner || "var(--accent-gradient)")}"></div>
      <div class="profile-avatar-row">
        <div class="avatar-wrap lg">
          <div class="avatar-circle" style="background:#1e293b;">${esc(initials)}</div>
          <span class="status-ring ${esc(status)}"></span>
        </div>
        <div class="profile-status-bubble">${esc(profile.custom_status || statusLabels[status] || "Online")}</div>
      </div>
      <div class="profile-body">
        <div class="profile-name" style="color:${esc(profile.color || "var(--text-primary)")}">${esc(profile.username)}</div>
        <div class="profile-handle">@${esc((profile.username || "user").toLowerCase())} • ID: <span class="tabular">${esc(profile.user_id || 1)}</span></div>
        <div class="profile-bio">${esc(profile.bio || "Członek społeczności Voxen. Brak opisu profilu.")}</div>
        <div class="profile-actions">
          ${options.isSelf ? `
            <button class="vx-menu-item" data-prof-action="edit" type="button">
              <span style="display:flex;align-items:center;gap:8px;">${svg("edit", 15)} Edytuj profil</span>
            </button>
            <button class="vx-menu-item" data-prof-action="status" type="button">
              <span style="display:flex;align-items:center;gap:8px;">${svg("sparkles", 15)} Zmień status (${esc(statusLabels[status] || status)})</span>
            </button>
            <button class="vx-menu-item" data-prof-action="switch" type="button">
              <span style="display:flex;align-items:center;gap:8px;">${svg("logOut", 15)} Przełącz konta</span>
            </button>
            <div class="vx-menu-sep"></div>
          ` : `
            <button class="vx-menu-item" data-prof-action="dm" type="button">
              <span style="display:flex;align-items:center;gap:8px;">${svg("messageSquare", 15)} Wyślij wiadomość</span>
            </button>
          `}
          <button class="vx-menu-item" data-prof-action="copy-id" type="button">
            <span style="display:flex;align-items:center;gap:8px;">${svg("idBadge", 15)} Kopiuj ID użytkownika</span>
          </button>
        </div>
      </div>
    `;

    root.appendChild(pop);
    const pRect = pop.getBoundingClientRect();
    let left = rect.right + 10;
    if (left + pRect.width > window.innerWidth - 12) {
      left = rect.left - pRect.width - 10;
    }
    let top = rect.top;
    if (top + pRect.height > window.innerHeight - 12) {
      top = window.innerHeight - pRect.height - 12;
    }
    pop.style.left = `${Math.max(12, left)}px`;
    pop.style.top = `${Math.max(44, top)}px`;

    pop.querySelectorAll("[data-prof-action]").forEach(btn => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.profAction;
        closeOverlays();
        if (act === "copy-id") {
          navigator.clipboard?.writeText(String(profile.user_id || 1));
        } else if (options.onAction) {
          options.onAction(act, profile);
        }
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 5. Context Menu + Cascading Role Flyout
  // ---------------------------------------------------------------------------
  function showMemberContextMenu(x, y, member, roles, callbacks) {
    closeOverlays();
    const root = getOverlayRoot();
    const menu = document.createElement("div");
    menu.className = "vx-menu";
    menu.style.minWidth = "220px";

    menu.innerHTML = `
      <button class="vx-menu-item" data-ctx="profile" type="button">
        <span>Profil</span>
        ${svg("users", 14)}
      </button>
      <button class="vx-menu-item" data-ctx="mention" type="button">
        <span>Wspominanie</span>
        ${svg("at", 14)}
      </button>
      <button class="vx-menu-item" data-ctx="edit-nick" type="button">
        <span>Edytuj profil serwerowy</span>
        ${svg("edit", 14)}
      </button>
      <div class="vx-menu-sep"></div>
      <button class="vx-menu-item" data-ctx="roles" type="button" id="ctx-roles-trigger">
        <span>Role</span>
        ${svg("chevronRight", 14)}
      </button>
      <div class="vx-menu-sep"></div>
      <button class="vx-menu-item" data-ctx="copy-id" type="button">
        <span>Kopiuj ID użytkownika</span>
        ${svg("idBadge", 14)}
      </button>
    `;

    root.appendChild(menu);
    const mRect = menu.getBoundingClientRect();
    const left = Math.min(x, window.innerWidth - mRect.width - 12);
    const top = Math.min(y, window.innerHeight - mRect.height - 12);
    menu.style.left = `${Math.max(8, left)}px`;
    menu.style.top = `${Math.max(40, top)}px`;

    let flyout = null;
    const closeFlyout = () => {
      if (flyout) {
        flyout.remove();
        flyout = null;
      }
    };

    const openRoleFlyout = () => {
      closeFlyout();
      flyout = document.createElement("div");
      flyout.className = "vx-menu";
      flyout.style.minWidth = "230px";
      const tRect = menu.querySelector("#ctx-roles-trigger").getBoundingClientRect();

      flyout.innerHTML = `
        <div class="role-flyout-list">
          ${roles.map(r => {
            const checked = r.name === member.role;
            return `
              <button class="role-check-item" data-role-name="${esc(r.name)}" type="button">
                <span style="display:flex;align-items:center;gap:8px;">
                  <span class="role-dot ${r.is_rgb ? "rgb-pill" : ""}" style="background:${esc(r.color)}"></span>
                  <span>${esc(r.name)}</span>
                </span>
                <span class="vx-checkbox ${checked ? "checked" : ""}">
                  ${checked ? svg("check", 12) : ""}
                </span>
              </button>
            `;
          }).join("")}
        </div>
      `;
      root.appendChild(flyout);
      const fRect = flyout.getBoundingClientRect();
      let fLeft = tRect.left - fRect.width - 6;
      if (fLeft < 8) fLeft = tRect.right + 6;
      let fTop = tRect.top - 6;
      if (fTop + fRect.height > window.innerHeight - 10) {
        fTop = window.innerHeight - fRect.height - 10;
      }
      flyout.style.left = `${fLeft}px`;
      flyout.style.top = `${Math.max(40, fTop)}px`;

      flyout.querySelectorAll(".role-check-item").forEach(btn => {
        btn.addEventListener("click", async () => {
          const roleName = btn.dataset.roleName;
          closeOverlays();
          if (callbacks.onSetRole) await callbacks.onSetRole(member, roleName);
        });
      });
    };

    menu.querySelector("#ctx-roles-trigger").addEventListener("mouseenter", openRoleFlyout);
    menu.querySelector("#ctx-roles-trigger").addEventListener("click", openRoleFlyout);

    menu.querySelectorAll("[data-ctx]").forEach(btn => {
      if (btn.dataset.ctx === "roles") return;
      btn.addEventListener("mouseenter", closeFlyout);
      btn.addEventListener("click", () => {
        const act = btn.dataset.ctx;
        closeOverlays();
        if (act === "copy-id") {
          navigator.clipboard?.writeText(String(member.user_id));
        } else if (callbacks.onAction) {
          callbacks.onAction(act, member);
        }
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 6. Image Lightbox Modal
  // ---------------------------------------------------------------------------
  function showLightbox(src, caption, filePath, onOpenExternal) {
    const lb = document.getElementById("lightbox-backdrop");
    const img = document.getElementById("lightbox-img");
    const cap = document.getElementById("lightbox-caption");
    const openBtn = document.getElementById("lightbox-open-btn");
    const closeBtn = document.getElementById("lightbox-close-btn");
    if (!lb || !img) return;
    img.src = src;
    cap.textContent = caption || "";
    lb.hidden = false;
    openBtn.onclick = () => onOpenExternal && onOpenExternal(filePath);
    closeBtn.onclick = () => { lb.hidden = true; };
    lb.onclick = e => { if (e.target === lb) lb.hidden = true; };
  }

  initTooltips();

  global.VoxenOverlays = {
    closeOverlays,
    showDropdownMenu,
    showEmojiPicker,
    showProfilePopover,
    showMemberContextMenu,
    showLightbox
  };
})(window);
