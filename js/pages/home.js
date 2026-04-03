/**
 * Home: three personas + deep links into modules.
 * MVP: marketing copy is minimal; primary job is route discovery.
 */
export function renderHome(root) {
  root.innerHTML = `
    <section class="hero">
      <h2>今天想怎么和食物做朋友？</h2>
      <p>旅行点菜、忌口安心、日常口味成长——都在本地完成演示闭环。</p>
      <div class="user-pills">
        <a href="#/menu">国际旅行者 · 看懂菜单</a>
        <a href="#/menu">饮食限制 · 风险检查</a>
        <a href="#/taste">美食爱好者 · 口味地图</a>
      </div>
    </section>
    <div class="card">
      <h2>推荐动线（2 分钟跑通）</h2>
      <ol class="small-note" style="padding-left:1.25rem;margin:0;color:var(--text);">
        <li>在 <strong>菜单透镜</strong> 粘贴菜名 → 看解释 → 保存“吃过记录”。</li>
        <li>打开 <strong>口味地图</strong> 看标签是否更新。</li>
        <li>在 <strong>成长推荐</strong> 看 Safe / Stretch 是否变化。</li>
        <li><strong>反思日志</strong> 生成本周卡片；<strong>意义匹配</strong> 试玩匹配模拟器。</li>
      </ol>
    </div>
  `;
}
