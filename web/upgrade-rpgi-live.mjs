/**
 * Upgrade DEL home-page RPGI script, preserving the surrounding Tilda HTML.
 * Usage: node web/upgrade-rpgi-live.mjs input.html output.html
 * Fails closed if source is unexpected. Keep input for rollback.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
export const replacements = [
  [
    "const FILES = { rpgi: \"data/rpgi_v0.1.0.csv\",",
    "const FILES = { periods: \"data/rpgi_periods.csv\", rpgi: \"data/rpgi_v0.1.0.csv\","
  ],
  [
    "let lang = \"ru\", data = null, live = false, year = null;",
    "let lang = \"ru\", data = null, live = false, year = null, period = \"h1\";"
  ],
  [
    "const rows = parseCSV(raw.rpgi, \";\").map(r => ({ year: +r.year, centre: r.centre, gap: +r.gap_pct, med: +r.median_centres_pct, rank: +r.rank, n: +r.centres_n, ratio: +r.gap_to_median }));\n  const years = [...new Set(rows.map(r => r.year))].sort((a, b) => a - b);\n  const kzn = years.map(y => rows.find(r => r.year === y && r.centre === ME)).filter(Boolean);",
    "const allRows = parseCSV(raw.periods || raw.rpgi, \";\").map(r => ({ window: r.window || \"h1\", year: +r.year, q: +r.quarter || 0, key: +r.year*10 + (+r.quarter || 0), centre: r.centre, gap: +r.gap_pct, med: +r.median_centres_pct, rank: +r.rank, n: +r.centres_n, ratio: r.gap_to_median === \"\" ? null : +r.gap_to_median }));\n  const windows = [\"h1\",\"m9\",\"quarter\"].filter(w => allRows.some(r => r.window === w));"
  ],
  [
    "return { rows, years, kzn, ddu, updated: dates.sort().pop() };",
    "return { allRows, windows, ddu, updated: dates.sort().pop() };"
  ],
  [
    "// ---------- SVG ----------",
    "function choosePeriod(value) {\n  period = data.windows.includes(value) ? value : data.windows[0];\n  data.rows = data.allRows.filter(r => r.window === period);\n  data.years = [...new Set(data.rows.map(r => r.key))].sort((a,b) => a-b);\n  data.kzn = data.years.map(y => data.rows.find(r => r.key === y && r.centre === ME)).filter(Boolean);\n  if (!data.years.includes(year)) year = data.years.at(-1);\n}\nconst roman = [\"\",\"I\",\"II\",\"III\",\"IV\"];\nfunction periodLabel(key, short = false) {\n  const y = Math.floor(key/10), q = key%10;\n  if (!q) return String(y);\n  return short ? (q === 1 ? String(y) : (lang === \"ru\" ? roman[q]+\" кв.\" : \"Q\"+q)) :\n    (lang === \"ru\" ? roman[q]+\" кв. \"+y : y+\" Q\"+q);\n}\nfunction setupPeriodControls() {\n  let box = $(\"rl-period\");\n  if (!box) {\n    box = document.createElement(\"div\"); box.id=\"rl-period\"; box.className=\"rl-years\";\n    box.setAttribute(\"role\",\"group\");\n    ROOT.querySelector(\".rl-head\").insertAdjacentElement(\"afterend\",box);\n  }\n  box.hidden = tab === 2 || data.windows.length < 2;\n  box.style.display = box.hidden ? \"none\" : \"\";\n  box.setAttribute(\"aria-label\", lang === \"ru\" ? \"Период ценового ряда\" : \"Price series period\");\n  box.replaceChildren();\n  const labels = lang === \"ru\" ? [\"I–II кварталы\",\"I–III кварталы\",\"По кварталам\"] : [\"Q1–Q2\",\"Q1–Q3\",\"Quarterly\"];\n  [\"h1\",\"m9\",\"quarter\"].forEach((w,i) => {\n    if (!data.windows.includes(w)) return;\n    const b = document.createElement(\"button\"); b.type=\"button\"; b.textContent=labels[i];\n    b.setAttribute(\"aria-pressed\",String(period===w));\n    b.onclick=()=>{choosePeriod(w); render(); $(\"rl-period\").children[data.windows.indexOf(w)]?.focus();};\n    box.appendChild(b);\n  });\n}\nfunction priceSub() {\n  const ru = lang === \"ru\";\n  const window = period === \"h1\" ? (ru ? \"I–II кварталы каждого года\" : \"Q1–Q2 of each year\") :\n    period === \"m9\" ? (ru ? \"I–III кварталы каждого года\" : \"Q1–Q3 of each year\") :\n    (ru ? \"по отдельным кварталам\" : \"by individual quarter\");\n  const subtitle = $(\"rl-c1-period-sub\") || ROOT.querySelector('[data-i=\"c1sub\"]');\n  subtitle.id = \"rl-c1-period-sub\";\n  subtitle.removeAttribute(\"data-i\"); // prevent the older static copy helper from restoring the H1-only caption\n  subtitle.textContent = ru ?\n    \"Разрыв цены 1 м² на первичном рынке к вторичному, %, \"+window+\". Место Казани — среди центров с данными за тот же период.\" :\n    \"Primary versus secondary market price per m², %, \"+window+\". Kazan's rank is among capitals with data for the same period.\";\n  ROOT.querySelector('[data-i=\"c2lim\"]').innerHTML = ru ?\n    \"<b>Граница.</b> Состав центров меняется: включаются только центры с ценами обоих рынков во всех кварталах выбранного периода. Строки названы по субъекту; значения относятся к его административному центру.\" :\n    \"<b>Limit.</b> Coverage varies: a capital is included only when prices for both markets are available in every quarter of the selected period. Rows are named by region; values refer to its administrative centre.\";\n}\n// ---------- SVG ----------"
  ],
  [
    "const r = await fetch(BASE + f, { signal: ctrl.signal, cache: \"no-cache\" });\n      if (!r.ok) throw new Error(f + \" \" + r.status); return [k, await r.text()];",
    "try { const r = await fetch(BASE + f, { signal: ctrl.signal, cache: \"no-cache\" }); if (!r.ok) throw new Error(f + \" \" + r.status); return [k, await r.text()]; } catch (e) { if (k === \"periods\") return [k, null]; throw e; }"
  ],
  [
    "const hi = Math.max(...d.map(r => r.gap)), ticks = niceTicks(0, hi, 5), top = ticks[ticks.length - 1];\n  const y = v => pad.t + (H - pad.t - pad.b) * (1 - v / top);",
    "const lo = Math.min(0,...d.map(r=>Math.min(r.gap,r.med))), hi = Math.max(1,...d.map(r=>Math.max(r.gap,r.med))), ticks = niceTicks(lo, hi, 5), bottom = ticks[0], top = ticks.at(-1);\n  const y = v => pad.t + (H - pad.t - pad.b) * (1 - (v-bottom)/(top-bottom));"
  ],
  [
    "String(r.year), [[t.kzn,",
    "periodLabel(r.key), [[t.kzn,"
  ],
  [
    "text(svg, x(i), H - pad.b + 18, String(r.year), { \"text-anchor\": \"middle\", fill: css(\"--ink-2\") });\n    text(svg, x(i), H - pad.b + 34, `${r.rank}/${r.n}`, { \"text-anchor\": \"middle\", \"font-size\": 11 });",
    "if (period !== \"quarter\" || i === n-1 || (r.q===1 && (W>650 || r.year%2===1) && (i<n-2 || W>650))) { text(svg, x(i), H-pad.b+18, periodLabel(r.key,true), { \"text-anchor\":\"middle\",fill:css(\"--ink-2\") }); text(svg,x(i),H-pad.b+34,`${r.rank}/${r.n}`,{\"text-anchor\":\"middle\",\"font-size\":11}); }"
  ],
  [
    "y(last.med) + 4, `${t.med.split(\" \")[0]} ${fmt(last.med)}`",
    "y(last.med) + 4 + (Math.abs(y(last.med)-y(last.gap))<14 ? (last.med>last.gap?-13:13):0), `${t.med.split(\" \")[0]} ${fmt(last.med)}`"
  ],
  [
    "d.map(r => [r.year, fmt(r.gap, 2), fmt(r.med, 2), `${r.rank} / ${r.n}`, fmt(r.ratio, 2)])",
    "d.map(r => [periodLabel(r.key), fmt(r.gap, 2), fmt(r.med, 2), `${r.rank} / ${r.n}`, r.ratio == null ? \"—\" : fmt(r.ratio, 2)])"
  ],
  [
    "table(\"t1\", [t.year,",
    "table(\"t1\", [period===\"quarter\"?(lang===\"ru\"?\"Квартал\":\"Quarter\"):t.year,"
  ],
  [
    "$(\"rl-h-all\").textContent = t.c2(year);",
    "$(\"rl-h-all\").textContent = t.c2(periodLabel(year));"
  ],
  [
    "b.textContent = Y;\n    b.setAttribute(\"aria-pressed\", Y === year);",
    "b.textContent = periodLabel(Y);\n    b.setAttribute(\"aria-pressed\", Y === year);"
  ],
  [
    "data.rows.filter(r => r.year === year)",
    "data.rows.filter(r => r.key === year)"
  ],
  [
    "}, t.c2(year));",
    "}, t.c2(periodLabel(year)));"
  ],
  [
    "const L = d[n - 1];\n  el(\"circle\"",
    "const L = d[n - 1];\n  $(\"rl-n3\").textContent += (lang===\"ru\"?\" Последний месяц: \":\" Latest month: \") + lab(L) + \" · \" + t.rt + \" \" + (L.rt==null?\"—\":fmt(L.rt)+\"%\") + \"; \" + t.rf+\" \"+fmt(L.rf)+\"%.\";\n  el(\"circle\""
  ],
  [
    "$(\"rl-upd\").textContent = `${t.upd}: ${u}`;",
    "const latestPrice = data.allRows.filter(r=>r.centre===ME && r.window===\"quarter\").at(-1);\n  const latestDdu = data.ddu.at(-1);\n  $(\"rl-upd\").textContent = (lang===\"ru\"?\"Цены: \":\"Prices: \") + (latestPrice ? periodLabel(latestPrice.key) : (lang===\"ru\"?\"I–II кв. \":\"Q1–Q2 \")+data.kzn.at(-1).year) + \" · \" + (lang===\"ru\"?\"ДДУ: \":\"DDU: \") + MSHORT[lang][latestDdu.m-1]+\" \"+latestDdu.y;\n  $(\"rl-upd\").title = t.upd+\": \"+u;\n  setupPeriodControls(); priceSub();"
  ],
  [
    "data = build(SNAPSHOT); year = data.years[data.years.length - 1]; render();\nloadLive().then(raw => { data = build(raw); live = true; if (!data.years.includes(year)) year = data.years[data.years.length - 1]; render(); }).catch(() => {});",
    "data = build(SNAPSHOT); choosePeriod(\"h1\"); render();\nloadLive().then(raw => { data = build(raw); live = true; choosePeriod(data.windows.includes(\"m9\")?\"m9\":\"h1\"); render(); }).catch(() => {});"
  ]
];
export function upgrade(source){
  if(source.includes("data/rpgi_periods.csv")) throw Error("Already upgraded");
  for(const [old,next] of replacements){
    const i=source.indexOf(old);
    if(i<0||source.indexOf(old,i+old.length)>=0) throw Error("Unexpected source; missing or ambiguous anchor: "+old.slice(0,100));
    source=source.slice(0,i)+next+source.slice(i+old.length);
  }
  return source;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [input,output]=process.argv.slice(2);
  if(!input||!output||input===output) throw Error("Usage: node upgrade-rpgi-live.mjs input.html output.html");
  const updated=upgrade(readFileSync(input,"utf8"));
  writeFileSync(output,updated,"utf8");
}
