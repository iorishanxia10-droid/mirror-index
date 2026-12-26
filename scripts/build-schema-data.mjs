import { writeFile } from "node:fs/promises";

// スキーマ構築の人格コストとアチーブメントを Eldritch Tools から取得して schema-data.js を作り直す。
// アチーブメントは英語しか配信されないので下の規則で和訳し、合う規則が無い文は英語のまま載せる。
const ASSETS = "https://limbus-assets.eldritchtools.com/data";

async function json(name) {
  const response = await fetch(`${ASSETS}/${name}.json`);
  if (!response.ok) throw new Error(`${response.status}: ${name}.json`);
  return response.json();
}

const names = {
  Burn: "火傷", Bleed: "出血", Tremor: "振動", Rupture: "破裂", Sinking: "沈潜", Poise: "呼吸", Charge: "充電",
  Slash: "斬撃", Pierce: "貫通", Blunt: "打撃",
  "Yi Sang": "イサン", Faust: "ファウスト", "Don Quixote": "ドンキホーテ", "Ryōshū": "良秀", Meursault: "ムルソー", "Hong Lu": "ホンル",
  Heathcliff: "ヒースクリフ", Ishmael: "イシュメール", Rodion: "ロージャ", Sinclair: "シンクレア", Outis: "ウーティス", Gregor: "グレゴール",
  "H Corp.": "H社", "The House of Spiders": "蜘蛛の巣", "Blade Lineage": "剣契", Sisyphe: "シーシュポス", "La Manchaland": "ラ・マンチャランド",
  "The Thumb": "親指", "The Index": "人差し指", "The Middle": "中指", "The Ring": "薬指", "Dawn Office": "夜明事務所", "Wedge Office": "ウェッジ事務所",
  Packs: "パック", Identities: "人格"
};
const categories = { Clears: "クリア", Bosses: "ボス", Loadout: "編成", Cohesion: "完成", Crafting: "構築", Obstacles: "苦難", Combat: "戦闘" };
const boss = "第5スキーマのボス戦闘をクリア";
const rules = [
  [/^Clear Schema (\d) Boss Encounter( \{0\} time\(s\) \(cumulative\))?$/, (_, n, times) => `第${n}スキーマのボス戦闘を${times ? "累計{0}回" : ""}クリア`],
  [/^Clear Elite Encounter \{0\}.*$/, "精鋭戦闘を累計{0}回クリア"],
  [/^Clear Schema Boss Encounter \{0\}.*$/, "スキーマのボス戦闘を累計{0}回クリア"],
  [/^Clear with Jun as the Final Boss$/, "最終ボスがジュンの状態でクリア"],
  [/^Clear the Final Boss .*Music drifting.*$/, "イベントで「どこからか流れてくる音楽」の選択肢を選んで出現する最終ボスをクリア"],
  [/^Clear the Final Boss .*darkness closing in.*$/, "イベントで「迫ってくる暗闇、PDAで時間を確認する」の選択肢を選んで出現する最終ボスをクリア"],
  [/^Clear the Final Boss .*something barking.*$/, "イベントで「何かが吠える音」の選択肢を選んで出現する最終ボスをクリア"],
  [/^Clear the Final Boss .*Cut through the cumulus.*$/, "イベントで「積雲を切り裂く」の選択肢を選んで出現する最終ボスをクリア"],
  [/^Clear the Final Boss .*Follow the lullaby.*$/, "イベントで「子守唄を追う」の選択肢を選んで出現する最終ボスをクリア"],
  [/^Clear Schema 5 Boss Encounter with (\d+)\+ Uptie 4 IDs in the Team$/, `同期化4段階の人格を$1名以上編成して${boss}`],
  [/^Clear Schema 5 Boss Encounter with an Uptie 4 (.+) ID who has an E\.G\.O equipped in each of the ZAYIN ~ WAW slots$/, (_, s) => `同期化4段階の${names[s] || s}にZAYIN〜WAWのE.G.Oをすべて装着して${boss}`],
  [/^In a single run, clear Schema 5 Boss Encounter after Reshuffling (\w+) (\d+) times or more$/, (_, k, n) => `1回の探索で${names[k] || k}を${n}回以上更新して${boss}`],
  [/^In a single run, clear Schema 5 Boss Encounter without Reshuffling (\w+) even once$/, (_, k) => `1回の探索で${names[k] || k}を一度も更新せずに${boss}`],
  [/^Clear Schema 5 Boss Encounter with (\d+)\+ Temptation\(s\)$/, `誘惑を$1回以上利用して${boss}`],
  [/^Clear Schema 5 Boss Encounter after having visited (\d+)\+ Choice Events.*$/, `イベントに$1回以上入って${boss}（ボスが変わるイベントは除く）`],
  [/^Clear Schema 5 Boss Encounter with the Identities from the starting Randomized Team.*$/, `自動編成で最初に組まれた人格のまま${boss}（待機人員は対象外、入れ替えると達成不可）`],
  [/^Clear Schema 5 Boss Encounter after choosing \[Get on the bus\.\].*$/, `イベント「空のバス停」で「バスに乗る」を選んで${boss}`],
  [/^Clear Schema 5 Boss Encounter with (\d+)\+ (\w+) Keyword IDs in the Team$/, (_, n, k) => `${names[k] || k}キーワードの人格を${n}名以上編成して${boss}`],
  [/^Clear Schema 5 Boss Encounter with (\d+)\+ IDs that have (\d+)\+ (\w+) Skills$/, (_, n, m, k) => `${names[k] || k}スキルを${m}つ以上持つ人格を${n}名以上編成して${boss}`],
  [/^Clear Schema 5 Boss Encounter with (\d+)\+ "(.+)" IDs in the Team$/, (_, n, k) => `「${names[k] || k}」の人格を${n}名以上編成して${boss}`],
  [/^Clear Schema 5 Boss Encounter \{0\} time\(s\) in runs started as Randomized Team$/, "自動編成で始めた探索で第5スキーマのボス戦闘を{0}回クリア"],
  [/^Clear Schema 5 Boss Encounter as a Manual Team .*Cost higher than (\d)$/, `手動編成で、コスト$1を超える人格を初期編成に入れずに${boss}`],
  [/^Clear Schema 5 Boss at Craftpower lower than.*$/, `推奨構築力より低い構築力で${boss}`],
  [/^Clear Schema 5 Boss Encounter at ([\d,]+)\+ Craftpower$/, `構築力$1以上で${boss}`],
  [/^Clear Schema 5 Boss Encounter while with Obstacle\(s\)$/, `苦難がある状態で${boss}`],
  [/^Clear Schema 5 Boss Encounter while with Schema 5's Schema Deformation$/, `第5スキーマのスキーマ歪曲がある状態で${boss}`],
  [/^Clear Schema 5 Boss Encounter while with Obstacle\(s\) and Schema 5's Schema Deformation$/, `苦難と第5スキーマのスキーマ歪曲がある状態で${boss}`],
  [/^Clear up to Schema 5 Boss Encounter without Retries$/, "再挑戦せずに第5スキーマのボス戦闘までクリア"],
  [/^Clear Schema 5 Boss Encounter while with (\d+)\+ Schema Deformation\(s\)$/, `スキーマ歪曲が$1つ以上ある状態で${boss}`],
  [/^Clear Schema 5 Boss Encounter without any Schema Deformations$/, `スキーマ歪曲がない状態で${boss}`],
  [/^Defeat at least (\d+) enemies with the same Identity in a single Encounter$/, "1回の戦闘で、同じ人格で敵を$1体以上倒す"],
  [/^In a single run, defeat at least (\d+) enemies with the same Identity$/, "1回の探索で、同じ人格で敵を$1体以上倒す"],
  [/^Clear Schema 5 Boss Encounter with a single Identity dealing (\d+)% or more.*$/, `1人格で味方の総ダメージの$1%以上を与えて${boss}`],
  [/^Defeat (\d+) or more enemies with a single E\.G\.O use$/, "E.G.Oを1回使って敵を$1体以上倒す"],
  [/^Clear Schema 5 Boss Encounter after using E\.G\.O (\d+) or more times$/, `E.G.Oを$1回以上使って${boss}`],
  [/^Clear Schema Boss Encounter without any ally deaths$/, "味方が一人も死亡せずにスキーマのボス戦闘をクリア"],
  [/^Clear up to Schema 5 Boss Encounter with (\d+) or fewer ally deaths in a single run$/, "1回の探索で、味方の死亡を$1回以下に抑えて第5スキーマのボス戦闘までクリア"],
  [/^Clear Boss Encounter after canceling Mine, .*$/, "黒雲会のボス Mine のスキル「Battō Shisei」を2回以上キャンセルしてボス戦闘をクリア"]
];

function translate(text) {
  const rule = rules.find(([pattern]) => pattern.test(text));
  return rule ? text.replace(...rule) : text;
}

const [schema, source] = await Promise.all([json("schema"), json("schema_achievements")]);
const costs = Object.fromEntries(Object.entries(schema.ids).map(([id, { cost }]) => [id, cost]));
const order = Object.keys(categories);
const rank = name => (order.indexOf(name) + 1) || order.length + 1;
const achievements = Object.entries(source).filter(([, items]) => Array.isArray(items)).sort(([a], [b]) => rank(a) - rank(b)).map(([name, items]) => ({
  name: categories[name] || name,
  items: items.map(({ text, points, values }) => ({ text: translate(text), en: text, points, values }))
}));

const all = achievements.flatMap(category => category.items);
if (Object.keys(costs).length < 190 || all.length < 50) throw new Error(`スキーマデータ不足: ${Object.keys(costs).length}人格 / ${all.length}実績`);
const missing = all.filter(item => item.text === item.en);
if (missing.length) console.log(`::warning::未翻訳のアチーブメント ${missing.length}件: ${missing.map(item => item.en).join(" | ")}`);
await writeFile("schema-data.js", `window.SCHEMA_DATA = ${JSON.stringify({ costs, achievements }, null, 1)};\n`);
console.log(`OK: ${Object.keys(costs).length} costs / ${all.length} achievements`);
