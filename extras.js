// Extra features: statement import & actual spending, history, goals, bills calendar,
// loan payoff, shared notes, what-if mode, backup/restore, app lock, fortnight summary.
// No budget figures live in this file – everything is read from Firestore at run time.

const CSS = `
.backbar{display:flex;align-items:center;gap:10px;margin:4px 0 16px}
.backbtn{width:40px;height:40px;border-radius:50%;border:0;background:var(--panel);box-shadow:var(--shadow);color:var(--ink);font-size:20px;cursor:pointer;flex:none}
.tiles2{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:16px}
.tile2{border:0;background:var(--panel);box-shadow:var(--shadow);border-radius:20px;padding:14px 8px;display:flex;flex-direction:column;align-items:center;gap:8px;font:600 13px system-ui,sans-serif;color:var(--ink);cursor:pointer;text-align:center}
.tile2 .ic{width:46px;height:46px;font-size:22px}
.xrow{display:flex;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid var(--line)}
.xrow:last-child{border-bottom:0}
.xrow .grow{flex:1;min-width:0}
.xrow .grow b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis}
.xrow .grow small{display:block;color:var(--muted);font-size:12.5px}
.xrow .amt{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.amt.neg{color:var(--ink)} .amt.pos{color:var(--good)}
.xsel{font:13px system-ui,sans-serif;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:10px;padding:5px 6px;max-width:150px}
.pbar{height:8px;border-radius:5px;background:var(--line);overflow:hidden;margin-top:6px}
.pbar i{display:block;height:100%;border-radius:5px;background:var(--accent)}
.pbar i.over{background:var(--bad)} .pbar i.near{background:var(--warn)}
.cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}
.cal .dh{font-size:11px;font-weight:700;color:var(--muted);padding:4px 0}
.cal .dd{border-radius:12px;padding:6px 0 4px;min-height:46px;font-size:13px;font-weight:600;background:var(--bg)}
.cal .dd.other{opacity:.35}
.cal .dd.today{outline:2px solid var(--accent)}
.cal .dots{display:flex;justify-content:center;gap:2px;margin-top:3px;flex-wrap:wrap}
.cal .dots i{width:6px;height:6px;border-radius:50%}
.calhead{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.calhead button{border:0;background:var(--bg);border-radius:50%;width:36px;height:36px;font-size:18px;cursor:pointer;color:var(--ink)}
.legendx{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--muted);margin-top:10px}
.legendx i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px}
.goal{display:grid;grid-template-columns:76px 1fr;gap:14px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}
.goal:last-child{border-bottom:0}
.goal .ring{width:76px;height:76px}.goal .ring svg{width:76px;height:76px}
.goal .ring .rc b{font-size:15px}.goal .ring .rc small{font-size:9px}
.mini{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.mini button,.mini input{font:600 13px system-ui,sans-serif;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:10px;padding:6px 10px;cursor:pointer}
.mini input{width:84px;cursor:text}
.kv{display:grid;grid-template-columns:1fr auto;gap:6px 12px;font-size:14px}
.kv b{text-align:right;font-variant-numeric:tabular-nums}
.big2{font:700 26px/1.2 system-ui,sans-serif;letter-spacing:-.02em}
.banner{position:sticky;top:0;z-index:40;background:var(--warn);color:#fff;border-radius:16px;padding:10px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px;font-weight:600}
.banner button{border:0;border-radius:10px;padding:7px 11px;font:700 13px system-ui,sans-serif;cursor:pointer}
.banner .keep{background:#fff;color:#92400e}.banner .disc{background:rgba(255,255,255,.25);color:#fff}
.lock{position:fixed;inset:0;z-index:90;background:radial-gradient(900px 500px at 50% -10%,color-mix(in srgb,var(--accent) 35%,transparent),transparent),var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center}
.lock .avatar{width:72px;height:72px;font-size:28px;display:flex;align-items:center;justify-content:center}
.todo{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
.todo:last-child{border-bottom:0}
.todo.done .grow b{text-decoration:line-through;color:var(--muted)}
.empty{color:var(--muted);font-size:14px;padding:6px 0}
.dropzone{border:2px dashed var(--line);border-radius:18px;padding:18px;text-align:center;color:var(--muted)}
.chartx svg{width:100%;height:auto;display:block}
.chartx text{font:11px system-ui,sans-serif;fill:var(--muted)}
.pill{display:inline-block;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--bg);color:var(--muted)}
.pill.bad{background:color-mix(in srgb,var(--bad) 15%,transparent);color:var(--bad)}
.pill.good{background:color-mix(in srgb,var(--good) 15%,transparent);color:var(--good)}
`;

const PAGES_HTML = (back) => `
<div class="wrap page" id="pgMore" hidden>
  <header class="apphead"><div><div class="hello">Hey, <span class="hiName">there</span> 👋</div><h1>More</h1></div><button class="avatar" data-go="acct" aria-label="Account"><span class="avInit">•</span></button></header>
  <div class="tiles2">
    <button class="tile2" data-go="spend"><span class="ic" style="--icc:var(--c1)">🧾</span>Spending</button>
    <button class="tile2" data-go="goals"><span class="ic" style="--icc:var(--c3)">🎯</span>Goals</button>
    <button class="tile2" data-go="bills"><span class="ic" style="--icc:var(--c5)">📅</span>Bills</button>
    <button class="tile2" data-go="loans"><span class="ic" style="--icc:var(--c4)">🏦</span>Loans</button>
    <button class="tile2" data-go="notes"><span class="ic" style="--icc:var(--c2)">📝</span>Notes</button>
    <button class="tile2" id="tileWhatIf"><span class="ic" style="--icc:var(--c6)">🧪</span>What if</button>
  </div>
  <div class="card" id="moreSummary"></div>
  <button class="sheetopt" data-go="acct"><span class="ic" style="--icc:var(--c8)">⚙️</span><span>Account &amp; settings<small>Backup, Face ID lock, print, sign out</small></span></button>
</div>

<div class="wrap page" id="pgSpend" hidden>
  ${back('Spending')}
  <div class="card">
    <h2>This fortnight</h2>
    <div id="spFn"></div>
  </div>
  <div class="card">
    <h2>Budget vs actual</h2>
    <div class="calhead"><button type="button" id="spPrev" aria-label="Previous fortnight">‹</button><b id="spLabel"></b><button type="button" id="spNext" aria-label="Next fortnight">›</button></div>
    <div id="spTable"></div>
  </div>
  <div class="card">
    <h2>Fortnight history</h2>
    <div class="chartx" id="spHist"></div>
    <div id="spTrends"></div>
  </div>
  <div class="card">
    <h2>Import a bank statement</h2>
    <p class="note" style="margin-top:-4px">In ANZ Internet Banking, open an account, choose <b>Download transactions</b> and pick <b>CSV</b>. Then choose the file here. Transactions are sorted into your budget categories automatically; you can change any of them below.</p>
    <label class="dropzone" style="display:block;cursor:pointer"><input type="file" id="spFile" accept=".csv,text/csv" multiple hidden>📂 <b>Choose CSV file(s)</b></label>
    <button type="button" class="rcbtn" data-go="pdf" style="margin-top:10px">📄 Got a PDF statement instead? Import a PDF</button>
    <p class="paynote" id="spMsg"></p>
  </div>
  <div class="card">
    <div class="calhead" style="margin-bottom:4px"><h2 style="margin:0">Transactions</h2><select class="xsel" id="spFilter"><option value="fn">This fortnight</option><option value="unc">Uncategorised</option><option value="all">All</option></select></div>
    <div id="spList"></div>
  </div>
</div>

<div class="wrap page" id="pgGoals" hidden>
  ${back('Savings goals')}
  <div class="card"><div id="glList"></div></div>
  <div class="card">
    <h2>New goal</h2>
    <form class="formgrid" id="glForm">
      <div class="chips" id="glChips" style="grid-column:1/-1"></div>
      <div style="grid-column:1/-1"><label for="glName">Name</label><input id="glName" type="text" required placeholder="e.g. House deposit"></div>
      <div><label for="glTarget">Target</label><input id="glTarget" type="number" inputmode="decimal" min="1" step="0.01" required></div>
      <div><label for="glSaved">Saved so far</label><input id="glSaved" type="number" inputmode="decimal" min="0" step="0.01" value="0"></div>
      <div><label for="glPer">Per fortnight</label><input id="glPer" type="number" inputmode="decimal" min="0" step="0.01" value="0"></div>
      <div><button class="primary" type="submit" style="margin:0">Add goal</button></div>
    </form>
  </div>
</div>

<div class="wrap page" id="pgBills" hidden>
  ${back('Bills & pay days')}
  <div class="card">
    <div class="calhead"><button type="button" id="blPrev" aria-label="Previous month">‹</button><b id="blMonth"></b><button type="button" id="blNext" aria-label="Next month">›</button></div>
    <div class="cal" id="blCal"></div>
    <div class="legendx"><span><i style="background:var(--c1)"></i>Jacob pay</span><span><i style="background:var(--c2)"></i>Cass pay</span><span><i style="background:var(--c5)"></i>Bill due</span></div>
  </div>
  <div class="card"><h2>Coming up</h2><div id="blUp"></div></div>
  <div class="card">
    <h2>Phone reminders</h2>
    <p class="note" style="margin-top:-4px">Adds every bill (with an alert 3 days before), both pay days and a "budget check-in" each pay day to your phone's calendar. Re-download after changing bills.</p>
    <button class="primary" type="button" id="blIcs" style="margin:6px 0 0">Add to my calendar</button>
  </div>
  <div class="card">
    <h2>Your bills</h2>
    <div id="blList"></div>
    <div class="mini"><button type="button" id="blSuggest">✨ Suggest from budget</button></div>
  </div>
  <div class="card">
    <h2>Add a bill</h2>
    <form class="formgrid" id="blForm">
      <div style="grid-column:1/-1"><label for="blName">Bill</label><input id="blName" type="text" required placeholder="e.g. Car registration"></div>
      <div><label for="blAmt">Amount each time</label><input id="blAmt" type="number" inputmode="decimal" min="0" step="0.01" required></div>
      <div><label for="blFreq">How often</label><select id="blFreq"><option value="week">Weekly</option><option value="fortnight">Fortnightly</option><option value="month" selected>Monthly</option><option value="quarter">Quarterly</option><option value="year">Yearly</option></select></div>
      <div><label for="blNextD">Next due</label><input id="blNextD" type="date" required></div>
      <div><button class="primary" type="submit" style="margin:0">Add bill</button></div>
    </form>
  </div>
  <div class="card">
    <h2>Pay days</h2>
    <div class="formgrid"><div><label for="blAnchor">One of Jacob's pay days</label><input id="blAnchor" type="date"></div></div>
    <p class="paynote">Cass is paid the week in between. This also sets where each budget fortnight starts.</p>
  </div>
</div>

<div class="wrap page" id="pgLoans" hidden>
  ${back('Loan payoff')}
  <div id="lnCards"></div>
  <p class="note">Estimates only: assumes a fixed interest rate, fortnightly repayments and interest worked out fortnightly. Not financial advice.</p>
</div>

<div class="wrap page" id="pgNotes" hidden>
  ${back('Notes & to-dos')}
  <div class="card">
    <form id="ntForm" style="display:flex;gap:8px"><input id="ntText" type="text" required placeholder="Add a note or to-do…" style="flex:1;font:inherit;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:12px;padding:10px 12px"><button class="primary" type="submit" style="margin:0;width:auto;padding:10px 16px">Add</button></form>
  </div>
  <div class="card"><div id="ntList"></div></div>
</div>
`;

