/**
 * logs-loader.js
 * 从 API 获取动态数据 → 渲染动态流 + 灯箱 + 复制链接
 */

(function () {
  "use strict";

  /* =============================================
     简易 Markdown: 加粗 / 链接 / 行内代码 / 换行
     ============================================= */
  function miniMarkdown(text) {
    let html = escapeHtml(text);
    html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/`(.+?)`/g, '<code class="log-inline-code">$1</code>');
    html = html.replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>'
    );
    html = html.replace(/\n/g, "<br>");
    return html;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }


  /* =============================================
     渲染动态流
     ============================================= */
  function renderLogs() {
    const container = document.getElementById("logsStream");
    if (!container) return;

    const hash = window.location.hash;

    container.innerHTML = "";

    if (!logsData || logsData.length === 0) {
      container.innerHTML = `
        <div class="logs-empty">
          <div class="logs-empty-icon">(  ˘ω˘ )zzz</div>
          <p>暂时还没有动态，过会儿再来看看吧。</p>
        </div>`;
      return;
    }

    logsData.forEach((log, i) => {
      const card = document.createElement("div");
      card.className = "log-card";
      card.id = "log-" + log.id;
      card.style.animationDelay = `${i * 0.07}s`;

      let imagesHtml = "";
      if (log.images && log.images.length > 0) {
        const count = Math.min(log.images.length, 3);
        const gridClass = "log-images log-images-" + count;
        imagesHtml = `<div class="${gridClass}">
          ${log.images.slice(0, 3).map((src, idx) =>
            `<div class="log-img-wrap" data-log-id="${log.id}" data-img-idx="${idx}">
              <img src="${src}" alt="" loading="lazy">
            </div>`
          ).join("")}
        </div>`;
      }

      card.innerHTML = `
        <div class="log-header">
          <div class="log-author">
            <img class="log-avatar" src="assets/images/pfp.png" alt="头像">
            <span class="log-nickname">南</span>
          </div>
          <div class="log-meta-right">
            <time class="log-time" data-id="${log.id}" title="点击复制动态链接">${log.time}</time>
            <span class="log-mood">${log.mood}</span>
            <span class="log-copied-tip">已复制!</span>
          </div>
        </div>
        <div class="log-body">${miniMarkdown(log.content)}</div>
        ${imagesHtml}
      `;

      container.appendChild(card);
    });

    bindTimestampCopy();
    bindImageLightbox();

    if (hash) {
      requestAnimationFrame(() => {
        const target = document.querySelector(hash);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          target.classList.add("log-card-highlight");
          setTimeout(() => target.classList.remove("log-card-highlight"), 2500);
        }
      });
    }
  }


  /* =============================================
     点击时间戳 → 复制动态链接
     ============================================= */
  function bindTimestampCopy() {
    document.querySelectorAll(".log-time").forEach(el => {
      el.addEventListener("click", function () {
        const id = this.dataset.id;
        const url = window.location.origin + window.location.pathname + "#log-" + id;
        const tip = this.parentElement.querySelector(".log-copied-tip");

        navigator.clipboard.writeText(url).then(() => {
          tip.classList.add("show");
          setTimeout(() => tip.classList.remove("show"), 1600);
        }).catch(() => {
          const ta = document.createElement("textarea");
          ta.value = url;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
          tip.classList.add("show");
          setTimeout(() => tip.classList.remove("show"), 1600);
        });
      });
    });
  }


  /* =============================================
     图片灯箱 (Lightbox)
     ============================================= */
  function bindImageLightbox() {
    let lightbox = document.getElementById("logLightbox");
    if (!lightbox) {
      lightbox = document.createElement("div");
      lightbox.id = "logLightbox";
      lightbox.className = "log-lightbox";
      lightbox.innerHTML = `
        <div class="log-lightbox-backdrop"></div>
        <div class="log-lightbox-content">
          <img src="" alt="" id="lightboxImg">
          <button class="log-lightbox-close">&times;</button>
          <button class="log-lightbox-prev">&lsaquo;</button>
          <button class="log-lightbox-next">&rsaquo;</button>
        </div>
      `;
      document.body.appendChild(lightbox);

      lightbox.querySelector(".log-lightbox-backdrop").addEventListener("click", closeLightbox);
      lightbox.querySelector(".log-lightbox-close").addEventListener("click", closeLightbox);

      document.addEventListener("keydown", (e) => {
        if (!lightbox.classList.contains("active")) return;
        if (e.key === "Escape") closeLightbox();
        if (e.key === "ArrowLeft") navigateLightbox(-1);
        if (e.key === "ArrowRight") navigateLightbox(1);
      });

      lightbox.querySelector(".log-lightbox-prev").addEventListener("click", () => navigateLightbox(-1));
      lightbox.querySelector(".log-lightbox-next").addEventListener("click", () => navigateLightbox(1));
    }

    let currentLogId = null;
    let currentImgIdx = 0;

    function openLightbox(logId, imgIdx) {
      currentLogId = logId;
      currentImgIdx = imgIdx;
      const log = logsData.find(l => l.id === parseInt(logId));
      if (!log || !log.images[imgIdx]) return;

      document.getElementById("lightboxImg").src = log.images[imgIdx];
      lightbox.classList.add("active");
      document.body.style.overflow = "hidden";

      const prevBtn = lightbox.querySelector(".log-lightbox-prev");
      const nextBtn = lightbox.querySelector(".log-lightbox-next");
      prevBtn.style.display = log.images.length > 1 ? "" : "none";
      nextBtn.style.display = log.images.length > 1 ? "" : "none";
    }

    function closeLightbox() {
      lightbox.classList.remove("active");
      document.body.style.overflow = "";
    }

    function navigateLightbox(dir) {
      const log = logsData.find(l => l.id === parseInt(currentLogId));
      if (!log) return;
      currentImgIdx = (currentImgIdx + dir + log.images.length) % log.images.length;
      document.getElementById("lightboxImg").src = log.images[currentImgIdx];
    }

    document.querySelectorAll(".log-img-wrap").forEach(wrap => {
      wrap.addEventListener("click", function () {
        openLightbox(this.dataset.logId, parseInt(this.dataset.imgIdx));
      });
    });
  }


  /* =============================================
     初始化
     ============================================= */
  document.addEventListener("DOMContentLoaded", async () => {
    await loadLogsData();
    renderLogs();
  });

})();
