import { readFile, writeFile } from "node:fs/promises";

// ギフト・合成・パックは Eldritch Tools、日本語名と効果は LimbusCompany攻略 Wiki から取得して data.js を作り直す。
// 使い方: node scripts/build-gift-data.mjs [gifts.json] [md_theme_packs.json] [wiki.html]
const ASSETS = "https://limbus-assets.eldritchtools.com/data";
const WIKI_URL = "https://wikiwiki.jp/lcbwiki/" + encodeURIComponent("鏡ダンジョン") + "/" + encodeURIComponent("E.G.Oギフト");

async function source(path, url) {
  if (path) return readFile(path, "utf8");
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, { headers: { "user-agent": "Mozilla/5.0" } });
    if (response.ok) return response.text();
    if (response.status !== 429 || attempt === 3) throw new Error(`${response.status}: ${url}`);
    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
  }
}

function text(html) {
  return html
    .replace(/<br[^>]*>/gi, "\n")
    .replace(/<a[^>]*class="note_super[^>]*>[\s\S]*?<\/a>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, value) => String.fromCodePoint(parseInt(value, 16)))
    .replace(/&#(\d+);/g, (_, value) => String.fromCodePoint(Number(value)))
    .replace(/&nbsp;|&ensp;|&emsp;/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim();
}

const [giftPath, packPath, wikiPath] = process.argv.slice(2);
const eldritch = JSON.parse(await source(giftPath, `${ASSETS}/gifts.json`));
const themePacks = JSON.parse(await source(packPath, `${ASSETS}/md_theme_packs.json`));
// Wiki に拒否された日(403など)は、前回の日本語のまま Eldritch 側だけ更新する
const wiki = await source(wikiPath, WIKI_URL).catch(error => {
  console.log(`::warning::Wiki を取得できないため前回の日本語を使います: ${error.message}`);
  return null;
});

// Wiki で引けないギフトは前回の data.js の日本語を引き継ぐ
const previous = { window: {} };
new Function("window", await readFile("data.js", "utf8").catch(() => ""))(previous.window);
const old = previous.window.GIFT_DATA || {};

// Wiki の各行: 番号 | 画像+日本語名 | 罪 | ランク | 価格 | 強化 | 効果 | 入手 | キーワード
// Wiki の表記ゆれを揃える（おすすめ判定が文面を読むため）
const tidy = effect => effect.replace(/【([^】\n]+専用効果)】/g, "[$1]").replace(/(量|威力|レベル)[ \u00a0]+\+/g, "$1+");
const rows = new Map();
for (const [, row] of (wiki || "").matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
  const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]);
  const number = cells.length >= 7 && text(cells[0]);
  if (!/^(\d+|EX\w+)$/.test(number) || rows.has(number)) continue;
  rows.set(number, { number, name: text(cells[1]), tier: text(cells[3]).normalize("NFKC"), effect: tidy(text(cells[6])) });
}

// Wiki には英語名もゲームIDも無く、番号は ID と途中からずれる。そこで日本語名が分かっているギフトを目印にし、
// 目印に挟まれた残りは、並び順・個数・ランクがすべて合うときだけ対応させる
const nameKey = name => name.normalize("NFKC").replace(/[\s「」『』・、。,.!?:：]/g, "");
const romanTier = { 1: "I", 2: "II", 3: "III", 4: "IV", 5: "V" };
const byName = new Map();
for (const id of Object.keys(eldritch)) {
  const name = old[id] && nameKey(old[id].names[0]);
  if (name) byName.set(name, byName.has(name) ? null : id);
}
const jp = new Map();
for (const row of rows.values()) {
  row.id = byName.get(nameKey(row.name));
  if (row.id) jp.set(row.id, row);
}
const numbered = [...rows.values()].filter(row => /^\d+$/.test(row.number)).sort((a, b) => a.number - b.number);
const ids = Object.keys(eldritch).sort((a, b) => a - b);
let run = [];
let from = 0;
for (const row of [...numbered, { id: Infinity }]) {
  if (!row.id) { run.push(row); continue; }
  const between = ids.filter(id => Number(id) > from && Number(id) < Number(row.id) && !jp.has(id));
  if (run.length && run.length === between.length && run.every((item, i) => item.tier === (romanTier[eldritch[between[i]].tier] || eldritch[between[i]].tier))) {
    run.forEach((item, i) => jp.set(between[i], item));
  } else if (run.length) {
    console.log(`::warning::Wiki と対応が取れないギフト: ${run.map(item => `${item.number} ${item.name}`).join(", ")} / 候補ID: ${between.join(", ")}`);
  }
  run = [];
  from = Number(row.id);
}
if (wiki !== null && jp.size < 300) throw new Error(`Wiki のギフト表と対応が取れません: ${jp.size}件`);

// 前回の data.js に無かったギフトには、見つけた日(JST)を追加日として残す
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const hasOld = Object.keys(old).length > 0;

const gifts = {};
const missing = [];
for (const [id, gift] of Object.entries(eldritch)) {
  const enName = gift.names[0];
  const kept = old[id]?.names?.[0] !== old[id]?.enName && old[id];
  const ja = jp.get(id) || (kept && { name: kept.names[0], effect: kept.effect });
  if (!ja) missing.push(`${id} ${enName}`);
  gifts[id] = {
    names: [ja?.name || enName],
    enName,
    effect: ja?.effect || (gift.search_desc || gift.descs.join("\n")).replace(/\n{2,}/g, "\n"),
    imageKey: gift.srcPath || enName,
    tier: gift.tier,
    keyword: gift.keyword,
    ...(gift.fusion && { fusion: true, recipes: gift.recipes }),
    ...(gift.exclusiveTo?.length && { exclusiveTo: gift.exclusiveTo }),
    ...(old[id]?.added ? { added: old[id].added } : hasOld && !old[id] && { added: today })
  };
}

const packs = Object.fromEntries(Object.entries(themePacks).map(([id, pack]) => [id, {
  category: pack.category, image: pack.image, name: pack.name, tags: pack.tags,
  ...(pack.exclusive_gifts?.length && { exclusive_gifts: pack.exclusive_gifts })
}]));

await writeFile("data.js", `window.GIFT_DATA=${JSON.stringify(gifts)};\nwindow.PACK_DATA=${JSON.stringify(packs)};\n`);
console.log(`data.js: ${Object.keys(gifts).length} gifts / ${Object.keys(packs).length} packs`);
if (missing.length) console.log(`日本語なし(英語のまま) ${missing.length}件:\n${missing.join("\n")}`);
