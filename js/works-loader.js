/**
 * works-loader.js
 * 从 API 获取作品数据 → 渲染瀑布流卡片 + 分类筛选 + 图片淡入 + 灯箱
 */

(function () {
  "use strict";

  /* =============================================
     状态
     ============================================= */
  let activeCategory = "全部";


  /* =============================================
     渲染: 分类标签栏
     ============================================= */
  function renderFilters() {
    const bar = document.getElementById("worksFilterBar");
    if (!bar) return;

    const cats = ["全部"];
    worksData.forEach(w => {
      if (!cats.includes(w.category)) cats.push(w.category);
    });

    bar.innerHTML = "";
    cats.forEach(cat => {
      const btn = document.createElement("button");
      btn.className = "works-filter-btn" + (cat === activeCategory ? " active" : "");
      btn.textContent = cat;
      btn.addEventListener("click", () => {
        if (cat === activeCategory) return;
        activeCategory = cat;
        bar.querySelectorAll(".works-filter-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        renderCards();
      });
      bar.appendChild(btn);
    });
  }


  /* =============================================
     渲染: 瀑布流卡片
     ============================================= */
  function renderCards() {
    const grid = document.getElementById("worksGrid");
    if (!grid) return;

    const filtered = activeCategory === "全部"
      ? worksData
      : worksData.filter(w => w.category === activeCategory);

    grid.classList.add("works-grid-exit");

    setTimeout(() => {
      grid.innerHTML = "";

      if (filtered.length === 0) {
        grid.innerHTML = `
          <div class="works-empty">
            <div class="works-empty-icon">(˘・_・˘)</div>
            <p>这个分类还没有作品哦</p>
          </div>`;
        grid.classList.remove("works-grid-exit");
        return;
      }

      filtered.forEach((work, i) => {
        const card = document.createElement("div");
        card.className = "works-card";
        card.style.animationDelay = `${i * 0.06}s`;

        card.innerHTML = `
          <div class="works-card-img">
            <img src="${work.image}" alt="${escapeHtml(work.title)}" loading="lazy">
            <div class="works-card-overlay">
              <span class="works-overlay-text">查看详情</span>
            </div>
          </div>
          <div class="works-card-body">
            <h3 class="works-card-title">${escapeHtml(work.title)}</h3>
            <p class="works-card-desc">${escapeHtml(work.description)}</p>
            <span class="works-card-cat">${escapeHtml(work.category)}</span>
          </div>
        `;

        card.querySelector(".works-card-img").addEventListener("click", () => {
          openLightbox(work.image, work.title);
        });

        grid.appendChild(card);
      });

      observeImages(grid);
      grid.classList.remove("works-grid-exit");
    }, 250);
  }


  /* =============================================
     图片懒加载淡入
     ============================================= */
  function observeImages(container) {
    const imgs = container.querySelectorAll(".works-card-img img");
    if (!("IntersectionObserver" in window)) {
      imgs.forEach(img => img.classList.add("loaded"));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          if (img.complete) {
            img.classList.add("loaded");
          } else {
            img.addEventListener("load", () => img.classList.add("loaded"), { once: true });
          }
          observer.unobserve(img);
        }
      });
    }, { rootMargin: "100px" });

    imgs.forEach(img => observer.observe(img));
  }


  /* =============================================
     灯箱 (Lightbox)
     ============================================= */
  function openLightbox(src, title) {
    let lb = document.getElementById("worksLightbox");
    if (!lb) {
      lb = document.createElement("div");
      lb.id = "worksLightbox";
      lb.className = "works-lightbox";
      lb.innerHTML = `
        <div class="works-lb-backdrop"></div>
        <div class="works-lb-content">
          <img src="" alt="" id="worksLbImg">
          <button class="works-lb-close">&times;</button>
        </div>
      `;
      document.body.appendChild(lb);

      lb.querySelector(".works-lb-backdrop").addEventListener("click", closeLightbox);
      lb.querySelector(".works-lb-close").addEventListener("click", closeLightbox);
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && lb.classList.contains("active")) closeLightbox();
      });
    }

    document.getElementById("worksLbImg").src = src;
    document.getElementById("worksLbImg").alt = title || "";
    lb.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    const lb = document.getElementById("worksLightbox");
    if (lb) {
      lb.classList.remove("active");
      document.body.style.overflow = "";
    }
  }


  /* =============================================
     工具函数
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
    await loadWorksData();
    renderFilters();
    renderCards();
  });

})();
