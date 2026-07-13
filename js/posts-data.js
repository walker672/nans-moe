/**
 * posts-data.js
 * 文章数据层 — 从 API 获取，保持全局变量兼容
 */

var postsData = [];

/**
 * 初始化: 从 API 加载文章列表 (不含 body)
 * 调用方在 DOMContentLoaded 中应先 await 此函数
 */
async function loadPostsData() {
  try {
    const res = await API.getPosts(1, 50);
    postsData = res.items || [];
  } catch (e) {
    console.warn("[posts-data] API 请求失败, 使用空数据:", e.message);
    postsData = [];
  }
}

/**
 * 通过 ID 查找文章 (从 API 获取完整内容)
 * @param {string} id - 文章 ID，如 "post_001"
 * @returns {Promise<object|null>}
 */
async function getPostById(id) {
  try {
    return await API.getPost(id);
  } catch (e) {
    console.warn("[posts-data] 获取文章失败:", e.message);
    return null;
  }
}

/**
 * 获取相邻文章（上一篇 / 下一篇）
 * @param {string} currentId
 * @returns {Promise<{ prev: object|null, next: object|null }>}
 */
async function getAdjacentPosts(currentId) {
  try {
    return await API.getAdjacentPosts(currentId);
  } catch (e) {
    console.warn("[posts-data] 获取相邻文章失败:", e.message);
    return { prev: null, next: null };
  }
}
