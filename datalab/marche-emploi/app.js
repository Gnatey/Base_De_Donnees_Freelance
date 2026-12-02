/* Étude 01 — Marché de l'emploi Data
   Graphiques Observable Plot recalculés dans le navigateur à chaque filtre. */
(() => {
  "use strict";

  // Palette validée (ordre fixe) + encres de texte
  const C = {
    blue: "#2a78d6", light: "#a9c6ec", orange: "#eb6834", green: "#1baf7a",
    yellow: "#eda100", gray: "#b5b3ad", ink: "#0f1330", muted: "#5d6280", grid: "#e3e5ef",
  };
  const NB = " "; // espace fine insécable
  const pct = (v, d = 0) => (v * 100).toFixed(d).replace(".", ",") + NB + "%";
  const int = (v) => d3.format(",")(v).replace(/,/g, NB);
  const keur = (v) => (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1).replace(".", ",") + NB + "k€";
  const median = (a) => d3.median(a);

  const SEN = ["Junior (0-2 ans)", "Confirmé (3-5 ans)", "Senior (5 ans et +)", "Non précisé"];
  const SEN_COLORS = [C.green, C.blue, C.orange, C.gray];
  const REMOTE = ["Hybride", "Télétravail complet", "Présentiel", "Non précisé"];
  const REMOTE_COLORS = [C.blue, C.green, C.orange, C.gray];

  let D, offers, skills;
  const state = { f: "", r: "", c: "" };

  const $ = (id) => document.getElementById(id);
  const widthOf = (el) => Math.max(260, Math.floor(el.getBoundingClientRect().width));
  const isNarrow = () => window.innerWidth < 640;

  const base = (el, extra = {}) => ({
    width: widthOf(el),
    style: { fontFamily: "Instrument Sans, system-ui, sans-serif", fontSize: "13px", color: C.muted, background: "transparent", overflow: "visible" },
    ...extra,
  });

  function mount(id, node) {
    const el = $(id);
    el.replaceChildren(node);
  }
  function message(id, text) {
    const p = document.createElement("p");
    p.className = "sub";
    p.style.padding = "28px 0";
    p.textContent = text;
    $(id).replaceChildren(p);
  }
  function table(id, head, rows) {
    const t = document.createElement("table");
    t.innerHTML = "<thead><tr>" + head.map((h) => `<th>${h}</th>`).join("") + "</tr></thead><tbody>" +
      rows.map((r) => "<tr>" + r.map((c) => `<td>${c}</td>`).join("") + "</tr>").join("") + "</tbody>";
    $(id).replaceChildren(t);
  }

  // ------------------------------------------------------------------ Faits (jeu complet)
  function facts() {
    const n = offers.length;
    const skillPct = (name) => {
      const i = skills.findIndex((s) => s.name === name);
      return offers.filter((o) => o.k.includes(i)).length / n;
    };
    const sal = offers.filter((o) => o.sal != null);
    const knownSen = offers.filter((o) => o.s !== "Non précisé");
    const knownRemote = offers.filter((o) => o.rp !== "Non précisé");
    const t = D.triage;
    const sorted = D.meta.n_received - (t.new || 0);
    const out = (t.rejected || 0) + (t.filtered || 0);
    const rejTotal = d3.sum(D.rejects, (d) => d.n);
    const rej = Object.fromEntries(D.rejects.map((d) => [d.reason, d.n]));
    const rate = (s) => { const x = D.sources.find((d) => d.source === s); return x ? x.kept / x.n : 0; };
    const days = Math.round((new Date(D.meta.to) - new Date(D.meta.from)) / 864e5) + 1;

    const F = {
      nReceived: int(D.meta.n_received), nOffers: int(n), nSkills: int(D.meta.n_skills), nDays: String(days),
      nSorted: int(sorted), pctOut: pct(out / sorted),
      pctSeniorRej: pct((rej["Trop senior"] || 0) / rejTotal),
      pSQL: pct(skillPct("SQL")), pPython: pct(skillPct("Python")), pPowerBI: pct(skillPct("Power BI")), pIA: pct(skillPct("IA / LLM")),
      pSal: pct(sal.length / n), medSal: keur(median(sal.map((o) => o.sal))),
      pJunior: pct(knownSen.filter((o) => o.s === "Junior (0-2 ans)").length / knownSen.length),
      pIDF: pct(offers.filter((o) => o.r === "Île-de-France").length / n),
      pHybrid: pct(knownRemote.filter((o) => o.rp === "Hybride").length / knownRemote.length),
      pFull: pct(knownRemote.filter((o) => o.rp === "Télétravail complet").length / knownRemote.length),
      rLinkedIn: pct(rate("LinkedIn")), rAdzuna: pct(rate("Adzuna")), rJooble: pct(rate("Jooble")),
    };
    document.querySelectorAll("[data-f]").forEach((el) => {
      const k = el.dataset.f;
      if (F[k] != null) el.textContent = F[k];
    });
  }

  // ------------------------------------------------------------------ Héros : barres = vraies fréquences de compétences
  function heroBars() {
    const counts = skills.map((s, i) => offers.filter((o) => o.k.includes(i)).length).slice(0, 44);
    const max = d3.max(counts);
    $("heroBars").innerHTML = counts.map((c, i) => `<i style="height:${(12 + 88 * c / max).toFixed(1)}%;animation-delay:${i * 22}ms"></i>`).join("");
  }

  // ------------------------------------------------------------------ Chapitre 1 (non filtré)
  function drawTriage() {
    const t = D.triage;
    const rows = [
      { k: "Retenues", n: (t.accepted || 0) + (t.analyzed || 0), color: C.blue },
      { k: "Écartées à la main", n: t.rejected || 0, color: C.orange },
      { k: "Filtrées automatiquement", n: t.filtered || 0, color: C.yellow },
      { k: "Pas encore triées", n: t.new || 0, color: C.gray },
    ];
    const total = d3.sum(rows, (d) => d.n);
    const el = $("cTriage");
    const node = Plot.plot(base(el, {
      height: 120, marginLeft: 0, marginRight: 0, marginTop: 8, marginBottom: 28,
      x: { domain: [0, total], tickFormat: (d) => int(d), ticks: 5, label: null },
      y: { axis: null },
      color: { domain: rows.map((d) => d.k), range: rows.map((d) => d.color), legend: false },
      marks: [
        Plot.barX(rows, Plot.stackX({ x: "n", fill: "k", insetRight: 2, y: () => "a", rx: 4,
          title: (d) => `${d.k}\n${int(d.n)} offres · ${pct(d.n / total)}`, tip: true })),
        Plot.text(rows, Plot.stackX({ x: "n", y: () => "a", text: (d) => (d.n / total > 0.09 ? int(d.n) : ""), fill: "white", fontWeight: 700, fontSize: 15 })),
      ],
    }));
    const legend = document.createElement("div");
    legend.style.cssText = "display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:8px;font-size:13.5px;color:" + C.ink;
    legend.innerHTML = rows.map((d) => `<span style="display:inline-flex;align-items:center;gap:6px"><i style="width:12px;height:12px;border-radius:3px;background:${d.color}"></i>${d.k} · ${int(d.n)}</span>`).join("");
    const wrap = document.createElement("div");
    wrap.append(node, legend);
    mount("cTriage", wrap);
    const sorted = total - (t.new || 0);
    $("rTriage").textContent = `Sur ${int(sorted)} offres triées, ${int(rows[0].n)} sont retenues, soit ${pct(rows[0].n / sorted)}.`;
  }

  function drawRejects() {
    const total = d3.sum(D.rejects, (d) => d.n);
    const rows = D.rejects.map((d) => ({ ...d, p: d.n / total }));
    const el = $("cRejects");
    mount("cRejects", Plot.plot(base(el, {
      height: 36 * rows.length + 30, marginLeft: 120, marginRight: 48,
      x: { axis: null, domain: [0, d3.max(rows, (d) => d.p) * 1.15] },
      y: { label: null, domain: rows.map((d) => d.reason), tickSize: 0 },
      marks: [
        Plot.barX(rows, { x: "p", y: "reason", fill: (d) => (d.reason === "Trop senior" ? C.orange : C.light), rx: 4, insetTop: 5, insetBottom: 5,
          title: (d) => `${d.reason}\n${int(d.n)} rejets · ${pct(d.p)}`, tip: true }),
        Plot.text(rows, { x: "p", y: "reason", text: (d) => pct(d.p), dx: 6, textAnchor: "start", fill: C.ink, fontWeight: 600 }),
      ],
    })));
    table("tRejects", ["Raison", "Rejets", "%"], rows.map((d) => [d.reason, int(d.n), pct(d.p)]));
  }

  // ------------------------------------------------------------------ Filtres
  function filtered() {
    return offers.filter((o) => (!state.f || o.f === state.f) && (!state.r || o.r === state.r) && (!state.c || o.c === state.c));
  }
  function fillSelect(id, key) {
    const counts = d3.rollups(offers, (v) => v.length, (o) => o[key]).sort((a, b) => b[1] - a[1]);
    const sel = $(id);
    counts.forEach(([v, n]) => { const o = document.createElement("option"); o.value = v; o.textContent = `${v} (${n})`; sel.append(o); });
  }

  // ------------------------------------------------------------------ Chapitre 2 : compétences
  function drawSkills(O) {
    const n = O.length;
    const rows = skills.map((s, i) => {
      const tot = O.filter((o) => o.k.includes(i)).length;
      const must = O.filter((o) => o.m.includes(i)).length;
      return { skill: s.name, family: s.family, tot, must, p: tot / n, pm: must / n };
    }).filter((d) => d.tot > 0).sort((a, b) => b.tot - a.tot).slice(0, 15);
    const long = rows.flatMap((d) => [
      { skill: d.skill, type: "Indispensable", v: d.pm, n: d.must, tot: d.tot },
      { skill: d.skill, type: "Souhaitée", v: d.p - d.pm, n: d.tot - d.must, tot: d.tot },
    ]);
    const el = $("cSkills");
    mount("cSkills", Plot.plot(base(el, {
      height: 26 * rows.length + 40, marginLeft: isNarrow() ? 132 : 172, marginRight: 52,
      x: { axis: "top", tickFormat: (d) => Math.round(d * 100) + NB + "%", grid: true, label: null, domain: [0, Math.max(0.1, d3.max(rows, (d) => d.p) * 1.12)], ticks: 4 },
      y: { label: null, domain: rows.map((d) => d.skill), tickSize: 0 },
      color: { domain: ["Indispensable", "Souhaitée"], range: [C.blue, C.light] },
      marks: [
        Plot.barX(long, Plot.stackX({ x: "v", y: "skill", fill: "type", order: ["Indispensable", "Souhaitée"], insetTop: 4, insetBottom: 4,
          title: (d) => `${d.skill}\n${d.type} : ${int(d.n)} offre(s)\nCitée dans ${int(d.tot)} offres sur ${int(n)}`, tip: true })),
        Plot.text(rows, { x: "p", y: "skill", text: (d) => pct(d.p), dx: 6, textAnchor: "start", fill: C.ink, fontWeight: 600 }),
      ],
    })));
    $("rSkills").textContent = rows.length
      ? `Sur ${int(n)} offres, le trio de tête est ${rows.slice(0, 3).map((d) => `${d.skill} (${pct(d.p)})`).join(", ")}.`
      : "Aucune compétence détectée dans cette sélection.";
    table("tSkills", ["Compétence", "Offres", "% offres", "dont indispensable"], rows.map((d) => [d.skill, int(d.tot), pct(d.p), int(d.must)]));
  }

  function drawFamilies(O) {
    const n = O.length;
    const fams = [...new Set(skills.map((s) => s.family))];
    const rows = fams.map((f) => {
      const idx = new Set(skills.map((s, i) => (s.family === f ? i : -1)).filter((i) => i >= 0));
      const k = O.filter((o) => o.k.some((i) => idx.has(i))).length;
      return { f, p: k / n, k };
    }).sort((a, b) => b.p - a.p);
    const el = $("cFamilies");
    mount("cFamilies", Plot.plot(base(el, {
      height: 34 * rows.length + 24, marginLeft: isNarrow() ? 140 : 160, marginRight: 50,
      x: { axis: null, domain: [0, 1] },
      y: { label: null, domain: rows.map((d) => d.f), tickSize: 0 },
      marks: [
        Plot.barX(rows, { x: 1, y: "f", fill: C.grid, rx: 4, insetTop: 6, insetBottom: 6 }),
        Plot.barX(rows, { x: "p", y: "f", fill: C.blue, rx: 4, insetTop: 6, insetBottom: 6, title: (d) => `${d.f}\n${int(d.k)} offres · ${pct(d.p)}`, tip: true }),
        Plot.text(rows, { x: 1, y: "f", text: (d) => pct(d.p), dx: 6, textAnchor: "start", fill: C.ink, fontWeight: 600 }),
      ],
    })));
  }

  // ------------------------------------------------------------------ Chapitre 3 : salaires
  function drawSalary(O) {
    const S = O.filter((o) => o.sal != null);
    if (!S.length) {
      message("cSalary", "Aucune offre de cette sélection n'affiche de salaire.");
      $("rSalary").textContent = "Aucun salaire affiché dans cette sélection.";
    } else {
      const fams = d3.rollups(S, (v) => median(v.map((o) => o.sal)), (o) => o.f).sort((a, b) => b[1] - a[1]);
      const pos = new Map(fams.map(([f], i) => [f, i]));
      let seed = 7;
      const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
      const pts = S.map((o) => ({ ...o, yi: pos.get(o.f) + (rnd() - 0.5) * 0.5 }));
      const meds = fams.map(([f, m], i) => ({ f, m, i, n: S.filter((o) => o.f === f).length }));
      const el = $("cSalary");
      const xmin = Math.min(25000, d3.min(S, (o) => o.smin)), xmax = Math.max(70000, d3.max(S, (o) => o.smax));
      mount("cSalary", Plot.plot(base(el, {
        height: 58 * fams.length + 50, marginLeft: isNarrow() ? 118 : 190, marginRight: 16,
        x: { label: null, tickFormat: (d) => d / 1000 + NB + "k€", grid: true, domain: [xmin * 0.95, xmax * 1.03], ticks: isNarrow() ? 3 : 6 },
        y: { label: null, domain: [fams.length - 0.4, -0.6], ticks: d3.range(fams.length), tickFormat: (i) => fams[i] ? `${fams[i][0]}` : "", tickSize: 0 },
        marks: [
          Plot.ruleY(pts, { y: "yi", x1: "smin", x2: "smax", stroke: C.light, strokeWidth: 2, strokeLinecap: "round" }),
          Plot.dot(pts, { x: "sal", y: "yi", r: 5, fill: C.blue, stroke: "white", strokeWidth: 1.5,
            title: (d) => `${d.f}\n${keur(d.smin)} – ${keur(d.smax)}\n${d.r}`, tip: true }),
          Plot.ruleX(meds, { x: "m", y1: (d) => d.i - 0.36, y2: (d) => d.i + 0.36, stroke: C.ink, strokeWidth: 3 }),
          Plot.text(meds, { x: "m", y: (d) => d.i - 0.36, text: (d) => `méd. ${keur(d.m)} · ${d.n} offre${d.n > 1 ? "s" : ""}`, dy: -6, fill: C.ink, fontSize: 12, fontWeight: 600 }),
        ],
      })));
      $("rSalary").textContent = `${int(S.length)} offre(s) sur ${int(O.length)} affichent un salaire ; médiane ${keur(median(S.map((o) => o.sal)))} brut annuel.`;
    }
    const tr = d3.rollups(O, (v) => ({ n: v.length, s: v.filter((o) => o.sal != null).length }), (o) => o.f)
      .map(([f, x]) => ({ f, ...x, p: x.s / x.n })).sort((a, b) => b.n - a.n);
    const el2 = $("cTransp");
    mount("cTransp", Plot.plot(base(el2, {
      height: 32 * tr.length + 24, marginLeft: isNarrow() ? 140 : 180, marginRight: 50,
      x: { axis: null, domain: [0, 1] },
      y: { label: null, domain: tr.map((d) => d.f), tickSize: 0 },
      marks: [
        Plot.barX(tr, { x: 1, y: "f", fill: C.grid, rx: 4, insetTop: 6, insetBottom: 6 }),
        Plot.barX(tr, { x: "p", y: "f", fill: C.orange, rx: 4, insetTop: 6, insetBottom: 6, title: (d) => `${d.f}\n${d.s} sur ${d.n} offres affichent un salaire`, tip: true }),
        Plot.text(tr, { x: 1, y: "f", text: (d) => pct(d.p), dx: 6, textAnchor: "start", fill: C.ink, fontWeight: 600 }),
      ],
    })));
  }

  // ------------------------------------------------------------------ Chapitre 4 : séniorité
  function drawSeniority(O) {
    const famOrder = d3.rollups(O, (v) => v.length, (o) => o.f).sort((a, b) => b[1] - a[1]).map((d) => d[0]);
    const el = $("cSeniority");
    mount("cSeniority", Plot.plot(base(el, {
      height: 34 * famOrder.length + 70, marginLeft: isNarrow() ? 140 : 190, marginRight: 12,
      x: { label: null, tickFormat: (d) => Math.round(d * 100) + NB + "%", ticks: 5, axis: "top" },
      y: { label: null, domain: famOrder, tickSize: 0 },
      color: { domain: SEN, range: SEN_COLORS, legend: true, style: { fontSize: "13px", color: C.ink } },
      marks: [
        Plot.barX(O, Plot.groupY({ x: "count", title: (v) => `${v[0].f}\n${v[0].s} : ${v.length} offre(s)` },
          { y: "f", fill: "s", offset: "normalize", order: SEN, insetTop: 5, insetBottom: 5, insetRight: 1.5, tip: true })),
      ],
    })));
    const Y = O.filter((o) => o.y != null);
    const el2 = $("cYears");
    if (!Y.length) { message("cYears", "Aucune année d'expérience chiffrée dans cette sélection."); $("rYears").textContent = ""; return; }
    const bins = d3.range(0, 11).map((y) => ({ y, n: Y.filter((o) => (y < 10 ? Math.floor(o.y) === y : o.y >= 10)).length }));
    mount("cYears", Plot.plot(base(el2, {
      height: 260, marginLeft: 34, marginBottom: 36,
      x: { label: "années d'expérience exigées", domain: bins.map((d) => d.y), tickFormat: (d) => (d === 10 ? "10+" : d), padding: 0.12 },
      y: { label: null, grid: true, ticks: 4 },
      marks: [
        Plot.barY(bins, { x: "y", y: "n", fill: (d) => (d.y <= 2 ? C.green : C.blue), rx: 3, title: (d) => `${d.y === 10 ? "10 ans et +" : d.y + " an(s)"}\n${d.n} offre(s)`, tip: true }),
        Plot.ruleY([0], { stroke: C.muted }),
      ],
    })));
    const le2 = Y.filter((o) => o.y <= 2).length;
    $("rYears").textContent = `${int(le2)} offre(s) sur ${int(Y.length)} chiffrées acceptent 2 ans ou moins (${pct(le2 / Y.length)}) ; médiane : ${String(median(Y.map((o) => o.y))).replace(".", ",")} ans.`;
  }

  // ------------------------------------------------------------------ Chapitre 5 : géographie et télétravail
  function drawGeo(O) {
    const rg = d3.rollups(O, (v) => v.length, (o) => o.r).map(([r, n]) => ({ r, n })).sort((a, b) => b.n - a.n);
    const el = $("cRegion");
    mount("cRegion", Plot.plot(base(el, {
      height: 28 * rg.length + 24, marginLeft: isNarrow() ? 150 : 180, marginRight: 40,
      x: { axis: null, domain: [0, d3.max(rg, (d) => d.n) * 1.12] },
      y: { label: null, domain: rg.map((d) => d.r), tickSize: 0 },
      marks: [
        Plot.barX(rg, { x: "n", y: "r", fill: (d) => (d.r === "Île-de-France" ? C.blue : d.r === "Non précisé" ? C.gray : C.light), rx: 4, insetTop: 4, insetBottom: 4,
          title: (d) => `${d.r}\n${int(d.n)} offre(s) · ${pct(d.n / O.length)}`, tip: true }),
        Plot.text(rg, { x: "n", y: "r", text: (d) => int(d.n), dx: 6, textAnchor: "start", fill: C.ink, fontWeight: 600 }),
      ],
    })));
    const rp = REMOTE.map((k) => ({ k, n: O.filter((o) => o.rp === k).length })).map((d) => ({ ...d, p: d.n / O.length }));
    const el2 = $("cRemote");
    mount("cRemote", Plot.plot(base(el2, {
      height: 40 * rp.length + 24, marginLeft: 150, marginRight: 50,
      x: { axis: null, domain: [0, 1] },
      y: { label: null, domain: REMOTE, tickSize: 0 },
      color: { domain: REMOTE, range: REMOTE_COLORS },
      marks: [
        Plot.barX(rp, { x: 1, y: "k", fill: C.grid, rx: 4, insetTop: 7, insetBottom: 7 }),
        Plot.barX(rp, { x: "p", y: "k", fill: "k", rx: 4, insetTop: 7, insetBottom: 7, title: (d) => `${d.k}\n${int(d.n)} offre(s) · ${pct(d.p)}`, tip: true }),
        Plot.text(rp, { x: 1, y: "k", text: (d) => pct(d.p), dx: 6, textAnchor: "start", fill: C.ink, fontWeight: 600 }),
      ],
    })));
    const known = O.filter((o) => o.rp !== "Non précisé");
    $("rRemote").textContent = known.length
      ? `Quand c'est précisé (${int(known.length)} offres), l'hybride représente ${pct(known.filter((o) => o.rp === "Hybride").length / known.length)}.`
      : "Aucune offre de cette sélection ne précise sa politique de télétravail.";
  }

  // ------------------------------------------------------------------ Chapitre 6 : sources (non filtré)
  function drawSources() {
    const rows = D.sources.map((d) => ({ ...d, p: d.kept / d.n })).sort((a, b) => b.p - a.p);
    const el = $("cSources");
    mount("cSources", Plot.plot(base(el, {
      height: 36 * rows.length + 24, marginLeft: 130, marginRight: 96,
      x: { axis: null, domain: [0, d3.max(rows, (d) => d.p) * 1.1] },
      y: { label: null, domain: rows.map((d) => d.source), tickSize: 0 },
      marks: [
        Plot.barX(rows, { x: "p", y: "source", fill: (d) => (d.p >= 0.25 ? C.blue : d.p >= 0.12 ? "#6fa1e1" : C.light), rx: 4, insetTop: 6, insetBottom: 6,
          title: (d) => `${d.source}\n${d.kept} gardées sur ${d.n} reçues · ${pct(d.p)}`, tip: true }),
        Plot.text(rows, { x: "p", y: "source", text: (d) => `${pct(d.p)}  ·  ${d.kept}/${d.n}`, dx: 6, textAnchor: "start", fill: C.ink, fontWeight: 600 }),
      ],
    })));
    table("tSources", ["Source", "Reçues", "Gardées", "Taux"], rows.map((d) => [d.source, int(d.n), int(d.kept), pct(d.p)]));

    const vol = [...D.sources].sort((a, b) => b.n - a.n);
    const el2 = $("cVolume");
    mount("cVolume", Plot.plot(base(el2, {
      height: 36 * vol.length + 24, marginLeft: 130, marginRight: 40,
      x: { axis: null, domain: [0, d3.max(vol, (d) => d.n) * 1.12] },
      y: { label: null, domain: vol.map((d) => d.source), tickSize: 0 },
      marks: [
        Plot.barX(vol, { x: "n", y: "source", fill: C.light, rx: 4, insetTop: 6, insetBottom: 6, title: (d) => `${d.source}\n${d.n} reçues`, tip: true }),
        Plot.barX(vol, { x: "kept", y: "source", fill: C.blue, rx: 4, insetTop: 6, insetBottom: 6 }),
        Plot.text(vol, { x: "n", y: "source", text: (d) => int(d.n), dx: 6, textAnchor: "start", fill: C.ink, fontWeight: 600 }),
      ],
    })));
  }

  // ------------------------------------------------------------------ Rendu
  function renderFiltered() {
    const O = filtered();
    $("fCount").textContent = int(O.length);
    if (!O.length) {
      ["cSkills", "cFamilies", "cSalary", "cTransp", "cSeniority", "cYears", "cRegion", "cRemote"].forEach((id) => message(id, "Aucune offre ne correspond à ces filtres."));
      ["rSkills", "rSalary", "rYears", "rRemote"].forEach((id) => ($(id).textContent = "Aucune offre ne correspond à ces filtres."));
      return;
    }
    drawSkills(O); drawFamilies(O); drawSalary(O); drawSeniority(O); drawGeo(O);
  }
  function renderAll() { drawTriage(); drawRejects(); drawSources(); renderFiltered(); }

  // Sommaire actif
  function tocSpy() {
    const links = [...document.querySelectorAll(".toc a")];
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) links.forEach((a) => a.classList.toggle("is-on", a.getAttribute("href") === "#" + e.target.id));
    }), { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll("section.chap").forEach((s) => io.observe(s));
  }

  fetch("data.json").then((r) => r.json()).then((data) => {
    D = data; offers = data.offers; skills = data.skills;
    facts(); heroBars();
    fillSelect("fFam", "f"); fillSelect("fReg", "r"); fillSelect("fCtr", "c");
    [["fFam", "f"], ["fReg", "r"], ["fCtr", "c"]].forEach(([id, k]) => $(id).addEventListener("change", (e) => { state[k] = e.target.value; renderFiltered(); }));
    $("fReset").addEventListener("click", () => { state.f = state.r = state.c = ""; ["fFam", "fReg", "fCtr"].forEach((id) => ($(id).value = "")); renderFiltered(); });
    renderAll(); tocSpy();
    let w = window.innerWidth, t;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { if (Math.abs(window.innerWidth - w) > 30) { w = window.innerWidth; renderAll(); } }, 200); });
  }).catch((err) => {
    console.error(err);
    document.querySelectorAll(".chart").forEach((c) => (c.textContent = "Les données n'ont pas pu être chargées."));
  });
})();
