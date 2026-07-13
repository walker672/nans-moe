/**
 * guestbook-loader.js
 * 留言板渲染 + GitHub 登录态 + 提交 + 回复展开折叠 + 管理员操作
 */

(function () {
  "use strict";

  /* =============================================
     管理模式: 通过 API.isAdminLoggedIn() 判断
     ============================================= */
  let isAdminMode = false;
  let securityConfig = null;
  let gbTurnstileWidget = null;
  let gbFormStartedAt = Date.now();

  /* =============================================
     工具函数
     ============================================= */
  function escapeHtml(str) {
    if (!str) return "";
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function generateGuestId() {
    const hex = Math.floor(Math.random() * 0x10000).toString(16).toUpperCase().padStart(4, '0');
    return "Guest_" + hex;
  }

  function nl2br(str) {
    return escapeHtml(str).replace(/\n/g, "<br>");
  }

  function safeUrl(url) {
    if (!url) return "#";
    try {
      const u = new URL(url, window.location.origin);
      if (u.protocol === "http:" || u.protocol === "https:") return escapeHtml(url);
    } catch (_) {}
    return "#";
  }

  function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  function loadTurnstileScript() {
    return new Promise((resolve) => {
      if (window.turnstile) { resolve(true); return; }
      let tries = 0;
      const waitReady = () => {
        if (window.turnstile) {
          resolve(true);
          return;
        }
        tries += 1;
        if (tries >= 20) {
          resolve(false);
          return;
        }
        setTimeout(waitReady, 100);
      };
      const existing = document.querySelector("script[data-turnstile]");
      if (existing) {
        existing.addEventListener("load", waitReady, { once: true });
        existing.addEventListener("error", () => resolve(false), { once: true });
        waitReady();
        return;
      }
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.dataset.turnstile = "1";
      script.onload = waitReady;
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  }

  function showTurnstileStatus(containerId, message) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '<div class="gb-turnstile-error">' + escapeHtml(message) + '</div>';
  }

  async function initTurnstile(containerId) {
    if (!securityConfig) {
      try { securityConfig = await API.getSecurityConfig(); } catch (_) { securityConfig = {}; }
    }
    if (!securityConfig.turnstile_enabled || !securityConfig.turnstile_site_key) return true;
    const loaded = await loadTurnstileScript();
    if (!loaded || !window.turnstile) {
      showTurnstileStatus(containerId, "人机验证加载失败，请关闭广告拦截或刷新页面后重试");
      return false;
    }
    const container = document.getElementById(containerId);
    if (!container) return false;
    container.innerHTML = "";
    try {
      gbTurnstileWidget = window.turnstile.render(container, {
        sitekey: securityConfig.turnstile_site_key,
      });
      return true;
    } catch (_) {
      showTurnstileStatus(containerId, "人机验证渲染失败，请检查 Turnstile 域名配置");
      return false;
    }
  }

  function getTurnstileToken() {
    if (!securityConfig || !securityConfig.turnstile_enabled || !window.turnstile || gbTurnstileWidget === null) return "";
    return window.turnstile.getResponse(gbTurnstileWidget);
  }

  function resetTurnstile() {
    if (window.turnstile && gbTurnstileWidget !== null) {
      window.turnstile.reset(gbTurnstileWidget);
    }
  }

  async function requireTurnstileToken(containerId) {
    if (!securityConfig) {
      await initTurnstile(containerId);
    }
    if (!securityConfig || !securityConfig.turnstile_enabled) return "";
    if (!window.turnstile || gbTurnstileWidget === null) {
      await initTurnstile(containerId);
    }
    if (!window.turnstile || gbTurnstileWidget === null) {
      throw new Error("人机验证没有加载出来，请刷新页面或关闭广告拦截后再试");
    }
    const token = getTurnstileToken();
    if (!token) {
      throw new Error("请先完成人机验证");
    }
    return token;
  }

  function getClientInfo() {
    var ua = navigator.userAgent;
    var os = "Unknown";
    if (/Windows/.test(ua)) os = "Win";
    else if (/Mac/.test(ua)) os = "Mac";
    else if (/Linux/.test(ua)) os = "Linux";
    else if (/Android/.test(ua)) os = "Android";
    else if (/iPhone|iPad/.test(ua)) os = "iOS";

    var browser = "Unknown";
    if (/Edg\//.test(ua)) browser = "Edge";
    else if (/Chrome\//.test(ua)) browser = "Chrome";
    else if (/Firefox\//.test(ua)) browser = "Firefox";
    else if (/Safari\//.test(ua)) browser = "Safari";

    return os + "/" + browser;
  }


  /* =============================================
     GitHub 登录态 (localStorage)
     ============================================= */
  function getUser() {
    try {
      const raw = localStorage.getItem("gb_user");
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function setUser(user) {
    localStorage.setItem("gb_user", JSON.stringify(user));
  }

  /* OAuth 回调: URL 带 ?gh_login=... 时写入; ?oauth_error=... 时提示 */
  function checkOAuthCallback() {
    const params = new URLSearchParams(window.location.search);
    if (params.has("gh_login")) {
      const name = params.get("gh_login");
      setUser({
        name: name,
        avatar: "https://github.com/" + name + ".png",
        url: "https://github.com/" + name,
        user_type: "github"
      });
      window.history.replaceState({}, "", window.location.pathname);
    } else if (params.has("oauth_error")) {
      window._oauthError = params.get("oauth_error");
      window.history.replaceState({}, "", window.location.pathname);
    }
  }


  /* =============================================
     渲染: 登录 / 发言区域
     ============================================= */
  function renderAuthBar() {
    const container = document.getElementById("gbAuthBar");
    if (!container) return;

    const user = getUser();

    if (!user) {
      container.innerHTML = `
        <div class="gb-login-prompt">
          <button class="gb-github-btn" id="ghLoginBtn">
            <svg class="gb-gh-icon" viewBox="0 0 16 16" width="18" height="18" fill="currentColor">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/>
            </svg>
            使用 GitHub 授权留言
          </button>
          <div style="margin-top: 6px;">
            <button class="gb-guest-btn" id="guestLoginBtn">以游客身份继续</button>
          </div>
          <p class="gb-login-hint">登录后即可发表留言</p>
        </div>
      `;
      document.getElementById("ghLoginBtn").addEventListener("click", () => {
        // 重定向到后端 OAuth 入口, 后端会跳转到 GitHub 授权页
        window.location.href = API.getGitHubOAuthUrl();
      });

      document.getElementById("guestLoginBtn").addEventListener("click", () => {
        setUser({
          name: generateGuestId(),
          avatar: "assets/images/default_pfp.png",
          url: "",
          user_type: "guest"
        });
        renderAuthBar();
        renderStream();
      });

    } else {
      gbFormStartedAt = Date.now();
      container.innerHTML = `
        <div class="gb-compose">
          <div class="gb-compose-header">
            <img class="gb-compose-avatar" src="${escapeHtml(user.avatar)}" alt="${escapeHtml(user.name)}"
                 onerror="this.src='assets/images/pfp.png'">
            <span class="gb-compose-name">${escapeHtml(user.name)}</span>
            <button class="gb-logout-btn" id="gbLogout" title="退出登录">退出</button>
          </div>
          <div class="gb-compose-body">
            <textarea class="gb-textarea" id="gbTextarea" maxlength="200" placeholder="${user.user_type === 'guest' ? '匿名访客 (Guest)' : '写点什么吧~（支持换行）'}"></textarea>
            <input type="text" id="gbWebsite" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px;opacity:0;" aria-hidden="true">
            <div class="gb-turnstile" id="gbTurnstile"></div>
            <div class="gb-compose-footer">
              <span class="gb-char-count"><span id="gbCharCurrent">0</span>/200</span>
              <button class="gb-submit-btn" id="gbSubmitBtn">发送留言</button>
            </div>
          </div>
        </div>
      `;

      const textarea = document.getElementById("gbTextarea");
      const charDisplay = document.getElementById("gbCharCurrent");
      textarea.addEventListener("input", () => {
        charDisplay.textContent = textarea.value.length;
      });

      document.getElementById("gbSubmitBtn").addEventListener("click", async () => {
        const content = textarea.value.trim();
        if (!content) return;
        const btn = document.getElementById("gbSubmitBtn");
        await submitMessage(content, btn);
      });

      document.getElementById("gbLogout").addEventListener("click", () => {
        localStorage.removeItem("gb_user");
        renderAuthBar();
      });

      initTurnstile("gbTurnstile");
    }
  }


  /* =============================================
     提交留言 → API
     ============================================= */
  async function submitMessage(content, btn) {
    const originalText = btn.textContent;
    btn.textContent = "发送中...";
    btn.disabled = true;
    btn.classList.add("loading");

    try {
      const user = getUser();

      if (user && user.user_type === "guest") {
        const lastGuestPost = localStorage.getItem("gb_last_guest_post");
        if (lastGuestPost && Date.now() - parseInt(lastGuestPost, 10) < 60000) {
          showAlert("游客留言过于频繁，请等待一分钟后再发 (>_<)", false);
          btn.textContent = originalText;
          btn.disabled = false;
          btn.classList.remove("loading");
          return;
        }
        if (!confirm("游客留言无法在日后进行编辑或删除，确定发送吗？")) {
          btn.textContent = originalText;
          btn.disabled = false;
          btn.classList.remove("loading");
          return;
        }
        localStorage.setItem("gb_last_guest_post", Date.now().toString());
      }

      const safeUser = user ? {
        ...user,
        url: /^https?:\/\//i.test(user.url) ? user.url : ""
      } : user;

      const turnstileToken = await requireTurnstileToken("gbTurnstile");

      await API.postMessage({
        content: content,
        user: safeUser,
        client_info: getClientInfo(),
        turnstile_token: turnstileToken,
        website: document.getElementById("gbWebsite") ? document.getElementById("gbWebsite").value : "",
        form_started_at: gbFormStartedAt
      });

      showAlert("留言已上墙！♥", true);
      document.getElementById("gbTextarea").value = "";
      document.getElementById("gbCharCurrent").textContent = "0";
      await renderStream();
      resetTurnstile();

    } catch (err) {
      resetTurnstile();
      showAlert(err.message || "提交出错了，请稍后再试 (>_<)", false);
    } finally {
      btn.textContent = originalText;
      btn.disabled = false;
      btn.classList.remove("loading");
    }
  }

  function showAlert(msg, success) {
    const old = document.querySelector(".gb-alert");
    if (old) old.remove();

    const el = document.createElement("div");
    el.className = "gb-alert" + (success ? " success" : " error");
    el.textContent = msg;

    const bar = document.getElementById("gbAuthBar");
    bar.parentElement.insertBefore(el, bar.nextSibling);

    setTimeout(() => el.classList.add("show"), 10);
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.remove(), 300);
    }, 3000);
  }


  /* =============================================
     渲染: 留言流
     ============================================= */
  async function renderStream() {
    const container = document.getElementById("gbStream");
    if (!container) return;

    const messages = await fetchMessages();

    container.innerHTML = "";

    if (messages.length === 0) {
      container.innerHTML = `
        <div class="gb-empty">
          <div class="gb-empty-icon">(◕ᴗ◕✿)</div>
          <p>还没有留言，来做第一个吧！</p>
        </div>`;
      return;
    }

    messages.forEach((msg, i) => {
      const card = document.createElement("div");
      card.className = "gb-card" + (msg.user.user_type === "guest" ? " is-guest" : "");
      card.style.animationDelay = `${i * 0.06}s`;

      const guestTagHtml = msg.user.user_type === "guest" ? '<span class="gb-guest-tag">Guest</span>' : '';
      const ownerTagHtml = msg.is_admin ? '<span class="gb-owner-tag">OWNER</span>' : '';
      const pinnedTagHtml = msg.pinned ? '<span class="gb-pinned-tag">📌 置顶</span>' : '';
      const isGuestLink = msg.user.user_type === "guest";

      const adminActionsHtml = `
        <div class="admin-actions" style="display:${isAdminMode ? 'flex' : 'none'};">
          <button class="admin-btn admin-btn-delete" data-uuid="${escapeHtml(msg.uuid || '')}">删除</button>
          <button class="admin-btn admin-btn-pin" data-uuid="${escapeHtml(msg.uuid || '')}">${msg.pinned ? '取消置顶' : '置顶'}</button>
          <button class="admin-btn admin-btn-reply" data-uuid="${escapeHtml(msg.uuid || '')}">回复</button>
        </div>
      `;

      // 回复区
      let repliesHtml = "";
      if (msg.replies && msg.replies.length > 0) {
        const repliesContent = msg.replies.map(r => `
          <div class="gb-reply">
            <div class="gb-reply-header">
              <a class="gb-reply-author" ${r.user.user_type === "guest" ? "" : `href="${safeUrl(r.user.url)}" target="_blank" rel="noopener"`}>
                <img class="gb-reply-avatar" src="${escapeHtml(r.user.avatar)}" alt="${escapeHtml(r.user.name)}"
                     onerror="this.src='assets/images/pfp.png'">
                <span class="gb-reply-name">${escapeHtml(r.user.name)}</span>
              </a>
              <time class="gb-reply-date">${escapeHtml(r.date)}</time>
              ${r.is_admin ? '<span class="gb-owner-tag" style="font-size: 9px; padding: 1px 3px;">OWNER</span>' : ''}
              ${r.user.user_type === "guest" ? '<span class="gb-guest-tag" style="font-size: 9px; padding: 1px 3px;">Guest</span>' : ''}
            </div>
            <div class="gb-reply-body">${nl2br(r.content)}</div>
          </div>
        `).join("");

        repliesHtml = `
          <div class="gb-replies-wrap" data-expanded="false">
            <button class="gb-replies-toggle">展开 ${msg.replies.length} 条回复</button>
            <div class="gb-replies-list">${repliesContent}</div>
          </div>
        `;
      }

      card.innerHTML = `
        ${adminActionsHtml}
        <div class="gb-card-header">
          <a class="gb-author" ${isGuestLink ? "" : `href="${safeUrl(msg.user.url)}" target="_blank" rel="noopener"`}>
            <img class="gb-avatar" src="${escapeHtml(msg.user.avatar)}" alt="${escapeHtml(msg.user.name)}"
                 onerror="this.src='assets/images/pfp.png'">
            <span class="gb-username">${escapeHtml(msg.user.name)}</span>
          </a>
          ${ownerTagHtml}
          ${pinnedTagHtml}
          <time class="gb-date">${escapeHtml(msg.date)}</time>
          ${guestTagHtml}
        </div>
        <div class="gb-content">${nl2br(msg.content)}</div>
        ${repliesHtml}
      `;

      container.appendChild(card);
    });

    // 绑定回复展开折叠
    bindRepliesToggle();
    // 绑定管理员操作
    if (isAdminMode) bindAdminActions();
  }


  /* =============================================
     管理员操作绑定
     ============================================= */
  function bindAdminActions() {
    // 删除
    document.querySelectorAll(".admin-btn-delete").forEach(btn => {
      btn.addEventListener("click", async function () {
        const uuid = this.dataset.uuid;
        if (!confirm("确定删除这条留言？")) return;
        try {
          await API.adminDeleteMessage(uuid);
          showAlert("已删除", true);
          await renderStream();
        } catch (e) {
          showAlert("删除失败: " + e.message, false);
        }
      });
    });

    // 置顶
    document.querySelectorAll(".admin-btn-pin").forEach(btn => {
      btn.addEventListener("click", async function () {
        const uuid = this.dataset.uuid;
        try {
          const res = await API.adminPinMessage(uuid);
          showAlert(res.message, true);
          await renderStream();
        } catch (e) {
          showAlert("操作失败: " + e.message, false);
        }
      });
    });

    // 回复
    document.querySelectorAll(".admin-btn-reply").forEach(btn => {
      btn.addEventListener("click", async function () {
        const uuid = this.dataset.uuid;
        const content = prompt("输入回复内容:");
        if (!content || !content.trim()) return;
        try {
          await API.adminReplyMessage(uuid, content.trim());
          showAlert("回复成功", true);
          await renderStream();
        } catch (e) {
          showAlert("回复失败: " + e.message, false);
        }
      });
    });
  }


  /* =============================================
     回复展开 / 折叠
     ============================================= */
  function bindRepliesToggle() {
    document.querySelectorAll(".gb-replies-toggle").forEach(btn => {
      btn.addEventListener("click", function () {
        const wrap = this.parentElement;
        const expanded = wrap.dataset.expanded === "true";
        const list = wrap.querySelector(".gb-replies-list");

        if (expanded) {
          list.style.maxHeight = list.scrollHeight + "px";
          requestAnimationFrame(() => {
            list.style.maxHeight = "0";
          });
          wrap.dataset.expanded = "false";
          const count = list.querySelectorAll(".gb-reply").length;
          this.textContent = `展开 ${count} 条回复`;
        } else {
          list.style.maxHeight = list.scrollHeight + "px";
          list.addEventListener("transitionend", function handler() {
            list.style.maxHeight = "none";
            list.removeEventListener("transitionend", handler);
          });
          wrap.dataset.expanded = "true";
          this.textContent = "收起回复";
        }
      });
    });
  }


  /* =============================================
     初始化
     ============================================= */
  document.addEventListener("DOMContentLoaded", async () => {
    checkOAuthCallback();

    // 检查管理员登录状态
    if (API.isAdminLoggedIn()) {
      try {
        await API.adminVerify();
        isAdminMode = true;
      } catch (_) {
        API.adminLogout();
      }
    }

    renderAuthBar();
    await renderStream();

    // 显示 OAuth 错误提示
    if (window._oauthError) {
      showAlert("GitHub 授权失败: " + window._oauthError, false);
      delete window._oauthError;
    }
  });

})();
