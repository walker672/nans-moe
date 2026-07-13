/**
 * guestbook-data.js
 * 留言板数据层 — 从 API 获取
 * 可被 guestbook.html 和主页 Chatbox 同时引用
 */

var guestbookData = [];

/**
 * fetchMessages — 通用获取函数
 * 可被主页 Chatbox 和留言板页面共同调用
 * @param {number} [limit] - 限制返回条数 (不传则返回全部)
 * @returns {Promise<Array>} 留言数组 (按日期倒序, 置顶优先)
 */
async function fetchMessages(limit) {
  try {
    const data = await API.getMessages(limit);
    guestbookData = data;
    return data;
  } catch (e) {
    console.warn("[guestbook-data] API 请求失败:", e.message);
    return [];
  }
}
