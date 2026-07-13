/**
 * about-loader.js
 * 从 API 获取关于页数据 → 渲染 Markdown 正文 + 技能标签云
 * 复用 marked.js (需在 HTML 中先引入)
 */

(function () {
  "use strict";

  /* =============================================
     配置 marked.js
     ============================================= */
  function configureMd() {
    if (typeof marked === "undefined") return;
    marked.setOptions({
      breaks: true,
      gfm: true
    });
  }

  /* =============================================
     自定义代码块渲染 (复用 post.html 的 VS Code 风格)
     ============================================= */
  function customRenderer() {
    const renderer = new marked.Renderer();

    renderer.code = function (code, lang) {
      const language = lang || "";
      const escaped = code
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

      return `<div class="code-block">
        ${language ? `<span class="code-lang">${language}</span>` : ""}
        <button class="code-copy-btn" onclick="copyCode(this)">复制</button>
        <pre><code class="language-${language}">${escaped}</code></pre>
      </div>`;
    };

    renderer.image = function (href, title, text) {
      const cap = text || title || "";
      return `<figure class="post-figure">
        <img src="${href}" alt="${cap}" loading="lazy">
        ${cap ? `<figcaption>${cap}</figcaption>` : ""}
      </figure>`;
    };

    return renderer;
  }


  /* =============================================
     渲染: Markdown 正文
     ============================================= */
  function renderContent() {
    const container = document.getElementById("aboutContent");
    if (!container) return;
    if (typeof marked === "undefined" || !aboutContent) {
      container.innerHTML = '<p style="color:#bba3ad;">正在加载内容...</p>';
      return;
    }

    configureMd();
    const html = marked.parse(aboutContent.trim(), { renderer: customRenderer() });
    container.innerHTML = html;
  }


  /* =============================================
     渲染: 技能标签云
     ============================================= */
  function renderSkills() {
    const container = document.getElementById("aboutSkills");
    if (!container || !aboutSkills || aboutSkills.length === 0) return;

    container.innerHTML = aboutSkills.map(skill => {
      return `<span class="about-skill" data-cat="${skill.category}">${escapeHtml(skill.label)}</span>`;
    }).join("");
  }


  /* =============================================
     代码块复制按钮 (全局)
     ============================================= */
  window.copyCode = function (btn) {
    const pre = btn.parentElement.querySelector("pre code");
    if (!pre) return;
    const text = pre.textContent;

    navigator.clipboard.writeText(text).then(() => {
      btn.textContent = "已复制!";
      btn.classList.add("copied");
      setTimeout(() => {
        btn.textContent = "复制";
        btn.classList.remove("copied");
      }, 2000);
    }).catch(() => {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      btn.textContent = "已复制!";
      btn.classList.add("copied");
      setTimeout(() => {
        btn.textContent = "复制";
        btn.classList.remove("copied");
      }, 2000);
    });
  };


  /* =============================================
     工具
     ============================================= */
  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }


  /* =============================================
     初始化
     ============================================= */
  document.addEventListener("DOMContentLoaded", async () => {
    await loadAboutData();
    renderContent();
    renderSkills();
  });

})();
