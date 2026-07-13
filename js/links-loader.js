/**
 * links-loader.js
 * 友链页面渲染: 卡片网格 + 分页 + 名片复制 + 申请表单 → API
 */

(function () {
  "use strict";

  /* =============================================
     配置
     ============================================= */
  const PER_PAGE = 8;
  let currentPage = 1;
  let totalPages = 1;
  let securityConfig = null;
  let linkTurnstileWidget = null;
  let linkFormStartedAt = Date.now();


  /* =============================================
     工具函数
     ============================================= */
  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function safeUrl(url) {
    if (!url) return "#";
    try {
      const u = new URL(url, window.location.origin);
      if (u.protocol === "http:" || u.protocol === "https:") return url;
    } catch (_) {}
    return "#";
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
    container.innerHTML = '<div class="link-turnstile-error">' + escapeHtml(message) + '</div>';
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
      linkTurnstileWidget = window.turnstile.render(container, {
        sitekey: securityConfig.turnstile_site_key,
      });
      return true;
    } catch (_) {
      showTurnstileStatus(containerId, "人机验证渲染失败，请检查 Turnstile 域名配置");
      return false;
    }
  }

  function getTurnstileToken() {
    if (!securityConfig || !securityConfig.turnstile_enabled || !window.turnstile || linkTurnstileWidget === null) return "";
    return window.turnstile.getResponse(linkTurnstileWidget);
  }

  function resetTurnstile() {
    if (window.turnstile && linkTurnstileWidget !== null) {
      window.turnstile.reset(linkTurnstileWidget);
    }
  }

  async function requireTurnstileToken(containerId) {
    if (!securityConfig) {
      await initTurnstile(containerId);
    }
    if (!securityConfig || !securityConfig.turnstile_enabled) return "";
    if (!window.turnstile || linkTurnstileWidget === null) {
      await initTurnstile(containerId);
    }
    if (!window.turnstile || linkTurnstileWidget === null) {
      throw new Error("人机验证没有加载出来，请刷新页面或关闭广告拦截后再试");
    }
    const token = getTurnstileToken();
    if (!token) {
      throw new Error("请先完成人机验证");
    }
    return token;
  }

  function copyText(text, tipEl) {
    navigator.clipboard.writeText(text).then(() => {
      showTip(tipEl);
    }).catch(() => {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showTip(tipEl);
    });
  }

  function showTip(el) {
    if (!el) return;
    el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 1500);
  }


  /* =============================================
     渲染: 友链卡片网格 + 分页
     ============================================= */
  function renderFriends() {
    const grid = document.getElementById("friendsGrid");
    const pagination = document.getElementById("friendsPagination");
    if (!grid) return;

    totalPages = Math.max(1, Math.ceil(linksData.length / PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * PER_PAGE;
    const pageData = linksData.slice(start, start + PER_PAGE);

    grid.innerHTML = "";

    if (linksData.length === 0) {
      grid.innerHTML = `
        <div class="friends-empty">
          <div class="friends-empty-icon">(◕ᴗ◕✿)</div>
          <p>还没有友链，快来成为第一个吧！</p>
        </div>`;
      if (pagination) pagination.innerHTML = "";
      return;
    }

    pageData.forEach((friend, i) => {
      const avatarUrl = safeUrl(friend.avatar);
      const card = document.createElement("a");
      card.className = "friend-card";
      card.href = safeUrl(friend.link);
      card.target = "_blank";
      card.rel = "noopener";
      card.style.animationDelay = `${i * 0.06}s`;

      card.innerHTML = `
        <img class="friend-avatar" src="${escapeHtml(avatarUrl === "#" ? "assets/images/default_pfp.png" : avatarUrl)}" alt="${escapeHtml(friend.name)}" loading="lazy">
        <div class="friend-info">
          <span class="friend-name">${escapeHtml(friend.name)}</span>
          <span class="friend-desc">${escapeHtml(friend.desc)}</span>
        </div>
      `;

      grid.appendChild(card);
    });

    renderPagination(pagination);
  }


  /* =============================================
     渲染: 分页组件
     ============================================= */
  function renderPagination(container) {
    if (!container) return;
    if (totalPages <= 1) {
      container.innerHTML = "";
      return;
    }

    let html = "";
    html += `<button class="friends-page-btn" data-page="prev" ${currentPage === 1 ? "disabled" : ""}>← Prev</button>`;
    for (let p = 1; p <= totalPages; p++) {
      html += `<button class="friends-page-btn ${p === currentPage ? "active" : ""}" data-page="${p}">${p}</button>`;
    }
    html += `<button class="friends-page-btn" data-page="next" ${currentPage === totalPages ? "disabled" : ""}>Next →</button>`;

    container.innerHTML = html;

    container.querySelectorAll(".friends-page-btn").forEach(btn => {
      btn.addEventListener("click", function () {
        const val = this.dataset.page;
        if (val === "prev" && currentPage > 1) currentPage--;
        else if (val === "next" && currentPage < totalPages) currentPage++;
        else if (!isNaN(val)) currentPage = parseInt(val);
        renderFriends();
        document.getElementById("friendsGrid").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }


  /* =============================================
     渲染: "交换名片" 区
     ============================================= */
  function initMyCard() {
    const nameEl = document.getElementById("myName");
    const linkEl = document.getElementById("myLink");
    const descEl = document.getElementById("myDesc");

    if (nameEl) nameEl.textContent = myLinkInfo.name;
    if (linkEl) linkEl.textContent = myLinkInfo.link;
    if (descEl) descEl.textContent = myLinkInfo.desc;

    document.querySelectorAll("[data-copy]").forEach(btn => {
      btn.addEventListener("click", function () {
        const key = this.dataset.copy;
        const text = myLinkInfo[key] || "";
        const tip = this.querySelector(".copy-tip");
        copyText(text, tip);
      });
    });

    const dlBtn = document.getElementById("downloadAvatar");
    if (dlBtn) {
      dlBtn.addEventListener("click", function (e) {
        e.preventDefault();
        const a = document.createElement("a");
        a.href = myLinkInfo.avatar;
        a.download = "NNNullptr-avatar.png";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      });
    }
  }


  /* =============================================
     表单: 友链申请 → API
     ============================================= */
  function initForm() {
    const form = document.getElementById("linkForm");
    if (!form) return;
    linkFormStartedAt = Date.now();

    form.addEventListener("submit", async function (e) {
      e.preventDefault();

      const siteName = form.querySelector("[name='siteName']").value.trim();
      const siteUrl = form.querySelector("[name='siteUrl']").value.trim();
      const siteDesc = form.querySelector("[name='siteDesc']").value.trim();
      const siteAvatar = form.querySelector("[name='siteAvatar']").value.trim();

      if (!siteName || !siteUrl || !siteDesc) {
        showFormAlert("请填写所有必填项哦 (｡>﹏<｡)");
        return;
      }

      try {
        const parsedUrl = new URL(siteUrl);
        if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
          throw new Error();
        }
      } catch (_) {
        showFormAlert("网站链接格式不对呢，需要以 http(s):// 开头");
        return;
      }

      if (siteAvatar) {
        try {
          const parsedAvatar = new URL(siteAvatar);
          if (parsedAvatar.protocol !== "http:" && parsedAvatar.protocol !== "https:") {
            throw new Error();
          }
        } catch (_) {
          showFormAlert("头像链接格式不对呢，需要以 http(s):// 开头");
          return;
        }
      }

      const submitBtn = form.querySelector(".form-submit-btn");
      const originalText = submitBtn.textContent;
      submitBtn.textContent = "发送中...";
      submitBtn.disabled = true;
      submitBtn.classList.add("loading");

      try {
        const turnstileToken = await requireTurnstileToken("linkTurnstile");

        await API.applyLink({
          site_name: siteName,
          site_url: siteUrl,
          site_desc: siteDesc,
          site_avatar: siteAvatar,
          turnstile_token: turnstileToken,
          website: form.querySelector("[name='website']") ? form.querySelector("[name='website']").value : "",
          form_started_at: linkFormStartedAt,
        });
        showFormAlert("申请已发送，等待南酱审核~ ♥", true);
        form.reset();
        resetTurnstile();
      } catch (err) {
        resetTurnstile();
        showFormAlert(err.message || "提交出错了，请稍后再试 (>_<)");
      } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
        submitBtn.classList.remove("loading");
      }
    });
  }

  function showFormAlert(msg, success) {
    const old = document.querySelector(".form-alert");
    if (old) old.remove();

    const alert = document.createElement("div");
    alert.className = "form-alert" + (success ? " success" : " error");
    alert.textContent = msg;
    const form = document.getElementById("linkForm");
    form.parentElement.insertBefore(alert, form.nextSibling);

    setTimeout(() => alert.classList.add("show"), 10);
    setTimeout(() => {
      alert.classList.remove("show");
      setTimeout(() => alert.remove(), 300);
    }, 3000);
  }


  /* =============================================
     初始化
     ============================================= */
  document.addEventListener("DOMContentLoaded", async () => {
    await loadLinksData();
    renderFriends();
    initMyCard();
    initForm();
    initTurnstile("linkTurnstile");
  });

})();
