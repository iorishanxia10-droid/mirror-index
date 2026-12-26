(() => {
  "use strict";

  // 割れた鏡。ヒーローの破片には最近実装された人格を映し、同じひびを背景全体へ伸ばす
  const NS = "http://www.w3.org/2000/svg";
  const hero = document.getElementById("mirror");
  const glass = document.getElementById("glass");
  const VIEW = { width: 520, height: 400, x: 236, y: 214 };
  const RINGS = [17, 186, 340, 600, 980, 1600, 2600];
  const RAYS = 9;

  // 乱数は固定の種なので、毎回同じ割れ方になる
  function shatter(cx, cy, scale) {
    let seed = 90417;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const angles = Array.from({ length: RAYS }, (_, i) => (i + random() * .78) / RAYS * Math.PI * 2);
    // 各輪はひびの線上の点と、その間の点を交互に持つ。間の点の半径をばらして縁をぎざぎざにする
    const rings = RINGS.map((radius, level) => angles.flatMap((angle, i) => {
      const next = angles[(i + 1) % RAYS] + (i === RAYS - 1 ? Math.PI * 2 : 0);
      const spread = level ? .5 : .9;
      const at = (a, size) => [cx + Math.cos(a) * radius * scale * size, cy + Math.sin(a) * radius * scale * size];
      return [at(angle + (random() - .5) * .14, 1.2 - random() * spread), at(angle + (next - angle) * (.25 + random() * .5), 1.12 - random() * spread)];
    }));
    return rings.map((ring, level) => angles.map((_, i) => {
      const side = points => [points[i * 2], points[i * 2 + 1], points[(i * 2 + 2) % (RAYS * 2)]];
      return { points: [...(level ? side(rings[level - 1]) : [[cx, cy]]), ...side(ring).reverse()], tone: random() };
    }));
  }

  function el(name, attributes, parent) {
    const node = document.createElementNS(NS, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    parent?.append(node);
    return node;
  }

  const path = points => points.map(point => point.map(value => value.toFixed(1)).join()).join(" ");

  function inset(points, gap) {
    const x = points.reduce((sum, point) => sum + point[0], 0) / points.length;
    const y = points.reduce((sum, point) => sum + point[1], 0) / points.length;
    return points.map(([px, py]) => {
      const length = Math.hypot(px - x, py - y) || 1;
      return [px - (px - x) / length * gap, py - (py - y) / length * gap];
    });
  }

  function drawHero() {
    const newest = [...window.IDENTITY_DATA].sort((a, b) => b.date.localeCompare(a.date)).slice(0, RAYS);
    const [core, faces] = shatter(VIEW.x, VIEW.y, 1);
    const defs = el("defs", {}, hero);
    defs.innerHTML = '<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0b1022" stop-opacity=".45"/></linearGradient>';
    faces.forEach(({ points, tone }, i) => {
      const shape = path(inset(points, 3));
      const xs = points.map(point => point[0]);
      const ys = points.map(point => point[1]);
      const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      el("polygon", { points: shape }, el("clipPath", { id: `shard${i}` }, defs));
      const angle = Math.atan2(ys[4] - VIEW.y, xs[4] - VIEW.x);
      const shard = el("g", { class: "shard", style: `--dx:${(Math.cos(angle) * 34).toFixed(0)}px;--dy:${(Math.sin(angle) * 34).toFixed(0)}px;--turn:${((tone - .5) * 16).toFixed(1)}deg` }, hero);
      el("polygon", { points: shape, class: "shard-glass" }, shard);
      const image = el("image", { href: `https://limbus-assets.eldritchtools.com/assets/identities/${newest[i].id}_gacksung_profile.webp`, x: (Math.min(...xs) + Math.max(...xs) - size) / 2, y: (Math.min(...ys) + Math.max(...ys) - size) / 2, width: size, height: size, preserveAspectRatio: "xMidYMid slice", "clip-path": `url(#shard${i})` }, shard);
      image.onerror = () => image.remove();
      el("polygon", { points: shape, class: "shard-edge" }, shard);
    });
    core.forEach(({ points, tone }) => el("polygon", { points: path(inset(points, 1.5)), class: "shard-core", "fill-opacity": (.25 + tone * .6).toFixed(2) }, hero));
  }

  let drawnWidth = 0;
  function drawGlass() {
    // スマホのアドレスバーの出入り(高さだけの変化)では描き直さない
    if (innerWidth === drawnWidth) return;
    drawnWidth = innerWidth;
    const box = hero.getBoundingClientRect();
    const visible = box.width > 0;
    const scale = visible ? box.width / VIEW.width : Math.min(1, innerWidth / 900);
    const x = visible ? box.left + VIEW.x * scale : innerWidth * .82;
    const y = visible ? box.top + scrollY + VIEW.y * scale : 90;
    const levels = shatter(x, y, scale);
    glass.replaceChildren();
    levels.slice(visible ? 2 : 0).flat().forEach(({ points, tone }) => el("polygon", { points: path(points), "fill-opacity": (tone * .5).toFixed(2) }, glass));
  }

  drawHero();
  drawGlass();
  addEventListener("resize", drawGlass);
  window.MIRROR_INDEX.redrawGlass = () => { drawnWidth = 0; drawGlass(); };
  hero.parentElement.onclick = () => document.querySelector('[data-tool="new"]').click();
})();
