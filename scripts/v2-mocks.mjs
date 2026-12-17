// Version 2, step 1: static mocks of every screen, no React and no script in the pages.
//   npm run v2:mocks        writes docs/v2/mocks/
// One page per screen per language, laid out by one stylesheet that works at
// 390x844 and at 1440x900. index.html lists them; each "both sizes" page frames
// one screen at the two sizes side by side.
// The text comes from the engine and the scenario files through scripts/v2-screens.mjs.
// These files are generated: change the scenario or the strings and run this again.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildScreens, SAMPLE_GAMES } from "./v2-screens.mjs";

const out = fileURLToPath(new URL("../docs/v2/mocks/", import.meta.url));
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LEVEL = ["#ef4444", "#f97316", "#f59e0b", "#10b981", "#06b6d4"];

const CSS = `
:root{--bg:#0c0f14;--card:#141820;--line:#1e2533;--text:#e2e8f0;--soft:#94a3b8;--dim:#64748b;--accent:#06b6d4;
--regulator:#06b6d4;--platform:#f59e0b;--journalist:#10b981;--ailab:#a855f7}
*{box-sizing:border-box}
html{background:var(--bg)}
body{margin:0;background:var(--bg);color:var(--text);font-family:"DM Sans",system-ui,sans-serif;font-size:16px;line-height:1.5}
main{max-width:720px;margin:0 auto;padding:20px 16px 48px}
main.wide{max-width:1040px}
h1{font-family:"Instrument Serif",Georgia,serif;font-weight:400;font-size:32px;line-height:1.15;margin:8px 0 12px}
h2{font-family:"Space Mono",monospace;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--soft);margin:28px 0 10px;font-weight:400}
p{margin:0 0 14px}
.eyebrow,.tag,.note{font-family:"Space Mono",monospace;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--dim)}
.note{display:block;margin:0 0 14px}
.seat{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;border-left:3px solid var(--c);padding:2px 0 2px 12px;margin:0 0 18px}
.seat b{font-family:"Space Mono",monospace;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--c)}
.seat span{color:var(--soft);font-size:14px;flex-basis:100%}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px 16px;margin:0 0 10px}
.card.role{border-left:3px solid var(--c)}
.card.on{border-color:var(--c,var(--accent));box-shadow:0 0 0 1px var(--c,var(--accent)) inset}
.card h3{margin:0 0 4px;font-size:16px;font-weight:700}
.card .who{color:var(--c);font-family:"Space Mono",monospace;font-size:12px;letter-spacing:.08em;text-transform:uppercase;margin:0 0 6px}
.card p{margin:0;color:var(--soft);font-size:14.5px}
.card p.body{color:var(--text);font-size:15.5px}
.card p+p{margin-top:8px}
.locked{opacity:.75;border-style:dashed}
.callout{border-left:3px solid var(--accent);padding:10px 14px;background:var(--card);border-radius:0 10px 10px 0;margin:0 0 16px}
.callout b{display:block;font-family:"Space Mono",monospace;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--accent);margin-bottom:2px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.chip{min-height:44px;display:inline-flex;align-items:center;padding:0 14px;border:1px solid var(--line);border-radius:22px;font-size:14px;color:var(--text);background:var(--bg)}
.chip.on{border-color:var(--c,var(--accent));background:color-mix(in srgb,var(--c,var(--accent)) 18%,var(--bg));font-weight:700}
.small{font-size:13px;color:var(--dim);margin-top:10px !important}
.btn{display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:10px;padding:0 18px;margin:16px 0 0;font-weight:700;text-align:center}
.btn.primary{background:var(--accent);color:#04222a}
.btn.quiet{border:1px solid var(--line);color:var(--text)}
.btn.link{color:var(--soft);text-decoration:underline;min-height:44px;font-weight:400}
.section{border-top:1px solid var(--line);margin-top:22px;padding-top:4px}
.section.behind{border:1px dashed var(--line);border-radius:10px;padding:0 14px 14px;margin-top:12px}
.truth{font-family:"Instrument Serif",Georgia,serif;font-size:26px;line-height:1.25;margin:0 0 8px}
.story{font-size:16.5px}
.verdict{font-family:"Space Mono",monospace;font-size:11px;letter-spacing:.08em;text-transform:uppercase;padding:2px 8px;border-radius:4px;margin-left:8px;white-space:nowrap}
.verdict.right{background:#10b98122;color:#10b981}.verdict.wrong{background:#ef444422;color:#ef4444}
.shared{display:inline-block;font-family:"Space Mono",monospace;font-size:11px;color:var(--accent);margin-left:6px}
.result{border-left:4px solid var(--lv)}
.result h3{font-family:"Space Mono",monospace;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--lv);font-weight:400}
.result p{color:var(--text);font-size:16px}
ul.items{margin:0;padding-left:18px;color:var(--soft);font-size:14.5px}ul.items li{margin-bottom:6px}
table{width:100%;border-collapse:collapse;font-size:14.5px}td{padding:5px 0;border-bottom:1px solid var(--line);color:var(--soft)}td:last-child{text-align:right;font-family:"Space Mono",monospace;color:var(--text)}
tr:last-child td{border-bottom:0;color:var(--text);font-weight:700}
.q{display:flex;gap:12px}.q i{font-family:"Instrument Serif",Georgia,serif;font-size:28px;font-style:normal;color:var(--accent);line-height:1}
.entry{max-width:420px}
.grid{display:block}
@media (min-width:900px){
  main{padding:40px 24px 72px}
  h1{font-size:44px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}.grid>.card{margin:0}
  .grid.three{grid-template-columns:repeat(3,1fr)}
  .btn{max-width:360px}
}
`;

