/**
 * links-data.js
 * 友链数据层 — 从 API 获取
 */

var linksData = [];

var myLinkInfo = {
  name: "NNNullptr",
  link: "https://xnmoe.com",
  desc: "古早风个人网站",
  avatar: "assets/images/pfp.png"
};

/**
 * 初始化: 从 API 加载友链列表和站长信息
 */
async function loadLinksData() {
  try {
    const [links, myInfo] = await Promise.all([
      API.getLinks(),
      API.getMyLinkInfo()
    ]);
    linksData = links || [];
    if (myInfo && myInfo.name) {
      myLinkInfo = myInfo;
    }
  } catch (e) {
    console.warn("[links-data] API 请求失败:", e.message);
    linksData = [];
  }
}
