/* =====================================================================
   AccountBrief AI — Data importer
   ---------------------------------------------------------------------
   Reads ERP exports (Excel / CSV, UTF-8 or Windows-1255), finds the
   header row, guesses which column is which (Hebrew + English), lets the
   user correct the mapping, and converts the rows to the app's schema:
     sales      customer × product × month
     customers  one row per customer
     inventory  customer × product stock snapshot
   Saved data lives in the browser's IndexedDB only.
   ===================================================================== */
(function (global) {
  'use strict';

  // ------------------------------------------------------------ target fields
  const FIELDS = {
    sales: [
      { key: 'customer_id', label: 'קוד לקוח', required: true, syn: ['קוד לקוח', 'מס לקוח', 'מספר לקוח', 'מס׳ לקוח', 'מס\' לקוח', 'קוד חשבון', 'מס חשבון', 'מספר חשבון', 'חשבון', 'לקוח מס', 'customer id', 'customer code', 'customerid', 'cust id', 'custid', 'account id', 'account code', 'cardcode', 'kunnr', 'customer no', 'customer number'] },
      { key: 'customer_name', label: 'שם לקוח', syn: ['שם לקוח', 'שם החשבון', 'שם חשבון', 'לקוח', 'שם', 'customer name', 'customer', 'account name', 'cardname', 'client'] },
      { key: 'date', label: 'תאריך או חודש', required: true, syn: ['תאריך חשבונית', 'תאריך מסמך', 'תאריך אספקה', 'תאריך ערך', 'תאריך הזמנה', 'תאריך', 'ת. חשבונית', 'חודש', 'תקופה', 'invoice date', 'doc date', 'docdate', 'posting date', 'order date', 'date', 'month', 'period'] },
      { key: 'product', label: 'מוצר (שם או מק״ט)', required: true, syn: ['תיאור פריט', 'שם פריט', 'שם מוצר', 'תאור פריט', 'תיאור מוצר', 'פריט', 'מוצר', 'item name', 'itemname', 'product name', 'description', 'product', 'item', 'מק״ט', 'מקט', 'מק"ט', 'קוד פריט', 'קוד מוצר', 'sku', 'item code', 'itemcode'] },
      { key: 'category', label: 'קטגוריה', syn: ['קטגוריה', 'קבוצת פריט', 'קבוצת פריטים', 'קבוצת מוצר', 'משפחת מוצר', 'משפחה', 'מחלקה', 'קבוצה', 'category', 'item group', 'product group', 'family', 'itmsgrpnam'] },
      { key: 'brand', label: 'מותג / ספק', syn: ['מותג', 'ספק', 'יצרן', 'brand', 'manufacturer', 'vendor'] },
      { key: 'units', label: 'כמות', exclude: /מחיר|סכום|עלות|price|amount|cost|₪|ש"ח|ש״ח/i, syn: ['כמות', 'יחידות', 'כמות יח', 'כמות במלאי', 'qty', 'quantity', 'units'] },
      { key: 'revenue', label: 'סכום מכירה (סה״כ לשורה)', required: true, exclude: /מחיר|הנחה|אחוז|%|כמות|יחיד|ליח|qty|quantity|units|price|discount|rate|עמלה|commission|משקל|weight|עלות|cost|רווח|profit/i, syn: ['סכום לפני מע״מ', 'סכום לפני מעמ', 'סכום נטו', 'סה״כ', 'סהכ', 'סה"כ', 'סכום', 'מחזור', 'מכירות', 'הכנסה', 'הכנסות', 'מחיר כולל', 'net amount', 'line total', 'linetotal', 'amount', 'revenue', 'sales', 'total', 'net'] },
      { key: 'cost', label: 'עלות (סה״כ לשורה)', exclude: /יחיד|ליח|unit|מחיר עלות|אחוז|%/i, syn: ['עלות מכר', 'עלות כוללת', 'סה״כ עלות', 'סהכ עלות', 'עלות', 'cogs', 'total cost', 'cost'] },
      { key: 'unit_price', label: 'מחיר ליחידה', exclude: /עלות|cost|הנחה|discount/i, syn: ['מחיר ליחידה', 'מחיר יחידה', 'מחיר נטו ליחידה', 'מחיר נטו', 'מחיר מכירה', 'מחיר', 'unit price', 'net price', 'price'] },
      { key: 'unit_cost', label: 'עלות ליחידה', syn: ['עלות ליחידה', 'עלות יחידה', 'מחיר עלות', 'unit cost', 'cost price'] },
      { key: 'gross_profit', label: 'רווח גולמי (₪)', exclude: /אחוז|%|percent|pct/i, syn: ['רווח גולמי', 'רווח', 'gross profit', 'profit', 'margin amount'] },
      { key: 'chain', label: 'רשת / קבוצת לקוחות', syn: ['רשת', 'קבוצת לקוחות', 'קבוצת לקוח', 'שרשרת', 'chain', 'customer group', 'retailer', 'groupname'] },
      { key: 'branch', label: 'סניף (שם)', syn: ['שם סניף', 'תיאור סניף', 'סניף', 'שם אתר', 'כתובת אספקה', 'כתובת למשלוח', 'נקודת אספקה', 'אתר אספקה', 'מחסן לקוח', 'ship to name', 'store name', 'branch name', 'branch', 'store', 'site'] },
      { key: 'branch_id', label: 'קוד סניף', syn: ['קוד סניף', 'מס סניף', 'מספר סניף', 'מס׳ סניף', 'מס\' סניף', 'קוד אתר', 'קוד כתובת', 'ship to', 'ship-to', 'shipto', 'store id', 'store code', 'branch code', 'branch id', 'site id'] },
      { key: 'city', label: 'עיר / אזור', syn: ['עיר', 'ישוב', 'יישוב', 'אזור', 'city', 'region', 'area'] },
      { key: 'account_manager', label: 'סוכן / מנהל תיק', syn: ['מנהל תיק', 'מנהל לקוח', 'איש מכירות', 'סוכן', 'agent', 'sales rep', 'salesperson', 'account manager', 'slpname'] }
    ],
    customers: [
      { key: 'customer_id', label: 'קוד לקוח', required: true, syn: ['קוד לקוח', 'מס לקוח', 'מספר לקוח', 'מס׳ לקוח', 'קוד חשבון', 'מס חשבון', 'חשבון', 'customer id', 'customer code', 'customerid', 'cardcode', 'account id'] },
      { key: 'customer_name', label: 'שם לקוח', syn: ['שם לקוח', 'שם חשבון', 'לקוח', 'שם', 'customer name', 'customer', 'cardname', 'account name'] },
      { key: 'credit_limit', label: 'מסגרת אשראי', syn: ['מסגרת אשראי', 'תקרת אשראי', 'אובליגו', 'מסגרת', 'credit limit', 'creditline', 'credit'] },
      { key: 'open_balance', label: 'יתרה פתוחה', syn: ['יתרה פתוחה', 'יתרת חוב', 'יתרה', 'חוב', 'open balance', 'balance', 'outstanding'] },
      { key: 'payment_terms', label: 'תנאי תשלום', syn: ['תנאי תשלום', 'תנאי אשראי', 'שוטף', 'payment terms', 'terms'] },
      { key: 'chain', label: 'רשת', syn: ['רשת', 'קבוצת לקוחות', 'chain', 'customer group'] },
      { key: 'city', label: 'עיר', syn: ['עיר', 'ישוב', 'אזור', 'city', 'region'] },
      { key: 'account_manager', label: 'סוכן / מנהל תיק', syn: ['מנהל תיק', 'סוכן', 'איש מכירות', 'agent', 'sales rep', 'account manager'] }
    ],
    inventory: [
      { key: 'customer_id', label: 'קוד לקוח', required: true, syn: ['קוד לקוח', 'מס לקוח', 'מספר לקוח', 'קוד חשבון', 'חשבון', 'customer id', 'customer code', 'cardcode'] },
      { key: 'product', label: 'מוצר (כמו בקובץ המכירות)', required: true, syn: ['תיאור פריט', 'שם פריט', 'שם מוצר', 'פריט', 'מוצר', 'item name', 'product', 'item', 'מק״ט', 'מקט', 'קוד פריט', 'sku', 'item code'] },
      { key: 'branch', label: 'סניף (שם)', syn: ['שם סניף', 'סניף', 'כתובת אספקה', 'store name', 'branch', 'store'] },
      { key: 'branch_id', label: 'קוד סניף', syn: ['קוד סניף', 'מס סניף', 'מספר סניף', 'store id', 'branch code', 'ship to'] },
      { key: 'stock_units', label: 'כמות במלאי', required: true, syn: ['כמות במלאי', 'יתרת מלאי', 'מלאי', 'כמות', 'on hand', 'stock', 'qty on hand', 'quantity', 'qty'] },
      { key: 'date', label: 'תאריך ספירה', syn: ['תאריך ספירה', 'תאריך', 'date', 'snapshot'] }
    ]
  };
  const KIND_LABEL = { sales: 'קובץ מכירות', customers: 'קובץ לקוחות', inventory: 'קובץ מלאי' };
  const STRUCTURES = {
    auto: 'זיהוי אוטומטי',
    column: 'קוד הלקוח הוא הרשת, הסניף בעמודה נפרדת',
    customer: 'כל קוד לקוח הוא סניף, הרשת בעמודה נפרדת',
    split: 'שם הלקוח כולל רשת וסניף (למשל „רמי לוי - מודיעין")',
    none: 'אין רשתות וסניפים'
  };
  const SEP = /\s+[-–—|]\s+|\s*[-–—]\s+|\s+[-–—]\s*/;
  const splitName = (n) => { const parts = String(n || '').split(SEP); return parts.length >= 2 ? [parts[0].trim(), parts.slice(1).join(' - ').trim()] : [String(n || '').trim(), null]; };
  function resolveStructure(S) {
    const m = S.map;
    const want = S.structure || 'auto';
    if (want !== 'auto') return want;
    if (m.branch || m.branch_id) return 'column';
    if (m.chain) return 'customer';
    if (m.customer_name) {
      const names = [...new Set(S.rows.map((r) => r[m.customer_name]).filter((v) => v != null).map(String))].slice(0, 2000);
      const withSep = names.filter((n) => SEP.test(n));
      const prefixes = new Set(withSep.map((n) => splitName(n)[0]));
      if (names.length >= 2 && withSep.length >= names.length * 0.4 && prefixes.size <= withSep.length * 0.7) return 'split';
    }
    return 'none';
  }

  // ------------------------------------------------------------ reading files
  async function readWorkbook(file) {
    const buf = await file.arrayBuffer();
    if (/\.(csv|tsv|txt)$/i.test(file.name)) {
      let text, encoding = 'UTF-8';
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
      catch (e) { text = new TextDecoder('windows-1255').decode(buf); encoding = 'Windows-1255'; }
      text = text.replace(/^﻿/, '');
      // raw: keep every CSV cell as text, so 05/11/2026 stays day/month (the library would read it as US month/day)
      const wb = XLSX.read(text, { type: 'string', raw: true });
      return { wb, encoding };
    }
    return { wb: XLSX.read(buf, { type: 'array', cellDates: true }), encoding: null };
  }

  const isBlank = (v) => v == null || String(v).trim() === '';
  function readSheet(wb, sheetName) {
    const ws = wb.Sheets[sheetName || wb.SheetNames[0]];
    const grid = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true, blankrows: false });
    // header row = first of the top 25 rows that is mostly text and as wide as the data below it
    const width = Math.max(0, ...grid.slice(0, 60).map((r) => r.filter((v) => !isBlank(v)).length));
    let h = 0;
    for (let i = 0; i < Math.min(grid.length, 25); i++) {
      const cells = grid[i].filter((v) => !isBlank(v));
      const texts = cells.filter((v) => typeof v === 'string' && !/^[\d.,\-\s₪$%]+$/.test(v));
      if (cells.length >= Math.max(2, width * 0.6) && texts.length >= cells.length * 0.7) { h = i; break; }
    }
    const raw = grid[h] || [];
    const headers = [];
    raw.forEach((v, i) => {
      let name = isBlank(v) ? `עמודה ${i + 1}` : String(v).replace(/\s+/g, ' ').trim();
      while (headers.includes(name)) name += ` (${i + 1})`;
      headers[i] = name;
    });
    for (let i = raw.length; i < width; i++) headers[i] = `עמודה ${i + 1}`;
    const rows = grid.slice(h + 1).filter((r) => r.some((v) => !isBlank(v)))
      .filter((r) => !/^(סה״כ|סהכ|סה"כ|total)/i.test(String(r.find((v) => !isBlank(v)) || '')))
      .map((r) => { const o = {}; headers.forEach((k, i) => { o[k] = r[i] == null ? null : r[i]; }); return o; });
    return { headers, rows, headerRow: h + 1 };
  }

  // ------------------------------------------------------------ mapping
  const norm = (s) => String(s || '').toLowerCase().replace(/[״"'׳`.\-_:()/\\]/g, ' ').replace(/\s+/g, ' ').trim();
  function guessMapping(kind, headers, rows) {
    const fields = FIELDS[kind];
    const cand = [];
    headers.forEach((h) => {
      const n = norm(h);
      fields.forEach((f, fi) => {
        if (f.exclude && f.exclude.test(h)) return;
        if (f.key === 'revenue' && /מע.?מ|vat|tax/i.test(h) && !/לפני|ללא|נטו|before|excl|net/i.test(h)) return;
        f.syn.forEach((sy, si) => {
          const ns = norm(sy);
          let score = 0;
          if (n === ns) score = 100;
          else if (ns.length >= 3 && (n.startsWith(ns + ' ') || n.endsWith(' ' + ns))) score = 60;
          else if (ns.length >= 3 && n.includes(ns)) score = 40;
          if (score) cand.push({ h, key: f.key, score: score + ns.length - si * 0.1 - fi * 0.01 });
        });
      });
    });
    cand.sort((a, z) => z.score - a.score);
    const map = {}, used = new Set();
    cand.forEach((c) => { if (!map[c.key] && !used.has(c.h)) { map[c.key] = c.h; used.add(c.h); } });
    // product: prefer a name column over a code column when both exist
    if (kind !== 'customers' && map.product && /מק|sku|קוד|code/i.test(map.product)) {
      const nameCol = headers.find((h) => !used.has(h) && /תיאור|תאור|שם פריט|שם מוצר|item name|description/i.test(h));
      if (nameCol) map.product = nameCol;
    }
    // date column must actually contain dates
    if (map.date && rows && rows.length) {
      const ok = rows.slice(0, 200).filter((r) => toMonth(r[map.date])).length / Math.min(rows.length, 200);
      if (ok < 0.5) {
        const alt = headers.find((h) => h !== map.date && rows.slice(0, 200).filter((r) => toMonth(r[h])).length / Math.min(rows.length, 200) > 0.8);
        if (alt) map.date = alt;
      }
    }
    return map;
  }

  function missingRequired(kind, map) {
    return FIELDS[kind].filter((f) => f.required && !map[f.key])
      .filter((f) => !(kind === 'sales' && f.key === 'revenue' && map.unit_price && map.units));
  }

  // ------------------------------------------------------------ value parsing
  function toNum(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (isBlank(v)) return null;
    let s = String(v).replace(/[₪$€\s‎‏]/g, '').replace(/,/g, '');
    let neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    if (/-$/.test(s)) { neg = true; s = s.slice(0, -1); }
    s = s.replace(/%$/, '');
    if (!/^-?\d*\.?\d+(e-?\d+)?$/i.test(s)) return null;
    return neg ? -Math.abs(+s) : +s;
  }
  // returns 'YYYY-MM-DD' (day may be 01 when only a month is known)
  function toDate(v) {
    if (v instanceof Date && !isNaN(v)) return new Date(v.getTime() - v.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5).toISOString().slice(0, 10);
    if (isBlank(v)) return null;
    const s = String(v).trim();
    let m;
    if ((m = /^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?/.exec(s))) return ymd(+m[1], +m[2], +(m[3] || 1));
    if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(s))) {
      let d = +m[1], mo = +m[2];
      const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
      if (mo > 12 && d <= 12) [d, mo] = [mo, d];
      return ymd(y, mo, d);
    }
    if ((m = /^(\d{1,2})[-/.](\d{4})$/.exec(s))) return ymd(+m[2], +m[1], 1);
    return null;
  }
  function ymd(y, m, d) {
    if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  const toMonth = (v) => { const d = toDate(v); return d ? d.slice(0, 7) : null; };
  const txt = (v) => (isBlank(v) ? null : String(v).replace(/\s+/g, ' ').trim());

  // ------------------------------------------------------------ build tables
  function build(parts) {
    // parts: { sales: {rows, map, fileName}, customers?: {...}, inventory?: {...} }
    const S = parts.sales, warnings = [];
    const m = S.map;
    const get = (r, k) => (m[k] ? r[m[k]] : null);

    // customer ids: numbers when every id is an integer, otherwise strings
    const rawIds = S.rows.map((r) => txt(get(r, 'customer_id'))).filter(Boolean);
    const numericIds = rawIds.length && rawIds.every((x) => /^\d+$/.test(x));
    const cid = (v) => { const t = txt(v); if (!t) return null; return numericIds && /^\d+$/.test(t) ? +t : t; };

    let skipped = { id: 0, date: 0, rev: 0 };
    const structure = resolveStructure(S);
    const branchLast = new Map();
    const agg = new Map();
    const cust = new Map();
    const hasCost = !!(m.cost || m.gross_profit || (m.unit_cost && m.units));
    const lineRevenue = (r) => {
      const v = m.revenue ? toNum(get(r, 'revenue')) : null;
      if (v != null) return v;
      const pr = toNum(get(r, 'unit_price')), q = toNum(get(r, 'units'));
      return pr != null && q != null ? pr * q : null;
    };
    const totals = { revenue: 0, cost: 0, byYear: {} };
    const hasUnits = !!m.units;
    S.rows.forEach((r) => {
      const id = cid(get(r, 'customer_id'));
      if (id == null) { skipped.id++; return; }
      const date = toDate(get(r, 'date'));
      if (!date) { skipped.date++; return; }
      const rev = lineRevenue(r);
      if (rev == null) { skipped.rev++; return; }
      const product = txt(get(r, 'product')) || 'ללא שם מוצר';
      const month = date.slice(0, 7);
      const c = cust.get(id) || { customer_id: id, customer_name: null, chain: null, branch: null, city: null, account_manager: null, last_order_date: null };
      const name = txt(get(r, 'customer_name'));
      c.customer_name = c.customer_name || name;
      // chain → branch hierarchy for this row
      const bName = txt(get(r, 'branch')), bCode = txt(get(r, 'branch_id'));
      let rowChain = txt(get(r, 'chain')), rowBranch = null;
      if (structure === 'column') { rowBranch = bName || bCode || null; rowChain = rowChain || name; }
      else if (structure === 'split') { const [ch, br] = splitName(name); rowChain = rowChain || ch; rowBranch = br || name; }
      else rowBranch = bName || name;
      c.chain = c.chain || rowChain;
      c.branch = c.branch || rowBranch;
      c.city = c.city || txt(get(r, 'city'));
      c.account_manager = c.account_manager || txt(get(r, 'account_manager'));
      if (rev > 0 && (!c.last_order_date || date > c.last_order_date)) c.last_order_date = date;
      cust.set(id, c);
      const bKey = id + '\u0000' + (rowBranch || '');
      if (rev > 0 && (!branchLast.has(bKey) || date > branchLast.get(bKey))) branchLast.set(bKey, date);
      const key = id + '\u0000' + (structure === 'column' ? rowBranch || '' : '') + '\u0000' + product + '\u0000' + month;
      const a = agg.get(key) || { customer_id: id, product, month, branch: structure === 'column' ? rowBranch : null, branch_code: structure === 'column' && bName && bCode ? bCode : null, chain: structure === 'column' ? rowChain : null, category: txt(get(r, 'category')), brand: txt(get(r, 'brand')), units: 0, revenue: 0, cogs: 0 };
      const units = hasUnits ? (toNum(get(r, 'units')) || 0) : (rev > 0 ? 1 : rev < 0 ? -1 : 0);
      a.units += units;
      a.revenue += rev;
      let lineCost = 0;
      if (m.cost) lineCost = toNum(get(r, 'cost')) || 0;
      else if (m.unit_cost && m.units) lineCost = (toNum(get(r, 'unit_cost')) || 0) * (toNum(get(r, 'units')) || 0);
      else if (m.gross_profit) lineCost = rev - (toNum(get(r, 'gross_profit')) || 0);
      a.cogs += lineCost;
      agg.set(key, a);
      const yr = date.slice(0, 4);
      const ty = totals.byYear[yr] || (totals.byYear[yr] = { revenue: 0, cost: 0, rows: 0 });
      ty.revenue += rev; ty.cost += lineCost; ty.rows++;
      totals.revenue += rev; totals.cost += lineCost;
    });
    if (skipped.id) warnings.push(`${skipped.id.toLocaleString('en-US')} שורות בלי קוד לקוח דולגו.`);
    if (skipped.date) warnings.push(`${skipped.date.toLocaleString('en-US')} שורות עם תאריך שלא זוהה דולגו.`);
    if (skipped.rev) warnings.push(`${skipped.rev.toLocaleString('en-US')} שורות בלי סכום מכירה דולגו.`);
    if (!hasCost) warnings.push('לא נמצאה עמודת עלות או רווח, ולכן אחוז הרווח הגולמי לא יוצג.');
    totals.margin = hasCost && totals.revenue ? (totals.revenue - totals.cost) / totals.revenue * 100 : null;
    totals.suspicious = hasCost && totals.margin != null && (totals.margin < -10 || totals.margin > 85);
    if (totals.suspicious) warnings.unshift(`אחוז הרווח הגולמי שיצא מהקובץ הוא ${totals.margin.toFixed(1)}%, וזה לא הגיוני. כנראה עמודת הסכום או עמודת העלות לא מותאמת נכון. בדקו שהסכום הוא סה״כ השורה ולא מחיר ליחידה, כמות או הנחה.`);
    if (!hasUnits) warnings.push('לא נמצאה עמודת כמות. הכמות תחושב כמספר שורות המכירה.');

    // customers file (optional) enriches the account master
    if (parts.customers) {
      const cm = parts.customers.map;
      parts.customers.rows.forEach((r) => {
        const id = cid(cm.customer_id ? r[cm.customer_id] : null);
        if (id == null) return;
        const c = cust.get(id) || { customer_id: id, last_order_date: null };
        const g = (k) => (cm[k] ? r[cm[k]] : null);
        c.customer_name = txt(g('customer_name')) || c.customer_name;
        c.chain = txt(g('chain')) || c.chain;
        c.city = txt(g('city')) || c.city;
        c.account_manager = txt(g('account_manager')) || c.account_manager;
        c.credit_limit = toNum(g('credit_limit'));
        c.open_balance = toNum(g('open_balance'));
        c.payment_terms = txt(g('payment_terms'));
        cust.set(id, c);
      });
    }
    if (structure === 'column') cust.forEach((c) => { c.chain = c.chain || c.customer_name || `לקוח ${c.customer_id}`; });
    const hasChain = [...cust.values()].some((c) => c.chain);
    const customers = [...cust.values()].map((c) => ({
      customer_id: c.customer_id,
      customer_name: c.customer_name || `לקוח ${c.customer_id}`,
      chain: c.chain || 'ללא רשת', branch: c.branch || null, city: c.city || null,
      account_manager: c.account_manager || null,
      credit_limit: c.credit_limit == null ? null : c.credit_limit,
      open_balance: c.open_balance == null ? null : c.open_balance,
      payment_terms: c.payment_terms || null,
      last_order_date: c.last_order_date || null
    })).sort((a, z) => (a.customer_id > z.customer_id ? 1 : -1));
    const byId = new Map(customers.map((c) => [c.customer_id, c]));

    // a partly-finished current month distorts trends and year-over-year comparisons, so leave it out
    const nowYm = new Date().toISOString().slice(0, 7);
    const maxYm = [...agg.values()].reduce((m, a) => (a.month > m ? a.month : m), '');
    let partial = null;
    if (maxYm === nowYm && new Date().getDate() < 28) {
      partial = maxYm;
      [...agg.keys()].forEach((k) => { if (agg.get(k).month === maxYm) agg.delete(k); });
      warnings.push(`החודש הנוכחי (${maxYm}) עדיין לא הסתיים, ולכן הוא לא נכלל בהשוואות ובמגמות. תאריך ההזמנה האחרונה כן מתחשב בו.`);
    }
    const sales = [...agg.values()].map((a) => {
      const c = byId.get(a.customer_id);
      const y = +a.month.slice(0, 4), mo = +a.month.slice(5);
      const revenue = Math.round(a.revenue * 100) / 100;
      const cogs = hasCost ? Math.round(a.cogs * 100) / 100 : null;
      return {
        sale_month: a.month, sale_quarter: `${y}-Q${Math.ceil(mo / 3)}`, sale_year: y,
        customer_id: a.customer_id, customer_name: c.customer_name, account_manager: c.account_manager,
        credit_limit: c.credit_limit, last_order_date: c.last_order_date,
        chain: a.chain || c.chain, branch: a.branch || (structure === 'column' ? 'ללא סניף' : c.branch || c.customer_name), branch_code: a.branch_code,
        branch_last_order: branchLast.get(a.customer_id + '\u0000' + (a.branch || (structure === 'column' ? '' : c.branch || ''))) || c.last_order_date, city: c.city,
        category: a.category || 'כללי', product: a.product, brand: a.brand,
        segment: /בריא|אורגני|טבעי|health|organic/i.test((a.category || '') + ' ' + a.product) ? 'בריאות' : 'רגיל',
        units: Math.round(a.units * 100) / 100, revenue, cogs,
        gross_profit: hasCost ? Math.round((revenue - cogs) * 100) / 100 : null
      };
    });
    const months = [...new Set(sales.map((r) => r.sale_month))].sort();
    if (!sales.length) throw new Error('לא נמצאו שורות מכירה תקינות. בדקו שעמודות קוד הלקוח, התאריך והסכום ממופות נכון.');

    // inventory (optional): days of cover from the last 3 months of sales
    let inventory = [];
    let snapshot = new Date().toISOString().slice(0, 10);
    if (parts.inventory) {
      const im = parts.inventory.map;
      const last = months[months.length - 1];
      const from = (() => { let [y, mo] = last.split('-').map(Number); mo -= 2; while (mo < 1) { mo += 12; y--; } return `${y}-${String(mo).padStart(2, '0')}`; })();
      const rate = new Map(), rateB = new Map();
      const addRate = (map, k, r) => { const o = map.get(k) || { units: 0, rev: 0, cogs: 0 }; o.units += r.units; o.rev += r.revenue; o.cogs += r.cogs || 0; map.set(k, o); };
      sales.filter((r) => r.sale_month >= from).forEach((r) => {
        addRate(rate, r.customer_id + '\u0000' + r.product, r);
        addRate(rateB, r.customer_id + '\u0000' + r.branch + '\u0000' + r.product, r);
      });
      const invHasBranch = !!(im.branch || im.branch_id);
      const invDates = [];
      const catOf = new Map();
      sales.forEach((s) => { const k = s.customer_id + '\u0000' + s.product; if (!catOf.has(k)) catOf.set(k, s); });
      parts.inventory.rows.forEach((r) => {
        const id = cid(im.customer_id ? r[im.customer_id] : null);
        const product = txt(im.product ? r[im.product] : null);
        const stock = toNum(im.stock_units ? r[im.stock_units] : null);
        if (id == null || !product || stock == null) return;
        const d = im.date ? toDate(r[im.date]) : null;
        if (d) invDates.push(d);
        const c = byId.get(id) || { customer_name: `לקוח ${id}`, chain: 'ללא רשת' };
        const invBranch = invHasBranch ? (txt(im.branch ? r[im.branch] : null) || txt(im.branch_id ? r[im.branch_id] : null)) : null;
        const rt = (invBranch && rateB.get(id + '\u0000' + invBranch + '\u0000' + product)) || rate.get(id + '\u0000' + product) || { units: 0, rev: 0, cogs: 0 };
        const avg = rt.units / 92;
        const unitValue = rt.units ? (hasCost ? rt.cogs : rt.rev) / rt.units : 0;
        const cover = avg > 0 ? Math.round((stock / avg) * 10) / 10 : null;
        const catRow = catOf.get(id + '\u0000' + product);
        inventory.push({
          snapshot_date: d || snapshot, customer_id: id, customer_name: c.customer_name, account_manager: c.account_manager,
          credit_limit: c.credit_limit, last_order_date: c.last_order_date, chain: c.chain, branch: invBranch || (structure === 'column' ? 'ללא סניף' : c.branch || c.customer_name), city: c.city,
          category: catRow ? catRow.category : 'כללי', product, brand: catRow ? catRow.brand : null, segment: catRow ? catRow.segment : 'רגיל',
          stock_units: stock, avg_daily_units: Math.round(avg * 10) / 10, days_of_cover: cover == null ? 999 : cover,
          stock_value: Math.round(stock * unitValue),
          stock_status: cover == null ? 'עודף' : cover < 7 ? 'חוסר צפוי' : cover > 60 ? 'עודף' : 'תקין'
        });
      });
      if (invDates.length) snapshot = invDates.sort()[invDates.length - 1];
      const unmatched = inventory.filter((r) => r.avg_daily_units === 0).length;
      if (unmatched > inventory.length * 0.5) warnings.push(`ל-${unmatched} מתוך ${inventory.length} שורות המלאי לא נמצאו מכירות באותו שם מוצר. בדקו ששמות המוצרים זהים בשני הקבצים.`);
    }

    return {
      sales, customers, inventory, warnings,
      info: {
        structure, chainCount: new Set(sales.map((r) => r.chain)).size, branchCount: new Set(sales.map((r) => r.customer_id + '\u0000' + r.branch)).size,
        hasCost, hasUnits, hasChain: hasChain || structure !== 'none', hasInventory: inventory.length > 0, hasCredit: customers.some((c) => c.credit_limit != null),
        snapshot, partialMonth: partial, months: [months[0], months[months.length - 1]],
        files: Object.fromEntries(Object.entries(parts).filter(([, v]) => v).map(([k, v]) => [k, v.fileName])),
        sourceRows: S.rows.length, importedAt: new Date().toISOString(), totals, map: S.map
      }
    };
  }

  // When cost ≫ revenue (or the reverse), find the numeric column whose total best fits a ~28% margin
  function suggestRevenue(part) {
    const m = part.map;
    if (!m.cost && !m.unit_cost) return null;
    const rows = part.rows.slice(0, 5000);
    const sum = (h) => rows.reduce((a, r) => a + (toNum(r[h]) || 0), 0);
    const costSum = m.cost ? sum(m.cost) : rows.reduce((a, r) => a + (toNum(r[m.unit_cost]) || 0) * (toNum(r[m.units]) || 0), 0);
    if (!costSum) return null;
    const used = new Set(Object.entries(m).filter(([k]) => k !== 'revenue').map(([, v]) => v));
    const cands = part.headers.filter((h) => !used.has(h) && h !== m.revenue && rows.filter((r) => toNum(r[h]) != null).length > rows.length * 0.8)
      .map((h) => { const t = sum(h); return { h, margin: t ? (t - costSum) / t * 100 : -Infinity }; })
      .filter((c) => c.margin > 3 && c.margin < 70)
      .sort((a, z) => Math.abs(a.margin - 28) - Math.abs(z.margin - 28));
    return cands[0] || null;
  }

  // ------------------------------------------------------------ IndexedDB
  const DB = 'accountbrief', STORE = 'data';
  function idb() {
    return new Promise((res, rej) => {
      if (!global.indexedDB) return rej(new Error('IndexedDB לא זמין בדפדפן הזה'));
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
  }
  async function save(key, value) {
    const db = await idb();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => res(true);
      tx.onerror = () => rej(tx.error);
    });
  }
  async function load(key) {
    try {
      const db = await idb();
      return await new Promise((res, rej) => {
        const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
        req.onsuccess = () => res(req.result || null);
        req.onerror = () => rej(req.error);
      });
    } catch (e) { return null; }
  }
  async function clear(key) {
    const db = await idb();
    return new Promise((res) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    });
  }

  global.TQImport = { FIELDS, KIND_LABEL, STRUCTURES, resolveStructure, missingRequired, suggestRevenue, readWorkbook, readSheet, guessMapping, build, toDate, toNum, save, load, clear };
})(typeof window !== 'undefined' ? window : globalThis);
