/**
 * works-data.js
 * 作品集数据层 — 从 API 获取
 */

var worksData = [];

/**
 * 初始化: 从 API 加载作品列表
 */
async function loadWorksData() {
  try {
    worksData = await API.getWorks();
  } catch (e) {
    console.warn("[works-data] API 请求失败:", e.message);
    worksData = [];
  }
}
