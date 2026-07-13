/**
 * archive-loader.js
 * 从 API 获取项目数据 → 渲染项目卡片网格
 */

(function () {
  "use strict";

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function renderProjects() {
    const grid = document.getElementById("archiveGrid");
    if (!grid) return;

    if (!archiveData || archiveData.length === 0) {
      grid.innerHTML = `
        <div class="archive-empty">
          <div class="archive-empty-icon">(　˘ω˘ )zzz</div>
          <p>暂时还没有项目，敬请期待。</p>
        </div>`;
      return;
    }

    grid.innerHTML = "";

    archiveData.forEach((proj, i) => {
      const card = document.createElement("div");
      card.className = "archive-card";
      card.style.animationDelay = `${i * 0.06}s`;

      const tagsHtml = proj.tags
        .map(t => `<span class="archive-tag">${escapeHtml(t)}</span>`)
        .join("");

      card.innerHTML = `
        <h3 class="archive-card-title">${escapeHtml(proj.title)}</h3>
        <div class="archive-card-tags">${tagsHtml}</div>
        <p class="archive-card-desc">${escapeHtml(proj.desc)}</p>
        <div class="archive-card-action">
          <a href="${escapeHtml(proj.link)}" target="_blank" rel="noopener" class="archive-card-link">
            查看详情 →
          </a>
        </div>
      `;

      grid.appendChild(card);
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    await loadArchiveData();
    renderProjects();
  });

})();