const ACCT_HTML = `
  <div class="card" id="pushCard">
    <div class="listrow" style="border:0;padding-top:0"><span class="ic" style="--icc:var(--c5)">🔔</span><div class="grow"><b>Notifications on this phone</b><small id="pushState">Off</small></div><button class="btn" type="button" id="pushToggle">Turn on</button></div>
    <p class="paynote" id="pushHint" hidden></p>
    <div id="pushPrefs" hidden>
      <style>#pushPrefs label.xrow:has(+[data-when]:not([hidden])){border-bottom:0;padding-bottom:2px}#pushPrefs [data-when]{border-bottom:1px solid var(--line);padding-bottom:12px;margin-bottom:0!important;margin-top:0!important}</style>
      <label class="xrow" style="cursor:pointer"><input type="checkbox" data-k="bills"><div class="grow"><b>Bills due soon</b><small data-sum="bills"></small></div></label>
      <div data-when="bills" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:-4px 0 10px 34px;font-size:13px;color:var(--muted)"><select data-a="bills.d" aria-label="Days before" style="font:inherit;font-size:13px;padding:4px 6px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)"><option value="0">On the day</option><option value="1">1 day before</option><option value="2">2 days before</option><option value="3">3 days before</option><option value="5">5 days before</option><option value="7">1 week before</option><option value="14">2 weeks before</option></select> at <input type="time" step="900" data-a="bills.t" aria-label="Time" style="font:inherit;font-size:13px;padding:4px 6px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)"></div>
      <label class="xrow" style="cursor:pointer"><input type="checkbox" data-k="payday"><div class="grow"><b>Pay day summary</b><small data-sum="payday"></small></div></label>
      <div data-when="payday" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:-4px 0 10px 34px;font-size:13px;color:var(--muted)">On each pay day at <input type="time" step="900" data-a="payday.t" aria-label="Time" style="font:inherit;font-size:13px;padding:4px 6px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)"></div>
      <label class="xrow" style="cursor:pointer"><input type="checkbox" data-k="weekly"><div class="grow"><b>Weekly summary</b><small data-sum="weekly"></small></div></label>
      <div data-when="weekly" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:-4px 0 10px 34px;font-size:13px;color:var(--muted)">Every <select data-a="weekly.w" aria-label="Day" style="font:inherit;font-size:13px;padding:4px 6px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)"><option value="0">Sunday</option><option value="1">Monday</option><option value="2">Tuesday</option><option value="3">Wednesday</option><option value="4">Thursday</option><option value="5">Friday</option><option value="6">Saturday</option></select> at <input type="time" step="900" data-a="weekly.t" aria-label="Time" style="font:inherit;font-size:13px;padding:4px 6px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)"></div>
      <label class="xrow" style="cursor:pointer"><input type="checkbox" data-k="over"><div class="grow"><b>Over budget warning</b><small data-sum="over"></small></div></label>
      <label class="xrow" style="cursor:pointer"><input type="checkbox" data-k="transfers"><div class="grow"><b>Pay-day transfers</b><small data-sum="transfers"></small></div></label>
      <div data-when="transfers" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:-4px 0 10px 34px;font-size:13px;color:var(--muted)">On your pay day at <input type="time" step="900" data-a="transfers.t" aria-label="Time" style="font:inherit;font-size:13px;padding:4px 6px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)"></div>
      <label class="xrow" style="cursor:pointer"><input type="checkbox" data-k="car"><div class="grow"><b>Car reminders</b><small data-sum="car"></small></div></label>
      <div data-when="car" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:-4px 0 10px 34px;font-size:13px;color:var(--muted)"><select data-a="car.d" aria-label="Days before" style="font:inherit;font-size:13px;padding:4px 6px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)"><option value="1">1 day before</option><option value="3">3 days before</option><option value="7">1 week before</option><option value="14">2 weeks before</option><option value="30">1 month before</option></select> at <input type="time" step="900" data-a="car.t" aria-label="Time" style="font:inherit;font-size:13px;padding:4px 6px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)"></div>
      <div class="mini"><button type="button" id="pushTest">📨 Send a test</button></div>
    </div>
  </div>
  <div class="card" id="lockCard" hidden>
    <div class="listrow" style="border:0;padding-top:0"><span class="ic" style="--icc:var(--c4)">🔒</span><div class="grow"><b>Face ID / fingerprint lock</b><small id="lockState">Off</small></div><button class="btn" type="button" id="lockToggle">Turn on</button></div>
    <p class="note" style="margin:0">Asks for Face ID, Touch ID or your phone's fingerprint before showing the budget on this device.</p>
  </div>
  <div class="card">
    <div class="listrow" style="border:0;padding-top:0"><span class="ic" style="--icc:var(--c3)">💾</span><div class="grow"><b>Backup &amp; restore</b><small>Download everything as a file, or load a backup</small></div></div>
    <div class="mini"><button type="button" id="bkExport">⬇️ Download backup</button><label class="btn" style="display:inline-flex;align-items:center;cursor:pointer;padding:6px 10px;font-size:13px">⬆️ Import budget<input type="file" id="bkImport" accept=".json,application/json" hidden></label></div>
    <p class="paynote" id="bkMsg"></p>
  </div>`;

