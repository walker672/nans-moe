/**
 * api.js
 * 统一 API 客户端 — 所有页面共享
 * 在 HTML 中引入此文件即可使用全局 API 对象
 */

const API = (function () {
  "use strict";

  // ==========================================
  // 基础配置
  // ==========================================
  const BASE = "/api";  // 通过 Nginx 反向代理到 FastAPI

  async function request(path, options = {}) {
    let url = BASE + path;
    
    // 强制防缓存：给所有 GET 请求加时间戳参数，彻底绕过宝塔 Nginx 的静态缓存
    if (!options.method || options.method.toUpperCase() === 'GET') {
      url += (path.includes('?') ? '&' : '?') + '_t=' + Date.now();
    }
    
    // 强制标明不使用浏览器本地缓存
    const fetchOptions = { ...options, cache: 'no-store', credentials: 'same-origin' };

    const res = await fetch(url, fetchOptions);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      // FastAPI 的 422 validation error 返回的 detail 是数组, 需特殊处理
      let msg = err.detail;
      if (Array.isArray(msg)) {
        msg = msg.map(e => e.msg || JSON.stringify(e)).join("; ");
      }
      throw new Error(msg || "请求失败");
    }
    return res.json();
  }

  function authHeaders() {
    return {};
  }

  // ==========================================
  // 博客文章
  // ==========================================
  async function getPosts(page, size, tag) {
    let path = "/posts?page=" + (page || 1) + "&size=" + (size || 50);
    if (tag) path += "&tag=" + encodeURIComponent(tag);
    return request(path);
  }

  async function getPost(id) {
    return request("/post/" + encodeURIComponent(id));
  }

  async function getAdjacentPosts(id) {
    return request("/post/" + encodeURIComponent(id) + "/adjacent");
  }

  async function getPostTags() {
    return request("/posts/tags");
  }

  // ==========================================
  // 留言板
  // ==========================================
  async function getMessages(limit) {
    let path = "/messages";
    if (limit) path += "?limit=" + limit;
    return request(path);
  }

  async function postMessage(data) {
    return request("/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  }

  // ==========================================
  // 友链
  // ==========================================
  async function getLinks() {
    return request("/links");
  }

  async function getMyLinkInfo() {
    return request("/links/my-info");
  }

  async function applyLink(data) {
    return request("/links/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  }

  // ==========================================
  // 动态
  // ==========================================
  async function getLogs() {
    return request("/logs");
  }

  // ==========================================
  // 作品
  // ==========================================
  async function getWorks(category) {
    let path = "/works";
    if (category && category !== "全部") path += "?category=" + encodeURIComponent(category);
    return request(path);
  }

  async function getWorkCategories() {
    return request("/works/categories");
  }

  // ==========================================
  // 项目仓库
  // ==========================================
  async function getArchives() {
    return request("/archives");
  }

  // ==========================================
  // 关于页
  // ==========================================
  async function getAbout() {
    return request("/about");
  }

  async function getSecurityConfig() {
    return request("/security/config");
  }

  // ==========================================
  // GitHub OAuth
  // ==========================================
  function getGitHubOAuthUrl() {
    return BASE + "/oauth/github";
  }

  async function getGitHubClientId() {
    return request("/oauth/github/client-id");
  }

  // ==========================================
  // 管理员
  // ==========================================
  async function adminLogin(username, password) {
    const data = await request("/NNNroom404/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    return data;
  }

  async function adminVerify() {
    return request("/NNNroom404/verify", {
      headers: authHeaders(),
    });
  }

  async function adminDeleteMessage(uuid) {
    return request("/NNNroom404/messages/" + uuid, {
      method: "DELETE",
      headers: authHeaders(),
    });
  }

  async function adminPinMessage(uuid) {
    return request("/NNNroom404/messages/" + uuid + "/pin", {
      method: "PATCH",
      headers: authHeaders(),
    });
  }

  async function adminReplyMessage(uuid, content) {
    return request("/NNNroom404/messages/" + uuid + "/reply", {
      method: "POST",
      headers: { ...authHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
  }

  async function adminGetLinkApplies(status) {
    let path = "/NNNroom404/link-applies";
    if (status) path += "?status=" + status;
    return request(path, { headers: authHeaders() });
  }

  async function adminReviewLink(siteUrl, action) {
    return request("/NNNroom404/link-applies/review", {
      method: "PATCH",
      headers: { ...authHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ action, site_url: siteUrl }),
    });
  }

  async function adminChangePassword(oldPwd, newPwd) {
    return request("/NNNroom404/password", {
      method: "PATCH",
      headers: { ...authHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ old_password: oldPwd, new_password: newPwd }),
    });
  }

  function adminLogout() {
    request("/NNNroom404/logout", { method: "POST" }).catch(() => {});
  }

  function isAdminLoggedIn() {
    return true;
  }

  // ==========================================
  // 公开接口
  // ==========================================
  return {
    getPosts, getPost, getAdjacentPosts, getPostTags,
    getMessages, postMessage,
    getLinks, getMyLinkInfo, applyLink,
    getLogs,
    getWorks, getWorkCategories,
    getArchives,
    getAbout,
    getSecurityConfig,
    getGitHubOAuthUrl, getGitHubClientId,
    adminLogin, adminVerify, adminLogout, isAdminLoggedIn,
    adminDeleteMessage, adminPinMessage, adminReplyMessage,
    adminGetLinkApplies, adminReviewLink, adminChangePassword,
  };
})();