function block(b) {
  const c = b.role ? ` style="--c:var(--${b.role})"` : "";
  switch (b.t) {
    case "entry": return `<div class="card entry"><span class="tag">${esc(b.tag)}</span><h3 style="font-size:19px;margin-top:6px">${esc(b.title)}</h3><p>${esc(b.desc)}</p><p class="small">${esc(b.time)}</p></div>`;
    case "eyebrow": return `<div class="eyebrow">${esc(b.text)}</div>`;
    case "h": return `<h1>${esc(b.text)}</h1>`;
    case "sub": return `<h2>${esc(b.text)}</h2>`;
    case "p": case "score": return `<p>${esc(b.text)}</p>`;
    case "story": return `<p class="story">${esc(b.text)}</p>`;
    case "note": return `<span class="note">${esc(b.text)}</span>`;
    case "callout": return `<div class="callout"><b>${esc(b.label)}</b>${esc(b.text)}</div>`;
    case "seat": return `<div class="seat"${c}><b>${esc(b.name)}</b>${b.line ? `<span>${esc(b.line)}</span>` : ""}</div>`;
    case "role": return `<div class="card role${b.on ? " on" : ""}"${c}><div class="who">${esc(b.name)}</div><p>${esc(b.line)}</p><div class="chips"><span class="chip${b.on ? " on" : ""}">${esc(b.action)}</span></div></div>`;
    case "item": return `<div class="card role"${c}><p class="body">${esc(b.text)}</p></div>`;
    case "locked": return `<div class="card role locked"${c}><div class="who">${esc(b.name)} <span class="tag">· ${esc(b.tag)}</span></div><p>${esc(b.line)}</p></div>`;
    case "shareItem": return `<div class="card role${b.chips.some(x => x.on) ? " on" : ""}"${c}><p class="body">${esc(b.text)}</p><p class="small"><b>${esc(b.costLabel)}</b><br>${esc(b.cost)}</p><p class="small">${esc(b.withLabel)}</p><div class="chips">${b.chips.map(x => `<span class="chip${x.on ? " on" : ""}" style="--c:var(--${x.role})">${esc(x.label)}</span>`).join("")}</div></div>`;
    case "option": return `<div class="card${b.role ? " role" : ""}${b.on ? " on" : ""}"${c}><h3>${esc(b.label)}</h3>${b.detail ? `<p>${esc(b.detail)}</p>` : ""}${b.tension ? `<p>${esc(b.tension)}</p>` : ""}</div>`;
    case "predict": return `<div class="card role"${c}><h3>${esc(b.prompt)}</h3><div class="chips">${b.options.map(o => `<span class="chip${o.on ? " on" : ""}">${esc(o.label)}</span>`).join("")}</div></div>`;
    case "button": return `<div class="btn ${b.kind}">${esc(b.label)}</div>`;
    case "knew": return `<div class="card role"${c}><div class="who">${esc(b.name)}${b.you ? ` · ${esc(b.you)}` : ""}</div><ul class="items">${b.items.map(i => `<li>${esc(i.text)}${i.shared ? `<span class="shared">→ ${esc(i.shared)}</span>` : ""}</li>`).join("")}</ul></div>`;
    case "chose": return `<div class="card role"${c}><div class="who">${esc(b.name)}${b.you ? ` · ${esc(b.you)}` : ""}</div><h3>${esc(b.label)}</h3>${b.predicted ? `<p>${esc(b.predicted)}${b.verdict ? `<span class="verdict ${b.right ? "right" : "wrong"}">${esc(b.verdict)}</span>` : ""}</p>` : ""}</div>`;
    case "truth": return `<p class="truth">${esc(b.text)}</p>`;
    case "result": return `<div class="card result" style="--lv:${LEVEL[b.level]}"><h3>${esc(b.label)}</h3><p>${esc(b.text)}</p></div>`;
    case "question": return `<div class="card q"><i>${b.n}</i><p class="body">${esc(b.text)}</p></div>`;
    case "table": return `<div class="card"><h3>${esc(b.title)}</h3><table>${b.rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table></div>`;
    case "list": return `<div class="card"><h3>${esc(b.title)}</h3><ul class="items">${(b.items.length ? b.items : ["\u2013"]).map(i => `<li>${esc(i)}</li>`).join("")}</ul></div>`;
    case "section": {
      const grid = { knew: "grid", chose: "grid", results: "grid", numbers: "grid" }[b.id];
      const inner = b.blocks.map(block);
      const loose = inner.filter((_, i) => !["knew", "chose", "result", "table", "list"].includes(b.blocks[i].t));
      const cards = inner.filter((_, i) => ["knew", "chose", "result", "table", "list"].includes(b.blocks[i].t));
      const before = b.id === "numbers" || b.id === "ifNobody" ? loose.join("") : "";
      const after = before ? "" : loose.join("");
      return `<section class="section${b.behindButton ? " behind" : ""}"><h2>${esc(b.title)}</h2>${before}${cards.length ? `<div class="${grid ?? ""}">${cards.join("")}</div>` : ""}${after}</section>`;
    }
    default: throw new Error(`no mock for block "${b.t}"`);
  }
}

