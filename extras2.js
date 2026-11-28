// Tally – more features: pay-day transfers, house planner, subscription watch, car tracker,
// tax tagging, year in review and shared shopping list. No figures are stored in this file.

const CSS2 = `
.pdhead{display:flex;align-items:center;gap:12px;margin-bottom:6px}
.pdhead .big2{margin-left:auto}
.check{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--line);cursor:pointer}
.check:last-child{border-bottom:0}
.check input{width:22px;height:22px}
.check.done .grow b{text-decoration:line-through;color:var(--muted)}
.check .amt{font-size:16px}
.check .grow small{display:block}
.check .grow{flex:1;min-width:0}
.donebar{display:flex;align-items:center;gap:10px;margin-top:10px;font-weight:700;color:var(--good)}
.seg2{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 12px}
.seg2 button{border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:999px;padding:7px 12px;font:600 13px system-ui,sans-serif;cursor:pointer}
.seg2 button.on{background:var(--accent);border-color:var(--accent);color:#fff}
.res{display:grid;grid-template-columns:1fr auto;gap:8px 12px;font-size:15px;margin-top:6px}
.res b{text-align:right;font-variant-numeric:tabular-nums}
.res .tot{font-weight:800;border-top:1px solid var(--line);padding-top:8px}
.callout{border-radius:14px;padding:10px 12px;font-size:14px;margin-top:10px;background:color-mix(in srgb,var(--accent) 10%,transparent)}
.callout.warn{background:color-mix(in srgb,var(--warn) 14%,transparent)}
.callout.bad{background:color-mix(in srgb,var(--bad) 12%,transparent)}
.taxbtn{border:1px solid var(--line);background:var(--bg);color:var(--muted);border-radius:8px;font:700 11px system-ui,sans-serif;padding:3px 7px;cursor:pointer;margin-left:6px}
.taxbtn.on{background:var(--accent);border-color:var(--accent);color:#fff}
.rcpt{display:flex;align-items:center;gap:8px;margin-top:6px;flex-wrap:wrap}
.rcpt img{width:44px;height:44px;object-fit:cover;border-radius:8px;border:1px solid var(--line);cursor:pointer}
.rcpt .pdf{width:44px;height:44px;border-radius:8px;background:var(--bg);display:flex;align-items:center;justify-content:center;font:700 11px system-ui,sans-serif;color:var(--bad);border:1px solid var(--line);cursor:pointer}
.rcbtn{border:1px dashed var(--accent);background:none;color:var(--accent);border-radius:10px;padding:6px 10px;font:600 13px system-ui,sans-serif;cursor:pointer}
.viewer{position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.85);display:flex;flex-direction:column}
.viewer .vbar{display:flex;gap:8px;align-items:center;padding:12px;padding-top:calc(12px + env(safe-area-inset-top));color:#fff}
.viewer .vbar b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.viewer .vbar button,.viewer .vbar a{border:0;border-radius:10px;padding:8px 12px;font:700 14px system-ui,sans-serif;background:rgba(255,255,255,.15);color:#fff;text-decoration:none;cursor:pointer}
.viewer .vbody{flex:1;display:flex;align-items:center;justify-content:center;overflow:auto;padding:8px}
.viewer img{max-width:100%;max-height:100%;object-fit:contain}
.viewer iframe{width:100%;height:100%;border:0;background:#fff;border-radius:8px}
.bars2 svg{width:100%;height:auto}
.bars2 text{font:10px system-ui,sans-serif;fill:var(--muted)}
.statgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.stat{background:var(--bg);border-radius:16px;padding:12px}
.stat small{display:block;color:var(--muted);font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase}
.stat b{font:700 20px system-ui,sans-serif}
.shopadd{display:flex;gap:8px}
.shopadd input{flex:1;font:inherit;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:12px;padding:10px 12px;min-width:0}
.shopadd input.price{flex:0 0 90px}
@media print{.tabbar,.backbar .backbtn,.noprint{display:none!important}}
`;

const ACCTS = ['House account', 'Bills account', 'Daily account', 'Car savings account'];
const acctOf = i => i.loan ? 'House account' : i.s === 'Food' ? 'Daily account' : i.s === 'Savings' ? 'Car savings account' : 'Bills account';

