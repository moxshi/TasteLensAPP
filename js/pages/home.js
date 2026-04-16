/**
 * Home: Taste Profile screen — iOS-style redesign.
 * Logic unchanged; only HTML structure updated.
 */
export function renderHome(root) {
  root.innerHTML = `
    <div class="hero">
      <p style="font-size:0.8125rem;color:var(--muted);margin:0 0 4px;font-weight:500;">Welcome back, Karina</p>
      <h2>Your Taste Profile</h2>
    </div>

    <div class="taste-profile-card">
      <div class="taste-gradient-blob" aria-hidden="true">
        <div class="taste-star"></div>
      </div>
      <div class="taste-profile-body">
        <p class="taste-profile-desc">
          You tend to prefer soft, savory dishes with layered flavor — umami-forward with gentle heat and rich texture.
        </p>
        <a href="#/menu" class="btn btn-full" style="text-decoration:none;display:flex;justify-content:center;">
          Chat with TasteLens
        </a>
      </div>
    </div>

    <div class="card">
      <h2>Quick Start</h2>
      <ol class="small-note" style="padding-left:1.25rem;margin:0;color:var(--text-2);line-height:2;">
        <li>Go to <strong>Chat</strong> — paste a dish name → get an AI explanation → save it.</li>
        <li>Open <strong>Archive</strong> to see your taste tags accumulate.</li>
        <li>Check <strong>For You</strong> for Safe &amp; Stretch recommendations.</li>
      </ol>
    </div>

    <div class="user-pills">
      <a href="#/menu">🌏 International Traveler · Decode the menu</a>
      <a href="#/menu">🚫 Dietary Restrictions · Risk check</a>
      <a href="#/taste">🗺️ Food Explorer · Taste map</a>
    </div>
  `;
}
