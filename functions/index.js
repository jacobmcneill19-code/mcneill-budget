// Push notifications for the McNeill budget app.
// notify      – runs every 15 minutes (Cloud Scheduler). Sends bill reminders, pay-day summaries,
//               a weekly summary and pay-day transfers at the time each phone chose (defaults: bills 8am
//               3 days before, pay day 8am, Sunday 6pm), car reminders, and over-budget warnings
//               (any time, once per section per fortnight).
// notifytest  – called from the app's "Send a test" button; verifies the caller's Firebase sign-in.
// All times are Adelaide time. No budget figures are stored in this file.
const functions = require('@google-cloud/functions-framework');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();
const HOUSE = 'mcneill';
const TZ = 'Australia/Adelaide';
const APP_URL = 'https://jacobmcneill19-code.github.io/mcneill-budget/';
const MEMBERS = ['jacob.mcneill19@gmail.com', 'cassandra.deed-cole@outlook.com'];

const money = v => '$' + (Math.round(v * 100) / 100).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function localNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-AU', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { ymd: `${p.year}-${p.month}-${p.day}`, hour: +p.hour, weekday: p.weekday, mins: +p.hour * 60 + +p.minute, dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday.slice(0, 3)) };
}
// Each phone picks its own time (and days' warning / weekday) per reminder type; defaults match the old fixed times.
const AT_DEFAULT = { bills: { t: '08:00', d: 3 }, payday: { t: '08:00' }, weekly: { w: 0, t: '18:00' }, transfers: { t: '08:00' }, car: { t: '08:00', d: 7 } };
const atOf = (dv, k) => ({ ...AT_DEFAULT[k], ...(((dv.prefs || {}).at || {})[k] || {}) });
const tmin = t => { const [h, m] = String(t || '').split(':').map(Number); return (h >= 0 && h < 24 ? h : 8) * 60 + (m >= 0 && m < 60 ? m : 0); };
const clampD = (v, def, max) => { const n = Math.round(+v); return n >= 0 && n <= max ? n : def; };
function timeDue(dv, k, now, force) { if (force === k) return true; const a = atOf(dv, k); if (k === 'weekly' && now.dow !== +a.w) return false; const t = tmin(a.t); return now.mins >= t && now.mins < t + 120; }
const dnum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
const ymdOf = n => new Date(n * 86400000).toISOString().slice(0, 10);
const niceDay = n => new Date(n * 86400000).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
function addMonths(n, m) { const d = new Date(n * 86400000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m, d.getUTCDate()) / 86400000; }
function billDates(b, from, to) {
  if (!b.next) return [];
  const step = { week: 7, fortnight: 14 }[b.freq]; const months = { month: 1, quarter: 3, year: 12 }[b.freq];
  let d = dnum(b.next), g = 0; const out = [];
  while (d > from && g++ < 600) d = step ? d - step : addMonths(d, -months);
  while (d <= to && g++ < 2000) { if (d >= from) out.push(d); d = step ? d + step : addMonths(d, months); }
  return out;
}

async function loadState() {
  const hs = await db.doc(`households/${HOUSE}`).get(); const H = hs.exists ? hs.data() : {};
  const txs = await db.collection(`households/${HOUSE}/tx`).get(); const TX = []; txs.forEach(d => TX.push(...((d.data() || {}).list || [])));
  const devs = await db.collection(`households/${HOUSE}/devices`).get(); const DEV = []; devs.forEach(d => DEV.push({ id: d.id, ...d.data() }));
  return { H, TX, DEV };
}
function fortnight(H, todayN) {
  const anchor = dnum((H.settings && H.settings.payAnchor) || '2026-01-01');
  const i = Math.floor((todayN - anchor) / 14); const start = anchor + i * 14;
  return { i, start, end: start + 14, anchor };
}
function spend(H, TX, from, to) {
  const items = H.items || []; const secOf = n => { const it = items.find(x => x.n === n); return it ? it.s : n === 'Personal' ? 'Personal' : n === 'Other spending' ? 'Other' : n; };
  const by = {}; let total = 0;
  TX.forEach(t => { const d = dnum(t.d); if (d < from || d >= to || t.a >= 0 || t.c === 'Income' || t.c === 'Transfer') return; const s = t.c === 'Uncategorised' ? 'Uncategorised' : secOf(t.c); by[s] = (by[s] || 0) + -t.a; total += -t.a; });
  const budget = {}; items.filter(i => i.on !== false && i.s !== 'Income' && i.s !== 'Savings').forEach(i => budget[i.s] = (budget[i.s] || 0) + (+i.v || 0));
  return { by, total, budget, budgetTotal: Object.values(budget).reduce((a, b) => a + b, 0) };
}