export function initExtras2(c) {
  const { db, auth, fs, HOUSEHOLD_ID } = c;
  const ref = fs.doc(db, 'households', HOUSEHOLD_ID);
  const el = id => document.getElementById(id);
  const esc = t => String(t ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = (v, dp) => { const d = dp === undefined ? 2 : dp; return (v < 0 ? '-' : '') + '$' + Math.abs(v).toLocaleString('en-AU', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const DAY = 86400000;
  const iso = d => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const parseISO = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const nice = d => { const x = new Date(d); return x.toLocaleDateString('en-AU', x.getFullYear() === new Date().getFullYear() ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }); };
  const today0 = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };
  const toast = m => { const t = el('toast'); el('toastMsg').textContent = m; el('toastUndo').hidden = true; t.hidden = false; clearTimeout(window.__toastT); window.__toastT = setTimeout(() => { t.hidden = true; el('toastUndo').hidden = false; }, 3500); };

  let H = {};
  const items = () => c.getHouseholdItems() || [];
  const settings = () => H.settings || {};
  const anchor = () => parseISO(settings().payAnchor || '2026-01-01');
  const getTX = () => c.getTX ? c.getTX() : [];
  const timers = {}, pending = {};
  function saveField(k, v) {
    H[k] = v; pending[k] = v; clearTimeout(timers[k]); c.setSync('Saving…');
    timers[k] = setTimeout(async () => { try { await fs.setDoc(ref, { [k]: v, updatedAt: fs.serverTimestamp(), updatedBy: auth.currentUser.email }, { merge: true }); if (pending[k] === v) delete pending[k]; c.setSync('All changes saved'); } catch (e) { c.setSync('Couldn\'t save: ' + e.message); } }, 400);
  }
  const busy = id => { const a = document.activeElement; return a && el(id) && el(id).contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName); };
  const merchantKey = t => String(t).toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(w => w.length > 2).slice(0, 2).join(' ');

  // ---------- inject ----------
  const st = document.createElement('style'); st.textContent = CSS2; document.head.appendChild(st);
  const back = t => `<header class="backbar"><button class="backbtn" type="button" data-go="more" aria-label="Back">‹</button><h1>${t}</h1></header>`;
  const pages = {
    payday: `${back('Pay-day transfers')}<div class="seg2" id="pdWho"></div><div class="card" id="pdCard"></div><div class="card"><h2>How it's split</h2><div id="pdSplit"></div><p class="note" style="font-size:13px">Jacob pays the home loan in full; everything else is shared half each. What's left of each pay stays in the Daily savings account. Change amounts on the Budget page.</p></div>`,
    buy: `${back('House planner')}<div class="card"><h2>The home</h2><div class="formgrid">
        <div><label for="hpPrice">Purchase price</label><input id="hpPrice" data-k="price" type="number" inputmode="decimal" min="0" step="1000"></div>
        <div><label for="hpSaved">Deposit saved</label><input id="hpSaved" data-k="saved" type="number" inputmode="decimal" min="0" step="100"></div>
        <div><label for="hpRate">Interest rate %</label><input id="hpRate" data-k="rate" type="number" inputmode="decimal" min="0" step="0.01"></div>
        <div><label for="hpTerm">Loan term (years)</label><input id="hpTerm" data-k="term" type="number" inputmode="numeric" min="5" max="40" step="1"></div>
        <div><label for="hpOther">Other costs (legal, inspections)</label><input id="hpOther" data-k="other" type="number" inputmode="decimal" min="0" step="100"></div></div>
        <p class="note" style="margin:12px 0 4px;font-weight:600">Type of home</p><div class="seg2" id="hpType"><button data-v="established">Established</button><button data-v="new">New / off the plan</button><button data-v="land">Land + build</button></div>
        <p class="note" style="margin:4px 0;font-weight:600">Where</p><div class="seg2" id="hpWhere"><button data-v="metro">Greater Adelaide</button><button data-v="regional">Rest of SA</button></div>
        <p class="note" style="margin:4px 0;font-weight:600">First home buyers?</p><div class="seg2" id="hpFhb"><button data-v="yes">Yes</button><button data-v="no">No</button></div></div>
      <div class="card"><h2>Cash you need upfront</h2><div id="hpUpfront"></div></div>
      <div class="card"><h2>The loan</h2><div id="hpLoan"></div></div>
      <div class="card"><h2>Can you borrow it?</h2><div id="hpBorrow"></div></div>
      <p class="note" style="font-size:12.5px">Estimates only, using RevenueSA stamp duty rates, the $15,000 First Home Owner Grant (new homes), the Australian Government 5% Deposit Scheme price caps ($900,000 Adelaide, $500,000 rest of SA – check your postcode) and the 3% lender buffer. Lenders mortgage insurance is a rough guide. Confirm everything with RevenueSA, your lender or broker before you buy. Not financial advice.</p>`,
    subs: `${back('Subscriptions')}<div class="card"><div class="statgrid"><div class="stat"><small>Per year</small><b id="sbYear">—</b></div><div class="stat"><small>Per fortnight</small><b id="sbFn">—</b></div></div><div id="sbAlerts"></div></div><div class="card"><h2>Repeat charges found</h2><div id="sbList"></div><p class="note" style="font-size:13px">Found from imported bank statements – a charge counts once it has appeared at least twice on a regular schedule.</p></div>`,
    car: `${back('Car')}<div class="card"><div class="listrow" style="border:0;padding-top:0"><span class="ic" style="--icc:var(--c3)">🚗</span><div class="grow"><b id="crName">Car</b><small id="crOdoTxt"></small></div></div>
        <div class="formgrid"><div><label for="crOdo">Odometer now (km)</label><input id="crOdo" type="number" inputmode="numeric" min="0" step="1"></div><div><label for="crKm">Km per year</label><input id="crKm" type="number" inputmode="numeric" min="0" step="500"></div></div>
        <div class="statgrid" style="margin-top:12px"><div class="stat"><small>Fuel per km</small><b id="crCpk">—</b></div><div class="stat"><small>Car costs / year</small><b id="crYear">—</b></div></div></div>
      <div class="card"><h2>Coming up</h2><div id="crList"></div></div>
      <div class="card"><h2>Add a reminder</h2><form class="formgrid" id="crForm"><div style="grid-column:1/-1"><label for="crIName">What</label><input id="crIName" required placeholder="e.g. Wheel alignment"></div><div><label for="crIKm">Every (km)</label><input id="crIKm" type="number" min="0" step="500"></div><div><label for="crIMo">Every (months)</label><input id="crIMo" type="number" min="0" step="1"></div><div><label for="crILast">Last done (date)</label><input id="crILast" type="date"></div><div><label for="crILastKm">Last done (km)</label><input id="crILastKm" type="number" min="0" step="1"></div><div><button class="primary" type="submit" style="margin:0">Add</button></div></form></div>`,
    tax: `${back('Tax time')}<div class="seg2" id="txFy"></div><div class="card"><div class="statgrid"><div class="stat"><small>Jacob</small><b id="txJ">—</b></div><div class="stat"><small>Cass</small><b id="txC">—</b></div></div><div id="txCats" style="margin-top:10px"></div><div class="mini noprint"><button type="button" id="txCsv">⬇️ Download for your accountant (CSV)</button><button type="button" id="txRcpts">📎 Download all receipts</button><button type="button" id="txPrint">🖨️ Print</button></div></div><div class="card"><h2>Tagged expenses</h2><div id="txList"></div><p class="note" style="font-size:13px">Tag expenses with the <b>Tax</b> button on the Spending page, then attach a photo or PDF of the receipt here. Receipts are private to you both. Keep originals as the ATO asks. Not tax advice.</p></div>`,
    year: `${back('Year in review')}<div class="seg2 noprint" id="yrPick"></div><div class="card"><div class="statgrid"><div class="stat"><small>Money in</small><b id="yrIn">—</b></div><div class="stat"><small>Money out</small><b id="yrOut">—</b></div><div class="stat"><small>Saved</small><b id="yrSaved">—</b></div><div class="stat"><small>Biggest month</small><b id="yrBig">—</b></div></div></div><div class="card"><h2>Month by month</h2><div class="bars2" id="yrBars"></div></div><div class="card"><h2>Where it went</h2><div id="yrSecs"></div></div><div class="card"><h2>Top places</h2><div id="yrTop"></div></div><div class="card"><h2>Goals</h2><div id="yrGoals"></div></div><button class="primary noprint" type="button" id="yrPrint" style="max-width:320px">🖨️ Print or save as PDF</button>`,
    shop: `${back('Shopping list')}<div class="card"><div class="statgrid"><div class="stat"><small>Groceries left this fortnight</small><b id="shLeft">—</b></div><div class="stat"><small>This list (estimated)</small><b id="shEst">—</b></div></div><div id="shWarn"></div></div><div class="card"><form class="shopadd" id="shForm"><input id="shText" required placeholder="Add an item…" aria-label="Item"><input id="shPrice" class="price" type="number" inputmode="decimal" min="0" step="0.01" placeholder="$ est." aria-label="Estimated price"><button class="primary" type="submit" style="margin:0;width:auto;padding:10px 14px">Add</button></form></div><div class="card"><div id="shList"></div><div class="mini"><button type="button" id="shClear">Clear ticked items</button></div></div>`
  };
  Object.entries(pages).forEach(([k, html]) => el('tabbar').insertAdjacentHTML('beforebegin', `<div class="wrap page" id="pg_${k}" hidden>${html}</div>`));
  c.registerPages(Object.fromEntries(Object.keys(pages).map(k => [k, 'pg_' + k])));
  el('pgMore').querySelector('.tiles2').insertAdjacentHTML('beforeend', [['payday', '💸', 'Pay day', 'c1'], ['buy', '🏡', 'House', 'c3'], ['subs', '🔁', 'Subscriptions', 'c6'], ['car', '🚗', 'Car', 'c2'], ['tax', '🧾', 'Tax', 'c4'], ['year', '📊', 'Year', 'c5'], ['shop', '🛒', 'Shopping', 'c7']].map(([k, e, n, col]) => `<button class="tile2" data-go="${k}"><span class="ic" style="--icc:var(--${col})">${e}</span>${n}</button>`).join(''));
  document.querySelectorAll('[id^="pg_"] [data-go], #pgMore .tiles2 [data-go]').forEach(b => b.onclick = () => c.go(b.dataset.go, true));
  // pay-day card on Home
  el('homeFn').insertAdjacentHTML('beforebegin', `<div class="card" id="homePd" hidden></div>`);

  // ---------- pay day ----------
  function split() {
    const on = items().filter(i => i.on !== false && i.s !== 'Income');
    const rows = ACCTS.map(a => { const v = on.filter(i => acctOf(i) === a).reduce((x, i) => x + (+i.v || 0), 0); const j = a === 'House account' ? v : v / 2; return { a, v, j, c: v - j }; });
    const inc = items().filter(i => i.on !== false && i.s === 'Income');
    const pJ = (inc.find(i => /jacob/i.test(i.n)) || { v: 0 }).v, pC = inc.filter(i => !/jacob/i.test(i.n)).reduce((x, i) => x + (+i.v || 0), 0);
    const tJ = rows.reduce((x, r) => x + r.j, 0), tC = rows.reduce((x, r) => x + r.c, 0);
    rows.push({ a: 'Daily savings account', v: pJ - tJ + pC - tC, j: pJ - tJ, c: pC - tC, left: true });
    return { rows, pJ: +pJ || 0, pC: +pC || 0 };
  }
  const r2 = v => Math.round(v * 100) / 100;
  // Jacob is paid on the anchor; Cass the week in between.
  function payDays() { const a = anchor(), t = today0(); const wk = Math.floor((t - a) / (7 * DAY)); const lastD = new Date(a.getTime() + wk * 7 * DAY); const who = d => (Math.round((d - a) / (7 * DAY)) % 2 + 2) % 2 === 0 ? 'Jacob' : 'Cass'; return { last: { d: lastD, who: who(lastD) }, next: { d: new Date(lastD.getTime() + 7 * DAY), who: who(new Date(lastD.getTime() + 7 * DAY)) } }; }
  let pdWho = null;
  function renderPayday() {
    const S = split(); const P = payDays(); const me = c.firstName(); if (!pdWho) pdWho = /cass/i.test(me) ? 'Cass' : 'Jacob';
    el('pdWho').innerHTML = ['Jacob', 'Cass'].map(w => `<button data-w="${w}" class="${w === pdWho ? 'on' : ''}">${w}'s pay</button>`).join('');
    const recent = P.last.who === pdWho ? P.last.d : new Date(P.last.d.getTime() - 7 * DAY); const nextD = P.next.who === pdWho ? P.next.d : new Date(P.next.d.getTime() + 7 * DAY);
    const key = iso(recent) + ':' + pdWho; const done = ((H.paydayDone || {})[key]) || {};
    const lines = S.rows.filter(r => !r.left).map(r => ({ a: r.a, v: r2(pdWho === 'Jacob' ? r.j : r.c) })).filter(x => x.v > 0);
    const leftover = r2(pdWho === 'Jacob' ? S.rows[4].j : S.rows[4].c);
    const allDone = lines.length && lines.every(l => done[l.a]);
    const daysAgo = Math.round((today0() - recent) / DAY);
    el('pdCard').innerHTML = `<div class="pdhead"><span class="ic" style="--icc:var(--c1)">💸</span><div><b style="font-size:17px">${pdWho}'s pay · ${nice(recent)}</b><div class="note" style="font-size:13px">${daysAgo === 0 ? 'Today' : daysAgo + ' day' + (daysAgo === 1 ? '' : 's') + ' ago'} · next ${nice(nextD)}</div></div><span class="big2">${fmt(pdWho === 'Jacob' ? S.pJ : S.pC)}</span></div>
      ${lines.map(l => `<label class="check${done[l.a] ? ' done' : ''}"><input type="checkbox" data-a="${esc(l.a)}"${done[l.a] ? ' checked' : ''}><div class="grow"><b>Move to ${esc(l.a)}</b></div><span class="amt">${fmt(l.v)}</span></label>`).join('')}
      <div class="check" style="cursor:default"><span style="width:22px;text-align:center">🏦</span><div class="grow"><b>Leave in Daily savings</b><small class="note" style="display:block">What's left of the pay</small></div><span class="amt" style="${leftover < 0 ? 'color:var(--bad)' : ''}">${fmt(leftover)}</span></div>
      ${allDone ? '<div class="donebar">✅ All transfers done for this pay</div>' : ''}`;
    el('pdCard').dataset.key = key;
    el('pdSplit').innerHTML = `<div class="res">${S.rows.map(r => `<span>${esc(r.a)}</span><b>${fmt(r.j)} · ${fmt(r.c)}</b>`).join('')}<span class="note">Columns</span><b class="note">Jacob · Cass</b></div>`;
    renderHomePd(S, P);
  }
  function renderHomePd(S, P) {
    const box = el('homePd'); if (!box) return; const P2 = P || payDays(); const t = today0();
    const recentWho = P2.last.who; const key = iso(P2.last.d) + ':' + recentWho; const done = ((H.paydayDone || {})[key]) || {};
    const S2 = S || split(); const lines = S2.rows.filter(r => !r.left).map(r => ({ a: r.a, v: recentWho === 'Jacob' ? r.j : r.c })).filter(x => x.v > 0);
    const left = lines.filter(l => !done[l.a]).length; const daysAgo = Math.round((t - P2.last.d) / DAY);
    if (!lines.length || !settings().payAnchor || (left ? daysAgo > 6 : daysAgo > 1)) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = `<div class="xrow" style="border:0;padding:0;cursor:pointer" data-go="payday"><span class="ic" style="--icc:var(--c1)">💸</span><div class="grow"><b>${recentWho}'s pay day ${daysAgo === 0 ? 'today' : daysAgo === 1 ? 'yesterday' : nice(P2.last.d)}</b><small>${left ? left + ' transfer' + (left === 1 ? '' : 's') + ' to do' : 'All transfers done ✅'}</small></div><span class="pill ${left ? 'bad' : 'good'}">${left ? 'Open' : 'Done'}</span></div>`;
    box.querySelector('[data-go]').onclick = () => { pdWho = recentWho; c.go('payday', true); };
  }
  el('pdWho').addEventListener('click', e => { const b = e.target.closest('button[data-w]'); if (!b) return; pdWho = b.dataset.w; renderPayday(); });
  el('pdCard').addEventListener('change', e => { const cb = e.target.closest('input[data-a]'); if (!cb) return; const key = el('pdCard').dataset.key; const all = JSON.parse(JSON.stringify(H.paydayDone || {})); all[key] = { ...(all[key] || {}), [cb.dataset.a]: cb.checked };
    const keep = Object.keys(all).sort().slice(-12); const trimmed = Object.fromEntries(keep.map(k => [k, all[k]])); saveField('paydayDone', trimmed); renderPayday(); });
  // keep a copy of the split for the reminder service
  let lastSplit = '';
  function publishSplit() { const S = split(); const s = { rows: S.rows.map(r => ({ a: r.a, j: r2(r.j), c: r2(r.c), left: !!r.left })) }; const js = JSON.stringify(s); if (js === lastSplit || js === JSON.stringify(H.split || null)) { lastSplit = js; return; } lastSplit = js; saveField('split', s); }

  // ---------- house planner ----------
  const DUTY = [[12000, 0, 1], [30000, 120, 2], [50000, 480, 3], [100000, 1080, 3.5], [200000, 2830, 4], [250000, 6830, 4.25], [300000, 8955, 4.75], [500000, 11330, 5], [Infinity, 21330, 5.5]];
  function stampDutyExact(v) { // RevenueSA: base for the bracket + rate per $100 (or part) over the lower bound
    if (!(v > 0)) return 0; if (v <= 12000) return Math.ceil(v / 100) * 1;
    let lo = 12000; for (let k = 1; k < DUTY.length; k++) { const [hi, base, rate] = DUTY[k]; if (v <= hi) return base + Math.ceil((v - lo) / 100) * rate; lo = hi; } return 0;
  }
  function lmiRate(lvr) { if (lvr <= 0.8) return 0; if (lvr <= 0.85) return 0.009; if (lvr <= 0.9) return 0.019; if (lvr <= 0.95) return 0.032; return 0.045; }
  const pmtFn = (P, annual, years) => { const r = annual / 100 / 26, n = years * 26; if (!(P > 0)) return 0; return r ? P * r / (1 - Math.pow(1 + r, -n)) : P / n; };
  const pvFn = (A, annual, years) => { const r = annual / 100 / 26, n = years * 26; return r ? A * (1 - Math.pow(1 + r, -n)) / r : A * n; };
  const HP_DEFAULT = { price: 600000, saved: 0, rate: 6.2, term: 30, other: 3000, type: 'established', where: 'metro', fhb: 'yes' };
  function hp() { const g = (H.goals || []).find(x => /house|deposit/i.test(x.name)); const d = { ...HP_DEFAULT, ...(H.house || {}) }; if (!(H.house && H.house.saved != null) && g) d.saved = g.saved; return d; }
  function renderHouse() {
    const P = hp();
    if (!busy('pg_buy')) ['price', 'saved', 'rate', 'term', 'other'].forEach(k => { const i = el('pg_buy').querySelector(`[data-k="${k}"]`); if (i) i.value = P[k]; });
    [['hpType', 'type'], ['hpWhere', 'where'], ['hpFhb', 'fhb']].forEach(([id, k]) => el(id).querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === P[k])));
    const fhb = P.fhb === 'yes', isNew = P.type !== 'established';
    const fullDuty = stampDutyExact(P.price); const relief = fhb && isNew; const duty = relief ? 0 : fullDuty;
    const grant = fhb && isNew ? Math.min(15000, P.price) : 0;
    const cap = P.where === 'metro' ? 900000 : 500000; const scheme = fhb && P.price <= cap;
    // deposit available after costs
    const costs = duty + P.other; const depositCash = Math.max(0, P.saved - costs + grant);
    let loan = Math.max(0, P.price - depositCash); let lvr = P.price ? loan / P.price : 0;
    const schemeOK = scheme && lvr <= 0.95; const lmi = schemeOK || lvr > 0.95 ? 0 : Math.round(loan * lmiRate(lvr));
    const need20 = P.price * 0.2 + costs - grant; const need5 = P.price * 0.05 + costs - grant;
    el('hpUpfront').innerHTML = `<div class="res"><span>Stamp duty</span><b>${relief ? `<s class="note">${fmt(fullDuty, 0)}</s> $0` : fmt(fullDuty, 0)}</b><span>Other costs</span><b>${fmt(P.other, 0)}</b>${grant ? `<span>First Home Owner Grant</span><b style="color:var(--good)">−${fmt(grant, 0)}</b>` : ''}<span class="tot">Deposit for 20% (no LMI)</span><b class="tot">${fmt(need20, 0)}</b><span>Deposit for 5%${schemeOK || scheme ? ' (5% Deposit Scheme)' : ''}</span><b>${fmt(need5, 0)}</b><span>You have saved</span><b>${fmt(P.saved, 0)}</b></div>
      ${relief ? '<div class="callout">✅ First home buyers pay no stamp duty on a new home, off-the-plan apartment or land to build on in SA, and may get the $15,000 grant.</div>' : fhb ? '<div class="callout warn">ℹ️ In SA, first-home-buyer stamp duty relief and the $15,000 grant only apply to new homes, off the plan or land + build – not established homes.</div>' : ''}
      ${fhb ? (scheme ? `<div class="callout">✅ Under the ${fmt(cap, 0)} price cap for the 5% Deposit Scheme – buy with 5% down and no lenders mortgage insurance (check your postcode).</div>` : `<div class="callout warn">⚠️ Over the ${fmt(cap, 0)} price cap for the 5% Deposit Scheme here, so a deposit under 20% means paying LMI.</div>`) : ''}`;
    const pay = pmtFn(loan + lmi, P.rate, P.term); const cur = (items().find(i => i.loan) || { v: 0 }).v;
    const totalInt = pay * P.term * 26 - (loan + lmi);
    el('hpLoan').innerHTML = `<div class="res"><span>Loan amount</span><b>${fmt(loan, 0)}</b><span>Loan to value (LVR)</span><b>${Math.round(lvr * 100)}%</b><span>Lenders mortgage insurance (rough)</span><b>${lvr > 0.95 ? '—' : lmi ? fmt(lmi, 0) : '$0'}</b><span class="tot">Repayment per fortnight</span><b class="tot">${fmt(pay)}</b><span>Your budget has</span><b>${fmt(+cur || 0)}</b><span>Interest over the loan</span><b>${fmt(totalInt, 0)}</b></div>
      ${lvr > 0.95 ? `<div class="callout bad">⚠️ That's a ${Math.round(lvr * 100)}% loan – lenders need at least a 5% deposit after costs, so the figures below are a preview.</div>` : ''}
      ${cur ? `<div class="callout ${pay > cur ? 'bad' : ''}">${pay > cur ? `⚠️ ${fmt(pay - cur)} a fortnight more than the ${fmt(+cur)} in your budget.` : `✅ ${fmt(cur - pay)} a fortnight under the ${fmt(+cur)} in your budget.`}</div>` : ''}
      ${P.saved < need5 ? `<div class="callout warn">You need ${fmt(need5 - P.saved, 0)} more to reach a 5% deposit plus costs.${(() => { const g = (H.goals || []).find(x => /house|deposit/i.test(x.name)); return g && g.per > 0 ? ` At ${fmt(g.per, 0)} a fortnight that's about ${Math.ceil((need5 - P.saved) / g.per)} fortnights.` : ' Add a House deposit goal to see when you\'ll get there.'; })()}</div>` : ''}`;
    // borrowing power: what's free in the budget for a home loan, tested at rate + 3%
    const its = items().filter(i => i.on !== false); const inc = its.filter(i => i.s === 'Income').reduce((a, i) => a + (+i.v || 0), 0);
    const nonHousing = its.filter(i => i.s !== 'Income' && !i.loan && i.s !== 'Savings').reduce((a, i) => a + (+i.v || 0), 0);
    const free = Math.max(0, inc - nonHousing); const assess = P.rate + 3; const maxLoan = pvFn(free, assess, P.term);
    el('hpBorrow').innerHTML = `<div class="res"><span>Take-home pay (fortnight)</span><b>${fmt(inc)}</b><span>Living costs in budget (excl. home loan &amp; savings)</span><b>${fmt(nonHousing)}</b><span>Free for a home loan</span><b>${fmt(free)}</b><span>Banks test at</span><b>${assess.toFixed(2)}%</b><span class="tot">Rough borrowing limit</span><b class="tot">${fmt(Math.floor(maxLoan / 1000) * 1000, 0)}</b></div>
      <div class="callout ${maxLoan < loan ? 'bad' : ''}">${maxLoan >= loan ? `✅ The ${fmt(loan, 0)} loan looks within reach on your current budget.` : `⚠️ The ${fmt(loan, 0)} loan is about ${fmt(loan - maxLoan, 0)} above this rough limit. Lenders use their own living-cost figures and your gross income, so speak to a broker.`}</div>`;
  }
  el('pg_buy').addEventListener('change', e => { const i = e.target.closest('input[data-k]'); if (!i) return; const v = parseFloat(i.value); saveField('house', { ...hp(), [i.dataset.k]: isNaN(v) ? HP_DEFAULT[i.dataset.k] : v }); i.blur(); renderHouse(); });
  [['hpType', 'type'], ['hpWhere', 'where'], ['hpFhb', 'fhb']].forEach(([id, k]) => el(id).addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; saveField('house', { ...hp(), [k]: b.dataset.v }); renderHouse(); }));

  // ---------- subscription watch ----------
  const SUB_HINT = /SPOTIFY|NETFLIX|DISNEY|PRIME|APPLE\.COM|ITUNES|GOOGLE|YOUTUBE|STAN|BINGE|KAYO|PARAMOUNT|FOXTEL|ADOBE|MICROSOFT|DROPBOX|AUDIBLE|PATREON|GYM|FITNESS|ANYTIME|TELSTRA|OPTUS|VODAFONE|BELONG|AMAZON/i;
  function findSubs() {
    const TX = getTX().filter(t => t.a < 0 && t.c !== 'Transfer'); const groups = {};
    TX.forEach(t => { const k = merchantKey(t.t); if (!k) return; (groups[k] = groups[k] || []).push(t); });
    const out = [];
    Object.entries(groups).forEach(([k, L]) => {
      if (L.length < 2) return; L = L.slice().sort((a, b) => a.d.localeCompare(b.d));
      const gaps = []; for (let i = 1; i < L.length; i++) gaps.push(Math.round((parseISO(L[i].d) - parseISO(L[i - 1].d)) / DAY));
      const med = gaps.slice().sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
      const kind = med >= 6 && med <= 8 ? ['week', 52] : med >= 13 && med <= 16 ? ['fortnight', 26] : med >= 27 && med <= 33 ? ['month', 12] : med >= 85 && med <= 95 ? ['quarter', 4] : med >= 355 && med <= 375 ? ['year', 1] : null;
      if (!kind) return; const regular = gaps.filter(g => Math.abs(g - med) <= Math.max(3, med * 0.15)).length >= Math.ceil(gaps.length * 0.6);
      const amts = L.map(t => -t.a); const last = amts[amts.length - 1]; let pi = amts.length - 2; while (pi >= 0 && Math.abs(amts[pi] - last) < 0.01) pi--; const prev = pi >= 0 ? amts[pi] : last; const changedRecently = pi >= 0 && parseISO(L[pi + 1].d) >= new Date(today0().getTime() - 120 * DAY); const spread = Math.max(...amts) - Math.min(...amts);
      const steady = spread <= Math.max(2, last * 0.12) || amts.slice(-2).every(a => Math.abs(a - last) < 0.01);
      if (!regular || !(steady || SUB_HINT.test(L[0].t))) return;
      out.push({ k, name: L[L.length - 1].t, kind: kind[0], perYear: last * kind[1], last, prev, lastD: L[L.length - 1].d, firstD: L[0].d, n: L.length, change: changedRecently && Math.abs(last - prev) > 0.009 ? last - prev : 0 });
    });
    return out.sort((a, b) => b.perYear - a.perYear);
  }
  function renderSubs() {
    const S = findSubs(); const yr = S.reduce((a, s) => a + s.perYear, 0); el('sbYear').textContent = fmt(yr, 0); el('sbFn').textContent = fmt(yr / 26);
    const recentCut = iso(new Date(today0().getTime() - 60 * DAY)); const alerts = [];
    S.forEach(s => { if (s.change > 0) alerts.push(`<div class="callout bad">📈 <b>${esc(s.name)}</b> went up ${fmt(s.change)} – from ${fmt(s.prev)} to ${fmt(s.last)}.</div>`); else if (s.change < 0) alerts.push(`<div class="callout">📉 <b>${esc(s.name)}</b> went down to ${fmt(s.last)}.</div>`); if (s.firstD >= recentCut) alerts.push(`<div class="callout warn">🆕 New repeat charge: <b>${esc(s.name)}</b> ${fmt(s.last)} a ${s.kind}.</div>`); });
    el('sbAlerts').innerHTML = alerts.join('');
    el('sbList').innerHTML = S.length ? S.map(s => `<div class="xrow"><span class="ic" style="--icc:var(--c6)">🔁</span><div class="grow"><b>${esc(s.name)}</b><small>${fmt(s.last)} a ${s.kind} · last ${nice(parseISO(s.lastD))}${s.change ? ` · <span style="color:${s.change > 0 ? 'var(--bad)' : 'var(--good)'}">${s.change > 0 ? '▲' : '▼'} ${fmt(Math.abs(s.change))}</span>` : ''}</small></div><span class="amt">${fmt(s.perYear, 0)}/yr</span></div>`).join('') : `<p class="empty">${getTX().length ? 'No repeat charges found yet – import a few months of statements.' : 'Import bank statements on the Spending page to find subscriptions.'}</p>`;
    const sb = el('subBadge'); if (sb) sb.hidden = !alerts.length;
  }

  // ---------- car ----------
  const CAR_DEFAULT = { name: '2009 Hyundai i30', odo: 170000, odoDate: iso(today0()), kmYear: 7500, items: [
    { id: 'svc', name: 'Logbook service', everyKm: 15000, everyMo: 12 }, { id: 'oil', name: 'Oil & filter check', everyKm: 7500, everyMo: 6 },
    { id: 'tyr', name: 'Tyre rotation & pressures', everyKm: 10000, everyMo: 0 }, { id: 'brk', name: 'Brake check', everyKm: 20000, everyMo: 24 },
    { id: 'bat', name: 'Battery test', everyKm: 0, everyMo: 12 }, { id: 'wip', name: 'Wiper blades', everyKm: 0, everyMo: 12 }] };
  const car = () => ({ ...CAR_DEFAULT, ...(H.car || {}) });
  const odoNow = C => Math.round((+C.odo || 0) + Math.max(0, (today0() - parseISO(C.odoDate || iso(today0()))) / DAY) * (+C.kmYear || 0) / 365);
  function dueOf(it, C) {
    const now = odoNow(C); const kpd = (+C.kmYear || 7500) / 365; let dates = [];
    if (it.everyMo && it.lastDate) { const d = parseISO(it.lastDate); dates.push(new Date(d.getFullYear(), d.getMonth() + it.everyMo, d.getDate())); }
    if (it.everyKm && it.lastKm != null && it.lastKm !== '') { const kmLeft = (+it.lastKm + it.everyKm) - now; dates.push(new Date(today0().getTime() + Math.round(kmLeft / kpd) * DAY)); }
    if (!dates.length) return null; const d = new Date(Math.min(...dates)); const kmLeft = it.everyKm && it.lastKm != null && it.lastKm !== '' ? (+it.lastKm + it.everyKm) - now : null; return { d, kmLeft };
  }
  function renderCar() {
    const C = car(); el('crName').textContent = C.name; el('crOdoTxt').textContent = `About ${odoNow(C).toLocaleString('en-AU')} km now (estimated from ${(+C.odo).toLocaleString('en-AU')} km on ${nice(parseISO(C.odoDate))})`;
    if (!busy('pg_car')) { el('crOdo').value = odoNow(C); el('crKm').value = C.kmYear; }
    const veh = items().filter(i => i.on !== false && i.s === 'Vehicle').reduce((a, i) => a + (+i.v || 0), 0); el('crYear').textContent = fmt(veh * 26, 0);
    const fuel = getTX().filter(t => t.a < 0 && /fuel/i.test(t.c) && parseISO(t.d) >= new Date(today0().getTime() - 90 * DAY)); const fuelSpend = fuel.reduce((a, t) => a - t.a, 0);
    const km90 = (+C.kmYear || 7500) * 90 / 365; el('crCpk').textContent = fuelSpend ? (fuelSpend / km90 * 100).toFixed(1) + '¢/km' : (() => { const f = items().find(i => /fuel/i.test(i.n)); return f ? ((+f.v * 26) / (+C.kmYear || 7500) * 100).toFixed(1) + '¢/km (budget)' : '—'; })();
    const rows = C.items.map(it => ({ it, due: dueOf(it, C) })).sort((a, b) => (a.due ? a.due.d : Infinity) - (b.due ? b.due.d : Infinity));
    el('crList').innerHTML = rows.map(({ it, due }) => { const days = due ? Math.round((due.d - today0()) / DAY) : null; const cls = days == null ? '' : days < 0 ? 'bad' : days <= 30 ? 'bad' : 'good';
      return `<div class="xrow" data-id="${it.id}"><span class="ic sm" style="--icc:var(--c2)">🔧</span><div class="grow"><b>${esc(it.name)}</b><small>Every ${[it.everyKm ? it.everyKm.toLocaleString('en-AU') + ' km' : '', it.everyMo ? it.everyMo + ' months' : ''].filter(Boolean).join(' or ')}${it.lastDate || it.lastKm ? ' · last ' + [it.lastDate ? nice(parseISO(it.lastDate)) : '', it.lastKm ? (+it.lastKm).toLocaleString('en-AU') + ' km' : ''].filter(Boolean).join(', ') : ' · <span style="color:var(--warn)">tap Done to start tracking</span>'}</small>${due ? `<span class="pill ${cls}">${days < 0 ? 'Overdue' : 'Due ' + nice(due.d)}${due.kmLeft != null ? ' · ' + Math.max(0, due.kmLeft).toLocaleString('en-AU') + ' km' : ''}</span>` : ''}</div><div class="mini" style="margin:0"><button type="button" data-a="done">Done</button><button type="button" data-a="del" aria-label="Delete ${esc(it.name)}">✕</button></div></div>`; }).join('');
  }
  el('crList').addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b) return; const id = b.closest('[data-id]').dataset.id; const C = car(); const L = C.items.map(x => ({ ...x }));
    if (b.dataset.a === 'done') { const it = L.find(x => x.id === id); it.lastDate = iso(today0()); it.lastKm = odoNow(C); saveField('car', { ...C, items: L }); toast(it.name + ' marked done today'); }
    else { const idx = L.findIndex(x => x.id === id); const gone = L.splice(idx, 1)[0]; saveField('car', { ...C, items: L }); window.showUndo('Deleted ' + gone.name, () => { const C2 = car(); const R = C2.items.slice(); R.splice(idx, 0, gone); saveField('car', { ...C2, items: R }); renderCar(); }); }
    renderCar(); });
  el('crOdo').onchange = () => { const v = parseInt(el('crOdo').value); if (v > 0) { saveField('car', { ...car(), odo: v, odoDate: iso(today0()) }); } el('crOdo').blur(); renderCar(); };
  el('crKm').onchange = () => { const v = parseInt(el('crKm').value); if (v >= 0) saveField('car', { ...car(), kmYear: v }); el('crKm').blur(); renderCar(); };
  el('crForm').onsubmit = e => { e.preventDefault(); const C = car(); const it = { id: uid(), name: el('crIName').value.trim(), everyKm: +el('crIKm').value || 0, everyMo: +el('crIMo').value || 0, lastDate: el('crILast').value || '', lastKm: el('crILastKm').value === '' ? '' : +el('crILastKm').value }; if (!it.name) return; saveField('car', { ...C, items: [...C.items, it] }); e.target.reset(); document.activeElement.blur(); renderCar(); };

  // ---------- tax ----------
  const TAX_CATS = ['Work car', 'Work clothing & uniforms', 'Tools & equipment', 'Self-education', 'Phone & internet (work %)', 'Home office', 'Union & professional fees', 'Donations', 'Tax agent', 'Other'];
  const fyOf = d => { const x = parseISO(d); return x.getMonth() >= 6 ? x.getFullYear() + 1 : x.getFullYear(); };
  let fySel = null;
  function renderTax() {
    const T = getTX().filter(t => t.tax); const fys = [...new Set([...T.map(t => fyOf(t.d)), fyOf(iso(today0()))])].sort((a, b) => b - a); if (!fySel) fySel = fys[0];
    el('txFy').innerHTML = fys.map(y => `<button data-y="${y}" class="${y === fySel ? 'on' : ''}">FY ${y - 1}–${String(y).slice(2)}</button>`).join('');
    const L = T.filter(t => fyOf(t.d) === fySel); const sum = w => L.filter(t => (t.tax.who || 'Jacob') === w).reduce((a, t) => a - t.a, 0);
    el('txJ').textContent = fmt(sum('Jacob')); el('txC').textContent = fmt(sum('Cass'));
    const byCat = {}; L.forEach(t => { const k = (t.tax.cat || 'Other') + ' · ' + (t.tax.who || 'Jacob'); byCat[k] = (byCat[k] || 0) - t.a; });
    el('txCats').innerHTML = Object.keys(byCat).length ? `<div class="res">${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span>${esc(k)}</span><b>${fmt(v)}</b>`).join('')}</div>` : '<p class="empty">Nothing tagged for this financial year yet.</p>';
    setTimeout(loadThumbs, 0);
    el('txList').innerHTML = L.length ? L.map(t => `<div class="xrow" data-id="${esc(t.id)}"><span class="ic sm" style="--icc:var(--c4)">🧾</span><div class="grow"><b>${esc(t.t)}</b><small>${nice(parseISO(t.d))} · ${fmt(-t.a)}</small><div class="mini" style="margin-top:4px"><select class="xsel" data-f="cat" aria-label="Tax category">${TAX_CATS.map(x => `<option${x === t.tax.cat ? ' selected' : ''}>${x}</option>`).join('')}</select><select class="xsel" data-f="who" aria-label="Whose">${['Jacob', 'Cass'].map(x => `<option${x === (t.tax.who || 'Jacob') ? ' selected' : ''}>${x}</option>`).join('')}</select><input type="text" data-f="note" value="${esc(t.tax.note || '')}" placeholder="Note (e.g. 40% work use)" style="width:170px"><button type="button" data-a="untag">Remove</button></div>
      <div class="rcpt">${t.tax.receipt ? `<span data-a="view" title="View receipt">${t.tax.receipt.type === 'application/pdf' ? '<span class="pdf">PDF</span>' : `<img alt="Receipt for ${esc(t.t)}" data-thumb="${esc(t.id)}" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">`}</span><small class="note">📎 ${esc(t.tax.receipt.name || 'Receipt')}</small><button type="button" class="rcbtn" data-a="view">View</button><label class="rcbtn">Replace<input type="file" accept="image/*,application/pdf" data-a="file" hidden></label><button type="button" class="rcbtn" data-a="rmrc" style="border-color:var(--bad);color:var(--bad)">Remove receipt</button>` : `<label class="rcbtn">📎 Add receipt<input type="file" accept="image/*,application/pdf" data-a="file" hidden></label><small class="note">Photo or PDF</small>`}</div></div></div>`).join('') : '<p class="empty">No tagged expenses.</p>';
  }
  const thumbCache = {};
  async function loadThumbs() {
    for (const img of el('txList').querySelectorAll('img[data-thumb]')) { const id = img.dataset.thumb;
      try { if (!thumbCache[id]) { const sn = await fs.getDoc(fs.doc(db, 'households', HOUSEHOLD_ID, 'receipts', id)); if (sn.exists()) thumbCache[id] = sn.data().data; } if (thumbCache[id]) img.src = thumbCache[id]; } catch (e) { } }
  }
  // shrink photos to keep them small: longest side 1600px, JPEG
  async function compress(file) {
    const url = URL.createObjectURL(file);
    try { const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, 1600 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      for (const q of [0.72, 0.6, 0.45]) { const d = cv.toDataURL('image/jpeg', q); if (d.length < 900000) return d; }
      return cv.toDataURL('image/jpeg', 0.35);
    } finally { URL.revokeObjectURL(url); }
  }
  const readAsDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  async function attachReceipt(id, file) {
    const t = getTX().find(x => x.id === id); if (!t || !file) return;
    let data, type;
    try {
      if (file.type === 'application/pdf') { if (file.size > 700000) { toast('That PDF is too big (max about 700 KB). Try a photo or a smaller PDF.'); return; } data = await readAsDataURL(file); type = 'application/pdf'; }
      else if (/^image\//.test(file.type) || /\.(jpe?g|png|heic|webp)$/i.test(file.name)) { data = await compress(file); type = 'image/jpeg'; }
      else { toast('Choose a photo or a PDF'); return; }
    } catch (e) { toast('Couldn\'t read that file – try a photo or PDF'); return; }
    c.setSync('Saving…');
    try {
      await fs.setDoc(fs.doc(db, 'households', HOUSEHOLD_ID, 'receipts', id), { data, type, name: file.name || 'receipt', txId: id, by: c.firstName(), at: fs.serverTimestamp() });
      thumbCache[id] = data;
      await updateTx(id, { receipt: { name: file.name || 'receipt', type, size: Math.round(data.length * 0.75), at: Date.now() } });
      c.setSync('All changes saved'); toast('Receipt saved'); renderTax();
    } catch (e) { c.setSync('Couldn\'t save: ' + e.message); toast('Couldn\'t save the receipt: ' + (e.code === 'permission-denied' ? 'no access' : e.message)); }
  }
  async function viewReceipt(id) {
    const t = getTX().find(x => x.id === id); if (!t || !t.tax || !t.tax.receipt) return;
    let data = thumbCache[id]; if (!data) { const sn = await fs.getDoc(fs.doc(db, 'households', HOUSEHOLD_ID, 'receipts', id)); if (!sn.exists()) { toast('Receipt not found'); return; } data = sn.data().data; thumbCache[id] = data; }
    const blob = await (await fetch(data)).blob(); const url = URL.createObjectURL(blob); const isPdf = t.tax.receipt.type === 'application/pdf';
    const ext = isPdf ? 'pdf' : 'jpg'; const fname = `receipt-${t.d}-${String(t.t).replace(/[^a-z0-9]+/gi, '-').slice(0, 30)}.${ext}`;
    const v = document.createElement('div'); v.className = 'viewer'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Receipt');
    v.innerHTML = `<div class="vbar"><b></b><a download="${esc(fname)}" href="${url}">Download</a><button type="button">Close</button></div><div class="vbody">${isPdf ? `<iframe title="Receipt" src="${url}"></iframe>` : `<img alt="Receipt" src="${url}">`}</div>`;
    v.querySelector('b').textContent = `${t.t} · ${fmt(-t.a)}`;
    const close = () => { v.remove(); URL.revokeObjectURL(url); document.removeEventListener('keydown', k); }; const k = e => { if (e.key === 'Escape') close(); };
    v.querySelector('button').onclick = close; document.addEventListener('keydown', k); document.body.appendChild(v); v.querySelector('button').focus();
  }
  el('txList').addEventListener('change', async e => { const f = e.target.closest('input[data-a=file]'); if (!f) return; e.stopPropagation(); const id = f.closest('[data-id]').dataset.id; const file = f.files[0]; f.value = ''; if (file) await attachReceipt(id, file); }, true);
  el('txFy').addEventListener('click', e => { const b = e.target.closest('button[data-y]'); if (b) { fySel = +b.dataset.y; renderTax(); } });
  async function updateTx(id, patch) { const t = getTX().find(x => x.id === id); if (!t) return; if (patch === null) delete t.tax; else t.tax = { ...(t.tax || {}), ...patch }; await c.saveTXMonth(t.d.slice(0, 7)); }
  el('txList').addEventListener('change', async e => { const f = e.target.closest('[data-f]'); if (!f) return; await updateTx(f.closest('[data-id]').dataset.id, { [f.dataset.f]: f.value }); renderTax(); });
  el('txList').addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'INPUT') return; const id = b.closest('[data-id]').dataset.id; const t = getTX().find(x => x.id === id);
    if (b.dataset.a === 'view') { viewReceipt(id); return; }
    if (b.dataset.a === 'rmrc' || (b.dataset.a === 'untag' && t && t.tax && t.tax.receipt)) {
      const ok = await c.confirm(b.dataset.a === 'untag' ? 'Remove the tax tag and its receipt?' : 'Remove this receipt?', 'The receipt image is deleted from Tally for both of you and can\'t be brought back. Keep your own copy if you need it for tax.', 'Remove'); if (!ok) return;
      try { await fs.deleteDoc(fs.doc(db, 'households', HOUSEHOLD_ID, 'receipts', id)); } catch (err) { toast('Couldn\'t delete the receipt: ' + err.message); return; }
      delete thumbCache[id];
      if (b.dataset.a === 'rmrc') { const tax = { ...t.tax }; delete tax.receipt; t.tax = tax; await c.saveTXMonth(t.d.slice(0, 7)); renderTax(); toast('Receipt removed'); return; }
    }
    if (b.dataset.a === 'untag') { await updateTx(id, null); renderTax(); }
  });
  el('txCsv').onclick = () => { const L = getTX().filter(t => t.tax && fyOf(t.d) === fySel); const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
    const csv = ['Date,Description,Amount,Category,Person,Note,Receipt', ...L.map(t => [t.d, q(t.t), (-t.a).toFixed(2), q(t.tax.cat || 'Other'), q(t.tax.who || 'Jacob'), q(t.tax.note || ''), t.tax.receipt ? 'Yes' : 'No'].join(','))].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `tally-tax-FY${fySel}.csv`; document.body.appendChild(a); a.click(); a.remove(); };
  el('txPrint').onclick = () => window.print();
  el('txRcpts').onclick = async () => {
    const L = getTX().filter(t => t.tax && t.tax.receipt && fyOf(t.d) === fySel); if (!L.length) { toast('No receipts attached for this year'); return; }
    toast(`Downloading ${L.length} receipt${L.length === 1 ? '' : 's'}…`);
    for (const t of L) { try { let data = thumbCache[t.id]; if (!data) { const sn = await fs.getDoc(fs.doc(db, 'households', HOUSEHOLD_ID, 'receipts', t.id)); if (!sn.exists()) continue; data = sn.data().data; }
      const a = document.createElement('a'); a.href = data; a.download = `receipt-${t.d}-${String(t.t).replace(/[^a-z0-9]+/gi, '-').slice(0, 30)}.${t.tax.receipt.type === 'application/pdf' ? 'pdf' : 'jpg'}`; document.body.appendChild(a); a.click(); a.remove(); await new Promise(r => setTimeout(r, 400)); } catch (e) { } }
  };
  // "Tax" buttons on the Spending page transaction list
  const spList = el('spList');
  if (spList) {
    new MutationObserver(() => { spList.querySelectorAll('.xrow[data-id]').forEach(r => { if (r.querySelector('.taxbtn')) return; const t = getTX().find(x => x.id === r.dataset.id); if (!t || t.a >= 0) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'taxbtn' + (t.tax ? ' on' : ''); b.textContent = 'Tax'; b.title = 'Tag as a possible tax deduction'; b.setAttribute('aria-pressed', !!t.tax); r.querySelector('.grow small').appendChild(b); }); }).observe(spList, { childList: true });
    spList.addEventListener('click', async e => { const b = e.target.closest('.taxbtn'); if (!b) return; const id = b.closest('[data-id]').dataset.id; const t = getTX().find(x => x.id === id); const on = !t.tax; await updateTx(id, on ? { cat: 'Other', who: /cass/i.test(c.firstName()) ? 'Cass' : 'Jacob' } : null); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); toast(on ? 'Tagged for tax – edit it on the Tax page' : 'Tax tag removed'); });
  }

  // ---------- year in review ----------
  let yrSel = null;
  function renderYear() {
    const TX = getTX(); const years = [...new Set([...TX.map(t => 'fy' + fyOf(t.d)), ...TX.map(t => 'cy' + t.d.slice(0, 4))])]; const curFY = 'fy' + fyOf(iso(today0())); if (!years.includes(curFY)) years.push(curFY);
    years.sort().reverse(); if (!yrSel) yrSel = curFY;
    el('yrPick').innerHTML = years.map(y => `<button data-y="${y}" class="${y === yrSel ? 'on' : ''}">${y.startsWith('fy') ? 'FY ' + (+y.slice(2) - 1) + '–' + y.slice(4) : y.slice(2)}</button>`).join('');
    const inYear = t => yrSel.startsWith('fy') ? fyOf(t.d) === +yrSel.slice(2) : t.d.startsWith(yrSel.slice(2));
    const L = TX.filter(inYear); const real = L.filter(t => t.c !== 'Transfer');
    const inn = real.filter(t => t.a > 0).reduce((a, t) => a + t.a, 0), out = real.filter(t => t.a < 0).reduce((a, t) => a - t.a, 0);
    el('yrIn').textContent = inn ? fmt(inn, 0) : '—'; el('yrOut').textContent = fmt(out, 0); el('yrSaved').textContent = inn ? fmt(inn - out, 0) : '—';
    const months = {}; real.filter(t => t.a < 0).forEach(t => months[t.d.slice(0, 7)] = (months[t.d.slice(0, 7)] || 0) - t.a);
    const mk = Object.keys(months).sort(); const big = mk.reduce((b, k) => !b || months[k] > months[b] ? k : b, null);
    el('yrBig').textContent = big ? new Date(big + '-01').toLocaleDateString('en-AU', { month: 'short', year: '2-digit' }) : '—';
    if (mk.length) { const W = 340, Hh = 140, max = Math.max(...mk.map(k => months[k])); const bw = W / mk.length - 4;
      el('yrBars').innerHTML = `<svg viewBox="0 0 ${W} ${Hh + 18}" role="img" aria-label="Spending per month">${mk.map((k, i) => { const h = months[k] / max * Hh; return `<rect x="${i * (bw + 4)}" y="${Hh - h}" width="${bw}" height="${h}" rx="4" fill="${k === big ? 'var(--bad)' : 'var(--accent)'}"><title>${k}: ${fmt(months[k], 0)}</title></rect><text x="${i * (bw + 4) + bw / 2}" y="${Hh + 13}" text-anchor="middle">${new Date(k + '-01').toLocaleDateString('en-AU', { month: 'narrow' })}</text>`; }).join('')}</svg>`; }
    else el('yrBars').innerHTML = '<p class="empty">Import bank statements on the Spending page to build your year.</p>';
    const secOf = n => { const it = items().find(i => i.n === n); return it ? it.s : n === 'Uncategorised' ? 'Uncategorised' : n === 'Personal' ? 'Personal' : 'Other'; };
    const bySec = {}; real.filter(t => t.a < 0).forEach(t => { const s = secOf(t.c); bySec[s] = (bySec[s] || 0) - t.a; });
    el('yrSecs').innerHTML = Object.keys(bySec).length ? `<div class="res">${Object.entries(bySec).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span>${(window.SEC_ICON[k] || window.SEC_ICON.Other)[0]} ${esc(k)}</span><b>${fmt(v, 0)} · ${Math.round(v / out * 100)}%</b>`).join('')}</div>` : '<p class="empty">—</p>';
    const byM = {}; real.filter(t => t.a < 0).forEach(t => { const k = (merchantKey(t.t) || t.t).split(' ')[0]; byM[k] = (byM[k] || 0) - t.a; });
    el('yrTop').innerHTML = Object.keys(byM).length ? `<div class="res">${Object.entries(byM).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `<span>${esc(k.toLowerCase().replace(/\b\w/g, m => m.toUpperCase()))}</span><b>${fmt(v, 0)}</b>`).join('')}</div>` : '<p class="empty">—</p>';
    const G = H.goals || []; el('yrGoals').innerHTML = G.length ? `<div class="res">${G.map(g => `<span>${esc((g.emoji || '🎯') + ' ' + g.name)}</span><b>${fmt(g.saved, 0)} of ${fmt(g.target, 0)} · ${Math.round(g.saved / g.target * 100)}%</b>`).join('')}</div>` : '<p class="empty">No goals set.</p>';
  }
  el('yrPick').addEventListener('click', e => { const b = e.target.closest('button[data-y]'); if (b) { yrSel = b.dataset.y; renderYear(); } });
  el('yrPrint').onclick = () => window.print();

  // ---------- shopping list ----------
  const shop = () => H.shop || [];
  function groceriesLeft() { const its = items().filter(i => i.on !== false && /grocer/i.test(i.n)); const budget = its.reduce((a, i) => a + (+i.v || 0), 0); const names = new Set(its.map(i => i.n));
    const a = anchor(); const i = Math.floor((today0() - a) / (14 * DAY)); const s = new Date(a.getTime() + i * 14 * DAY), e = new Date(s.getTime() + 14 * DAY);
    const spent = getTX().filter(t => t.a < 0 && names.has(t.c) && parseISO(t.d) >= s && parseISO(t.d) < e).reduce((x, t) => x - t.a, 0); return { budget, spent, left: budget - spent }; }
  function renderShop() {
    const G = groceriesLeft(); const L = shop(); const est = L.filter(x => !x.done).reduce((a, x) => a + (+x.price || 0), 0);
    el('shLeft').textContent = fmt(G.left); el('shEst').textContent = fmt(est);
    el('shWarn').innerHTML = est > G.left ? `<div class="callout bad">⚠️ This list is about ${fmt(est - G.left)} more than what's left in the groceries budget.</div>` : G.spent ? `<div class="callout">Spent ${fmt(G.spent)} of ${fmt(G.budget)} on groceries this fortnight (from imported statements).</div>` : '';
    { const a = document.activeElement; if (a && el('shList').contains(a) && a.tagName === 'INPUT' && a.type !== 'checkbox') return; }
    const open = L.filter(x => !x.done), done = L.filter(x => x.done);
    el('shList').innerHTML = L.length ? [...open, ...done].map(x => `<label class="check${x.done ? ' done' : ''}" data-id="${x.id}"><input type="checkbox"${x.done ? ' checked' : ''}><div class="grow"><b>${esc(x.text)}</b><small class="note">${esc(x.by || '')}</small></div>${x.price ? `<span class="amt">${fmt(+x.price)}</span>` : ''}<button class="del" type="button" aria-label="Delete ${esc(x.text)}">✕</button></label>`).join('') : '<p class="empty">The list is empty. Items you add appear on both phones.</p>';
  }
  el('shForm').onsubmit = e => { e.preventDefault(); const t = el('shText').value.trim(); if (!t) return; saveField('shop', [...shop(), { id: uid(), text: t, price: parseFloat(el('shPrice').value) || 0, done: false, by: c.firstName() }]); el('shText').value = ''; el('shPrice').value = ''; el('shText').focus(); renderShop(); };
  el('shList').addEventListener('change', e => { const cb = e.target.closest('input[type=checkbox]'); if (!cb) return; const id = cb.closest('[data-id]').dataset.id; saveField('shop', shop().map(x => x.id === id ? { ...x, done: cb.checked } : x)); renderShop(); });
  el('shList').addEventListener('click', e => { const d = e.target.closest('.del'); if (!d) return; e.preventDefault(); const id = d.closest('[data-id]').dataset.id; const L = shop().slice(); const idx = L.findIndex(x => x.id === id); const gone = L.splice(idx, 1)[0]; saveField('shop', L); renderShop(); window.showUndo('Removed ' + gone.text, () => { const R = shop().slice(); R.splice(idx, 0, gone); saveField('shop', R); renderShop(); }); });
  el('shClear').onclick = () => { const L = shop(); const gone = L.filter(x => x.done); if (!gone.length) return; saveField('shop', L.filter(x => !x.done)); renderShop(); window.showUndo(`Cleared ${gone.length} item${gone.length === 1 ? '' : 's'}`, () => { saveField('shop', [...shop(), ...gone]); renderShop(); }); };

  // ---------- wiring ----------
  const R = { payday: renderPayday, buy: renderHouse, subs: renderSubs, car: renderCar, tax: renderTax, year: renderYear, shop: renderShop };
  c.onPage(pg => { if (R[pg]) (pg === 'subs' || pg === 'tax' || pg === 'year' || pg === 'car' || pg === 'shop' ? c.loadTX().then(R[pg]) : R[pg]()); });
  function renderVisible() { Object.entries(R).forEach(([k, f]) => { const p = el('pg_' + k); if (p && !p.hidden) f(); }); renderHomePd(); }
  return {
    onHousehold(data) { H = Object.assign({}, data || {}, pending); renderVisible(); if (items().length && auth.currentUser) setTimeout(publishSplit, 1500); },
    onTX() { renderVisible(); },
    _test: { stampDutyExact, split, findSubs, lmiRate, pvFn, pmtFn }
  };
}
