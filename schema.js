(() => {
  "use strict";

  const { costs, achievements } = window.SCHEMA_DATA;
  const $ = id => document.getElementById(id);
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const identities = window.IDENTITY_DATA.map(identity => ({ ...identity, cost: costs[identity.id] }))
    .sort((a, b) => (a.cost ?? 99) - (b.cost ?? 99) || a.id.localeCompare(b.id));

  $("schemaSinner").append(...[...new Set([...identities].sort((a, b) => a.id.localeCompare(b.id)).map(identity => identity.sinner))].map(name => new Option(name, name)));
  $("schemaCost").append(...[...new Set(Object.values(costs))].sort((a, b) => a - b).map(cost => new Option(`コスト ${cost}`, cost)));

  function renderIdentities() {
    const query = $("schemaSearch").value.normalize("NFKC").trim().toLowerCase();
    const sinner = $("schemaSinner").value;
    const cost = $("schemaCost").value;
    const found = identities.filter(identity => (!sinner || identity.sinner === sinner) && (!cost || String(identity.cost) === cost)
      && `${identity.name} ${identity.sinner} ${identity.keywords.join(" ")} ${identity.affiliations.join(" ")}`.normalize("NFKC").toLowerCase().includes(query));
    $("schemaCount").textContent = `${found.length}人格`;
    const groups = new Map();
    for (const identity of found) {
      const cost = identity.cost ?? "不明";
      groups.set(cost, [...(groups.get(cost) || []), identity]);
    }
    $("schemaIdentities").innerHTML = [...groups].map(([cost, members]) => `<section><h3>コスト <strong>${cost}</strong><span>${members.length}人格</span></h3><ul>${members.map(identity => `<li><img src="https://limbus-assets.eldritchtools.com/assets/identities/${identity.id}_gacksung_profile.webp" alt="" loading="lazy">${window.MIRROR_INDEX.isNew(identity.date) ? '<span class="new-badge">NEW</span>' : ""}<strong>${escape(identity.name)}</strong><span>${escape(identity.sinner)}</span></li>`).join("")}</ul></section>`).join("");
  }

  $("schemaAchievements").innerHTML = achievements.map(({ name, items }) => {
    const total = items.flatMap(item => item.points).reduce((sum, point) => sum + point, 0);
    return `<details open><summary><h3>${escape(name)}</h3><span>${items.length}項目 · ${total}pt</span></summary><ul>${items.map(({ text, en, points, values }) => `<li><div><p>${escape(text.replace("{0}", values.join(" / ")))}</p>${text === en ? "" : `<small lang="en">${escape(en.replace("{0}", values.join(" / ")))}</small>`}</div><strong>${points.join(" / ")}<span>pt</span></strong></li>`).join("")}</ul></details>`;
  }).join("");

  for (const id of ["schemaSearch", "schemaSinner", "schemaCost"]) $(id).addEventListener("input", renderIdentities);
  renderIdentities();
})();