async function send(DEV, kind, title, body, tag) {
  const targets = DEV.filter(d => d.token && (!d.prefs || d.prefs[kind] !== false));
  if (!targets.length) return 0;
  const res = await admin.messaging().sendEach(targets.map(d => ({ token: d.token, webpush: { notification: { title, body, icon: APP_URL + 'icons/icon-192.png', badge: APP_URL + 'icons/icon-192.png', tag: tag || kind }, fcmOptions: { link: APP_URL + (kind === 'bills' ? '#bills' : '#spend') } } })));
  const dead = [];
  res.responses.forEach((r, i) => { if (!r.success && /registration-token-not-registered|invalid-argument|invalid-registration/.test((r.error && r.error.code) || '')) dead.push(targets[i].id); });
  await Promise.all(dead.map(id => db.doc(`households/${HOUSE}/devices/${id}`).delete()));
  return res.successCount;
}

async function run(force) {
  const now = localNow(); const today = dnum(now.ymd);
  const { H, TX, DEV } = await loadState();
  const stateRef = db.doc(`households/${HOUSE}/system/notify`); const ss = await stateRef.get(); const sent = (ss.exists && ss.data().sent) || {};
  const once = async (key, fn) => { if (sent[key]) return 0; const n = await fn(); sent[key] = Date.now(); return n; };
  const sendDue = async (kind, key, devs, title, body, tag) => {
    const due = devs.filter(d => d.token && (!d.prefs || d.prefs[kind] !== false) && timeDue(d, kind, now, force) && !sent[key + ':' + d.id]);
    if (!due.length) return 0; const n = await send(due, kind, title, body, tag); due.forEach(d => { sent[key + ':' + d.id] = Date.now(); }); return n; };
  const byDays = (kind, def, max) => { const g = {}; DEV.forEach(d => { const n = clampD(atOf(d, kind).d, def, max); (g[n] = g[n] || []).push(d); }); return g; };
  const dueWord = (n, d) => n === 0 ? 'today' : n === 1 ? 'tomorrow' : niceDay(d).split(',')[0];
  const log = [];
  const F = fortnight(H, today);

  // 1. Bills – each phone's chosen days before and time (default 3 days, 8am)
  for (const [n, devs] of Object.entries(byDays('bills', 3, 30))) {
    const due = []; (H.bills || []).forEach(b => billDates(b, today + +n, today + +n).forEach(d => due.push({ b, d })));
    for (const { b, d } of due) log.push(['bill', b.name, await sendDue('bills', `bill:${b.id}:${ymdOf(d)}`, devs, `${b.name} due ${dueWord(+n, d)}`, `${money(b.amount)} is due on ${niceDay(d)}.`, 'bill-' + b.id)]);
  }
  // 2. Pay-day summaries (each phone's time, default 8am)
  {
    const dayInFn = today - F.start;
    if (dayInFn === 0 || force === 'payday') {
      const S = spend(H, TX, F.start - 14, F.start);
      const top = Object.entries(S.by).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k} ${money(v)}`).join(', ');
      log.push(['payday', await sendDue('payday', `pay:${now.ymd}`, DEV, "Jacob's pay day – fortnight wrap-up", S.total ? `Last fortnight you spent ${money(S.total)} of ${money(S.budgetTotal)} budgeted${top ? '. Biggest: ' + top : ''}.` : 'New fortnight started. Import last fortnight\'s statement to see how you went.')]);
    } else if (dayInFn === 7) {
      const S = spend(H, TX, F.start, F.end);
      log.push(['payday-mid', await sendDue('payday', `pay:${now.ymd}`, DEV, "Cass's pay day – halfway check", S.total ? `Halfway through the fortnight: ${money(S.total)} spent of ${money(S.budgetTotal)}.` : 'Halfway through the fortnight. Import a statement to see spending so far.')]);
    }
  }
  // 3. Weekly summary (each phone's day and time, default Sunday 6pm)
  {
    const S = spend(H, TX, F.start, F.end); const left = F.end - today;
    log.push(['weekly', await sendDue('weekly', `weekly:${now.ymd}`, DEV, 'Weekly budget summary', S.total ? `${money(S.total)} spent of ${money(S.budgetTotal)} this fortnight, ${left} day${left === 1 ? '' : 's'} to go.` : `${left} days left this fortnight. Import a statement to track spending.`)]);
  }
  // 4. Over budget (any time, once per section per fortnight)
  {
    const S = spend(H, TX, F.start, F.end);
    for (const [sec, v] of Object.entries(S.by)) {
      const b = S.budget[sec]; if (!b || v <= b) continue;
      log.push(['over', sec, await once(`over:${F.i}:${sec}`, () => send(DEV, 'over', `${sec} is over budget`, `${money(v)} spent this fortnight – ${money(v - b)} over the ${money(b)} budget.`, 'over-' + sec))]);
    }
  }
  // 5. Pay-day transfers – to the phones of whoever is paid today, at their chosen time
  {
    const dayInFn = today - F.start; const who = dayInFn === 0 ? 'Jacob' : dayInFn === 7 ? 'Cass' : (force === 'transfers' ? 'Jacob' : null);
    const rows = (H.split && H.split.rows) || [];
    if (who && rows.length) {
      const lines = rows.filter(r => !r.left).map(r => ({ a: r.a.replace(' account', ''), v: who === 'Jacob' ? r.j : r.c })).filter(x => x.v > 0);
      const mine = DEV.filter(d => (d.name || '').toLowerCase() === who.toLowerCase() || (d.email || '').toLowerCase().includes(who.toLowerCase()));
      if (lines.length) log.push(['transfers', who, await sendDue('transfers', `transfers:${now.ymd}`, mine, `${who}'s pay day – transfers to do`, lines.map(l => `${money(l.v)} → ${l.a}`).join(', ') + '. Tick them off in Tally.', 'transfers')]);
    }
  }
  // 6. Car reminders – each phone's chosen days before and time (default 7 days, 8am)
  {
    const C = H.car; if (C && Array.isArray(C.items)) {
      const kmYear = +C.kmYear || 7500; const odo = (+C.odo || 0) + Math.max(0, today - dnum(C.odoDate || now.ymd)) * kmYear / 365;
      const groups = byDays('car', 7, 60);
      for (const it of C.items) {
        const dates = [];
        if (it.everyMo && it.lastDate) dates.push(addMonths(dnum(it.lastDate), it.everyMo));
        if (it.everyKm && it.lastKm !== '' && it.lastKm != null) dates.push(today + Math.round(((+it.lastKm + it.everyKm) - odo) / (kmYear / 365)));
        if (!dates.length) continue; const due = Math.min(...dates);
        for (const [n, devs] of Object.entries(groups)) if (due - today === +n || (force === 'car' && due - today <= +n))
          log.push(['car', it.name, await sendDue('car', `car:${it.id}:${ymdOf(due)}`, devs, `Car: ${it.name} due soon`, `${C.name || 'The car'} – ${it.name} is due around ${niceDay(due)}.`, 'car-' + it.id)]);
      }
    }
  }
  // keep the last 60 days of keys
  const cutoff = Date.now() - 60 * 86400000; Object.keys(sent).forEach(k => { if (sent[k] < cutoff) delete sent[k]; });
  await stateRef.set({ sent, lastRun: admin.firestore.FieldValue.serverTimestamp() });
  return { now, devices: DEV.length, log };
}

functions.http('notify', async (req, res) => {
  try { res.json(await run(req.query.force)); } catch (e) { console.error(e); res.status(500).send(String(e)); }
});

functions.http('notifytest', async (req, res) => {
  res.set('Access-Control-Allow-Origin', 'https://jacobmcneill19-code.github.io'); res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type'); res.set('Access-Control-Allow-Methods', 'POST');
  if (req.method === 'OPTIONS') return res.status(204).send('');
  try {
    const tok = (req.get('Authorization') || '').replace(/^Bearer /, '');
    const user = await admin.auth().verifyIdToken(tok);
    if (!MEMBERS.includes((user.email || '').toLowerCase())) return res.status(403).send('Not allowed');
    const snap = await db.collection(`households/${HOUSE}/devices`).where('uid', '==', user.uid).get();
    const DEV = []; snap.forEach(d => DEV.push({ id: d.id, ...d.data(), prefs: null }));
    const n = await send(DEV, 'test', 'Notifications are working 🎉', 'You\'ll get bill reminders, pay-day and weekly summaries, and over-budget warnings here.', 'test');
    res.json({ sent: n });
  } catch (e) { console.error(e); res.status(401).send('Sign-in check failed'); }
});
