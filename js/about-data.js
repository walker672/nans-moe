/**
 * about-data.js
 * 关于页数据层 — 从 API 获取
 */

var aboutContent = "";
var aboutSkills = [];

/**
 * 初始化: 从 API 加载关于页内容
 */
async function loadAboutData() {
  try {
    const data = await API.getAbout();
    aboutContent = data.content || "";
    aboutSkills = data.skills || [];
  } catch (e) {
    console.warn("[about-data] API 请求失败:", e.message);
    aboutContent = "";
    aboutSkills = [];
  }
}
