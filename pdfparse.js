// Tally – reads bank statement PDFs (text-based, e.g. ANZ statements and ANZ Transaction Reports)
// and turns them into transactions { d: 'YYYY-MM-DD', a: amount (negative = money out), t: description }.
// Works on the text positions pdf.js gives us, so it needs no figures from anywhere else.

const MON = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, SEPT: 8, OCT: 9, NOV: 10, DEC: 11 };
const MONRE = '(JAN|FEB|MAR|APR|MAY|JUNE?|JULY?|AUG|SEPT?|OCT|NOV|DEC)[A-Z]*';
const NUM_RE = /^\(?-?\$?\d{1,3}(?:,\d{3})*(?:\.\d{2})\)?(?:\s?(?:CR|DR|-))?$|^\(?-?\$?\d+\.\d{2}\)?(?:\s?(?:CR|DR|-))?$/i;
const SKIP_RE = /OPENING BALANCE|CLOSING BALANCE|BALANCE BROUGHT FORWARD|BROUGHT FORWARD|CARRIED FORWARD|TOTALS? AT END OF|^TOTALS?\b|SUB ?TOTAL/i;
const pad = n => String(n).padStart(2, '0');
const isoOf = (y, m, d) => y + '-' + pad(m + 1) + '-' + pad(d);

// ---- 1. PDF -> lines of positioned cells ----
export async function readPdf(pdfjs, data, password) {
  const doc = await pdfjs.getDocument({ data, password: password || undefined, isEvalSupported: false, disableFontFace: true }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const cells = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], w: i.width || 0, h: Math.abs(i.transform[3]) || i.height || 8, s: i.str }));
    pages.push(toLines(cells));
    page.cleanup && page.cleanup();
  }
  doc.destroy && doc.destroy();
  return pages;
}

export function toLines(cells) {
  cells.sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  cells.forEach(c => {
    const L = lines.find(l => Math.abs(l.y - c.y) <= Math.max(2, Math.min(l.h, c.h) * 0.45));
    if (L) { L.cells.push(c); L.h = Math.max(L.h, c.h); } else lines.push({ y: c.y, h: c.h, cells: [c] });
  });
  lines.forEach(l => {
    l.cells.sort((a, b) => a.x - b.x);
    // split cells that hold several words/amounts into tokens with estimated positions
    const toks = [];
    l.cells.forEach(c => {
      const parts = c.s.split(/(\s{2,}|\s(?=\$?\d[\d,]*\.\d{2}\b))/).filter(s => s && s.trim());
      if (parts.length < 2) { toks.push({ x: c.x, x2: c.x + c.w, s: c.s.trim() }); return; }
      let pos = 0; const per = c.w / Math.max(1, c.s.length);
      parts.forEach(pt => { const i = c.s.indexOf(pt, pos); pos = i + pt.length; toks.push({ x: c.x + i * per, x2: c.x + (i + pt.length) * per, s: pt.trim() }); });
    });
    l.toks = toks.filter(t => t.s && !/^blank$/i.test(t.s));
    l.text = l.toks.map(t => t.s).join(' ').replace(/\s+/g, ' ').trim();
  });
  return lines.filter(l => l.text).sort((a, b) => b.y - a.y);
}

// ---- 2. lines -> transactions ----
const toAmt = s => { let t = String(s).replace(/[$,\s]/g, ''); const neg = /^\(.*\)$/.test(t) || /DR$/i.test(t) || /^-|-$/.test(t); t = t.replace(/[()]|CR$|DR$|^-|-$/gi, ''); const n = parseFloat(t); return isNaN(n) ? NaN : (neg ? -n : n); };

function findPeriod(allText) {
  const T = allText.toUpperCase();
  const re = new RegExp('(\\d{1,2})\\s+' + MONRE + '\\s+(\\d{4})\\s+TO\\s+(\\d{1,2})\\s+' + MONRE + '\\s+(\\d{4})');
  let m = T.match(re);
  if (m) return { from: new Date(+m[3], MON[m[2].slice(0, 3)], +m[1]), to: new Date(+m[6], MON[m[5].slice(0, 3)], +m[4]) };
  m = T.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s*(?:TO|-|–)\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return { from: new Date(+m[3], +m[2] - 1, +m[1]), to: new Date(+m[6], +m[5] - 1, +m[4]) };
  return null;
}

