// Tally – PDF statement import (shared household or personal budget) and "My spending" on each person's own page.
// PDFs are read on the phone; the file itself is never uploaded. No figures are stored in this file.
import { readPdf, parseStatement } from './pdfparse.js';

const CSS3 = `
.pdfrow{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}
.pdfrow:last-child{border-bottom:0}
.pdfrow input[type=checkbox]{width:20px;height:20px;flex:none}
.pdfrow .grow{flex:1;min-width:0}
.pdfrow .grow b{display:block;font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pdfrow .grow small{display:block;color:var(--muted);font-size:12px}
.pdfrow.off{opacity:.5}
.pdfrow .amt{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.amt.pos{color:var(--good)}
.dest{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.dest button{border:2px solid var(--line);background:var(--bg);color:var(--ink);border-radius:16px;padding:12px;text-align:left;cursor:pointer;font:600 14px system-ui,sans-serif}
.dest button small{display:block;font-weight:400;color:var(--muted);font-size:12px;margin-top:3px}
.dest button .e{font-size:22px;display:block;margin-bottom:4px}
.dest button.on{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 10%,var(--card))}
.pdfbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0 4px}
.pdfbar .grow{flex:1}
.lnk{border:0;background:none;color:var(--accent);font:600 13px system-ui,sans-serif;cursor:pointer;padding:4px}
.pwrow{display:flex;gap:8px;margin-top:10px}
.pwrow input{flex:1}
#pdGo{position:sticky;bottom:calc(96px + env(safe-area-inset-bottom));box-shadow:0 8px 24px rgba(0,0,0,.18)}
`;

