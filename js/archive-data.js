/**
 * archive-data.js
 * 项目仓库数据层 — 从 API 获取
 */

var archiveData = [];

/**
 * 初始化: 从 API 加载项目列表
 */
async function loadArchiveData() {
  try {
    archiveData = await API.getArchives();
  } catch (e) {
    console.warn("[archive-data] API 请求失败:", e.message);
    archiveData = [];
  }
}