// ---------------------------------------------------------------------------
export function initExtras(c) {
  const { db, auth, fs, HOUSEHOLD_ID } = c;
  const ref = fs.doc(db, 'households', HOUSEHOLD_ID);
  const el = id => document.getElementById(id);
  const esc = t => String(t ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = (v, dp) => { const d = dp === undefined ? 2 : dp; return (v < 0 ? '-' : '') + '$' + Math.abs(v).toLocaleString('en-AU', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const DAY = 86400000;
  const iso = d => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const parseISO = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const nice = d => new Date(d).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
  const today0 = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };

  // ---------- inject UI ----------
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const back = t => `<header class="backbar"><button class="backbtn" type="button" data-go="more" aria-label="Back">‹</button><h1>${t}</h1></header>`;
  el('tabbar').insertAdjacentHTML('beforebegin', PAGES_HTML(back));
  el('signout').insertAdjacentHTML('beforebegin', ACCT_HTML);
  c.applyNames && c.applyNames();
  c.registerPages({ more: 'pgMore', spend: 'pgSpend', goals: 'pgGoals', bills: 'pgBills', loans: 'pgLoans', notes: 'pgNotes' });
  document.querySelectorAll('#pgMore [data-go],#pgSpend [data-go],#pgGoals [data-go],#pgBills [data-go],#pgLoans [data-go],#pgNotes [data-go]').forEach(b => b.onclick = () => c.go(b.dataset.go, true));
  // fortnight card on Home
  document.querySelector('#pgHouse .ringcard').insertAdjacentHTML('afterend', `<div class="card" id="homeFn"><div class="calhead" style="margin-bottom:6px"><h2 style="margin:0">This fortnight</h2><button class="btn" type="button" id="fnShare" style="padding:6px 10px;font-size:13px">Share</button></div><div id="homeFnBody"></div></div>`);
  // what-if toggle on Budget page
  document.querySelector('#pgBudget .toolbar').insertAdjacentHTML('afterend', `<div id="wiBanner" class="banner" hidden>🧪 What-if mode – changes aren't saved<span style="flex:1"></span><button class="keep" type="button" id="wiKeep">Keep changes</button><button class="disc" type="button" id="wiDiscard">Discard</button></div><button class="addbtn" type="button" id="wiStart" style="margin-bottom:14px">🧪 Try a what-if</button>`);

  // ---------- state ----------
  let H = {};          // household doc
  let TX = [];         // all transactions
  let txLoaded = false;
  const items = () => (c.getHouseholdItems() || []);
  const settings = () => H.settings || {};
  const anchor = () => parseISO(settings().payAnchor || '2026-01-01');
  const fnIndex = d => Math.floor((today0Of(d) - anchor()) / (14 * DAY));
  const today0Of = d => { const x = new Date(d); return new Date(x.getFullYear(), x.getMonth(), x.getDate()); };
  const fnStart = i => new Date(anchor().getTime() + i * 14 * DAY);
  const curFn = () => fnIndex(new Date());

  const timers = {}, pending = {};
  function saveField(k, v) {
    H[k] = v; pending[k] = v; clearTimeout(timers[k]); c.setSync('Saving…');
    timers[k] = setTimeout(async () => {
      try { await fs.setDoc(ref, { [k]: v, updatedAt: fs.serverTimestamp(), updatedBy: auth.currentUser.email }, { merge: true }); if (pending[k] === v) delete pending[k]; c.setSync('All changes saved'); }
      catch (e) { c.setSync('Couldn\'t save: ' + (e.code === 'permission-denied' ? 'no access' : e.message)); }
    }, 400);
  }
  const busy = pageId => { const a = document.activeElement; return a && el(pageId) && el(pageId).contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName); };

  // ---------- categories ----------
  const DEFAULT_RULES = [
    [/WOOLWORTHS|COLES|ALDI|\bIGA\b|FOODLAND|DRAKES|FOODWORKS|COSTCO|ROYAL ?MART/i, /grocer/i],
    [/MCDONALD|KFC|HUNGRY ?JACK|DOMINO|UBER ?\*?EATS|MENULOG|DOORDASH|CAFE|COFFEE|PIZZA|SUBWAY|GUZMAN|NANDO|RED ROOSTER|BAKERY|SUSHI|TAKEAWAY|RESTAURANT|HOTEL|TAVERN/i, /eating|takeaway/i],
    [/\bBWS\b|DAN MURPHY|LIQUOR|CELLAR|WINERY|BOTTLE ?SHOP|FIRST CHOICE/i, /alcohol/i],
    [/AMPOL|\bSHELL\b|\bBP\b|CALTEX|7-ELEVEN|UNITED PETROL|\bOTR\b|PUMA ENERGY|LIBERTY|METRO PETROL|EG FUEL/i, /fuel/i],
    [/TELSTRA/i, /telstra|phone/i], [/NRMA|CAR INSURANCE/i, /car insurance|nrma/i], [/EZYREG|SERVICE SA|REGISTRATION/i, /regist|rego/i],
    [/SPOTIFY/i, /spotify/i], [/DISNEY/i, /disney/i], [/AMAZON PRIME|AMZNPRIMEAU|PRIME VIDEO|PRIMEVIDEO/i, /prime/i],
    [/APPLE\.COM|ITUNES/i, /apple/i], [/\bAGL\b|ORIGIN ENERGY|ENERGYAUSTRALIA|SIMPLY ENERGY|ALINTA|LUMO|RED ENERGY/i, /electric/i],
    [/SA WATER|SAWATER/i, /water/i], [/COUNCIL/i, /rates/i], [/ELGAS|SUPAGAS|ORIGIN LPG|KLEENHEAT|LPG/i, /lpg|gas/i],
    [/CAR ?WASH|WILSON PARKING|SECURE PARKING|CARE PARK|PARKING/i, /wash|parking/i],
    [/MECHANIC|TYRE|BEAUREPAIRE|BOB JANE|ULTRA TUNE|MIDAS|AUTOBARN|SUPERCHEAP/i, /servic|tyre|repair/i],
    [/BUNNINGS|MITRE 10|HOME TIMBER/i, /mainten/i], [/HOME INSURANCE|CONTENTS/i, /home & contents|home insurance/i],
  ];
  const TRANSFER_RE = /TRANSFER|TFR|PAYMENT TO|PAYMENT FROM|INTERNET BANKING|ANZ INTERNET|OSKO|BPAY|CREDIT CARD/i;
  const catNames = () => { const names = items().filter(i => i.s !== 'Income').map(i => i.n); return [...names, 'Personal', 'Other spending', 'Income', 'Transfer', 'Uncategorised']; };
  const itemByName = n => items().find(i => i.n === n);
  const sectionOf = cat => { const it = itemByName(cat); if (it) return it.s; if (cat === 'Personal') return 'Personal'; if (cat === 'Other spending') return 'Other'; return cat; };
  const merchantKey = t => String(t).toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(w => w.length > 2).slice(0, 2).join(' ');
  function categorise(tx) {
    const rules = settings().rules || [];
    const up = String(tx.t).toUpperCase();
    const r = rules.find(x => x.k && up.includes(x.k));
    if (r && catNames().includes(r.c)) return r.c;
    for (const [re, target] of DEFAULT_RULES) if (re.test(tx.t)) { const it = items().find(i => target.test(i.n)); if (it) return it.n; }
    if (tx.a > 0) return TRANSFER_RE.test(tx.t) ? 'Transfer' : 'Income';
    if (TRANSFER_RE.test(tx.t)) return 'Transfer';
    return 'Uncategorised';
  }

  // ---------- CSV ----------
  function splitCSV(line) { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const ch = line[i]; if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); }
  const toDate = s => { s = String(s).trim(); let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/); if (m) { let y = +m[3]; if (y < 100) y += 2000; return iso(new Date(y, +m[2] - 1, +m[1])); } m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3]; m = s.match(/^(\d{1,2}) (\w{3}) (\d{4})$/); if (m) { const d = new Date(s); if (!isNaN(d)) return iso(d); } return null; };
  const toNum = s => { if (s == null) return NaN; const t = String(s).replace(/[$,\s]/g, ''); if (!t) return NaN; const neg = /^\(.*\)$/.test(t) || /DR$/i.test(t); const n = parseFloat(t.replace(/[()]|CR$|DR$/gi, '')); return neg ? -Math.abs(n) : n; };
  function parseCSV(text) {
    const rows = text.split(/\r?\n/).filter(l => l.trim()).map(splitCSV);
    if (!rows.length) return [];
    const head = rows[0].map(h => h.toLowerCase());
    const hasHead = head.some(h => /date|amount|description|debit|credit|narrative|details/.test(h));
    let di = -1, ai = -1, dbi = -1, cri = -1, ti = -1;
    if (hasHead) {
      di = head.findIndex(h => /date/.test(h)); ai = head.findIndex(h => /^amount|amount$/.test(h));
      dbi = head.findIndex(h => /debit|withdraw/.test(h)); cri = head.findIndex(h => /credit|deposit/.test(h));
      ti = head.findIndex(h => /description|narrative|details|transaction|memo|payee/.test(h));
    }
    const body = hasHead ? rows.slice(1) : rows;
    if (di < 0) di = body[0].findIndex(v => toDate(v));
    if (ai < 0 && dbi < 0) ai = body[0].findIndex((v, i) => i !== di && !isNaN(toNum(v)) && /\d/.test(v));
    if (ti < 0) { let best = -1, len = -1; body[0].forEach((v, i) => { if (i !== di && i !== ai && isNaN(toNum(v)) && v.length > len) { best = i; len = v.length; } }); ti = best; }
    const out = [];
    body.forEach(r => {
      const d = toDate(r[di]); if (!d) return;
      let a = ai >= 0 ? toNum(r[ai]) : (toNum(r[cri]) || 0) - Math.abs(toNum(r[dbi]) || 0);
      if (isNaN(a)) return;
      out.push({ d, a: Math.round(a * 100) / 100, t: (r[ti] || '').replace(/\s+/g, ' ').trim() || 'Transaction' });
    });
    return out;
  }
  const txId = t => { let h = 0; const s = t.d + '|' + t.a + '|' + t.t; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return t.d.replace(/-/g, '') + (h >>> 0).toString(36); };

  async function loadTX(force) {
    if (txLoaded && !force) return;
    try {
      const snap = await fs.getDocs(fs.collection(db, 'households', HOUSEHOLD_ID, 'tx'));
      const all = []; snap.forEach(d => { const L = (d.data() || {}).list; if (Array.isArray(L)) all.push(...L); });
      TX = all.sort((a, b) => b.d.localeCompare(a.d)); txLoaded = true;
    } catch (e) { el('spMsg') && (el('spMsg').textContent = 'Couldn\'t load transactions: ' + e.message); }
  }
  async function saveMonths(months) {
    for (const m of months) {
      const list = TX.filter(t => t.d.slice(0, 7) === m).sort((a, b) => a.d.localeCompare(b.d));
      await fs.setDoc(fs.doc(db, 'households', HOUSEHOLD_ID, 'tx', m), { list, updatedAt: fs.serverTimestamp() });
    }
  }
  async function importCSVFiles(files) {
    const msg = el('spMsg'); msg.textContent = 'Reading…';
    await loadTX();
    const have = new Set(TX.map(t => t.id)); let added = 0, dup = 0; const months = new Set();
    for (const f of files) {
      const parsed = parseCSV(await f.text());
      const seen = {};
      parsed.forEach(t => { const base = txId(t); seen[base] = (seen[base] || 0) + 1; const id = base + (seen[base] > 1 ? '-' + seen[base] : ''); if (have.has(id)) { dup++; return; } have.add(id); TX.push({ id, ...t, c: categorise(t) }); months.add(t.d.slice(0, 7)); added++; });
    }
    TX.sort((a, b) => b.d.localeCompare(a.d));
    try { c.setSync('Saving…'); await saveMonths([...months]); c.setSync('All changes saved'); }
    catch (e) { msg.textContent = 'Couldn\'t save: ' + e.message; return; }
    const unc = TX.filter(t => t.c === 'Uncategorised').length;
    msg.textContent = `Added ${added} transaction${added === 1 ? '' : 's'}` + (dup ? `, skipped ${dup} already imported` : '') + '.' + (unc ? ` ${unc} need a category – see "Uncategorised" below.` : '');
    renderSpend(); renderHomeFn(); c.txChanged && c.txChanged();
  }

  // ---------- actuals ----------
  const SPEND_EXCL = new Set(['Income', 'Transfer']);
  function actualFor(i) {
    const s = fnStart(i), e = fnStart(i + 1); const bySec = {}; let total = 0, unc = 0;
    TX.forEach(t => { const d = parseISO(t.d); if (d < s || d >= e || SPEND_EXCL.has(t.c) || t.a >= 0) return; const v = -t.a; const sec = t.c === 'Uncategorised' ? 'Uncategorised' : sectionOf(t.c); bySec[sec] = (bySec[sec] || 0) + v; total += v; if (t.c === 'Uncategorised') unc++; });
    return { bySec, total, unc, s, e };
  }
  function budgetBySec() { const b = {}; items().filter(i => i.on !== false && i.s !== 'Income' && i.s !== 'Savings').forEach(i => b[i.s] = (b[i.s] || 0) + (+i.v || 0)); return b; }

  let spOffset = 0;
  function renderSpend() {
    if (!el('pgSpend')) return;
    const hb = el('homeFnBody'); el('spFn').innerHTML = hb ? hb.innerHTML.replace(/<p class="paynote">.*?<\/p>/s, '') : '';
    const i = curFn() + spOffset; const A = actualFor(i); const B = budgetBySec();
    el('spLabel').textContent = nice(A.s) + ' – ' + nice(new Date(A.e - DAY));
    el('spNext').disabled = spOffset >= 0;
    const secs = [...new Set([...Object.keys(B), ...Object.keys(A.bySec)])].sort((a, b) => (B[b] || 0) - (B[a] || 0));
    el('spTable').innerHTML = !TX.length ? '<p class="empty">Import a bank statement below to compare what you actually spent with your budget.</p>' : secs.map(sec => {
      const b = B[sec] || 0, a = A.bySec[sec] || 0, f = b ? a / b : (a ? 1.2 : 0); const ic = (window.SEC_ICON[sec] || window.SEC_ICON.Other);
      return `<div class="xrow"><span class="ic" style="--icc:${ic[1]}">${sec === 'Uncategorised' ? '❓' : ic[0]}</span><div class="grow"><b>${esc(sec)}</b><small>${fmt(a)} of ${fmt(b)}</small><div class="pbar"><i class="${f > 1 ? 'over' : f > .85 ? 'near' : ''}" style="width:${Math.min(100, f * 100).toFixed(0)}%"></i></div></div><span class="pill ${a > b ? 'bad' : 'good'}">${a > b ? fmt(a - b, 0) + ' over' : fmt(b - a, 0) + ' left'}</span></div>`;
    }).join('');
    renderHistory(); renderTxList();
  }
  function renderHistory() {
    const box = el('spHist'); const tr = el('spTrends');
    if (!TX.length) { box.innerHTML = ''; tr.innerHTML = '<p class="empty">History builds up as you import statements.</p>'; return; }
    const cur = curFn(); const first = fnIndex(parseISO(TX[TX.length - 1].d)); const from = Math.max(first, cur - 9);
    const rows = []; for (let i = from; i <= cur; i++) rows.push({ i, A: actualFor(i) });
    const budget = Object.values(budgetBySec()).reduce((a, b) => a + b, 0);
    const W = 340, H2 = 170, pad = 30, top = 14, bw = (W - pad) / rows.length - 6, max = Math.max(budget, ...rows.map(r => r.A.total), 1);
    let svg = `<svg viewBox="0 ${-top} ${W} ${H2 + 22 + top}" role="img" aria-label="Actual spending per fortnight compared with budget">`;
    rows.forEach((r, k) => { const h = r.A.total / max * H2, x = pad + k * (bw + 6); svg += `<rect x="${x}" y="${H2 - h}" width="${bw}" height="${h}" rx="5" fill="${r.A.total > budget ? 'var(--bad)' : 'var(--accent)'}" opacity="${r.i === cur ? .55 : 1}"><title>${nice(r.A.s)}: ${fmt(r.A.total)}</title></rect><text x="${x + bw / 2}" y="${H2 + 15}" text-anchor="middle">${r.A.s.getDate()}/${r.A.s.getMonth() + 1}</text>`; });
    const by = H2 - budget / max * H2; svg += `<line x1="${pad + 8}" x2="${W}" y1="${by}" y2="${by}" stroke="var(--good)" stroke-width="2" stroke-dasharray="5 4"/><text x="0" y="${by + 4}">Budget</text></svg>`;
    box.innerHTML = svg;
    // trends: last complete fortnight vs average of the ones before it
    const done = rows.filter(r => r.i < cur && r.A.total > 0);
    if (done.length < 2) { tr.innerHTML = '<p class="empty">Trends appear once you have two or more full fortnights imported.</p>'; return; }
    const last = done[done.length - 1], prev = done.slice(0, -1); const secs = new Set(); done.forEach(r => Object.keys(r.A.bySec).forEach(s => secs.add(s)));
    const msgs = [...secs].filter(s => s !== 'Uncategorised').map(s => { const avg = prev.reduce((a, r) => a + (r.A.bySec[s] || 0), 0) / prev.length; const v = last.A.bySec[s] || 0; return { s, avg, v, ch: avg ? (v - avg) / avg : 0 }; }).filter(x => x.avg > 20 && Math.abs(x.ch) >= .15).sort((a, b) => Math.abs(b.ch) - Math.abs(a.ch)).slice(0, 4);
    tr.innerHTML = '<p class="note" style="margin:10px 0 4px">Last full fortnight compared with your average:</p>' + (msgs.length ? msgs.map(x => `<div class="xrow"><span class="ic sm" style="--icc:${(window.SEC_ICON[x.s] || window.SEC_ICON.Other)[1]}">${x.ch < 0 ? '📉' : '📈'}</span><div class="grow"><b>${esc(x.s)} ${x.ch < 0 ? 'down' : 'up'} ${Math.round(Math.abs(x.ch) * 100)}%</b><small>${fmt(x.v)} vs average ${fmt(x.avg)}</small></div></div>`).join('') : '<p class="empty">No big changes – spending is steady.</p>');
  }
  function renderTxList() {
    const f = el('spFilter').value; const i = curFn() + spOffset; const s = fnStart(i), e = fnStart(i + 1);
    let L = TX; if (f === 'fn') L = TX.filter(t => { const d = parseISO(t.d); return d >= s && d < e; }); if (f === 'unc') L = TX.filter(t => t.c === 'Uncategorised');
    const list = el('spList'); if (!L.length) { list.innerHTML = `<p class="empty">${TX.length ? 'Nothing to show here.' : 'No transactions yet.'}</p>`; return; }
    const opts = catNames();
    list.innerHTML = L.slice(0, 300).map(t => { const it = itemByName(t.c); const ic = it ? window.iconFor(it) : t.c === 'Income' ? ['💵', 'var(--c7)'] : t.c === 'Transfer' ? ['🔁', 'var(--c8)'] : t.c === 'Uncategorised' ? ['❓', 'var(--c8)'] : ['🛍️', 'var(--c2)'];
      return `<div class="xrow" data-id="${esc(t.id)}"><span class="ic" style="--icc:${ic[1]}">${ic[0]}</span><div class="grow"><b>${esc(t.t)}</b><small>${nice(parseISO(t.d))}</small><select class="xsel" aria-label="Category for ${esc(t.t)}">${opts.map(o => `<option${o === t.c ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></div><span class="amt ${t.a >= 0 ? 'pos' : 'neg'}">${t.a >= 0 ? '+' : ''}${fmt(t.a)}</span></div>`; }).join('') + (L.length > 300 ? `<p class="empty">Showing the latest 300 of ${L.length}.</p>` : '');
  }
  el('spList').addEventListener('change', async e => {
    const sel = e.target.closest('select'); if (!sel) return; const id = sel.closest('[data-id]').dataset.id; const t = TX.find(x => x.id === id); if (!t) return;
    t.c = sel.value; const key = merchantKey(t.t); let n = 0;
    if (key) { TX.forEach(x => { if (x !== t && merchantKey(x.t) === key && x.c !== t.c) { x.c = t.c; n++; } });
      const rules = (settings().rules || []).filter(r => r.k !== key); rules.push({ k: key, c: t.c }); saveField('settings', { ...settings(), rules }); }
    const months = new Set(TX.filter(x => merchantKey(x.t) === key || x === t).map(x => x.d.slice(0, 7)));
    try { await saveMonths([...months]); } catch (err) { el('spMsg').textContent = err.message; }
    if (n) el('spMsg').textContent = `Also moved ${n} other "${key.toLowerCase()}" transaction${n === 1 ? '' : 's'} to ${t.c}, and future ones will go there too.`;
    renderSpend(); renderHomeFn(); c.txChanged && c.txChanged();
  });
  el('spFile').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) importCSVFiles(f); };
  el('spFilter').onchange = renderTxList;
  el('spPrev').onclick = () => { spOffset--; renderSpend(); };
  el('spNext').onclick = () => { if (spOffset < 0) { spOffset++; renderSpend(); } };

  // ---------- home "this fortnight" + share ----------
  function fnSummaryText() {
    const i = curFn(), A = actualFor(i), B = budgetBySec(), b = Object.values(B).reduce((a, x) => a + x, 0); const daysLeft = Math.max(0, Math.ceil((A.e - today0()) / DAY));
    const top = Object.entries(A.bySec).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, v]) => `${k} ${fmt(v)}`).join(', ');
    return { A, b, daysLeft, text: `McNeill budget – fortnight ${nice(A.s)} to ${nice(new Date(A.e - DAY))}: spent ${fmt(A.total)} of ${fmt(b)} budgeted (${daysLeft} day${daysLeft === 1 ? '' : 's'} to go).` + (top ? ` Biggest: ${top}.` : '') };
  }
  function renderHomeFn() {
    const box = el('homeFnBody'); if (!box) return; const S = fnSummaryText();
    if (!TX.length) { box.innerHTML = `<p class="empty" style="margin:0">See what you've actually spent this fortnight. <a href="#spend" data-go2="spend">Import a bank statement</a>.</p>`; }
    else { const f = S.b ? S.A.total / S.b : 0;
      box.innerHTML = `<div class="kv"><span>Spent so far</span><b>${fmt(S.A.total)}</b><span>Budget (excl. savings)</span><b>${fmt(S.b)}</b><span>Days to go</span><b>${S.daysLeft}</b></div><div class="pbar" style="height:10px;margin-top:10px"><i class="${f > 1 ? 'over' : f > .85 ? 'near' : ''}" style="width:${Math.min(100, f * 100).toFixed(0)}%"></i></div>${S.A.unc ? `<p class="paynote">${S.A.unc} transaction${S.A.unc === 1 ? '' : 's'} need a category. <a href="#spend" data-go2="spend">Sort them</a></p>` : ''}`; }
    box.querySelectorAll('[data-go2]').forEach(a => a.onclick = ev => { ev.preventDefault(); c.go(a.dataset.go2, true); });
    const ms = el('moreSummary'); if (ms) ms.innerHTML = `<div class="xrow" style="border:0;padding:0"><span class="ic" style="--icc:var(--c1)">📆</span><div class="grow"><b>This fortnight</b><small>${TX.length ? fmt(S.A.total) + ' spent of ' + fmt(S.b) + ' · ' + S.daysLeft + ' days to go' : 'Import a statement to track spending'}</small></div></div>`;
  }
  el('fnShare').onclick = async () => { const t = fnSummaryText().text; try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); window.showUndo && showToast('Summary copied – paste it into a message'); } } catch (e) { } };
  function showToast(m) { const t = el('toast'); el('toastMsg').textContent = m; el('toastUndo').hidden = true; t.hidden = false; clearTimeout(window.__toastT); window.__toastT = setTimeout(() => { t.hidden = true; el('toastUndo').hidden = false; }, 3500); }

  // ---------- goals ----------
  const GOAL_SUGGEST = [['🚗', 'Car fund', 8000], ['🏡', 'House deposit', 30000], ['🛟', 'Emergency fund', 5000], ['🏖️', 'Holiday', 3000]];
  const goals = () => H.goals || [];
  function renderGoals() {
    if (busy('pgGoals')) return;
    const G = goals(); const list = el('glList');
    list.innerHTML = G.length ? '' : '<p class="empty">No goals yet – add one below.</p>';
    G.forEach(g => {
      const left = Math.max(0, g.target - g.saved); const f = g.target ? g.saved / g.target : 0; const n = g.per > 0 ? Math.ceil(left / g.per) : null;
      const eta = left <= 0 ? 'Reached! 🎉' : n ? 'About ' + new Date(today0().getTime() + n * 14 * DAY).toLocaleDateString('en-AU', { month: 'short', year: 'numeric' }) + ` (${n} fortnight${n === 1 ? '' : 's'})` : 'Set a per-fortnight amount to see a date';
      const d = document.createElement('div'); d.className = 'goal'; d.dataset.id = g.id;
      d.innerHTML = `<div class="ring"></div><div><b style="font-size:16px">${esc(g.emoji || '🎯')} ${esc(g.name)}</b><div class="note" style="font-size:13px">${fmt(g.saved, 0)} of ${fmt(g.target, 0)} · ${fmt(g.per, 0)}/fortnight</div><div class="note" style="font-size:13px">${esc(eta)}</div>
        <div class="mini"><input type="number" inputmode="decimal" step="0.01" placeholder="Amount" aria-label="Amount to add to ${esc(g.name)}"><button type="button" data-a="add">+ Add</button><button type="button" data-a="per">Per fn</button><button type="button" data-a="del" aria-label="Delete ${esc(g.name)}">✕</button></div></div>`;
      window.ringSVG(d.querySelector('.ring'), f, left <= 0 ? 'var(--good)' : 'var(--accent)', Math.round(f * 100) + '%', 'saved');
      list.appendChild(d);
    });
  }
  el('glList').addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b) return; const id = b.closest('.goal').dataset.id; const G = goals().map(x => ({ ...x })); const g = G.find(x => x.id === id); const inp = b.closest('.goal').querySelector('input'); const v = parseFloat(inp.value);
    if (b.dataset.a === 'add') { if (isNaN(v)) { inp.focus(); return; } g.saved = Math.round((g.saved + v) * 100) / 100; }
    if (b.dataset.a === 'per') { if (isNaN(v)) { inp.focus(); return; } g.per = Math.max(0, v); }
    if (b.dataset.a === 'del') { const idx = G.indexOf(g); G.splice(idx, 1); saveField('goals', G); renderGoals(); window.showUndo('Deleted ' + g.name, () => { const R = goals().slice(); R.splice(idx, 0, g); saveField('goals', R); renderGoals(); }); return; }
    inp.value = ''; saveField('goals', G); inp.blur(); renderGoals();
  });
  GOAL_SUGGEST.forEach(([e, n, t]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = e + ' ' + n; b.onclick = () => { el('glName').value = n; el('glName').dataset.emoji = e; el('glTarget').value = t; if (n === 'Car fund') { const cs = items().find(i => /car savings/i.test(i.n)); if (cs) el('glPer').value = (+cs.v).toFixed(2); } el('glTarget').focus(); }; el('glChips').appendChild(b); });
  el('glForm').onsubmit = e => { e.preventDefault(); const n = el('glName').value.trim(); if (!n) return; const g = { id: uid(), name: n, emoji: el('glName').dataset.emoji || '🎯', target: +el('glTarget').value || 0, saved: +el('glSaved').value || 0, per: +el('glPer').value || 0 }; el('glName').dataset.emoji = ''; e.target.reset(); el('glSaved').value = 0; el('glPer').value = 0; saveField('goals', [...goals(), g]); document.activeElement.blur(); renderGoals(); };

  // ---------- bills & calendar ----------
  const FREQ_DAYS = { week: 7, fortnight: 14 };
  const bills = () => H.bills || [];
  function occurrences(b, from, to) {
    const out = []; if (!b.next) return out; let d = parseISO(b.next); let guard = 0;
    const step = dd => { if (FREQ_DAYS[b.freq]) return new Date(dd.getTime() + FREQ_DAYS[b.freq] * DAY); const m = b.freq === 'month' ? 1 : b.freq === 'quarter' ? 3 : 12; return new Date(dd.getFullYear(), dd.getMonth() + m, dd.getDate()); };
    const stepBack = dd => { if (FREQ_DAYS[b.freq]) return new Date(dd.getTime() - FREQ_DAYS[b.freq] * DAY); const m = b.freq === 'month' ? 1 : b.freq === 'quarter' ? 3 : 12; return new Date(dd.getFullYear(), dd.getMonth() - m, dd.getDate()); };
    while (d > from && guard++ < 500) d = stepBack(d);
    while (d < to && guard++ < 1500) { if (d >= from) out.push(d); d = step(d); }
    return out;
  }
  const paydays = (from, to) => { const out = []; const a = anchor(); let k = Math.floor((from - a) / (7 * DAY)) - 1; for (; ; k++) { const d = new Date(a.getTime() + k * 7 * DAY); if (d >= to) break; if (d >= from) out.push({ d, who: k % 2 === 0 ? 'Jacob' : 'Cass' }); } return out; };
  let calOffset = 0;
  function renderBills() {
    const t = today0(); const m0 = new Date(t.getFullYear(), t.getMonth() + calOffset, 1); const m1 = new Date(m0.getFullYear(), m0.getMonth() + 1, 1);
    el('blMonth').textContent = m0.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' });
    const start = new Date(m0.getTime() - ((m0.getDay() + 6) % 7) * DAY); const end = new Date(m1.getTime() + ((7 - ((m1.getDay() + 6) % 7)) % 7) * DAY);
    const marks = {}; const add = (d, col, label) => { const k = iso(d); (marks[k] = marks[k] || []).push({ col, label }); };
    paydays(start, end).forEach(p => add(p.d, p.who === 'Jacob' ? 'var(--c1)' : 'var(--c2)', p.who + ' pay'));
    bills().forEach(b => occurrences(b, start, end).forEach(d => add(d, 'var(--c5)', b.name + ' ' + fmt(b.amount))));
    let html = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<div class="dh">${x}</div>`).join('');
    for (let d = new Date(start); d < end; d = new Date(d.getTime() + DAY)) { const k = iso(d); const mk = marks[k] || [];
      html += `<div class="dd${d < m0 || d >= m1 ? ' other' : ''}${k === iso(t) ? ' today' : ''}" title="${esc(mk.map(x => x.label).join(', '))}">${d.getDate()}<div class="dots">${mk.map(x => `<i style="background:${x.col}"></i>`).join('')}</div></div>`; }
    el('blCal').innerHTML = html;
    const up = []; const in45 = new Date(t.getTime() + 45 * DAY);
    bills().forEach(b => occurrences(b, t, in45).forEach(d => up.push({ d, name: b.name, amt: b.amount, kind: 'bill' })));
    paydays(t, in45).forEach(p => up.push({ d: p.d, name: p.who + "'s pay day", kind: 'pay', who: p.who }));
    up.sort((a, b) => a.d - b.d);
    el('blUp').innerHTML = up.length ? up.slice(0, 14).map(x => { const days = Math.round((x.d - t) / DAY); return `<div class="xrow"><span class="ic sm" style="--icc:${x.kind === 'pay' ? (x.who === 'Jacob' ? 'var(--c1)' : 'var(--c2)') : 'var(--c5)'}">${x.kind === 'pay' ? '💵' : '📄'}</span><div class="grow"><b>${esc(x.name)}</b><small>${nice(x.d)} · ${days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'in ' + days + ' days'}</small></div>${x.amt != null ? `<span class="amt">${fmt(x.amt)}</span>` : ''}</div>`; }).join('') : '<p class="empty">Nothing due in the next 45 days.</p>';
    if (!busy('pgBills')) {
      el('blList').innerHTML = bills().length ? bills().map(b => `<div class="xrow" data-id="${b.id}"><span class="ic sm" style="--icc:var(--c5)">📄</span><div class="grow"><b>${esc(b.name)}</b><small>${fmt(b.amount)} · ${({ week: 'weekly', fortnight: 'fortnightly', month: 'monthly', quarter: 'quarterly', year: 'yearly' })[b.freq]}</small><input type="date" class="xsel" value="${b.next || ''}" aria-label="Next due date for ${esc(b.name)}" style="margin-top:4px;max-width:170px">${b.next ? '' : ' <span class="pill bad">Set due date</span>'}</div><button class="del" type="button" aria-label="Delete ${esc(b.name)}">✕</button></div>`).join('') : '<p class="empty">No bills yet. Tap "Suggest from budget" to start from your budget lines.</p>';
      el('blAnchor').value = settings().payAnchor || '';
    }
  }
  el('blList').addEventListener('change', e => { const inp = e.target.closest('input[type=date]'); if (!inp) return; const id = inp.closest('[data-id]').dataset.id; saveField('bills', bills().map(b => b.id === id ? { ...b, next: inp.value } : b)); setTimeout(() => { document.activeElement.blur(); renderBills(); }, 0); });
  el('blList').addEventListener('click', e => { const d = e.target.closest('.del'); if (!d) return; const id = d.closest('[data-id]').dataset.id; const B = bills().slice(); const idx = B.findIndex(b => b.id === id); const gone = B.splice(idx, 1)[0]; saveField('bills', B); renderBills(); window.showUndo('Deleted ' + gone.name, () => { const R = bills().slice(); R.splice(idx, 0, gone); saveField('bills', R); renderBills(); }); });
  el('blForm').onsubmit = e => { e.preventDefault(); saveField('bills', [...bills(), { id: uid(), name: el('blName').value.trim(), amount: +el('blAmt').value || 0, freq: el('blFreq').value, next: el('blNextD').value }]); e.target.reset(); el('blFreq').value = 'month'; document.activeElement.blur(); renderBills(); };
  el('blAnchor').onchange = () => { saveField('settings', { ...settings(), payAnchor: el('blAnchor').value || undefined }); renderBills(); renderSpend(); renderHomeFn(); };
  el('blPrev').onclick = () => { calOffset--; renderBills(); }; el('blNext').onclick = () => { calOffset++; renderBills(); };
  const FREQ_GUESS = [[/loan|repayment/i, 'fortnight'], [/rates|water|regist|rego/i, 'quarter'], [/lpg|gas|mainten|servic/i, 'year'], [/./, 'month']];
  const PER_YEAR = { week: 52, fortnight: 26, month: 12, quarter: 4, year: 1 };
  el('blSuggest').onclick = () => {
    const have = new Set(bills().map(b => b.name.toLowerCase())); const add = [];
    items().filter(i => i.on !== false && ['Housing', 'Bills', 'Debt', 'Subscriptions', 'Vehicle'].includes(i.s) && !/fuel|wash|parking|groc|eating|alcohol/i.test(i.n) && (+i.v || 0) > 0).forEach(i => {
      if (have.has(i.n.toLowerCase())) return; const freq = FREQ_GUESS.find(([re]) => re.test(i.n))[1]; add.push({ id: uid(), name: i.n, amount: Math.round((+i.v) * 26 / PER_YEAR[freq] * 100) / 100, freq, next: '' }); });
    if (!add.length) { showToast('All your budget bills are already listed'); return; }
    saveField('bills', [...bills(), ...add]); renderBills(); showToast(`Added ${add.length} bills – set each one's next due date`);
  };
  el('blIcs').onclick = () => {
    const pad = n => String(n).padStart(2, '0'); const dstr = d => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
    const RR = { week: 'FREQ=WEEKLY', fortnight: 'FREQ=WEEKLY;INTERVAL=2', month: 'FREQ=MONTHLY', quarter: 'FREQ=MONTHLY;INTERVAL=3', year: 'FREQ=YEARLY' };
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//McNeill Budget//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:McNeill budget'];
    const ev = (id, d, sum, rule, alarm, desc) => { L.push('BEGIN:VEVENT', 'UID:' + id + '@mcneill-budget', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + dstr(d), 'DTEND;VALUE=DATE:' + dstr(new Date(d.getTime() + DAY)), 'SUMMARY:' + sum.replace(/[,;]/g, ' '), 'RRULE:' + rule); if (desc) L.push('DESCRIPTION:' + desc.replace(/[,;]/g, ' ')); if (alarm) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + sum.replace(/[,;]/g, ' '), 'TRIGGER:' + alarm, 'END:VALARM'); L.push('END:VEVENT'); };
    let n = 0; bills().forEach(b => { if (!b.next) return; ev('bill-' + b.id, parseISO(b.next), `Bill: ${b.name} ${fmt(b.amount)}`, RR[b.freq], '-P3D', 'From the McNeill household budget'); n++; });
    const a = anchor(); ev('pay-jacob', a, "Jacob's pay day", RR.fortnight); ev('pay-cass', new Date(a.getTime() + 7 * DAY), "Cass's pay day", RR.fortnight);
    ev('checkin', a, 'Budget check-in', RR.fortnight, 'PT9H', 'Open the budget app and look at this fortnight'); L.push('END:VCALENDAR');
    const blob = new Blob([L.join('\r\n')], { type: 'text/calendar' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'mcneill-budget.ics'; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    showToast(n ? `Calendar file with ${n} bill${n === 1 ? '' : 's'} downloaded – open it to add` : 'Pay days downloaded – set bill due dates to include bills');
  };

  // ---------- loans ----------
  const LOANS = [{ k: 'anz', title: 'ANZ personal loan', icon: '💳', re: /anz loan|personal loan/i, offset: false }, { k: 'home', title: 'Home loan', icon: '🏦', re: /home loan|mortgage/i, offset: true }];
  function amort(L) {
    const r = (L.rate || 0) / 100 / 26; const pay = (L.repay || 0) + (L.extra || 0); let bal = L.balance || 0; const off = L.offset ? Math.min(L.offsetBal || 0, bal) : 0; let n = 0, interest = 0; const pts = [bal];
    if (!(bal > 0) || !(pay > 0)) return null;
    while (bal > 0.005 && n < 26 * 50) { const i = Math.max(0, bal - (L.offset ? Math.min(L.offsetBal || 0, bal) : 0)) * r; if (pay <= i && n === 0) return { never: true }; interest += i; bal = bal + i - pay; n++; pts.push(Math.max(0, bal)); }
    const k = Math.max(1, Math.floor(pts.length / 60)); const thin = pts.filter((_, j) => j % k === 0); if (thin[thin.length - 1] !== 0) thin.push(0); return { n, interest, pts: thin };
  }
  function renderLoans() {
    if (busy('pgLoans')) return; const S = H.loans || {};
    el('lnCards').innerHTML = LOANS.map(Lc => { const L = { ...(S[Lc.k] || {}) }; const it = items().find(i => Lc.re.test(i.n)); if (L.repay == null && it) L.repay = +(+it.v).toFixed(2); L.offset = Lc.offset;
      const base = amort({ ...L, extra: 0 }), withX = amort(L);
      const f = (k, label, ph, step) => `<div><label for="ln-${Lc.k}-${k}">${label}</label><input id="ln-${Lc.k}-${k}" data-l="${Lc.k}" data-k="${k}" type="number" inputmode="decimal" step="${step || '0.01'}" min="0" value="${L[k] ?? ''}" placeholder="${ph}"></div>`;
      let res = '<p class="empty">Enter the balance and interest rate to see your payoff date.</p>';
      if (withX && withX.never) res = '<p class="paynote" style="color:var(--bad)">The repayment doesn\'t cover the interest – the balance would keep growing.</p>';
      else if (withX) { const end = new Date(today0().getTime() + withX.n * 14 * DAY); const yrs = withX.n / 26;
        res = `<div class="kv" style="margin-top:6px"><span>Paid off</span><b>${end.toLocaleDateString('en-AU', { month: 'short', year: 'numeric' })}</b><span>Time left</span><b>${yrs >= 1 ? yrs.toFixed(1) + ' years' : withX.n + ' fortnights'}</b><span>Interest still to pay</span><b>${fmt(withX.interest, 0)}</b>${(L.extra > 0 && base && !base.never) ? `<span>Saved by paying extra</span><b style="color:var(--good)">${fmt(base.interest - withX.interest, 0)} · ${((base.n - withX.n) / 26).toFixed(1)} yrs sooner</b>` : ''}</div>`;
        const W = 320, Hh = 90, max = withX.pts[0] || 1; res += `<div class="chartx" style="margin-top:10px"><svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Balance going down to zero over time"><path d="M0 ${Hh} ${withX.pts.map((p, i) => `L${(i / (withX.pts.length - 1) * W).toFixed(1)} ${(Hh - p / max * (Hh - 6)).toFixed(1)}`).join(' ')} L${W} ${Hh}Z" fill="color-mix(in srgb,var(--accent) 18%,transparent)"/><path d="${withX.pts.map((p, i) => `${i ? 'L' : 'M'}${(i / (withX.pts.length - 1) * W).toFixed(1)} ${(Hh - p / max * (Hh - 6)).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.5"/></svg></div>`; }
      return `<div class="card"><div class="listrow" style="border:0;padding-top:0"><span class="ic" style="--icc:var(--c4)">${Lc.icon}</span><div class="grow"><b>${Lc.title}</b><small>Repayment taken from your budget – change it here to try other amounts</small></div></div>
        <div class="formgrid">${f('balance', 'Balance owing', 'e.g. 8000')}${f('rate', 'Interest rate % a year', 'e.g. 9.5', '0.01')}${f('repay', 'Repayment per fortnight', '')}${f('extra', 'Extra per fortnight', '0')}${Lc.offset ? f('offsetBal', 'Offset balance', '0') : ''}</div>${res}</div>`; }).join('');
  }
  el('lnCards').addEventListener('change', e => { const i = e.target.closest('input[data-l]'); if (!i) return; const S = JSON.parse(JSON.stringify(H.loans || {})); S[i.dataset.l] = S[i.dataset.l] || {}; const v = parseFloat(i.value); if (isNaN(v)) delete S[i.dataset.l][i.dataset.k]; else S[i.dataset.l][i.dataset.k] = v; saveField('loans', S); i.blur(); setTimeout(renderLoans, 0); });

  // ---------- notes ----------
  const todos = () => H.todos || [];
  function renderNotes() {
    const T = todos(); const open = T.filter(t => !t.done), done = T.filter(t => t.done);
    el('ntList').innerHTML = !T.length ? '<p class="empty">Nothing here yet. Notes and to-dos are shared between you both.</p>' : [...open, ...done].map(t => `<div class="todo${t.done ? ' done' : ''}" data-id="${t.id}"><input type="checkbox"${t.done ? ' checked' : ''} aria-label="Done: ${esc(t.text)}"><div class="grow"><b>${esc(t.text)}</b><small class="note">${esc(t.by || '')}${t.at ? ' · ' + nice(t.at) : ''}</small></div><button class="del" type="button" aria-label="Delete ${esc(t.text)}">✕</button></div>`).join('');
  }
  el('ntForm').onsubmit = e => { e.preventDefault(); const tx = el('ntText').value.trim(); if (!tx) return; saveField('todos', [{ id: uid(), text: tx, done: false, by: c.firstName(), at: Date.now() }, ...todos()]); el('ntText').value = ''; renderNotes(); };
  el('ntList').addEventListener('change', e => { const cb = e.target.closest('input[type=checkbox]'); if (!cb) return; const id = cb.closest('[data-id]').dataset.id; saveField('todos', todos().map(t => t.id === id ? { ...t, done: cb.checked } : t)); renderNotes(); });
  el('ntList').addEventListener('click', e => { const d = e.target.closest('.del'); if (!d) return; const id = d.closest('[data-id]').dataset.id; const T = todos().slice(); const idx = T.findIndex(t => t.id === id); const gone = T.splice(idx, 1)[0]; saveField('todos', T); renderNotes(); window.showUndo('Deleted note', () => { const R = todos().slice(); R.splice(idx, 0, gone); saveField('todos', R); renderNotes(); }); });

  // ---------- what-if ----------
  const wiUI = on => { el('wiBanner').hidden = !on; el('wiStart').hidden = on; };
  el('wiStart').onclick = () => { c.whatIf.start(); wiUI(true); };
  el('tileWhatIf').onclick = () => { c.go('budget', true); if (!c.whatIf.active()) { c.whatIf.start(); wiUI(true); } };
  el('wiKeep').onclick = () => { c.whatIf.keep(); wiUI(false); showToast('What-if changes saved to the budget'); };
  el('wiDiscard').onclick = () => { c.whatIf.discard(); wiUI(false); showToast('Back to your real budget'); };

  // ---------- backup / import ----------
  el('bkExport').onclick = async () => {
    await loadTX(); const me = await c.getPersonal().catch(() => null);
    const data = { app: 'mcneill-budget', version: 1, exportedAt: new Date().toISOString(), household: { items: items(), people: H.people || {}, goals: goals(), bills: bills(), loans: H.loans || {}, todos: todos(), settings: settings() }, transactions: TX, personal: me ? { owner: auth.currentUser.email, items: me } : null };
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `mcneill-budget-backup-${iso(new Date())}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    el('bkMsg').textContent = 'Backup downloaded. Keep it somewhere private – it contains your figures.';
  };
  el('bkImport').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; const msg = el('bkMsg');
    let data; try { data = JSON.parse(await f.text()); } catch (err) { msg.textContent = 'That file isn\'t a budget backup (couldn\'t read it).'; return; }
    const hh = Array.isArray(data) ? { items: data } : data.household || (Array.isArray(data.items) ? { items: data.items } : null);
    if (!hh || !Array.isArray(hh.items) || !hh.items.length || !hh.items.every(i => i && typeof i.n === 'string' && typeof i.s === 'string')) { msg.textContent = 'That file doesn\'t contain budget items.'; return; }
    const inc = hh.items.filter(i => i.s === 'Income' && i.on !== false).reduce((a, i) => a + (+i.v || 0), 0), out = hh.items.filter(i => i.s !== 'Income' && i.on !== false).reduce((a, i) => a + (+i.v || 0), 0);
    const ok = await c.confirm('Replace the household budget?', `This file has ${hh.items.length} budget lines (${fmt(inc)} income, ${fmt(inc - out)} left over a fortnight)` + (data.transactions && data.transactions.length ? ` and ${data.transactions.length} transactions` : '') + '. It replaces the current household budget for both of you.', 'Import');
    if (!ok) return;
    try {
      msg.textContent = 'Importing…';
      const patch = { items: hh.items.map(i => ({ on: true, ...i })), updatedAt: fs.serverTimestamp(), updatedBy: auth.currentUser.email };
      ['people', 'goals', 'bills', 'loans', 'todos', 'settings'].forEach(k => { if (hh[k] && (Array.isArray(hh[k]) ? hh[k].length : Object.keys(hh[k]).length)) patch[k] = hh[k]; });
      if (patch.people) patch.people = Object.fromEntries(Object.entries(patch.people).map(([k, v]) => [k.toLowerCase(), v]));
      await fs.setDoc(ref, patch, { merge: true });
      c.applyHouseholdItems(patch.items);
      if (Array.isArray(data.transactions) && data.transactions.length) { await loadTX(); const have = new Set(TX.map(t => t.id)); const months = new Set(); data.transactions.forEach(t => { if (t && t.id && !have.has(t.id)) { TX.push(t); months.add(t.d.slice(0, 7)); } }); TX.sort((a, b) => b.d.localeCompare(a.d)); await saveMonths([...months]); }
      if (data.personal && Array.isArray(data.personal.items) && (data.personal.owner || '').toLowerCase() === (auth.currentUser.email || '').toLowerCase()) await c.setPersonal(data.personal.items);
      else await c.fixPersonalPay();
      msg.textContent = 'Imported. Check the Home page – totals should match the file.'; showToast('Budget imported');
    } catch (err) { msg.textContent = 'Import failed: ' + (err.code === 'permission-denied' ? 'this account doesn\'t have access' : err.message); }
  };

  // ---------- app lock (Face ID / fingerprint) ----------
  const lockKey = () => 'mb-lock-' + (auth.currentUser ? auth.currentUser.uid : '');
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0));
  const rnd = () => crypto.getRandomValues(new Uint8Array(32));
  let lockOK = false, hiddenAt = 0;
  async function lockSupported() { try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; } }
  function lockUI() { let s = null; try { s = localStorage.getItem(lockKey()); } catch (e) { } el('lockState').textContent = s ? 'On for this device' : 'Off'; el('lockToggle').textContent = s ? 'Turn off' : 'Turn on'; return s; }
  function showLock() {
    if (el('lockScreen')) return;
    document.body.insertAdjacentHTML('beforeend', `<div class="lock" id="lockScreen" role="dialog" aria-modal="true" aria-label="Locked"><span class="avatar"><span>${esc(c.firstName().charAt(0).toUpperCase())}</span></span><h1>Budget locked</h1><p class="note">Use Face ID or your fingerprint to open.</p><button class="primary" type="button" id="unlockBtn" style="max-width:280px">Unlock</button><button class="linkbtn" type="button" id="lockSignout">Sign out instead</button><p class="msg" id="lockMsg"></p></div>`);
    el('unlockBtn').onclick = unlock; el('lockSignout').onclick = () => { el('lockScreen').remove(); c.signOut(); };
  }
  async function unlock() {
    const id = localStorage.getItem(lockKey()); if (!id) { el('lockScreen') && el('lockScreen').remove(); return; }
    try { await navigator.credentials.get({ publicKey: { challenge: rnd(), allowCredentials: [{ type: 'public-key', id: unb64(id) }], userVerification: 'required', timeout: 60000 } }); lockOK = true; el('lockScreen').remove(); }
    catch (e) { el('lockMsg').textContent = 'Didn\'t unlock – try again.'; }
  }
  el('lockToggle').onclick = async () => {
    if (lockUI()) { localStorage.removeItem(lockKey()); lockUI(); showToast('Lock turned off on this device'); return; }
    try {
      const u = auth.currentUser; const cred = await navigator.credentials.create({ publicKey: { challenge: rnd(), rp: { name: 'McNeill Budget' }, user: { id: new TextEncoder().encode(u.uid), name: u.email, displayName: c.firstName() }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000, attestation: 'none' } });
      localStorage.setItem(lockKey(), b64(cred.rawId)); lockOK = true; lockUI(); showToast('Lock is on for this device');
    } catch (e) { showToast('Couldn\'t turn on the lock on this device'); }
  };
  lockSupported().then(ok => { el('lockCard').hidden = !ok; if (ok) { lockUI(); try { if (localStorage.getItem(lockKey()) && !lockOK) showLock(); } catch (e) { } } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > 5 * 60000) { try { if (localStorage.getItem(lockKey())) { lockOK = false; showLock(); } } catch (e) { } } });

  // ---------- push notifications ----------
  const PREF_DEFAULT = { bills: true, payday: true, weekly: true, over: true, transfers: true, car: true };
  const AT_DEFAULT = { bills: { t: '08:00', d: 3 }, payday: { t: '08:00' }, weekly: { w: 0, t: '18:00' }, transfers: { t: '08:00' }, car: { t: '08:00', d: 7 } };
  const atOf = k => ({ ...AT_DEFAULT[k], ...((devPrefs.at || {})[k] || {}) });
  const fmtT = t => { const [h, m] = String(t).split(':').map(Number); const ap = h < 12 ? 'am' : 'pm'; const h12 = ((h + 11) % 12) + 1; return h12 + (m ? ':' + String(m).padStart(2, '0') : '') + ap; };
  const DAYN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dTxt = d => (+d === 0 ? 'On the day' : +d === 7 ? '1 week before' : +d === 14 ? '2 weeks before' : +d === 30 ? '1 month before' : d + ' day' + (+d === 1 ? '' : 's') + ' before');
  function sumOf(k) { const a = atOf(k);
    return k === 'bills' ? `${dTxt(a.d)}, at ${fmtT(a.t)}` : k === 'payday' ? `${fmtT(a.t)} on each pay day` : k === 'weekly' ? `${DAYN[+a.w] || 'Sunday'}s at ${fmtT(a.t)}` : k === 'transfers' ? `What to move to each account, ${fmtT(a.t)} on your pay day` : k === 'car' ? `${dTxt(a.d)} a service or check is due, at ${fmtT(a.t)}` : 'When a section goes over this fortnight'; }
  function renderWhen() { const box = el('pushPrefs');
    box.querySelectorAll('[data-sum]').forEach(x => x.textContent = sumOf(x.dataset.sum));
    box.querySelectorAll('[data-when]').forEach(x => x.hidden = devPrefs[x.dataset.when] === false);
    box.querySelectorAll('[data-a]').forEach(x => { const [k, f] = x.dataset.a.split('.'); x.value = String(atOf(k)[f]); }); }
  const devKey = () => 'mb-push-' + (auth.currentUser ? auth.currentUser.uid : '');
  const isiOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let messaging = null, devId = null, devPrefs = { ...PREF_DEFAULT };
  const sha = async t => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
  async function msgr() {
    if (messaging) return messaging;
    const M = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js');
    if (!(await M.isSupported())) return null;
    messaging = { M, m: M.getMessaging(c.app) };
    M.onMessage(messaging.m, p => { const n = p.notification || {}; showToast((n.title ? n.title + ' – ' : '') + (n.body || '')); });
    return messaging;
  }
  function pushUI(on, msg) {
    el('pushState').textContent = msg || (on ? 'On for this phone' : 'Off'); el('pushToggle').textContent = on ? 'Turn off' : 'Turn on';
    el('pushPrefs').hidden = !on; if (on) { el('pushPrefs').querySelectorAll('input[data-k]').forEach(i => i.checked = devPrefs[i.dataset.k] !== false); renderWhen(); }
  }
  async function register(silent) {
    const mm = await msgr(); if (!mm) { pushUI(false, 'Not supported in this browser'); return; }
    const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register('sw.js'));
    const token = await mm.M.getToken(mm.m, { vapidKey: c.VAPID_KEY, serviceWorkerRegistration: reg });
    if (!token) throw new Error('no token');
    const id = await sha(token); const old = localStorage.getItem(devKey());
    if (old && old !== id) { try { await fs.deleteDoc(fs.doc(db, 'households', HOUSEHOLD_ID, 'devices', old)); } catch (e) { } }
    const dref = fs.doc(db, 'households', HOUSEHOLD_ID, 'devices', id); const ex = await fs.getDoc(dref);
    if (ex.exists() && ex.data().prefs) devPrefs = { ...PREF_DEFAULT, ...ex.data().prefs };
    await fs.setDoc(dref, { token, uid: auth.currentUser.uid, email: auth.currentUser.email, name: c.firstName(), prefs: devPrefs, device: (isiOS ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Browser'), updated: fs.serverTimestamp() }, { merge: true });
    devId = id; localStorage.setItem(devKey(), id); pushUI(true);
  }
  async function initPush() {
    const supported = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
    if (isiOS && !standalone) { el('pushHint').hidden = false; el('pushHint').textContent = 'On iPhone, first add this app to your Home Screen (Share → Add to Home Screen), then open it from the icon to turn on notifications.'; el('pushToggle').disabled = true; pushUI(false, 'Needs the Home Screen app'); return; }
    if (!supported) { el('pushToggle').disabled = true; pushUI(false, 'Not supported in this browser'); return; }
    if (Notification.permission === 'denied') { pushUI(false, 'Blocked – allow notifications for this site in your phone settings'); return; }
    if (Notification.permission === 'granted' && localStorage.getItem(devKey())) { try { await register(true); } catch (e) { pushUI(false); } } else pushUI(false);
  }
  el('pushToggle').onclick = async () => {
    if (devId) { const id = devId; devId = null; localStorage.removeItem(devKey()); try { await fs.deleteDoc(fs.doc(db, 'households', HOUSEHOLD_ID, 'devices', id)); } catch (e) { } try { const mm = await msgr(); if (mm) await mm.M.deleteToken(mm.m); } catch (e) { } pushUI(false); showToast('Notifications off for this phone'); return; }
    try { const perm = await Notification.requestPermission(); if (perm !== 'granted') { pushUI(false, perm === 'denied' ? 'Blocked – allow notifications for this site in your phone settings' : 'Off'); return; }
      pushUI(false, 'Turning on…'); await register(); showToast('Notifications on for this phone'); }
    catch (e) { console.error(e); pushUI(false, 'Couldn\'t turn on: ' + (e.message || e)); }
  };
  el('pushPrefs').addEventListener('change', async e => {
    if (!devId) return; const i = e.target.closest('input[data-k]'); const a = e.target.closest('[data-a]');
    if (i) devPrefs = { ...devPrefs, [i.dataset.k]: i.checked };
    else if (a) { const [k, f] = a.dataset.a.split('.'); let v = a.value; if (f === 't' && !/^\d{2}:\d{2}$/.test(v)) return; if (f !== 't') v = +v;
      devPrefs = { ...devPrefs, at: { ...(devPrefs.at || {}), [k]: { ...atOf(k), [f]: v } } }; }
    else return;
    renderWhen();
    try { await fs.setDoc(fs.doc(db, 'households', HOUSEHOLD_ID, 'devices', devId), { prefs: devPrefs, updated: fs.serverTimestamp() }, { merge: true }); showToast('Saved'); } catch (err) { showToast('Couldn\'t save: ' + err.message); } });
  el('pushTest').onclick = async () => { el('pushTest').disabled = true; try { const t = await auth.currentUser.getIdToken(); const r = await fetch(c.NOTIFY_TEST_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + t } }); const j = await r.json().catch(() => ({})); showToast(r.ok && j.sent ? 'Test sent – check your notifications' : 'Test didn\'t send (' + (r.ok ? 'no devices' : r.status) + ')'); } catch (e) { showToast('Test failed: ' + e.message); } el('pushTest').disabled = false; };
  initPush();

  // ---------- wiring ----------
  function renderAll() { renderHomeFn(); renderGoals(); renderBills(); renderLoans(); renderNotes(); if (txLoaded) renderSpend(); }
  c.onPage(pg => { if (pg === 'spend') loadTX().then(renderSpend); if (pg === 'bills') renderBills(); if (pg === 'loans') renderLoans(); if (pg === 'goals') renderGoals(); });
  loadTX().then(() => { renderHomeFn(); renderSpend(); });
  // used by the PDF import (extras3): list = [{ d, a, t, c? }], batch = id to allow undo
  async function addTransactions(list, batch) {
    await loadTX();
    const have = new Set(TX.map(t => t.id)); let added = 0, dup = 0; const months = new Set(); const seen = {};
    list.forEach(t => { const base = txId(t); seen[base] = (seen[base] || 0) + 1; const id = base + (seen[base] > 1 ? '-' + seen[base] : ''); if (have.has(id)) { dup++; return; } have.add(id); TX.push({ id, d: t.d, a: t.a, t: t.t, c: t.c || categorise(t), ...(batch ? { b: batch } : {}) }); months.add(t.d.slice(0, 7)); added++; });
    TX.sort((a, b) => b.d.localeCompare(a.d));
    await saveMonths([...months]);
    renderSpend(); renderHomeFn(); c.txChanged && c.txChanged();
    return { added, dup };
  }
  async function removeBatch(batch) {
    await loadTX(); const months = new Set(TX.filter(t => t.b === batch).map(t => t.d.slice(0, 7))); const n = TX.filter(t => t.b === batch).length;
    TX = TX.filter(t => t.b !== batch); await saveMonths([...months]); renderSpend(); renderHomeFn(); c.txChanged && c.txChanged(); return n;
  }
  return { onHousehold(data) { H = Object.assign({}, data || {}, pending); renderAll(); }, getTX: () => TX, loadTX: () => loadTX(), saveTXMonth: async m => { await saveMonths([m]); c.txChanged && c.txChanged(); },
    addTransactions, removeBatch, categorise, txId, catNames, ruleTarget: t => { for (const [re, target] of DEFAULT_RULES) if (re.test(t)) return target; return null; }, TRANSFER_RE };
}