/** Group runs of the same card kind into a grid so wide screens use their width. */
function layout(blocks) {
  const gridKinds = { role: "grid", item: "grid three", locked: "grid three", shareItem: "grid three", predict: "grid three", option: "grid three", question: "grid three" };
  const html = [];
  for (let i = 0; i < blocks.length; ) {
    const kind = blocks[i].t;
    if (gridKinds[kind] && !blocks[i].plain) {
      let j = i;
      while (j < blocks.length && blocks[j].t === kind && !blocks[j].plain) j++;
      html.push(`<div class="${gridKinds[kind]}">${blocks.slice(i, j).map(block).join("")}</div>`);
      i = j;
    } else html.push(block(blocks[i++]));
  }
  return html.join("\n");
}

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700&family=Instrument+Serif&family=Space+Mono&display=swap" rel="stylesheet">`;
const page = (lang, title, body, wide = true) => `<!doctype html>
<html lang="${lang === "fr" ? "fr-CA" : "en"}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>${FONTS}<link rel="stylesheet" href="${lang ? "../" : ""}mock.css"></head>
<body><main${wide ? ` class="wide"` : ""}>
${body}
</main></body></html>
`;

mkdirSync(out, { recursive: true });
writeFileSync(`${out}mock.css`, CSS.trimStart());
const game = SAMPLE_GAMES[0];
const index = [];
for (const lang of ["en", "fr"]) {
  mkdirSync(`${out}${lang}`, { recursive: true });
  const { screens } = buildScreens(lang, game.input);
  screens.forEach((sc, i) => {
    const name = `${i}-${sc.id}`;
    writeFileSync(`${out}${lang}/${name}.html`, page(lang, `${i}. ${sc.title}`, layout(sc.blocks)));
    writeFileSync(`${out}${lang}/${name}.sizes.html`, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(`${i}. ${sc.id} (${lang}), both sizes`)}</title>
<style>body{margin:0;padding:24px;background:#05070a;color:#94a3b8;font:13px system-ui;display:flex;gap:32px;align-items:flex-start;width:max-content}figure{margin:0}figcaption{margin-bottom:8px}iframe{border:1px solid #334155;background:#0c0f14;display:block}</style></head>
<body><figure><figcaption>390 x 844</figcaption><iframe src="${name}.html" width="390" height="844"></iframe></figure>
<figure><figcaption>1440 x 900</figcaption><iframe src="${name}.html" width="1440" height="900"></iframe></figure></body></html>
`);
    index.push({ lang, i, id: sc.id, title: sc.title, name });
  });
}
const rows = lang => index.filter(x => x.lang === lang).map(x => `<tr><td>${x.i}. ${esc(x.id)}</td><td><a href="${lang}/${x.name}.html">${esc(x.title)}</a></td><td><a href="${lang}/${x.name}.sizes.html">390 and 1440</a></td></tr>`).join("");
writeFileSync(`${out}index.html`, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Version 2 mocks</title>${FONTS}<link rel="stylesheet" href="mock.css">
<style>a{color:#06b6d4}td:last-child{font-family:inherit}tr:last-child td{font-weight:400;color:var(--soft)}</style></head>
<body><main class="wide"><h1>Version 2 mocks</h1>
<p>Static pages, no script. Sample game: ${esc(game.note)}. Open a screen and resize the window, or open "390 and 1440" to see both sizes side by side.</p>
<h2>English</h2><table>${rows("en")}</table>
<h2>Français</h2><table>${rows("fr")}</table>
</main></body></html>
`);
console.log(`wrote docs/v2/mocks/index.html and ${index.length} screens (each with a both-sizes page)`);