// date at the start of a line: returns { d (Date or {m,day}), len (chars consumed) }
function leadDate(text) {
  const U = text.toUpperCase();
  let m = U.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; return { y, mo: +m[2] - 1, day: +m[1], len: m[0].length }; }
  m = U.match(/^(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return { y: +m[1], mo: +m[2] - 1, day: +m[3], len: m[0].length };
  m = U.match(new RegExp('^(\\d{1,2})\\s?' + MONRE + '(?:\\s+(\\d{4}))?\\b'));
  if (m && MON[m[2].slice(0, 3)] !== undefined && +m[1] >= 1 && +m[1] <= 31) return { y: m[3] ? +m[3] : null, mo: MON[m[2].slice(0, 3)], day: +m[1], len: m[0].length };
  return null;
}

export function parseStatement(pages, opts = {}) {
  const allText = pages.map(ls => ls.map(l => l.text).join('\n')).join('\n');
  const period = findPeriod(allText);
  const today = opts.today || new Date();
  const out = [], notes = [];
  let cols = null; // { desc, out, in, bal, amt } x positions (right edges for numbers)
  let yearMark = null, prevBal = null;

  const yearFor = (mo, day) => {
    if (yearMark) return yearMark;
    if (period) { const y1 = period.from.getFullYear(), y2 = period.to.getFullYear(); if (y1 === y2) return y1; return mo >= period.from.getMonth() ? y1 : y2; }
    const y = today.getFullYear(); return new Date(y, mo, day) > new Date(today.getTime() + 3 * 864e5) ? y - 1 : y;
  };

  pages.forEach(lines => {
    let cur = null, lastY = null;
    const finish = () => { if (cur) { out.push(cur); cur = null; } };
    lines.forEach(l => {
      const U = l.text.toUpperCase();
      // header row: remember where the columns are
      const hOut = l.toks.find(t => /^(WITHDRAWALS?|DEBITS?|MONEY OUT|PAID OUT)\b/i.test(t.s));
      const hIn = l.toks.find(t => /^(DEPOSITS?|CREDITS?|MONEY IN|PAID IN)\b/i.test(t.s));
      const hAmt = l.toks.find(t => /^AMOUNT\b/i.test(t.s));
      if ((hOut && hIn) || (hAmt && /DATE/i.test(U))) {
        const hDesc = l.toks.find(t => /DETAILS|DESCRIPTION|NARRATIVE|PARTICULARS|TRANSACTION/i.test(t.s));
        const hBal = l.toks.find(t => /^BALANCE\b/i.test(t.s));
        cols = { desc: hDesc ? hDesc.x : null, out: hOut ? hOut.x2 : null, outL: hOut ? hOut.x : null, in: hIn ? hIn.x2 : null, bal: hBal ? hBal.x2 : null, amt: hAmt ? hAmt.x2 : null };
        finish(); lastY = null; return;
      }
      // year markers ("2025" on its own, or "NOV 2026" section headings)
      let ym = U.match(/^(\d{4})$/) || U.match(new RegExp('^' + MONRE + '\\s+(\\d{4})$'));
      if (ym) { const y = +(ym[2] || ym[1]); if (y > 1990 && y < 2100) { yearMark = y; finish(); return; } }
      if (/^RECENT\b/.test(U)) { finish(); return; }
      const ld = leadDate(l.text);
      const nums = l.toks.filter(t => NUM_RE.test(t.s.replace(/\s/g, '')));
      if (ld && (nums.length || cols)) {
        finish();
        const y = ld.y || yearFor(ld.mo, ld.day);
        const descToks = l.toks.filter(t => !nums.includes(t));
        let desc = descToks.map(t => t.s).join(' ').replace(/\s+/g, ' ').trim().slice(ld.len).trim();
        cur = { d: isoOf(y, ld.mo, ld.day), desc: [desc], nums: [...nums], y: l.y, x0: descToks.length ? descToks[0].x : 0 };
        lastY = l.y; return;
      }
      if (SKIP_RE.test(l.text) && !ld) { finish(); return; }
      if (!cur) return;
      // continuation lines: close below, inside the description column, not footer text
      const gap = lastY - l.y; const first = l.toks[0];
      const inDesc = !cols || cols.desc == null || (first.x >= cols.desc - 8 && (cols.outL == null || first.x < cols.outL - 4));
      if (gap > l.h * 2.6 || !inDesc || l.toks.length > 12) { finish(); return; }
      if (nums.length) cur.nums.push(...nums);
      const t = l.toks.filter(x => !nums.includes(x)).map(x => x.s).join(' ').trim();
      if (t && !/^EFFECTIVE DATE\b/i.test(t) && cur.desc.length < 4) cur.desc.push(t);
      lastY = l.y;
    });
    finish();
  });

  // amounts
  const res = [];
  out.forEach(b => {
    const desc = b.desc.join(' ').replace(/\\/g, ' ').replace(/\s+/g, ' ').trim();
    if (SKIP_RE.test(desc)) { const bal = b.nums.length ? toAmt(b.nums[b.nums.length - 1].s) : NaN; if (!isNaN(bal) && /OPENING|BROUGHT/i.test(desc)) prevBal = bal; return; }
    if (!b.nums.length) return;
    let a = NaN, bal = NaN;
    if (cols && (cols.out != null || cols.amt != null)) {
      b.nums.forEach(n => {
        const v = toAmt(n.s); const c = [['out', cols.out], ['in', cols.in], ['bal', cols.bal], ['amt', cols.amt]].filter(p => p[1] != null).map(p => [p[0], Math.abs(p[1] - n.x2)]).sort((p, q) => p[1] - q[1])[0];
        if (!c) return;
        if (c[0] === 'out') a = -Math.abs(v); else if (c[0] === 'in') a = Math.abs(v); else if (c[0] === 'bal') bal = v; else a = v;
      });
    } else {
      if (b.nums.length >= 2) { bal = toAmt(b.nums[b.nums.length - 1].s); a = toAmt(b.nums[b.nums.length - 2].s); }
      else a = toAmt(b.nums[0].s);
      if (!isNaN(bal) && prevBal != null && !isNaN(a)) a = Math.sign(bal - prevBal || -1) * Math.abs(a);
      else if (!isNaN(a) && a > 0 && !/CR$/i.test(b.nums[0].s) && !/PAY|SALARY|WAGE|DEPOSIT|FROM|REFUND|CREDIT|INTEREST PAID/i.test(desc)) a = -a;
    }
    if (!isNaN(bal)) prevBal = bal;
    if (isNaN(a) || a === 0) return;
    res.push({ d: b.d, a: Math.round(a * 100) / 100, t: desc.slice(0, 140) || 'Transaction' });
  });
  // the transaction report lists newest first: keep oldest first for display
  res.sort((p, q) => p.d.localeCompare(q.d));
  if (!res.length) notes.push(allText.replace(/\s/g, '').length < 40 ? 'scanned' : 'nomatch');
  return { tx: res, period: period ? { from: isoOf(period.from.getFullYear(), period.from.getMonth(), period.from.getDate()), to: isoOf(period.to.getFullYear(), period.to.getMonth(), period.to.getDate()) } : null, notes };
}
