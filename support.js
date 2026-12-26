(() => {
  "use strict";

  const identities = window.IDENTITY_DATA;
  const gifts = window.GIFT_DATA;
  const packs = window.PACK_DATA;
  const { recommendations, giftRecommendations } = window.SUPPORT_RANKING;
  const sinners = ["イサン", "ファウスト", "ドンキホーテ", "良秀", "ムルソー", "ホンル", "ヒースクリフ", "イシュメール", "ロージャ", "シンクレア", "ウーティス", "グレゴール"];
  const sinColors = { "憤怒": "#c94343", "色欲": "#d87532", "怠惰": "#d7a63c", "暴食": "#65a650", "憂鬱": "#4779bd", "傲慢": "#315e88", "嫉妬": "#7650a7" };
  const keywordColors = { "火傷": "#d9683d", "出血": "#c94343", "振動": "#d7a63c", "破裂": "#65a650", "沈潜": "#4779bd", "呼吸": "#79b3ba", "充電": "#6f61bd" };
  const giftLabels = { Burn: "火傷", Bleed: "出血", Tremor: "振動", Rupture: "破裂", Sinking: "沈潜", Poise: "呼吸", Charge: "充電", Slash: "斬撃", Pierce: "貫通", Blunt: "打撃", Keywordless: "その他" };
  const roman = { 1: "Ⅰ", 2: "Ⅱ", 3: "Ⅲ", 4: "Ⅳ", 5: "Ⅴ", EX: "EX" };
  const $ = id => document.getElementById(id);
  const image = identity => `https://limbus-assets.eldritchtools.com/assets/identities/${identity.id}_gacksung_profile.webp`;
  const giftImage = gift => `https://limbus-assets.eldritchtools.com/assets/gifts/${encodeURIComponent(gift.imageKey)}.webp`;
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));

  sinners.forEach(sinner => {
    const option = document.createElement("option");
    option.value = option.textContent = sinner;
    $("soloSinner").append(option);
  });

  function chooseSinner() {
    const sinner = $("soloSinner").value;
    const select = $("soloIdentity");
    const options = identities.filter(identity => identity.sinner === sinner).sort((a, b) => b.date.localeCompare(a.date)).map(identity => {
      const option = document.createElement("option");
      option.value = identity.id;
      option.textContent = `${window.MIRROR_INDEX.isNew(identity.date) ? "【NEW】" : ""}${identity.name}`;
      return option;
    });
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = sinner ? "人格を選択" : "先に囚人を選択";
    select.replaceChildren(placeholder, ...options);
    select.disabled = !sinner;
    render(null);
  }

  function tag(text, color) {
    return `<span class="data-tag" style="--tag:${color || "var(--strong-line)"}">${escape(text)}</span>`;
  }

  function render(identity) {
    $("soloPreview").hidden = !identity;
    $("supportEmpty").hidden = Boolean(identity);
    $("supportContent").hidden = !identity;
    if (!identity) return;

    const keywordTags = identity.keywords.map(keyword => tag(keyword, keywordColors[keyword])).join("");
    const affiliationTags = (identity.affiliations || []).map(value => tag(value)).join("");
    $("soloPreview").innerHTML = `<img class="solo-portrait" src="${image(identity)}" alt=""><h3>${escape(identity.name)}</h3><p>${escape(identity.sinner)} · ${identity.physical.map(type => `${type}撃`).join(" / ") || "攻撃属性なし"}</p><div class="tag-row">${tag(`S3 ${identity.s3}`, sinColors[identity.s3])}${keywordTags}${affiliationTags}</div>`;
    $("soloPreview").querySelector("img").onerror = event => event.currentTarget.hidden = true;

    const groups = recommendations(identity, identities);
    $("supportOverview").innerHTML = `<strong>${escape(identity.name)}の単騎プラン</strong><p>S1・S2をS3へ交換する前提です。共鳴サポートはS3の${escape(identity.s3)}だけで判定し、保有条件は鏡ギフトで資源を確保できるものとして比較しています。</p>`;
    $("soloGiftRecommendations").replaceChildren(...giftRecommendations(identity, gifts).map(giftCard));
    $("supportRecommendations").replaceChildren(...groups.map(supportGroup));
  }

  function giftSource(gift) {
    if (gift.fusion) return "固定合成";
    if (gift.exclusiveTo?.length) return `限定: ${gift.exclusiveTo.map(id => packs[id]?.name || id).join(" / ")}`;
    const limited = gift.effect.match(/^限定ギフト：([^\n]+)/);
    if (limited) return `限定: ${limited[1]}`;
    return "汎用入手";
  }

  function giftCard({ gift, reasons }, index) {
    const card = document.createElement("article");
    card.className = "solo-gift-card";
    card.innerHTML = `
      <div class="solo-gift-head"><span class="gift-rank-number">${index + 1}</span><img src="${giftImage(gift)}" alt="" loading="lazy"><div><h3>${escape(gift.names[0])}</h3><p>${escape(giftLabels[gift.keyword] || gift.keyword)} · ${roman[gift.tier] || gift.tier} · ${escape(giftSource(gift))}</p></div></div>
      <div class="match-reasons">${reasons.map(reason => `<span class="match-reason">${escape(reason)}</span>`).join("")}</div>
      <p class="solo-gift-effect">${escape(gift.effect)}</p>
      <button class="add-plan-button" type="button">取得計画に追加</button>`;
    card.querySelector("img").onerror = event => event.currentTarget.hidden = true;
    const button = card.querySelector("button");
    if (window.MIRROR_INDEX?.hasGift(gift.id)) {
      button.textContent = "取得計画に追加済み";
      button.disabled = true;
    }
    button.onclick = () => {
      if (!window.MIRROR_INDEX?.addGift(gift.id)) return;
      button.textContent = "取得計画に追加済み";
      button.disabled = true;
    };
    return card;
  }

  function supportGroup({ sinner, candidates }) {
    const section = document.createElement("section");
    section.className = "support-sinner-group";
    section.innerHTML = `<div class="support-sinner-head"><h3>${escape(sinner)}</h3><span>候補 ${candidates.length}件</span></div><div class="support-candidate-list"></div>`;
    section.querySelector(".support-candidate-list").replaceChildren(...candidates.map(supportCard));
    return section;
  }

  function supportCard({ candidate, score, ready, starter, reasons }, index) {
    const card = document.createElement("article");
    card.className = `support-card${index === 0 ? " top-support" : ""}`;
    const requirements = Object.entries(candidate.support.requirements).map(([sin, count]) => `<span style="color:${sinColors[sin]}">${escape(sin)}${count}</span>`).join("＋") || "条件なし";
    const rank = !ready ? "共鳴不可" : score >= 13 ? "最適" : score >= 8 ? "好相性" : "候補";
    card.innerHTML = `
      <img src="${image(candidate)}" alt="" loading="lazy">
      <div>
        <div class="support-card-head"><div><h3><span class="candidate-number">${index + 1}</span>${escape(candidate.name)}</h3><p>${escape(candidate.physical.map(type => `${type}撃`).join(" / "))}</p></div><div class="match-badges">${starter ? '<span class="starter-badge">初期人格</span>' : ""}<span class="match-rank">${rank}</span></div></div>
        <p class="passive-name">${escape(candidate.support.name)} <span class="passive-condition">［${escape(candidate.support.condition)}：${requirements}］</span></p>
        <p class="passive-effect">${escape(candidate.support.effect)}</p>
        <div class="match-reasons">${reasons.map(reason => `<span class="match-reason">${escape(reason)}</span>`).join("")}</div>
        <a class="wiki-link" href="${candidate.wiki}" target="_blank" rel="noreferrer">${candidate.wiki.includes("wikiwiki.jp") ? "Wiki" : "Limbus Company Tools"}で人格を確認</a>
      </div>`;
    card.querySelector("img").onerror = event => event.currentTarget.hidden = true;
    return card;
  }

  $("soloSinner").onchange = chooseSinner;
  $("soloIdentity").onchange = event => render(identities.find(identity => identity.id === event.target.value));

  const tools = ["new", "gift", "support", "star", "cost", "achievement"];
  function showTool(tool) {
    if (!tools.includes(tool)) tool = "gift";
    tools.forEach(name => $(`${name}Tool`).hidden = name !== tool);
    $("giftMobileNav").hidden = $("hero").hidden = tool !== "gift";
    window.MIRROR_INDEX.redrawGlass();
    localStorage.setItem("mirror-index-tool", tool);
    document.querySelectorAll(".tool-tab").forEach(tab => {
      tab.classList.toggle("active", tab.dataset.tool === tool);
      tab.setAttribute("aria-pressed", String(tab.dataset.tool === tool));
    });
  }
  $("settingsOpen").onclick = () => $("settingsDialog").showModal();
  $("settingsDialog").onclick = event => { if (event.target === $("settingsDialog")) $("settingsDialog").close(); };
  document.querySelectorAll(".tool-tab").forEach(button => button.onclick = () => {
    showTool(button.dataset.tool);
    $("settingsDialog").close();
    $(`${button.dataset.tool}Tool`).scrollIntoView();
  });
  showTool(localStorage.getItem("mirror-index-tool"));
})();
