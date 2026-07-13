/**
 * logs-data.js
 * 动态数据层 — 从 API 获取
 */

var logsData = [];

/**
 * 初始化: 从 API 加载动态列表
 */
async function loadLogsData() {
  try {
    logsData = await API.getLogs();
  } catch (e) {
    console.warn("[logs-data] API 请求失败:", e.message);
    logsData = [];
  }
}