export function initExtras3(c) {
  const { db, auth, fs, HOUSEHOLD_ID } = c;
  const el = id => document.getElementById(id);
  const esc = t => String(t ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = (v, dp) => { const d = dp === undefined ? 2 : dp; return (v < 0 ? '-' : '') + '$' + Math.abs(v).toLocaleString('en-AU', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  const DAY = 86400000;
  const parseISO = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const nice = d => { const x = new Date(d); return x.toLocaleDateString('en-AU', x.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }); };
  const today0 = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };
  const toast = m => { const t = el('toast'); if (!t) return; el('toastMsg').textContent = m; el('toastUndo').hidden = true; t.hidden = false; clearTimeout(window.__toastT); window.__toastT = setTimeout(() => { t.hidden = true; el('toastUndo').hidden = false; }, 3500); };
  const merchantKey = t => String(t).toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(w => w.length > 2).slice(0, 2).join(' ');
  const HH = c.hh;
  let H = {};

  // ---------- pages ----------
  const st = document.createElement('style'); st.textContent = CSS3; document.head.appendChild(st);
  const back = t => `<header class="backbar"><button class="backbtn" type="button" data-go="more" aria-label="Back">‹</button><h1>${t}</h1></header>`;
  el('tabbar').insertAdjacentHTML('beforebegin', `<div class="wrap page" id="pg_pdf" hidden>${back('Import PDF statement')}
    <div class="card"><h2>Where should these go?</h2><div class="dest" id="pdDest">
      <button type="button" data-d="shared"><span class="e">🏠</span>Shared household<small>You both see these on the Spending page</small></button>
      <button type="button" data-d="me"><span class="e">👤</span><span id="pdMeName">My budget</span><small>Only you can see these</small></button></div></div>
    <div class="card" id="pdPick"><label class="dropzone" style="display:block;cursor:pointer"><input type="file" id="pdFile" accept="application/pdf,.pdf" multiple hidden>📄 <b>Choose PDF statement(s)</b></label>
      <p class="note" style="font-size:13px;margin-bottom:0">Works with ANZ statements and Transaction Reports saved from Internet Banking or the ANZ App. The PDF is read on this phone and isn't uploaded – only the transactions you choose are saved. Photos or scans of paper statements can't be read.</p>
      <div class="pwrow" id="pdPwRow" hidden><input id="pdPw" type="password" autocomplete="off" placeholder="PDF password" aria-label="PDF password"><button class="primary" type="button" id="pdPwGo" style="margin:0;width:auto;padding:10px 14px">Open</button></div>
      <p class="paynote" id="pdMsg" role="status"></p></div>
    <div class="card" id="pdReview" hidden>
      <h2 id="pdTitle">Check before importing</h2>
      <div class="statgrid"><div class="stat"><small>Money out</small><b id="pdOut">—</b></div><div class="stat"><small>Money in</small><b id="pdIn">—</b></div></div>
      <div class="pdfbar"><span class="grow note" id="pdCount" style="font-size:13px"></span><button class="lnk" type="button" id="pdAll">Select all</button><button class="lnk" type="button" id="pdNone">None</button></div>
      <div id="pdList"></div>
      <button class="primary" type="button" id="pdGo">Import</button>
      <button type="button" class="lnk" id="pdCancel" style="display:block;margin:8px auto 0">Cancel</button></div>
    <div class="card" id="pdDone" hidden></div>
  </div>`);
  // My spending on the personal page
  const meBody = el('meBody') || el('pgMe');
  const byItem = [...meBody.querySelectorAll('.card')].find(x => /Budget by item/.test((x.querySelector('h2') || {}).textContent || ''));
  (byItem || meBody).insertAdjacentHTML(byItem ? 'beforebegin' : 'beforeend', `<div class="card" id="mySpendCard">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px"><h2 style="margin:0">My spending</h2><div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"><button type="button" class="rcbtn" id="msBuild">✨ Build me a budget</button><button type="button" class="rcbtn" data-go="pdf" data-dest="me">📄 Import PDF</button></div></div>
      <div class="calhead"><button type="button" id="msPrev" aria-label="Previous fortnight">‹</button><b id="msLabel"></b><button type="button" id="msNext" aria-label="Next fortnight">›</button></div>
      <div id="msTable"></div>
      <div class="calhead" style="margin:12px 0 4px"><b style="font-size:15px">Transactions</b><select class="xsel" id="msFilter"><option value="fn">This fortnight</option><option value="unc">Uncategorised</option><option value="all">All</option></select></div>
      <div id="msList"></div><p class="paynote" id="msMsg"></p></div>`);
  el('tabbar').insertAdjacentHTML('beforebegin', `<div class="wrap page" id="pg_mybudget" hidden><header class="backbar"><button class="backbtn" type="button" id="bbBack" aria-label="Back">‹</button><h1>Build my budget</h1></header>
    <div class="card"><p class="note" id="bbIntro" style="margin-top:0"></p><div class="statgrid" id="bbStats"></div><div id="bbWarn"></div></div>
    <div class="card" id="bbCard"><h2>Suggested budget</h2><p class="note" style="font-size:13px;margin-top:-4px">Untick anything you don't want and change any amount. Regular payments use how often they actually come out.</p><div id="bbList"></div></div>
    <div class="card" id="bbApply"><h2>Put it on my page</h2>
      <label class="check" style="cursor:pointer"><input type="radio" name="bbMode" value="merge" checked><div class="grow"><b>Add to my current expenses</b><small class="note">Lines with the same name are updated; everything else stays.</small></div></label>
      <label class="check" style="cursor:pointer"><input type="radio" name="bbMode" value="replace"><div class="grow"><b>Replace my current expenses</b><small class="note">Your pay and the household transfer stay as they are.</small></div></label>
      <button class="primary" type="button" id="bbGo">Use this budget</button></div></div>`);
  el('bbBack').onclick = () => c.go('me', true);
  el('msBuild').onclick = () => c.go('mybudget', true);
  c.registerPages({ pdf: 'pg_pdf', mybudget: 'pg_mybudget' });
  el('pgMore').querySelector('.tiles2').insertAdjacentHTML('beforeend', `<button class="tile2" data-go="pdf"><span class="ic" style="--icc:var(--c6)">📄</span>PDF import</button>`);
  document.querySelectorAll('#pg_pdf [data-go], #pgMore .tiles2 [data-go="pdf"], #mySpendCard [data-go], #pgSpend [data-go="pdf"]').forEach(b => { if (b.closest('#pgSpend')) b.dataset.dest = 'shared'; b.onclick = () => { if (b.dataset.dest) dest = b.dataset.dest; c.go(b.dataset.go, true); }; });

  // ---------- personal transactions ----------
  let MY = [], myLoaded = false, myRules = [];
  const myCol = () => fs.collection(db, 'personal', auth.currentUser.uid, 'tx');
  async function loadMy(force) {
    if (myLoaded && !force) return;
    const snap = await fs.getDocs(myCol()); const all = []; snap.forEach(d => { const L = (d.data() || {}).list; if (Array.isArray(L)) all.push(...L); });
    MY = all.sort((a, b) => b.d.localeCompare(a.d)); myLoaded = true;
    try { const p = await fs.getDoc(fs.doc(db, 'personal', auth.currentUser.uid)); myRules = (p.exists() && p.data().rules) || []; } catch (e) { /* ignore */ }
  }
  async function saveMyMonths(months) {
    for (const m of months) { const list = MY.filter(t => t.d.slice(0, 7) === m).sort((a, b) => a.d.localeCompare(b.d)); await fs.setDoc(fs.doc(db, 'personal', auth.currentUser.uid, 'tx', m), { list, updatedAt: fs.serverTimestamp() }); }
  }
  let pItems = [];
  const isAuto = i => i.auto === 'household';
  const myCats = () => [...pItems.filter(i => i.s !== 'Income' && !isAuto(i)).map(i => i.n), 'Personal money', 'Other spending', 'Income', 'Transfer', 'Uncategorised'];
  const words = n => String(n).toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !/^(AND|THE|WITH|SUBSCRIPTION|MONTHLY|WEEKLY|PERSONAL|OTHER)$/.test(w));
  function myCategorise(t) {
    const up = String(t.t).toUpperCase();
    const r = myRules.find(x => x.k && up.includes(x.k)); if (r && myCats().includes(r.c)) return r.c;
    const exp = pItems.filter(i => i.s !== 'Income' && !isAuto(i));
    const byWord = exp.find(i => words(i.n).some(w => up.includes(w))); if (byWord) return byWord.n;
    const target = HH.ruleTarget(t.t); if (target) { const it = exp.find(i => target.test(i.n)); if (it) return it.n; }
    if (HH.TRANSFER_RE.test(t.t)) return 'Transfer';
    return t.a > 0 ? 'Income' : 'Uncategorised';
  }
  const myTxId = t => HH.txId(t);
  async function addMine(list, batch) {
    await loadMy(); const have = new Set(MY.map(t => t.id)); let added = 0, dup = 0; const months = new Set(); const seen = {};
    list.forEach(t => { const base = myTxId(t); seen[base] = (seen[base] || 0) + 1; const id = base + (seen[base] > 1 ? '-' + seen[base] : ''); if (have.has(id)) { dup++; return; } have.add(id); MY.push({ id, d: t.d, a: t.a, t: t.t, c: t.c || myCategorise(t), b: batch }); months.add(t.d.slice(0, 7)); added++; });
    MY.sort((a, b) => b.d.localeCompare(a.d)); await saveMyMonths([...months]); renderMine(); return { added, dup };
  }
  async function removeMine(batch) { await loadMy(); const months = new Set(MY.filter(t => t.b === batch).map(t => t.d.slice(0, 7))); const n = MY.filter(t => t.b === batch).length; MY = MY.filter(t => t.b !== batch); await saveMyMonths([...months]); renderMine(); return n; }

  // personal fortnight follows that person's pay day (Jacob on the anchor, Cass the week in between)
  const anchor = () => { const a = parseISO((H.settings || {}).payAnchor || '2026-01-01'); return /cass/i.test(c.firstName()) ? new Date(a.getTime() + 7 * DAY) : a; };
  const fnStart = i => new Date(anchor().getTime() + i * 14 * DAY);
  const curFn = () => Math.floor((today0() - anchor()) / (14 * DAY));
  let msOffset = 0;
  async function renderMine() {
    if (!el('mySpendCard') || !auth.currentUser) return;
    try { await loadMy(); pItems = (await c.getPersonalItems()) || []; } catch (e) { el('msTable').innerHTML = `<p class="empty">Couldn't load your transactions: ${esc(e.code === 'permission-denied' ? 'no access yet' : e.message)}</p>`; return; }
    const i = curFn() + msOffset, s = fnStart(i), e = fnStart(i + 1);
    el('msLabel').textContent = nice(s) + ' – ' + nice(new Date(e - DAY)); el('msNext').disabled = msOffset >= 0;
    const inFn = MY.filter(t => { const d = parseISO(t.d); return d >= s && d < e; });
    const spent = {}; inFn.filter(t => t.a < 0 && !['Transfer', 'Income'].includes(t.c)).forEach(t => spent[t.c] = (spent[t.c] || 0) - t.a);
    const budget = {}; pItems.filter(x => x.on !== false && x.s !== 'Income' && !isAuto(x)).forEach(x => budget[x.n] = (budget[x.n] || 0) + (+x.v || 0));
    const totB = Object.values(budget).reduce((a, b) => a + b, 0), totS = Object.values(spent).reduce((a, b) => a + b, 0);
    if (!MY.length) el('msTable').innerHTML = '<p class="empty">Import a PDF statement for your own account to see what you actually spend against your budget.</p>';
    else {
      const names = [...new Set([...Object.keys(budget), ...Object.keys(spent)])].filter(n => budget[n] || spent[n]).sort((a, b) => (spent[b] || 0) - (spent[a] || 0));
      el('msTable').innerHTML = `<div class="xrow"><span class="ic" style="--icc:var(--accent)">👛</span><div class="grow"><b>All spending</b>${totB ? `<small>${fmt(totS)} of ${fmt(totB)} this fortnight</small><div class="pbar"><i class="${totS > totB ? 'over' : totS > totB * .85 ? 'near' : ''}" style="width:${Math.min(100, totS / totB * 100).toFixed(0)}%"></i></div>` : `<small>${fmt(totS)} spent this fortnight · add expenses above to compare with a budget</small>`}</div>${totB ? `<span class="pill ${totS > totB ? 'bad' : 'good'}">${totS > totB ? fmt(totS - totB, 0) + ' over' : fmt(totB - totS, 0) + ' left'}</span>` : ''}</div>` +
        names.map(n => { const b = budget[n] || 0, a = spent[n] || 0, f = b ? a / b : (a ? 1.2 : 0); return `<div class="xrow"><span class="ic sm" style="--icc:var(--c2)">${n === 'Uncategorised' ? '❓' : n === 'Personal money' ? '👛' : '🛍️'}</span><div class="grow"><b>${esc(n)}</b><small>${fmt(a)}${b ? ' of ' + fmt(b) : ''}</small>${b ? `<div class="pbar"><i class="${f > 1 ? 'over' : f > .85 ? 'near' : ''}" style="width:${Math.min(100, f * 100).toFixed(0)}%"></i></div>` : ''}</div></div>`; }).join('');
    }
    const f = el('msFilter').value; let L = f === 'fn' ? inFn : f === 'unc' ? MY.filter(t => t.c === 'Uncategorised') : MY;
    const opts = myCats();
    el('msList').innerHTML = !L.length ? `<p class="empty">${MY.length ? 'Nothing to show here.' : 'No transactions yet.'}</p>` : L.slice(0, 200).map(t => `<div class="xrow" data-id="${esc(t.id)}"><span class="ic sm" style="--icc:${t.a >= 0 ? 'var(--c7)' : 'var(--c2)'}">${t.a >= 0 ? '💵' : t.c === 'Transfer' ? '🔁' : t.c === 'Uncategorised' ? '❓' : '🛍️'}</span><div class="grow"><b>${esc(t.t)}</b><small>${nice(parseISO(t.d))}</small><select class="xsel" aria-label="Category for ${esc(t.t)}">${(opts.includes(t.c) ? opts : [t.c, ...opts]).map(o => `<option${o === t.c ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></div><span class="amt ${t.a >= 0 ? 'pos' : ''}">${t.a >= 0 ? '+' : ''}${fmt(t.a)}</span></div>`).join('') + (L.length > 200 ? `<p class="empty">Showing the latest 200 of ${L.length}.</p>` : '');
  }
  el('msList').addEventListener('change', async e => {
    const sel = e.target.closest('select'); if (!sel) return; const t = MY.find(x => x.id === sel.closest('[data-id]').dataset.id); if (!t) return;
    t.c = sel.value; const key = merchantKey(t.t); let n = 0;
    if (key) { MY.forEach(x => { if (x !== t && merchantKey(x.t) === key && x.c !== t.c) { x.c = t.c; n++; } }); myRules = myRules.filter(r => r.k !== key); myRules.push({ k: key, c: t.c });
      fs.setDoc(fs.doc(db, 'personal', auth.currentUser.uid), { rules: myRules }, { merge: true }).catch(() => {}); }
    const months = new Set(MY.filter(x => x === t || merchantKey(x.t) === key).map(x => x.d.slice(0, 7)));
    try { await saveMyMonths([...months]); c.setSync('All changes saved'); } catch (err) { el('msMsg').textContent = err.message; }
    el('msMsg').textContent = n ? `Also moved ${n} other "${key.toLowerCase()}" transaction${n === 1 ? '' : 's'} to ${t.c}, and future ones will go there too.` : '';
    renderMine();
  });
  el('msFilter').onchange = renderMine;
  el('msPrev').onclick = () => { msOffset--; renderMine(); };
  el('msNext').onclick = () => { if (msOffset < 0) { msOffset++; renderMine(); } };
  window.addEventListener('personal-changed', () => { if (!el('pgMe').hidden) renderMine(); });

  // ---------- build me a budget ----------
  const FREQS = [['week', 'Weekly', 2], ['fortnight', 'Fortnightly', 1], ['month', 'Monthly', 12 / 26], ['quarter', 'Quarterly', 4 / 26], ['year', 'Yearly', 1 / 26]];
  const FN = Object.fromEntries(FREQS.map(f => [f[0], f[2]]));
  const BUCKETS = [
    [/WOOLWORTHS|COLES|ALDI|\bIGA\b|FOODLAND|DRAKES|FOODWORKS|COSTCO|ROYAL ?MART|BAKERY|BUTCHER|FRUIT/i, 'Groceries', 'Household', '🛒'],
    [/MCDONALD|KFC|HUNGRY ?JACK|DOMINO|UBER ?\*?EATS|MENULOG|DOORDASH|CAFE|COFFEE|ESPRESSO|PIZZA|SUBWAY|GUZMAN|NANDO|RED ROOSTER|SUSHI|TAKEAWAY|RESTAURANT|HOTEL|TAVERN|BAKERS DELIGHT|GRILL|KEBAB|BURGER/i, 'Eating out & coffee', 'Personal', '🍔'],
    [/\bBWS\b|DAN MURPHY|LIQUOR|CELLAR|WINERY|BOTTLE ?SHOP|FIRST CHOICE/i, 'Alcohol', 'Personal', '🍷'],
    [/AMPOL|\bSHELL\b|\bBP\b|CALTEX|7-ELEVEN|UNITED PETROL|\bOTR\b|PUMA ENERGY|LIBERTY|METRO PETROL|EG FUEL|FUEL/i, 'Fuel', 'Personal', '⛽'],
    [/CHEMIST|PHARMAC|PRICELINE|DOCTOR|MEDICAL|DENTAL|DENTIST|PHYSIO|OPTOM|SPECSAVERS|HOSPITAL|PATHOLOGY/i, 'Health & pharmacy', 'Personal', '💊'],
    [/HAIR|BARBER|BEAUTY|NAILS|SALON|SEPHORA|MECCA/i, 'Hair & beauty', 'Personal', '💇'],
    [/GYM|FITNESS|JETTS|ANYTIME|F45|YOGA|PILATES|SPORT/i, 'Fitness', 'Personal', '🏋️'],
    [/KMART|BIG ?W|TARGET|MYER|DAVID JONES|AMAZON|EBAY|TEMU|SHEIN|PAYPAL|BUNNINGS|OFFICEWORKS|JB HI|HARVEY NORMAN|REBEL|COTTON ON|ZARA|UNIQLO|SPOTLIGHT|LINCRAFT|THE REJECT|BEST & LESS|RIVERS|AKMP|MARKET/i, 'Shopping', 'Personal', '🛍️'],
    [/CINEMA|HOYTS|EVENT CINEMAS|TICKETEK|TICKETMASTER|STEAM|PLAYSTATION|XBOX|NINTENDO|BOWL|SPECIAL EVENT/i, 'Fun & entertainment', 'Personal', '🎟️'],
    [/TELSTRA|OPTUS|VODAFONE|BELONG|BOOST|AMAYSIM|ALDI MOBILE|TPG|AUSSIE BROADBAND/i, 'Phone & internet', 'Bills', '📱'],
    [/NRMA|RAA|AAMI|ALLIANZ|BUDGET DIRECT|YOUI|INSURANCE|BUPA|MEDIBANK|HCF|\bNIB\b|AHM/i, 'Insurance', 'Bills', '🛡️'],
    [/EZYREG|SERVICE SA|REGISTRATION|MECHANIC|TYRE|BEAUREPAIRE|BOB JANE|ULTRA TUNE|MIDAS|AUTOBARN|SUPERCHEAP|REPCO|CAR ?WASH|PARKING/i, 'Car costs', 'Personal', '🚗'],
    [/ACCOUNT SERVICING FEE|\bFEE\b|INTEREST CHARGED/i, 'Bank fees', 'Bills', '🏦'],
  ];
  const BRANDS = [[/SPOTIFY/i, 'Spotify'], [/NETFLIX/i, 'Netflix'], [/DISNEY/i, 'Disney+'], [/APPLE\.COM|ITUNES|APPLE/i, 'Apple (App Store / iCloud)'], [/PRIME ?VIDE|PRIMEVIDEO/i, 'Prime Video'], [/AMAZON PRIME|AMZNPRIME/i, 'Amazon Prime'], [/YOUTUBE/i, 'YouTube'], [/\bSTAN\b/i, 'Stan'], [/BINGE/i, 'Binge'], [/KAYO/i, 'Kayo'], [/PARAMOUNT/i, 'Paramount+'], [/AUDIBLE/i, 'Audible'], [/CHATGPT|OPENAI/i, 'ChatGPT'], [/MICROSOFT|XBOX/i, 'Microsoft'], [/GOOGLE/i, 'Google'], [/ANZ LOAN/i, 'Loan repayment'], [/AFTERPAY/i, 'Afterpay'], [/ZIP ?PAY|ZIPMONEY/i, 'Zip Pay'], [/PAYPAL \*PYPL PAYIN4|PAY IN 4/i, 'PayPal Pay in 4']];
  const title = w => w.toLowerCase().replace(/\b[a-z]/g, ch => ch.toUpperCase());
  function shopName(t) {
    const b = BRANDS.find(([re]) => re.test(t)); if (b) return b[1];
    let x = String(t).toUpperCase().replace(/^(VISA DEBIT PURCHASE CARD \d+|EFTPOS|DIRECT DEBIT|ANZ (INTERNET|MOBILE) BANKING PAYMENT \d+|PAYMENT)\s+/, '').replace(/^(SQ|PAYPAL|ZLR|SP|IZ|LS)\s?\*\s?/, '').replace(/[\\/*].*$/, '').replace(/\d{3,}.*$/, '').trim();
    return title(x.split(/\s+/).slice(0, 3).join(' ')) || 'Other';
  }
  // "PAYMENT 123 TO SOMEONE": work out if it's a bill, savings, your own account or a person
  function payInfo(t) {
    const m = String(t).toUpperCase().match(/PAYMENT(?:\s+\d+)?\s+TO\s+(.+)$/); if (!m) return null;
    const payee = m[1].replace(/\s+[A-Z]*\d{4,}[A-Z0-9]*$/, '').trim();
    if (!payee || /^\d+$/.test(payee.replace(/\s/g, ''))) return { kind: 'own' };
    if (/SAVING/.test(payee)) return { kind: 'save', name: title(payee) };
    if (bucketOf(payee) || BRANDS.some(([re]) => re.test(payee)) || /INSURANCE|ENERGY|WATER|COUNCIL|RATES|LOAN|FINANCE|BANK|PTY|LTD|GROUP|SCHOOL|CHILDCARE/.test(payee)) return { kind: 'bill', name: title(payee) };
    return { kind: 'person', name: 'Payment to ' + title(payee) };
  }
  const median = a => { const b = [...a].sort((x, y) => x - y); const m = Math.floor(b.length / 2); return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const freqOf = days => days >= 5 && days <= 9 ? 'week' : days >= 12 && days <= 16 ? 'fortnight' : days >= 26 && days <= 35 ? 'month' : days >= 84 && days <= 98 ? 'quarter' : days >= 350 && days <= 380 ? 'year' : null;
  const bucketOf = t => BUCKETS.find(([re]) => re.test(t));
  const round5 = v => Math.max(5, Math.ceil(v / 5) * 5);
  let plan = [];
  function buildPlan() {
    const tx = MY.filter(t => t.a < 0);
    if (!MY.length) return { lines: [], days: 0 };
    const dates = MY.map(t => parseISO(t.d).getTime()); const first = Math.min(...dates), last = Math.max(...dates);
    const days = Math.max(14, Math.round((last - first) / DAY) + 1), fns = days / 14;
    const used = new Set(), lines = [];
    // 1. regular payments: same shop + similar amount on a steady schedule, still going
    const groups = {}; tx.forEach(t => { if (t.c === 'Income') return; const pi = payInfo(t.t); if (pi && pi.kind === 'own') return; const k = pi ? pi.name : shopName(t.t); (groups[k] = groups[k] || []).push(t); });
    const EVERYDAY = /^(Groceries|Eating out & coffee|Alcohol|Fuel|Shopping|Health & pharmacy|Hair & beauty|Fun & entertainment|Car costs)$/;
    Object.entries(groups).forEach(([name, L]) => {
      const bk0 = bucketOf(L[0].t); if (bk0 && EVERYDAY.test(bk0[1]) && !BRANDS.some(([re]) => re.test(L[0].t))) return; // day-to-day shops aren't subscriptions
      const clusters = []; L.slice().sort((a, b) => a.d.localeCompare(b.d)).forEach(t => { const v = -t.a; const cl = clusters.find(c2 => Math.abs(c2.v - v) <= Math.max(1, c2.v * .06)); if (cl) cl.list.push(t); else clusters.push({ v, list: [t] }); });
      const series = clusters.map(cl => { if (cl.list.length < 2) return null; const ds = cl.list.map(t => parseISO(t.d).getTime()); const gaps = ds.slice(1).map((d, i) => (d - ds[i]) / DAY); const g = median(gaps); const f = freqOf(g); if (!f) return null;
        if (f === 'week' && cl.list.length < 3) return null; if ((last - ds[ds.length - 1]) / DAY > g * 2 + 10) return null; return { f, amt: median(cl.list.map(t => -t.a)), list: cl.list }; }).filter(Boolean);
      if (!series.length) return;
      const per = series.reduce((a, x) => a + x.amt * FN[x.f], 0); const f = series.every(x => x.f === series[0].f) ? series[0].f : 'fortnight';
      const amt = f === 'fortnight' && series.length > 1 && !series.every(x => x.f === 'fortnight') ? per : series.reduce((a, x) => a + x.amt, 0);
      series.forEach(x => x.list.forEach(t => used.add(t.id)));
      const sample = series[0].list[0].t; const pi = payInfo(sample); const brand = BRANDS.find(([re]) => re.test(sample)); const bk = brand ? [null, name, 'Bills', /LOAN|AFTERPAY|ZIP|PAY IN 4|PYPL/i.test(brand[1] + sample) ? '💳' : '📺'] : bucketOf(sample);
      if (!pi && series.some(x => x.list.some(t => t.c === 'Transfer'))) return; // moving money between your own accounts
      const person = pi && pi.kind === 'person', save = pi && pi.kind === 'save';
      const n = series.reduce((a, x) => a + x.list.length, 0);
      lines.push({ n: name, s: person ? 'Other' : save ? 'Savings' : bk ? (bk[2] === 'Household' ? 'Household' : 'Bills') : 'Bills', e: person ? '🧑' : save ? '💰' : bk ? bk[3] : '🔁', amt: Math.round(amt * 100) / 100, freq: f, on: !person,
        why: `${FREQS.find(x => x[0] === f)[1]} · seen ${n} times${person ? ' · a payment to a person, so left unticked' : save ? ' · money you put into savings' : ''}`, rec: true });
    });
    // 2. everyday spending: averaged over the statement period
    const buckets = {}; const big = [];
    tx.forEach(t => {
      if (used.has(t.id) || t.c === 'Income') return;
      const pi = payInfo(t.t); if (pi && (pi.kind === 'own' || pi.kind === 'person')) return; if (!pi && t.c === 'Transfer') return;
      const own = pItems.find(i => i.n === t.c && i.s !== 'Income' && !isAuto(i));
      const bk = own ? [null, own.n, own.s, '🧾'] : pi ? (pi.kind === 'save' ? [null, pi.name, 'Savings', '💰'] : [null, pi.name, 'Bills', '🧾']) : bucketOf(t.t) || (BRANDS.find(([re]) => re.test(t.t)) ? [null, shopName(t.t), 'Bills', '🔁'] : [null, 'Other spending', 'Other', '🧾']);
      if (-t.a >= 500 && !own) { big.push(t); return; }
      const b = buckets[bk[1]] = buckets[bk[1]] || { n: bk[1], s: bk[2], e: bk[3], total: 0, count: 0, shops: {}, w: pi ? 'payment' : 'purchase' }; b.total += -t.a; b.count++; const sh = shopName(t.t); b.shops[sh] = (b.shops[sh] || 0) - t.a;
    });
    Object.values(buckets).forEach(b => { const per = b.total / fns; if (per < 2) return; const top = Object.entries(b.shops).sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x[0]);
      lines.push({ n: b.n, s: b.s, e: b.e, amt: round5(per), freq: 'fortnight', on: true, why: `Average of ${b.count} ${b.w}${b.count === 1 ? '' : 's'} (${fmt(b.total, 0)} over ${Math.round(days / 7)} weeks)` + (b.n === 'Other spending' && top.length ? ' · mostly ' + top.join(', ') : '') }); });
    if (big.length) { const tot = big.reduce((a, t) => a - t.a, 0); lines.push({ n: 'Big one-off purchases', s: 'Other', e: '💳', amt: round5(tot / fns), freq: 'fortnight', on: false, why: `${big.length} purchase${big.length === 1 ? '' : 's'} of $500 or more – left unticked as they may not repeat` }); }
    lines.sort((a, b) => (b.amt * FN[b.freq]) - (a.amt * FN[a.freq]));
    return { lines, days, first, last, nTx: tx.length };
  }
  const personalMoney = () => { const pay = pItems.filter(i => i.s === 'Income' && i.on !== false).reduce((a, i) => a + (+i.v || 0), 0); const auto = pItems.find(isAuto); return pay - (auto ? (+auto.v || 0) : 0); };
  async function renderBuild() {
    el('bbIntro').textContent = 'Looking at your transactions…'; el('bbList').innerHTML = ''; el('bbStats').innerHTML = ''; el('bbWarn').innerHTML = '';
    try { await loadMy(true); pItems = (await c.getPersonalItems()) || []; } catch (e) { el('bbIntro').textContent = 'Couldn\'t load your transactions: ' + e.message; return; }
    const P = buildPlan(); plan = P.lines;
    const enough = P.nTx >= 8 && P.days >= 21;
    el('bbCard').hidden = el('bbApply').hidden = !plan.length;
    if (!plan.length || !enough) {
      el('bbIntro').innerHTML = (MY.length ? `Only ${P.nTx} purchase${P.nTx === 1 ? '' : 's'} over ${Math.round(P.days / 7)} week${Math.round(P.days / 7) === 1 ? '' : 's'} so far. ` : 'No statements imported to your budget yet. ') + 'Import at least a month of PDF statements for your own account to get a useful budget.' + (plan.length ? ' Here\'s a first guess anyway:' : '');
      if (!plan.length) { el('bbWarn').innerHTML = `<button class="primary" type="button" id="bbImport">📄 Import a PDF statement</button>`; el('bbImport').onclick = () => { dest = 'me'; c.go('pdf', true); }; return; }
    } else el('bbIntro').textContent = `Based on ${P.nTx} purchases from ${nice(P.first)} to ${nice(P.last)} (${Math.round(P.days / 7)} weeks) imported to your budget. Moving money between your own accounts isn't counted, and payments to people are left unticked.`;
    drawPlan();
  }
  function drawPlan() {
    const tot = plan.filter(x => x.on).reduce((a, x) => a + x.amt * FN[x.freq], 0); const pm = personalMoney();
    el('bbStats').innerHTML = `<div class="stat"><small>Suggested spending</small><b>${fmt(tot)}</b><small>per fortnight</small></div><div class="stat"><small>Your personal money</small><b>${fmt(pm)}</b><small>per fortnight</small></div>`;
    el('bbWarn').innerHTML = pm > 0 && tot > pm ? `<div class="callout warn">That's ${fmt(tot - pm)} a fortnight more than your personal money. Untick or lower a few lines, or check whether some of this should come from the household budget.</div>` : pm > 0 ? `<div class="callout">Leaves ${fmt(pm - tot)} a fortnight unplanned. 👍</div>` : '';
    el('bbList').innerHTML = plan.map((x, k) => `<div class="pdfrow${x.on ? '' : ' off'}" data-k="${k}"><input type="checkbox"${x.on ? ' checked' : ''} aria-label="Include ${esc(x.n)}"><span class="ic sm" style="--icc:var(--c2)">${x.e}</span><div class="grow"><b>${esc(x.n)}</b><small>${esc(x.why)}</small>
      <div style="display:flex;gap:6px;margin-top:6px"><input type="number" inputmode="decimal" min="0" step="0.01" value="${x.amt.toFixed(2)}" aria-label="Amount for ${esc(x.n)}" style="width:96px;padding:6px 8px"><select class="xsel" aria-label="How often">${FREQS.map(f => `<option value="${f[0]}"${f[0] === x.freq ? ' selected' : ''}>${f[1]}</option>`).join('')}</select></div></div>
      <span class="amt" style="font-size:13px;text-align:right">${fmt(x.amt * FN[x.freq])}<small class="note" style="display:block;font-weight:400;font-size:11px">a fortnight</small></span></div>`).join('');
    const n = plan.filter(x => x.on).length; el('bbGo').textContent = n ? `Use these ${n} lines` : 'Nothing selected'; el('bbGo').disabled = !n;
  }
  el('bbList').addEventListener('change', e => { const row = e.target.closest('[data-k]'); if (!row) return; const x = plan[+row.dataset.k];
    if (e.target.type === 'checkbox') x.on = e.target.checked; else if (e.target.type === 'number') x.amt = Math.max(0, +e.target.value || 0); else if (e.target.tagName === 'SELECT') x.freq = e.target.value; drawPlan(); });
  el('bbGo').onclick = async () => {
    const pick = plan.filter(x => x.on); if (!pick.length) return;
    const mode = (document.querySelector('input[name=bbMode]:checked') || {}).value || 'merge';
    const ok = await c.confirm(mode === 'replace' ? 'Replace your expenses?' : 'Add these to your budget?', mode === 'replace' ? `Your current expense lines will be replaced by these ${pick.length}. Your pay and the household transfer stay the same.` : `${pick.length} lines will be added to your page, and any with the same name updated.`, mode === 'replace' ? 'Replace' : 'Add them');
    if (!ok) return;
    let items = JSON.parse(JSON.stringify((await c.getPersonalItems()) || []));
    if (mode === 'replace') items = items.filter(i => i.s === 'Income' || isAuto(i));
    pick.forEach(x => { const v = Math.round(x.amt * FN[x.freq] * 100) / 100; const it = items.find(i => i.n.toLowerCase() === x.n.toLowerCase() && i.s !== 'Income' && !isAuto(i));
      const line = { s: x.s, n: x.n, amt: Math.round(x.amt * 100) / 100, freq: x.freq, v, on: true, note: 'From your statements' };
      if (it) Object.assign(it, line); else items.push(line); });
    try { await c.setPersonal(items); toast('Budget updated'); c.go('me', true); setTimeout(renderMine, 400); }
    catch (e) { el('bbWarn').innerHTML = `<div class="callout bad">Couldn't save: ${esc(e.message)}</div>`; }
  };

  // ---------- PDF import ----------
  let dest = 'shared', found = [], pendingFiles = [], lastBatch = null;
  const destName = () => dest === 'shared' ? 'the shared household budget' : (c.firstName() === 'My' ? 'your budget' : c.firstName() + '\'s budget');
  function renderDest() {
    el('pdMeName').textContent = c.firstName() === 'My' ? 'My budget' : c.firstName() + '\'s budget';
    el('pdDest').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.d === dest));
  }
  el('pdDest').onclick = e => { const b = e.target.closest('button'); if (!b) return; dest = b.dataset.d; renderDest(); if (found.length) recategorise(); };
  let pdfjsP = null;
  const pdfjs = () => pdfjsP || (pdfjsP = import('./vendor/pdfjs/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.mjs', location.href).href; return m; }).catch(e => { pdfjsP = null; throw e; }));

  async function readFiles(files, password) {
    const msg = el('pdMsg'); el('pdDone').hidden = true; el('pdPwRow').hidden = true;
    msg.textContent = 'Reading ' + (files.length === 1 ? files[0].name : files.length + ' PDFs') + '…';
    let lib; try { lib = await pdfjs(); } catch (e) { msg.textContent = 'Couldn\'t load the PDF reader. Check your internet connection and try again.'; return; }
    const perFile = []; const problems = [];
    for (const f of files) {
      try {
        const pages = await readPdf(lib, new Uint8Array(await f.arrayBuffer()), password);
        const r = parseStatement(pages);
        if (!r.tx.length) problems.push(`${f.name}: ${r.notes.includes('scanned') ? 'this looks like a scanned or photographed statement, so there\'s no text to read' : 'no transactions found – is it a bank statement?'}`);
        perFile.push(r.tx);
      } catch (e) {
        if (e && e.name === 'PasswordException') { pendingFiles = files; el('pdPwRow').hidden = false; el('pdPw').value = ''; el('pdPw').focus(); msg.textContent = (e.code === 2 ? 'That password didn\'t work. ' : '') + f.name + ' is password-protected. Enter its password to open it (it isn\'t saved).'; return; }
        problems.push(`${f.name}: couldn't open this PDF (${e && e.message ? e.message : 'unknown error'})`);
      }
    }
    // the same transaction can appear in two overlapping statements – keep one
    // (identical purchases on the same day inside one statement are kept)
    const keep = {}; const key = t => t.d + '|' + t.a + '|' + t.t;
    perFile.forEach(L => { const n = {}; L.forEach(t => n[key(t)] = (n[key(t)] || 0) + 1); Object.entries(n).forEach(([k, v]) => keep[k] = Math.max(keep[k] || 0, v)); });
    const used = {}; found = perFile.flat().filter(t => { const k = key(t); used[k] = (used[k] || 0) + 1; return used[k] <= keep[k]; }).map(t => ({ ...t })).sort((a, b) => a.d.localeCompare(b.d));
    msg.textContent = problems.join(' · ');
    if (!found.length) { el('pdReview').hidden = true; if (!problems.length) msg.textContent = 'No transactions found in that PDF.'; return; }
    await recategorise();
    el('pdReview').hidden = false; el('pdReview').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function recategorise() {
    let existing = [];
    if (dest === 'shared') { await HH.loadTX(); existing = HH.getTX(); }
    else { await loadMy(); pItems = (await c.getPersonalItems()) || []; existing = MY; }
    const ids = new Set(existing.map(t => t.id)); const dayAmt = new Set(existing.map(t => t.d + '|' + t.a));
    const seen = {};
    found.forEach(t => {
      const base = HH.txId(t); seen[base] = (seen[base] || 0) + 1; const id = base + (seen[base] > 1 ? '-' + seen[base] : '');
      t.dup = ids.has(id) ? 'Already imported' : dayAmt.has(t.d + '|' + t.a) ? 'Possible duplicate' : '';
      t.on = !t.dup; t.c = dest === 'shared' ? HH.categorise(t) : myCategorise(t);
    });
    renderReview();
  }
  function renderReview() {
    const opts = dest === 'shared' ? HH.catNames() : myCats();
    const on = found.filter(t => t.on), out = on.filter(t => t.a < 0).reduce((a, t) => a - t.a, 0), inn = on.filter(t => t.a > 0).reduce((a, t) => a + t.a, 0);
    el('pdOut').textContent = fmt(out); el('pdIn').textContent = fmt(inn);
    const dups = found.filter(t => t.dup).length;
    el('pdTitle').textContent = `Found ${found.length} transaction${found.length === 1 ? '' : 's'} · ${nice(parseISO(found[0].d))} – ${nice(parseISO(found[found.length - 1].d))}`;
    el('pdCount').textContent = `${on.length} selected` + (dups ? ` · ${dups} already in Tally (unticked)` : '');
    el('pdList').innerHTML = found.map((t, k) => `<label class="pdfrow${t.on ? '' : ' off'}" data-k="${k}"><input type="checkbox"${t.on ? ' checked' : ''} aria-label="Import ${esc(t.t)}"><div class="grow"><b>${esc(t.t)}</b><small>${nice(parseISO(t.d))}${t.dup ? ` · <span class="pill bad">${t.dup}</span>` : ''}</small><select class="xsel" aria-label="Category">${(opts.includes(t.c) ? opts : [t.c, ...opts]).map(o => `<option${o === t.c ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></div><span class="amt ${t.a > 0 ? 'pos' : ''}">${t.a > 0 ? '+' : ''}${fmt(t.a)}</span></label>`).join('');
    el('pdGo').textContent = on.length ? `Import ${on.length} to ${dest === 'shared' ? 'shared household' : el('pdMeName').textContent}` : 'Nothing selected';
    el('pdGo').disabled = !on.length;
  }
  el('pdList').addEventListener('change', e => {
    const row = e.target.closest('[data-k]'); if (!row) return; const t = found[+row.dataset.k];
    if (e.target.type === 'checkbox') t.on = e.target.checked; else if (e.target.tagName === 'SELECT') { t.c = e.target.value; const key = merchantKey(t.t); if (key) found.forEach(x => { if (merchantKey(x.t) === key) x.c = t.c; }); }
    renderReview();
  });
  el('pdAll').onclick = () => { found.forEach(t => t.on = true); renderReview(); };
  el('pdNone').onclick = () => { found.forEach(t => t.on = false); renderReview(); };
  el('pdCancel').onclick = () => { found = []; el('pdReview').hidden = true; el('pdMsg').textContent = ''; };
  el('pdFile').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) readFiles(f); };
  el('pdPwGo').onclick = () => { const pw = el('pdPw').value; if (pw && pendingFiles.length) readFiles(pendingFiles, pw); };
  el('pdPw').onkeydown = e => { if (e.key === 'Enter') el('pdPwGo').click(); };
  el('pdGo').onclick = async () => {
    const list = found.filter(t => t.on).map(t => ({ d: t.d, a: t.a, t: t.t, c: t.c })); if (!list.length) return;
    const where = destName(); const target = dest;
    el('pdGo').disabled = true; el('pdGo').textContent = 'Importing…'; c.setSync('Saving…');
    const batch = 'pdf' + Date.now().toString(36);
    try {
      const r = target === 'shared' ? await HH.addTransactions(list, batch) : await addMine(list, batch);
      c.setSync('All changes saved'); lastBatch = { batch, target, n: r.added };
      found = []; el('pdReview').hidden = true; el('pdMsg').textContent = '';
      const unc = list.filter(t => t.c === 'Uncategorised').length;
      el('pdDone').hidden = false;
      el('pdDone').innerHTML = `<div class="xrow" style="border:0;padding-top:0"><span class="ic" style="--icc:var(--good)">✅</span><div class="grow"><b>Added ${r.added} transaction${r.added === 1 ? '' : 's'} to ${esc(where)}</b><small>${r.dup ? r.dup + ' were already there and skipped. ' : ''}${unc ? unc + ' still need a category.' : 'All sorted into categories.'}</small></div></div>
        <div class="mini"><button type="button" id="pdView">${target === 'shared' ? '🧾 View on Spending page' : '👤 View on my page'}</button>${r.added ? '<button type="button" id="pdUndo">↩️ Undo this import</button>' : ''}</div>`;
      el('pdView').onclick = () => c.go(target === 'shared' ? 'spend' : 'me', true);
      if (el('pdUndo')) el('pdUndo').onclick = async () => {
        const ok = await c.confirm('Undo this import?', `This removes the ${lastBatch.n} transaction${lastBatch.n === 1 ? '' : 's'} you just added to ${where}. Category changes you made to them will be lost.`, 'Remove them');
        if (!ok) return;
        const n = lastBatch.target === 'shared' ? await HH.removeBatch(lastBatch.batch) : await removeMine(lastBatch.batch);
        el('pdDone').innerHTML = `<p class="note" style="margin:0">Removed ${n} transaction${n === 1 ? '' : 's'}. You can import the PDF again any time.</p>`; lastBatch = null; toast('Import undone');
      };
      toast(`Imported ${r.added} transaction${r.added === 1 ? '' : 's'}`);
    } catch (e) { c.setSync('Couldn\'t save'); el('pdGo').disabled = false; renderReview(); el('pdMsg').textContent = 'Couldn\'t save: ' + (e.code === 'permission-denied' ? 'this account doesn\'t have access' : e.message); }
  };

  c.onPage(pg => { if (pg === 'pdf') renderDest(); if (pg === 'me') renderMine(); if (pg === 'mybudget') renderBuild(); });
  return {
    onHousehold(data) { H = data || {}; },
    onTX() { /* household changes don't affect personal spending */ }
  };
}
