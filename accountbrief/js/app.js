/* =====================================================================
   AccountBrief AI — Application shell (calendar ⇄ chat ⇄ live canvas ⇄ board)
   ===================================================================== */
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const esc = TQEngine.esc;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const ICON = {
    bar: '<svg class="ic" viewBox="0 0 24 24"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>',
    line: '<svg class="ic" viewBox="0 0 24 24"><path d="M3 17l5-5 4 3 8-9"/></svg>',
    doughnut: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4v8l6 5"/></svg>',
    table: '<svg class="ic" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M9 10v9"/></svg>',
    kpi: '<svg class="ic" viewBox="0 0 24 24"><rect x="3" y="5" width="8" height="14" rx="2"/><rect x="13" y="5" width="8" height="6" rx="2"/><rect x="13" y="13" width="8" height="6" rx="2"/></svg>',
    pin: '<svg class="ic" viewBox="0 0 24 24"><path d="M9 4h6l-1 5 3 3v2H7v-2l3-3-1-5zM12 14v6"/></svg>',
    chev: '<svg class="ic chev" viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>',
    arrow: '<svg class="ic" viewBox="0 0 24 24"><path d="M19 12H5m0 0 5-5m-5 5 5 5"/></svg>',
    spark: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
    x: '<svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    open: '<svg class="ic" viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-8 8M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg>',
    edit: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
    play: '<svg class="ic" viewBox="0 0 24 24"><path d="M7 5v14l11-7z"/></svg>',
    copy: '<svg class="ic" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    dl: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 4v12m0 0-4-4m4 4 4-4M4 18v2h16v-2"/></svg>',
    db: '<svg class="ic" viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/></svg>'
  };
  const VIZ_NAME = { bar: 'גרף עמודות', line: 'גרף קו', doughnut: 'גרף טבעת', table: 'טבלה', kpi: 'כרטיסי מדדים', help: 'עזרה' };

  const STARTERS = [
    ['תדרוך', 'פתח תדרוך ללקוח 1004'],
    ['מבצע', 'הכן הצעת מבצע ללקוח 1012'],
    ['לקוחות', 'איזה לקוח הציג את הצמיחה הגבוהה ביותר ברבעון האחרון?'],
    ['מלאי', 'אילו מוצרים בסיכון חוסר במלאי?'],
    ['EN', 'Revenue by account manager in 2026']
  ];
  const BRANCH_ASKS = ['מה ההכנסות לפי סניף?', 'אילו סניפים ירדו הכי הרבה מול אשתקד?', 'אילו סניפים צמחו הכי הרבה ברבעון האחרון?', 'הכן לי הצעת מבצע'];
  const LOCKED_ASKS = ['מה הרווחיות שלו בקטגוריית הבריאות?', 'הכן לי הצעת מבצע', 'אילו קטגוריות צמחו הכי הרבה ברבעון האחרון?', 'מה מגמת ההכנסות החודשית?'];

  const S = { answers: [], current: -1, board: [], history: [], hIdx: -1, busy: false, view: 'canvas', mode: 'builtin', fileName: null, lock: null };
  const CAL = { meetings: [], source: 'פגישות דמו', active: null };
  let E;

  // ------------------------------------------------------------ storage
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };

  // ------------------------------------------------------------ boot
  async function boot() {
    if (!window.alasql || !window.Chart) {
      $('#stage').innerHTML = '<div class="artifact"><h2 class="insight-headline">לא ניתן לטעון את ספריות העיבוד</h2><p>בדקו את החיבור לרשת ורעננו את הדף.</p></div>';
      return;
    }
    if (window.TQ_EMBED) document.documentElement.classList.add('embed');
    const saved = window.TQImport ? await TQImport.load('dataset') : null;
    if (saved && saved.sales && saved.sales.length) {
      try { loadUserData(saved); } catch (e) { console.error(e); loadBuiltin(); }
    } else loadBuiltin();
    S.board = store.get('ab.board.v1', []);
    $('#boardTitle').textContent = store.get('ab.boardTitle', 'לוח סיכום אנליטי');
    updateBoardCount(false);
    renderStarters();
    bindUI();
    bindCalendar();
    bindImport();
    const savedCal = store.get('ab.meetings', null);
    if (savedCal && savedCal.list && savedCal.list.length) setMeetings(savedCal.list, savedCal.source, true);
    else setMeetings(demoMeetings(), 'פגישות דמו');
    setInterval(renderMeetings, 60000);
    // opening artifact: the brief for the next meeting on today's calendar
    const now = Date.now();
    const next = CAL.meetings.find((m) => (m.customer || m.chain) && m.end > now) || CAL.meetings.find((m) => m.customer || m.chain);
    if (next) openBrief(next.customer ? { kind: 'customer', id: next.customer.customer_id } : { kind: 'chain', chain: next.chain }, next, { opening: true });
    else if (S.dataset === 'user') { const top = topCustomers(1)[0]; if (top) openBrief(top.customer_id, null, { opening: true }); }
    $('#question').focus();
  }

  function loadBuiltin() {
    const t0 = performance.now();
    const { sales, inventory, customers } = TQData.build();
    ['sales', 'inventory', 'customers'].forEach((t) => { if (alasql.tables[t]) alasql(`DROP TABLE ${t}`); alasql(`CREATE TABLE ${t}`); });
    alasql.tables.sales.data = sales;
    alasql.tables.inventory.data = inventory;
    alasql.tables.customers.data = customers;
    E = E || TQEngine.create(alasql);
    E.setGeneric(null);
    E.setInfo({ isUser: false });
    const meta = E.loadMeta();
    S.mode = 'builtin'; S.fileName = null; S.dataset = 'demo';
    setSource(`FMCG מובנה · ${customers.length} לקוחות · ${meta.rows.toLocaleString('en-US')} שורות מכירה`, false);
    fillCustList(customers);
    if (CAL.meetings.length) { CAL.meetings.forEach(enrichMeeting); renderMeetings(); }
    console.info(`[AccountBrief] in-memory DB ready in ${(performance.now() - t0).toFixed(0)}ms`);
  }

  function fillCustList(customers) {
    $('#custList').innerHTML = E.chains().map((ch) => `<option value="רשת · ${esc(ch)}"></option>`).join('')
      + customers.map((c) => `<option value="${esc(c.customer_id)} · ${esc(c.customer_name)}"></option>`).join('');
  }

  function setSource(label, custom) {
    $('#sourceLabel').textContent = label;
    $('#sourcePill').classList.toggle('custom', !!custom);
  }

  function renderStarters(list) {
    $('#starterChips').innerHTML = (list || STARTERS).map(([tag, q]) =>
      `<button type="button" class="suggestion" data-q="${esc(q)}"><span class="tag">${esc(tag)}</span><span>${esc(q)}</span></button>`).join('');
  }

  // ------------------------------------------------------------ UI bindings
  function bindUI() {
    const ta = $('#question');
    $('#composer').addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
      if (e.key === 'ArrowUp' && !ta.value && S.history.length) { e.preventDefault(); S.hIdx = S.history.length - 1; ta.value = S.history[S.hIdx]; autoGrow(); }
    });
    ta.addEventListener('input', autoGrow);

    document.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-q]');
      if (chip && !S.busy) { ask(chip.dataset.q); return; }
      const card = e.target.closest('.ai-card[data-idx]');
      if (card) { showAnswer(+card.dataset.idx); }
    });

    $('#clearChat').addEventListener('click', () => {
      $$('.msg', $('#stream')).forEach((m) => m.remove());
      $('#welcome').hidden = false;
      E.ctx.last = null;
      setLock(null);
      toast('שיחה חדשה התחילה');
    });

    $('#tabCanvas').addEventListener('click', () => setView('canvas'));
    $('#tabBoard').addEventListener('click', () => setView('board'));
    $('#histPrev').addEventListener('click', () => showAnswer(S.current - 1));
    $('#histNext').addEventListener('click', () => showAnswer(S.current + 1));

    $('#exportBoard').addEventListener('click', exportBoard);
    $('#clearBoard').addEventListener('click', () => {
      const btn = $('#clearBoard');
      if (!S.board.length) return;
      if (!btn.dataset.armed) { // two-step confirm inside the page
        btn.dataset.armed = '1';
        btn.lastChild.textContent = ' לחצו שוב לאישור';
        setTimeout(() => { delete btn.dataset.armed; btn.lastChild.textContent = ' נקה לוח'; }, 3000);
        return;
      }
      delete btn.dataset.armed; btn.lastChild.textContent = ' נקה לוח';
      S.board = []; saveBoard(); renderBoard(); syncPinButtons();
    });
    $('#boardTitle').addEventListener('input', () => store.set('ab.boardTitle', $('#boardTitle').textContent.trim()));

    // schema drawer
    $('#sourcePill').addEventListener('click', openSchema);
    $('#closeDrawer').addEventListener('click', closeSchema);
    $('#schemaDrawer').addEventListener('click', (e) => { if (e.target.id === 'schemaDrawer') closeSchema(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSchema(); });

    // upload + drag & drop
    window.addEventListener('dragover', (e) => { e.preventDefault(); });
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      const f = e.dataTransfer.files[0];
      if (!f) return;
      if (/\.ics$/i.test(f.name)) { const inp = $('#icsInput'); const dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files; inp.dispatchEvent(new Event('change')); return; }
      openDataModal(f);
    });

    window.addEventListener('afterprint', () => { document.documentElement.classList.remove('print-brief'); $$('.print-img').forEach((img) => img.remove()); $$('.chart-wrap canvas').forEach((c) => { c.style.display = ''; }); });
  }

  function autoGrow() { const ta = $('#question'); ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; }

  function setView(v) {
    S.view = v;
    $('#tabCanvas').classList.toggle('active', v === 'canvas');
    $('#tabBoard').classList.toggle('active', v === 'board');
    $('#canvasView').hidden = v !== 'canvas';
    $('#boardView').hidden = v !== 'board';
    if (v === 'board') renderBoard();
    else if (S.answers[S.current]) renderArtifact(S.answers[S.current], false);
  }

  // ------------------------------------------------------------ ask flow
  function submit() {
    const ta = $('#question');
    const q = ta.value.trim();
    if (!q || S.busy) return;
    ta.value = ''; autoGrow();
    ask(q);
  }

  const BRIEF_RE = /(תדרוך|דשבורד|brief|dashboard|360)/i;
  async function ask(q) {
    // "פתח תדרוך ללקוח 1004" or just "1004" opens the account brief instead of a chart answer
    const tgt = findTarget(q);
    const bare = q.replace(/[#?!.,״"׳']/g, '').replace(/(פתח|הכן|הצג|תן|לי|את|ה?תדרוך|דשבורד|brief|open|show|360°?|ל?לקוח|ל?רשת|customer|account|chain|של|for|ל-?)/gi, '').replace(/\s+/g, ' ').trim();
    if (tgt) {
      const nm = tgt.kind === 'chain' ? tgt.chain : E.ctx.meta.custById[tgt.id].customer_name;
      if (BRIEF_RE.test(q) || /^\S{1,12}$/.test(bare) && E.ctx.meta.custById[bare] || bare === nm || bare === String(tgt.id)) {
        $('#welcome').hidden = true;
        openBrief(tgt, null);
        return;
      }
    }
    S.busy = true;
    $('#sendBtn').disabled = true;
    S.history.push(q); S.hIdx = -1;
    $('#welcome').hidden = true;
    if (S.view !== 'canvas') setView('canvas');
    $$('.followups', $('#stream')).forEach((f) => f.remove());

    const stream = $('#stream');
    stream.insertAdjacentHTML('beforeend', `<div class="msg msg-user"><div class="bubble" dir="auto">${esc(q)}</div></div>`);
    const think = document.createElement('div');
    think.className = 'msg msg-ai';
    think.innerHTML = `<div class="avatar">AB</div><div class="ai-body"><div class="thinking"><span class="dots"><i></i><i></i><i></i></span><span class="t">מפענח את השאלה…</span></div></div>`;
    stream.appendChild(think);
    scrollStream();

    const steps = ['מפענח כוונה, מדדים וחיתוכים', 'בונה שאילתת SQL', `מריץ על ${S.mode === 'builtin' ? E.ctx.meta.rows.toLocaleString('en-US') : 'הקובץ שהועלה'} שורות בזיכרון`, 'מנסח תובנה ובוחר ויזואליזציה'];
    showSkeleton(steps);
    let ans, err;
    for (let i = 0; i < steps.length; i++) {
      markStep(i); $('.thinking .t', think).textContent = steps[i] + '…';
      if (i === 2) { try { ans = E.ask(q, { lock: S.mode === 'builtin' ? S.lock : null }); } catch (e) { err = e; console.error(e); } }
      await sleep(i === 2 ? 220 : 150);
    }

    if (err || !ans) {
      think.querySelector('.ai-body').innerHTML = `<div class="ai-card"><div class="ai-headline ai-error">משהו השתבש בעיבוד השאלה.</div><div class="ai-meta">${esc(err ? err.message : '')}</div></div>`;
      if (S.answers[S.current]) renderArtifact(S.answers[S.current], false);
      done(); return;
    }

    S.answers.push(ans);
    const idx = S.answers.length - 1;
    S.current = idx;
    think.querySelector('.ai-body').innerHTML = aiCardHTML(ans, idx) + followupsHTML(ans);
    markActiveCard();
    renderArtifact(ans, true);
    updateHistoryNav();
    scrollStream();
    if (window.matchMedia('(max-width: 860px)').matches) setTimeout(() => $('.canvas-area').scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
    done();

    function done() { S.busy = false; $('#sendBtn').disabled = false; $('#question').focus(); }
  }

  function aiCardHTML(a, idx) {
    const vt = a.vizType || a.viz.type;
    const meta = a.sql
      ? `<span>${esc(VIZ_NAME[vt] || vt)}</span><span class="sep"></span><span>${a.rows.length.toLocaleString('en-US')} שורות</span><span class="sep"></span><bdi>${a.ms != null ? a.ms.toFixed(0) + 'ms' : ''}</bdi>${a.parse && a.parse.merged ? '<span class="sep"></span><span>המשך לשאלה הקודמת</span>' : ''}`
      : '<span>לא זוהה מדד או חיתוך</span>';
    const lock = a.parse && S.lock ? `<span class="lock-tag"><bdi>${esc(lockLabel(S.lock).tag)}</bdi></span>` : '';
    return `<div class="ai-card" data-idx="${idx}"><div class="ai-headline">${a.insight.headline}</div><div class="ai-meta">${lock}${meta}<span class="open-link">בקנבס ${ICON.arrow}</span></div></div>`;
  }

  function followupsHTML(a) {
    if (!a.followups || !a.followups.length) return '';
    return `<div class="followups"><div class="followups-label">${ICON.spark} שאלות המשך להעמקה</div>${a.followups.map((f) => `<button type="button" class="chip-q" data-q="${esc(f)}">${ICON.arrow}<span>${esc(f)}</span></button>`).join('')}</div>`;
  }

  function scrollStream() { const s = $('#stream'); requestAnimationFrame(() => { s.scrollTop = s.scrollHeight; }); }
  function markActiveCard() { $$('.ai-card').forEach((c) => c.classList.toggle('active', +c.dataset.idx === S.current)); }

  function showAnswer(i) {
    if (i < 0 || i >= S.answers.length) return;
    S.current = i;
    if (S.view !== 'canvas') setView('canvas'); else renderArtifact(S.answers[i], true);
    markActiveCard();
    updateHistoryNav();
  }

  function updateHistoryNav() {
    const n = S.answers.length;
    $('#historyNav').hidden = n < 2;
    $('#histPos').textContent = `${S.current + 1} / ${n}`;
    $('#histPrev').disabled = S.current <= 0;
    $('#histNext').disabled = S.current >= n - 1;
  }

  // ------------------------------------------------------------ skeleton
  function showSkeleton(steps) {
    const stage = $('#stage');
    stage.innerHTML = `<div class="skeleton artifact enter">
      <div class="sk" style="width:160px;height:20px"></div>
      <div class="sk" style="width:72%;height:30px;margin-top:22px"></div>
      <div class="sk" style="width:54%;height:14px;margin-top:14px"></div>
      <div class="sk" style="width:100%;height:220px;margin-top:22px;border-radius:14px"></div>
      <ul class="steps">${steps.map((s) => `<li><span class="s"></span>${esc(s)}</li>`).join('')}</ul></div>`;
  }
  function markStep(i) { $$('.steps li').forEach((li, j) => { li.className = j < i ? 'done' : j === i ? 'now' : ''; }); }

  // ------------------------------------------------------------ artifact
  function renderArtifact(a, animate) {
    const stage = $('#stage');
    stage.scrollTop = 0;
    if (a.kind === 'brief') return renderBrief(a, animate);
    if (a.viz.type === 'help') return renderHelp(a, animate);
    const vt = a.vizType || a.viz.type;
    const types = TQCharts.available(a.viz, a.rows);
    const pinned = isPinned(a);
    const art = document.createElement('article');
    art.className = 'artifact' + (animate ? ' enter' : '');
    art.innerHTML = `
      <div class="art-top">
        <div class="art-chips">${a.chips.map((c, i) => `<span class="chip ${i === 0 ? 'intent' : ''}">${esc(c)}</span>`).join('')}${a.edited ? '<span class="edited-badge">SQL נערך ידנית</span>' : ''}</div>
        <div class="art-actions">
          ${types.length > 1 ? `<div class="seg" role="group" aria-label="סוג תצוגה">${types.map((t) => `<button type="button" data-viz="${t}" class="${t === vt ? 'active' : ''}" title="${VIZ_NAME[t]}">${ICON[t]}</button>`).join('')}</div>` : ''}
          <button type="button" class="pin-btn ${pinned ? 'pinned' : ''}" data-pin>${ICON.pin}<span>${pinned ? 'הוצמד ללוח' : 'הצמד ללוח הבקרה'}</span></button>
        </div>
      </div>
      <div class="art-question"><span class="q-mark">״</span><span dir="auto">${esc(a.question)}</span></div>
      <div class="layer-label"><span class="n">1</span>תובנה עסקית</div>
      <section class="insight">
        <h2 class="insight-headline">${a.insight.headline}</h2>
        <ul class="insight-bullets">${a.insight.bullets.map((x) => `<li>${x}</li>`).join('')}</ul>
      </section>
      <div class="layer-label"><span class="n">2</span><span class="viz-label">ויזואליזציה · ${esc(VIZ_NAME[vt] || vt)}${!a.vizType ? ' · נבחרה אוטומטית' : ''}</span></div>
      <section class="viz"></section>
      <div class="layer-label"><span class="n">3</span>שקיפות אנליטית</div>
      <details class="drawer-x sql-drawer">
        <summary><span class="sql-badge">SQL</span><span>השאילתה שרצה מאחורי הקלעים</span><span class="meta">AlaSQL · ${a.rows.length} rows · ${a.ms != null ? a.ms.toFixed(1) : '—'} ms</span>${ICON.chev}</summary>
        <div class="sql-body">
          <pre class="sql-code">${highlightSQL(a.sql)}</pre>
          <div class="sql-toolbar">
            <button type="button" class="btn btn-dark" data-sql="edit">${ICON.edit} עריכה</button>
            <button type="button" class="btn btn-run" data-sql="run">${ICON.play} הרצה מחדש</button>
            <button type="button" class="btn btn-dark" data-sql="copy">${ICON.copy} העתקה</button>
            <span class="note">טבלאות: ${S.mode === 'builtin' ? 'sales, inventory' : 'uploaded'}</span>
          </div>
        </div>
      </details>
      <details class="drawer-x data-drawer">
        <summary>${ICON.table}<span>טבלת נתונים מלאה</span><span class="meta">${a.rows.length} rows</span>${ICON.chev}</summary>
        <div class="data-body"></div>
      </details>`;

    const old = stage.firstElementChild;
    const mount = () => {
      stage.innerHTML = '';
      stage.appendChild(art);
      renderViz(a, art);
      wireArtifact(a, art);
    };
    if (animate && old && !old.classList.contains('skeleton')) { old.classList.add('leave'); setTimeout(mount, 180); } else mount();
  }

  function renderViz(a, art) {
    const vt = a.vizType || a.viz.type;
    TQCharts.render($('.viz', art), a.viz, a.rows, { type: vt, labels: a.labels });
    $('.viz-label', art).textContent = `ויזואליזציה · ${VIZ_NAME[vt] || vt}${!a.vizType ? ' · נבחרה אוטומטית' : ''}`;
  }

  function wireArtifact(a, art) {
    $$('[data-viz]', art).forEach((btn) => btn.addEventListener('click', () => {
      a.vizType = btn.dataset.viz === a.viz.type ? null : btn.dataset.viz;
      $$('[data-viz]', art).forEach((b) => b.classList.toggle('active', b === btn));
      renderViz(a, art);
    }));
    $('[data-pin]', art).addEventListener('click', (e) => togglePin(a, e.currentTarget));

    const dataDrawer = $('.data-drawer', art);
    dataDrawer.addEventListener('toggle', () => {
      if (!dataDrawer.open || dataDrawer.dataset.ready) return;
      const body = $('.data-body', dataDrawer);
      TQCharts.render(body, { type: 'table' }, a.rows, { type: 'table', labels: a.labels });
      body.insertAdjacentHTML('beforeend', `<div class="sql-toolbar" style="background:#FBFAF7;border-top:1px solid var(--line)"><button type="button" class="btn btn-ghost" data-csv>${ICON.dl} הורדת CSV</button></div>`);
      $('[data-csv]', body).addEventListener('click', () => downloadCSV(a));
      dataDrawer.dataset.ready = '1';
    });

    const sqlBody = $('.sql-body', art);
    $('[data-sql="copy"]', art).addEventListener('click', () => {
      const txt = $('.sql-edit', art) ? $('.sql-edit', art).value : a.sql;
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('השאילתה הועתקה'), () => toast('לא ניתן להעתיק'));
    });
    $('[data-sql="edit"]', art).addEventListener('click', (e) => {
      const pre = $('.sql-code', sqlBody);
      if (pre) {
        const ta = document.createElement('textarea');
        ta.className = 'sql-edit'; ta.spellcheck = false; ta.value = a.sql;
        ta.style.height = Math.max(200, pre.offsetHeight) + 'px';
        pre.replaceWith(ta);
        ta.focus();
        ta.addEventListener('keydown', (ev) => {
          if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') { ev.preventDefault(); runSQL(a, art); }
          if (ev.key === 'Tab') { ev.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); }
        });
        e.currentTarget.innerHTML = `${ICON.x} ביטול`;
        $('.note', sqlBody).textContent = 'Ctrl/⌘ + Enter להרצה';
      } else {
        $('.sql-edit', sqlBody).replaceWith(Object.assign(document.createElement('pre'), { className: 'sql-code', innerHTML: highlightSQL(a.sql) }));
        e.currentTarget.innerHTML = `${ICON.edit} עריכה`;
        const err = $('.sql-error', sqlBody); if (err) err.remove();
      }
    });
    $('[data-sql="run"]', art).addEventListener('click', () => runSQL(a, art));
  }

  function runSQL(a, art) {
    const editor = $('.sql-edit', art);
    const sql = editor ? editor.value : a.sql;
    const sqlBody = $('.sql-body', art);
    const prevErr = $('.sql-error', sqlBody); if (prevErr) prevErr.remove();
    try {
      if (!/^\s*(--[^\n]*\n\s*)*(select|with)\b/i.test(sql)) throw new Error('ניתן להריץ שאילתות SELECT בלבד');
      const r = E.runCustom(sql, a.labels);
      const changed = sql.trim() !== a.sql.trim();
      Object.assign(a, { sql, rows: r.rows, ms: r.ms, vizType: null });
      if (changed) { a.viz = r.viz; a.insight = r.insight; a.edited = true; }
      renderArtifact(a, false);
      const card = $(`.ai-card[data-idx="${S.answers.indexOf(a)}"]`);
      if (card) card.outerHTML = aiCardHTML(a, S.answers.indexOf(a));
      markActiveCard();
      requestAnimationFrame(() => { const d = $('.sql-drawer', $('#stage')); if (d) d.open = true; });
      toast(changed ? `השאילתה רצה · ${r.rows.length} שורות · התצוגה עודכנה` : `הורץ מחדש · ${r.ms.toFixed(1)}ms`);
    } catch (e) {
      sqlBody.insertAdjacentHTML('beforeend', `<div class="sql-error">⚠ ${esc(e.message || String(e))}</div>`);
    }
  }

  function renderHelp(a, animate) {
    const stage = $('#stage');
    stage.innerHTML = `<article class="artifact ${animate ? 'enter' : ''}">
      <div class="art-chips"><span class="chip intent">עזרה</span></div>
      <div class="art-question"><span class="q-mark">״</span><span dir="auto">${esc(a.question)}</span></div>
      <h2 class="insight-headline">${a.insight.headline}</h2>
      <div class="help-grid">
        <div><strong>מדדים</strong>הכנסות · רווח גולמי · אחוז רווח · יחידות · מחיר ממוצע · שווי מלאי · ימי מלאי</div>
        <div><strong>חיתוכים</strong>רשת · קטגוריה · סניף · עיר · מוצר · מותג · בריאות מול רגיל · חודש</div>
        <div><strong>תקופות</strong>רבעון אחרון · Q2 2026 · 2025 · השנה · 6 חודשים אחרונים · לעומת אשתקד</div>
      </div>
      <div class="layer-label"><span class="n">→</span>אפשר להתחיל מכאן</div>
      <div class="suggestions">${a.followups.map((f) => `<button type="button" class="suggestion" data-q="${esc(f)}"><span>${esc(f)}</span></button>`).join('')}</div>
    </article>`;
  }

  // ------------------------------------------------------------ SQL highlight
  function highlightSQL(sql) {
    const KW = /^(SELECT|FROM|WHERE|AND|OR|NOT|IN|AS|GROUP|BY|ORDER|ASC|DESC|LIMIT|CASE|WHEN|THEN|ELSE|END|DISTINCT|HAVING|JOIN|LEFT|INNER|ON|BETWEEN|LIKE|IS|NULL|TOP|WITH|UNION|ALL|OFFSET)$/i;
    const FN = /^(SUM|COUNT|AVG|MIN|MAX|ROUND|NULLIF|COALESCE|ABS|UPPER|LOWER|LEN|LENGTH)$/i;
    return String(sql || '').split('\n').map((line) => {
      let out = '', m;
      const re = /(--.*$)|('(?:[^']|'')*')|(\[[^\]]*\])|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][\w]*)|([(),*=<>+\-/]+)|(\s+)|(.)/g;
      while ((m = re.exec(line))) {
        if (m[1]) out += `<span class="tk-cmt">${esc(m[1])}</span>`;
        else if (m[2]) out += `<span class="tk-str">${esc(m[2])}</span>`;
        else if (m[3]) out += esc(m[3]);
        else if (m[4]) out += `<span class="tk-num">${m[4]}</span>`;
        else if (m[5]) out += KW.test(m[5]) ? `<span class="tk-kw">${m[5]}</span>` : FN.test(m[5]) ? `<span class="tk-fn">${m[5]}</span>` : esc(m[5]);
        else if (m[6]) out += `<span class="tk-op">${esc(m[6])}</span>`;
        else out += esc(m[0]);
      }
      return `<span class="ln">${out || ' '}</span>`;
    }).join('');
  }

  function downloadCSV(a) {
    if (!a.rows.length) return;
    const cols = Object.keys(a.rows[0]);
    const cell = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = '﻿' + [cols.map((c) => cell(TQEngine.colLabel(c, a.labels))).join(','), ...a.rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'tradequery-result.csv' });
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  // ------------------------------------------------------------ board
  function isPinned(a) { return !!(a.pinId && S.board.some((p) => p.id === a.pinId)); }
  function saveBoard() { store.set('ab.board.v1', S.board); updateBoardCount(true); }
  function updateBoardCount(bump) {
    const c = $('#boardCount');
    c.textContent = S.board.length;
    if (bump) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  }
  function syncPinButtons() {
    const a = S.answers[S.current];
    const btn = $('#stage [data-pin]');
    if (!a || !btn) return;
    const p = isPinned(a);
    btn.classList.toggle('pinned', p);
    btn.querySelector('span').textContent = p ? 'הוצמד ללוח' : 'הצמד ללוח הבקרה';
  }

  function togglePin(a) {
    if (isPinned(a)) {
      S.board = S.board.filter((p) => p.id !== a.pinId);
      a.pinId = null;
      toast('הוסר מלוח הבקרה');
    } else {
      a.pinId = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      S.board.push({
        id: a.pinId, question: a.question, title: a.title, chips: a.chips, insight: a.insight, viz: a.viz,
        vizType: a.vizType || a.viz.type, rows: a.rows.slice(0, 300), labels: a.labels || null, sql: a.sql, note: '', at: Date.now()
      });
      toast('הוצמד ללוח הבקרה ✓');
    }
    saveBoard();
    syncPinButtons();
  }

  function renderBoard(staticCharts) {
    const grid = $('#boardGrid');
    $('#boardMeta').textContent = S.board.length
      ? `${S.board.length} פריטים · עודכן ${new Date(Math.max(...S.board.map((p) => p.at))).toLocaleString('he-IL', { dateStyle: 'medium', timeStyle: 'short' })}`
      : 'אספו גרפים מתשובות שונות לדוח אחד';
    if (!S.board.length) {
      grid.innerHTML = `<div class="board-empty"><svg class="ic big-ic" viewBox="0 0 24 24"><path d="M9 4h6l-1 5 3 3v2H7v-2l3-3-1-5zM12 14v6"/></svg><h3>הלוח עדיין ריק</h3><p>לחצו על „הצמד ללוח הבקרה" בכל תשובה כדי לאסוף כאן גרפים לדף סיכום אחד — להדפסה או לייצוא PDF.</p></div>`;
      return;
    }
    grid.innerHTML = '';
    S.board.forEach((p, i) => {
      const wide = p.vizType === 'table' || (p.vizType === 'line' && p.viz.series) || (p.viz.series && p.rows.length > 12);
      const card = document.createElement('div');
      card.className = 'pin-card' + (wide ? ' wide' : '');
      card.innerHTML = `
        <div class="pin-card-top">
          <div class="art-chips">${p.chips.slice(0, 3).map((c, j) => `<span class="chip ${j === 0 ? 'intent' : ''}">${esc(c)}</span>`).join('')}</div>
          <div class="pc-actions">
            <button class="icon-btn sm" data-act="up" title="הזזה למעלה" ${i === 0 ? 'disabled' : ''}><svg class="ic" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg></button>
            <button class="icon-btn sm" data-act="down" title="הזזה למטה" ${i === S.board.length - 1 ? 'disabled' : ''}><svg class="ic" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
            <button class="icon-btn sm" data-act="remove" title="הסרה מהלוח">${ICON.x}</button>
          </div>
        </div>
        <div class="pin-card-q" dir="auto">${esc(p.question)}</div>
        <h3>${p.insight.headline}</h3>
        <div class="pin-viz"></div>
        <ul>${p.insight.bullets.slice(0, 2).map((x) => `<li>${x}</li>`).join('')}</ul>
        <div class="note" contenteditable="true" data-placeholder="הוסיפו הערה לדוח…">${esc(p.note || '')}</div>`;
      grid.appendChild(card);
      TQCharts.render($('.pin-viz', card), p.viz, p.rows, { type: p.vizType, compact: true, static: staticCharts, labels: p.labels, maxRows: 40 });
      $('.note', card).addEventListener('input', (e) => { p.note = e.target.textContent; store.set('ab.board.v1', S.board); });
      $$('[data-act]', card).forEach((btn) => btn.addEventListener('click', () => {
        const act = btn.dataset.act;
        if (act === 'remove') {
          S.board.splice(i, 1);
          S.answers.forEach((a) => { if (a.pinId === p.id) a.pinId = null; });
        } else {
          const j = act === 'up' ? i - 1 : i + 1;
          [S.board[i], S.board[j]] = [S.board[j], S.board[i]];
        }
        saveBoard(); renderBoard();
      }));
    });
  }

  async function exportBoard() {
    if (!S.board.length) { toast('הוסיפו פריטים ללוח לפני הייצוא'); return; }
    $('#printTitle').textContent = $('#boardTitle').textContent.trim();
    $('#printDate').textContent = new Date().toLocaleDateString('he-IL', { dateStyle: 'long' });
    if (S.view !== 'board') setView('board');
    renderBoard(true);
    await sleep(80);
    // swap canvases for crisp images so every browser prints the charts
    $$('#boardGrid .chart-wrap canvas').forEach((cv) => {
      const img = new Image();
      img.className = 'print-img';
      img.src = cv.toDataURL('image/png');
      img.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block';
      cv.style.display = 'none';
      cv.parentNode.appendChild(img);
    });
    window.print();
  }

  // ------------------------------------------------------------ schema drawer
  function openSchema() {
    const body = $('#schemaBody');
    let html = '';
    if (S.mode === 'builtin' && S.dataset === 'user') {
      const I = S.userInfo || {};
      const has = (b, label) => `<li>${b ? '✓' : '✗'} ${label}</li>`;
      html += `<div class="schema-note">אלה <b>הנתונים שלך</b>, שנטענו ב-${esc(new Date(I.importedAt).toLocaleString('he-IL', { dateStyle: 'medium', timeStyle: 'short' }))} ונשמרו בדפדפן במחשב הזה בלבד. קבצים: ${Object.entries(I.files || {}).map(([k, f]) => `${TQImport.KIND_LABEL[k]} <b>${esc(f)}</b>`).join(' · ')}.
        <ul style="margin:8px 0 0;padding-inline-start:18px">${has(I.hasCost, 'עלות או רווח (אחוז רווח גולמי)')}${has(I.hasUnits, 'כמויות')}${has(I.hasChain, 'רשת / קבוצת לקוחות')}${has(I.hasCredit, 'מסגרות אשראי')}${has(I.hasInventory, 'מלאי')}</ul>
        ${(S.userWarnings || []).length ? `<div style="margin-top:8px">${S.userWarnings.map((w) => esc(w)).join('<br>')}</div>` : ''}</div>
        <div class="schema-actions"><button class="btn btn-primary" id="reimport" type="button">בדיקה ותיקון של התאמת העמודות</button><button class="btn btn-ghost" id="wipeData" type="button">מחיקת הנתונים שלי וחזרה לדמו</button></div>`;
      ['customers', 'sales', 'inventory'].forEach((t) => {
        const cols = TQData.schema[t];
        html += `<div class="schema-table"><div class="schema-table-head"><code>${t}</code><span>${alasql.tables[t].data.length.toLocaleString('en-US')} rows</span></div>${cols.map(([c, ty, d]) => `<div class="schema-col"><code>${c}</code><span class="t">${ty}</span><span class="d">${esc(d)}</span></div>`).join('')}</div>`;
      });
    } else if (S.mode === 'builtin') {
      html += `<div class="schema-note"><b>נתוני דמו.</b> כדי לראות את הלקוחות שלך, לחצו על „ייבוא נתונים" בסרגל העליון.</div><div class="schema-actions"><button class="btn btn-primary" id="reimport" type="button">ייבוא הנתונים שלי</button></div>
        <div class="schema-note">דאטה-סט מובנה של <b>מוצרי צריכה (FMCG)</b>: 5 רשתות שיווק, 20 סניפים, 8 קטגוריות ו-40 מוצרים, אוקטובר 2024 – ספטמבר 2026. כל הרשתות, המותגים והסניפים בדויים. הנתונים נשמרים בזיכרון הדפדפן בלבד.</div>`;
      Object.entries(TQData.schema).forEach(([t, cols]) => {
        html += `<div class="schema-table"><div class="schema-table-head"><code>${t}</code><span>${alasql.tables[t].data.length.toLocaleString('en-US')} rows</span></div>${cols.map(([c, ty, d]) => `<div class="schema-col"><code>${c}</code><span class="t">${ty}</span><span class="d">${esc(d)}</span></div>`).join('')}</div>`;
      });
    } else {
      const G = E.ctx.generic;
      html += `<div class="schema-note">הקובץ <b>${esc(S.fileName)}</b> נטען לשאלות חופשיות בטבלה <b>uploaded</b>. תדרוך ללקוח לא זמין במצב הזה. המערכת מזהה עמודות מספריות, טקסטואליות ותאריכים ומתאימה אליהן את השאלות.</div>
        <div class="schema-table"><div class="schema-table-head"><code>uploaded</code><span>${alasql.tables.uploaded.data.length.toLocaleString('en-US')} rows</span></div>${G.columns.map((c) => `<div class="schema-col"><code>${esc(c.name)}</code><span class="t">${c.type.toUpperCase()}</span>${c.type === 'text' ? `<span class="d">${c.card} ערכים ייחודיים${c.values ? ': ' + esc(c.values.slice(0, 4).join(', ')) + (c.card > 4 ? '…' : '') : ''}</span>` : ''}</div>`).join('')}</div>
        <button class="btn btn-ghost" id="backToBuiltin" type="button">${ICON.db} חזרה לנתונים הקודמים</button>`;
    }
    html += `<div class="schema-note" style="margin-top:14px">טיפ: אפשר לפתוח את לשונית ה-SQL בכל תשובה, לערוך את השאילתה ולהריץ מחדש — הגרף והתובנה יתעדכנו אוטומטית.</div>`;
    body.innerHTML = html;
    const re = $('#reimport');
    if (re) re.addEventListener('click', () => { closeSchema(); openDataModal(); });
    const wipe = $('#wipeData');
    if (wipe) wipe.addEventListener('click', () => {
      if (!wipe.dataset.armed) { wipe.dataset.armed = '1'; wipe.textContent = 'לחצו שוב כדי למחוק'; setTimeout(() => { delete wipe.dataset.armed; wipe.textContent = 'מחיקת הנתונים שלי וחזרה לדמו'; }, 3000); return; }
      clearUserData();
    });
    const back = $('#backToBuiltin');
    if (back) back.addEventListener('click', async () => {
      const saved = await TQImport.load('dataset');
      if (saved) loadUserData(saved); else { loadBuiltin(); renderStarters(); }
      closeSchema(); toast(saved ? 'חזרה לנתונים שלך' : 'חזרה לדאטה-סט המובנה');
    });
    $('#schemaDrawer').classList.add('open');
    $('#schemaDrawer').setAttribute('aria-hidden', 'false');
  }
  function closeSchema() { $('#schemaDrawer').classList.remove('open'); $('#schemaDrawer').setAttribute('aria-hidden', 'true'); }

  // ------------------------------------------------------------ upload
  function loadGeneric(raw, fileName) {
    try {
      if (!raw.length) throw new Error('הגיליון ריק');
      const { rows, columns } = profile(raw);
      alasql('DROP TABLE IF EXISTS uploaded'); alasql('CREATE TABLE uploaded'); alasql.tables.uploaded.data = rows;
      E.setGeneric({ table: 'uploaded', columns, fileName });
      S.mode = 'generic';
      setLock(null);
      setSource(`${fileName} · ${rows.length.toLocaleString('en-US')} שורות · ${columns.length} עמודות (שאלות חופשיות)`, true);
      const nums = columns.filter((c) => c.type === 'number'), txt = columns.filter((c) => c.type === 'text' && c.card >= 2 && c.card <= 50), dt = columns.find((c) => c.type === 'date');
      const st = [];
      if (nums[0] && txt[0]) st.push(['דירוג', `מה ה${nums[0].name} לפי ${txt[0].name}?`]);
      if (nums[0] && dt) st.push(['מגמה', `מה המגמה החודשית של ${nums[0].name}?`]);
      if (nums[0] && txt[1]) st.push(['נתח', `מה נתח ה${nums[0].name} לפי ${txt[1].name}?`]);
      st.push(['סיכום', `כמה רשומות יש בקובץ?`]);
      renderStarters(st);
      S.fileName = fileName;
      E.ctx.last = null;
      $$('.msg', $('#stream')).forEach((m) => m.remove());
      $('#welcome').hidden = false;
      toast(`הקובץ ${fileName} נטען לשאלות חופשיות. התדרוך ללקוח זמין רק אחרי „טעינה ושמירה".`);
    } catch (e) {
      console.error(e);
      toast('שגיאה בטעינת הקובץ: ' + e.message);
    }
  }

  function profile(raw) {
    const keys = Object.keys(raw[0]);
    const names = [];
    const nameOf = {};
    keys.forEach((k, i) => {
      let n = String(k).trim().replace(/[[\]`]/g, '').replace(/\s+/g, ' ') || `col_${i + 1}`;
      if (/^__EMPTY/.test(n)) n = `col_${i + 1}`;
      while (names.includes(n)) n += '_' + (i + 1);
      names.push(n); nameOf[k] = n;
    });
    const toNum = (v) => {
      if (typeof v === 'number') return v;
      if (v == null || v === '') return null;
      const s = String(v).replace(/[₪$€,\s]/g, '').replace(/%$/, '');
      return /^-?\d*\.?\d+(e-?\d+)?$/i.test(s) ? +s : NaN;
    };
    const toDate = (v) => {
      if (v instanceof Date && !isNaN(v)) return v;
      if (typeof v !== 'string') return null;
      let m;
      if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v))) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
      if ((m = /^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$/.exec(v))) return new Date(Date.UTC(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1]));
      if ((m = /^(\d{4})-(\d{2})$/.exec(v))) return new Date(Date.UTC(+m[1], +m[2] - 1, 1));
      return null;
    };
    const iso = (d) => d.toISOString().slice(0, 10);
    const columns = keys.map((k) => {
      const vals = raw.map((r) => r[k]).filter((v) => v != null && v !== '');
      const n = vals.length || 1;
      const numOk = vals.filter((v) => !isNaN(toNum(v)) && toNum(v) !== null).length / n;
      const dateOk = vals.filter((v) => toDate(v)).length / n;
      let type = 'text';
      if (dateOk >= 0.9 && !vals.every((v) => typeof v === 'number')) type = 'date';
      else if (numOk >= 0.9) type = 'number';
      return { key: k, name: nameOf[k], type };
    });
    const rows = raw.map((r) => {
      const o = {};
      columns.forEach((c) => {
        const v = r[c.key];
        if (c.type === 'number') { const x = toNum(v); o[c.name] = x == null || isNaN(x) ? null : x; }
        else if (c.type === 'date') { const d = toDate(v); o[c.name] = d ? iso(d) : null; o[c.name + '__month'] = d ? iso(d).slice(0, 7) : null; }
        else o[c.name] = v == null ? null : String(v).trim();
      });
      return o;
    });
    columns.forEach((c) => {
      if (c.type !== 'text') return;
      const set = new Set(rows.map((r) => r[c.name]).filter((v) => v != null && v !== ''));
      c.card = set.size;
      if (set.size <= 300) c.values = [...set];
    });
    return { rows, columns: columns.map(({ key, ...rest }) => rest) };
  }

  // ============================================================ user data (import wizard + persistence)
  const W = { parts: { sales: null, customers: null, inventory: null }, timer: null };
  const SLOT_INFO = {
    sales: { title: 'קובץ מכירות', note: 'חובה · שורה לכל חשבונית או לקוח-מוצר-חודש', req: true },
    customers: { title: 'קובץ לקוחות', note: 'רשות · מסגרת אשראי, יתרה, תנאי תשלום' },
    inventory: { title: 'קובץ מלאי', note: 'רשות · כמות במלאי לכל לקוח ומוצר' }
  };
  const headerKey = (kind, headers) => 'ab.map.' + kind + '.' + headers.join('|').slice(0, 300);

  function loadUserData(ds) {
    const t0 = performance.now();
    ['sales', 'inventory', 'customers'].forEach((t) => { if (alasql.tables[t]) alasql(`DROP TABLE ${t}`); alasql(`CREATE TABLE ${t}`); });
    alasql.tables.sales.data = ds.sales;
    alasql.tables.inventory.data = ds.inventory;
    alasql.tables.customers.data = ds.customers;
    E = E || TQEngine.create(alasql);
    E.setGeneric(null);
    E.setInfo({ ...ds.info, isUser: true });
    const meta = E.loadMeta();
    S.mode = 'builtin'; S.dataset = 'user'; S.userInfo = ds.info; S.userWarnings = ds.warnings || [];
    S.fileName = ds.info.files.sales;
    const I = ds.info;
    setSource(`הנתונים שלך · ${I.structure && I.structure !== 'none' ? `${I.chainCount} רשתות · ${I.branchCount} סניפים` : `${ds.customers.length.toLocaleString('en-US')} לקוחות`} · ${meta.rows.toLocaleString('en-US')} שורות`, true);
    fillCustList(ds.customers);
    const top = topCustomers(2);
    renderStarters([
      ...top.map((c) => ['תדרוך', `פתח תדרוך ללקוח ${c.customer_id}`]),
      ['לקוחות', 'איזה לקוח הציג את הצמיחה הגבוהה ביותר ברבעון האחרון?'],
      ['קטגוריות', 'מה ההכנסות לפי קטגוריה?'],
      ['מגמה', 'מה מגמת ההכנסות החודשית?']
    ]);
    if (CAL.meetings.length) {
      if (/דמו/.test(CAL.source)) setMeetings(demoMeetings(), 'פגישות דמו'); else { CAL.meetings.forEach(enrichMeeting); renderMeetings(); }
    }
    console.info(`[AccountBrief] user data ready in ${(performance.now() - t0).toFixed(0)}ms`);
  }

  function topCustomers(n) {
    const y = E.ctx.meta.lastYear;
    return alasql(`SELECT customer_id, customer_name, SUM(revenue) AS r FROM sales WHERE sale_year = ${y} GROUP BY customer_id, customer_name ORDER BY r DESC LIMIT ${n}`);
  }

  async function openDataModal(file) {
    if (!file && !W.parts.sales && window.TQImport) {
      const raw = await TQImport.load('raw');
      if (raw && raw.sales) Object.entries(raw).forEach(([k, P]) => { W.parts[k] = P; });
    }
    renderSlots();
    $('#dataModal').classList.add('open');
    $('#dataModal').setAttribute('aria-hidden', 'false');
    if (file) readIntoSlot('sales', file);
  }

  function renderSlots() {
    $('#wizSlots').innerHTML = Object.keys(SLOT_INFO).map((kind) => {
      const info = SLOT_INFO[kind], P = W.parts[kind];
      const fields = TQImport.FIELDS[kind];
      let body = '';
      if (P) {
        const opts = (sel) => `<option value="">— אין בקובץ —</option>${P.headers.map((h) => `<option value="${esc(h)}" ${h === sel ? 'selected' : ''}>${esc(h)}</option>`).join('')}`;
        body = `
          <div class="slot-meta">
            <span>קובץ: <b>${esc(P.fileName)}</b></span>
            ${P.sheets.length > 1 ? `<span>גיליון: <select data-sheet="${kind}">${P.sheets.map((sh) => `<option ${sh === P.sheet ? 'selected' : ''}>${esc(sh)}</option>`).join('')}</select></span>` : ''}
            <span>שורת כותרות: <b>${P.headerRow}</b></span>
            <span><b>${P.rows.length.toLocaleString('en-US')}</b> שורות</span>
            ${P.encoding ? `<span>קידוד: <b>${P.encoding}</b></span>` : ''}
          </div>
          ${kind === 'sales' ? `<div class="slot-meta"><span>מבנה רשתות וסניפים: <select data-structure>${Object.entries(TQImport.STRUCTURES).map(([k, v]) => `<option value="${k}" ${k === (P.structure || 'auto') ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></span><span id="structHint"></span></div>` : ''}
          <div class="map-grid">${fields.map((f) => `<div class="map-row ${TQImport.missingRequired(kind, P.map).some((x) => x.key === f.key) ? 'missing' : P.map[f.key] ? 'auto' : ''}"><label>${esc(f.label)}${f.required ? ' <span class="star">*</span>' : ''}</label><select data-map="${kind}" data-key="${f.key}">${opts(P.map[f.key])}</select></div>`).join('')}</div>
          ${kind === 'sales' ? '<div class="preview-wrap" id="wizPreview"></div>' : ''}`;
      }
      return `<section class="slot ${info.req ? 'req' : ''}">
        <div class="slot-head">
          <div class="slot-title">${info.title}<small>${info.note}</small></div>
          <div style="display:flex;gap:6px">
            ${P && !info.req ? `<button type="button" class="btn btn-ghost" data-unslot="${kind}">הסרה</button>` : ''}
            <label class="btn ${P ? 'btn-ghost' : 'btn-primary'} slot-pick">${P ? 'החלפת קובץ' : 'בחירת קובץ'}<input type="file" accept=".xlsx,.xls,.csv,.tsv,.txt" data-slot="${kind}" hidden></label>
          </div>
        </div>${body}</section>`;
    }).join('');
    $$('#wizSlots [data-slot]').forEach((inp) => inp.addEventListener('change', (e) => { const f = e.target.files[0]; if (f) readIntoSlot(e.target.dataset.slot, f); }));
    $$('#wizSlots [data-map]').forEach((sel) => sel.addEventListener('change', (e) => {
      const P = W.parts[e.target.dataset.map];
      P.map[e.target.dataset.key] = e.target.value || undefined;
      if (!e.target.value) delete P.map[e.target.dataset.key];
      store.set(headerKey(e.target.dataset.map, P.headers), P.map);
      renderSlots();
    }));
    const stSel = $('#wizSlots [data-structure]');
    if (stSel) stSel.addEventListener('change', (e) => { W.parts.sales.structure = e.target.value; validate(); });
    $$('#wizSlots [data-sheet]').forEach((sel) => sel.addEventListener('change', (e) => { const P = W.parts[e.target.dataset.sheet]; applySheet(e.target.dataset.sheet, P, e.target.value); renderSlots(); }));
    $$('#wizSlots [data-unslot]').forEach((b) => b.addEventListener('click', () => { W.parts[b.dataset.unslot] = null; renderSlots(); }));
    validate();
  }

  function applySheet(kind, P, sheet) {
    const sh = TQImport.readSheet(P.wb, sheet);
    Object.assign(P, { sheet, headers: sh.headers, rows: sh.rows, headerRow: sh.headerRow });
    P.map = store.get(headerKey(kind, sh.headers), null) || TQImport.guessMapping(kind, sh.headers, sh.rows);
  }

  async function readIntoSlot(kind, file) {
    try {
      const { wb, encoding } = await TQImport.readWorkbook(file);
      const P = { fileName: file.name, wb, encoding, sheets: wb.SheetNames };
      // pick the first sheet that actually has rows
      const sheet = wb.SheetNames.find((n) => TQImport.readSheet(wb, n).rows.length) || wb.SheetNames[0];
      applySheet(kind, P, sheet);
      if (!P.rows.length) throw new Error('לא נמצאו שורות נתונים בקובץ');
      W.parts[kind] = P;
      renderSlots();
    } catch (e) {
      console.error(e);
      toast('לא הצלחתי לקרוא את הקובץ: ' + e.message);
    }
  }

  function validate() {
    clearTimeout(W.timer);
    W.timer = setTimeout(() => {
      const sum = $('#wizSummary');
      const P = W.parts.sales;
      $('#wizGeneric').disabled = !P;
      if (!P) { sum.innerHTML = '<span class="data-missing">בחרו קובץ מכירות כדי להתחיל.</span>'; $('#wizLoad').disabled = true; return; }
      const missing = Object.entries(W.parts).filter(([, v]) => v).flatMap(([kind, v]) =>
        TQImport.missingRequired(kind, v.map).map((f) => `${TQImport.KIND_LABEL[kind]}: ${f.label}${f.key === 'revenue' ? ' (או מחיר ליחידה + כמות)' : ''}`));
      if (missing.length) {
        sum.innerHTML = `<span class="err">חסרה התאמה לעמודות חובה:</span><ul>${missing.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>`;
        $('#wizLoad').disabled = true;
        $('#wizPreview') && ($('#wizPreview').innerHTML = '');
        return;
      }
      try {
        const ds = TQImport.build(W.parts);
        W.ds = ds;
        const I0 = ds.info;
        const multi = I0.structure !== 'none';
        const prev = ds.sales.slice(0, 6).map((r) => ({ 'קוד לקוח': String(r.customer_id), 'שם לקוח': r.customer_name, ...(multi ? { 'רשת': r.chain, 'סניף': r.branch } : {}), 'חודש': r.sale_month, 'מוצר': r.product, 'כמות': r.units, 'סכום': r.revenue }));
        const hint = $('#structHint');
        if (hint) hint.innerHTML = I0.structure === 'none' ? '<span class="data-missing">לא זוהו רשתות וסניפים</span>' : `זוהו <b>${I0.chainCount}</b> רשתות עם <b>${I0.branchCount}</b> סניפים${(W.parts.sales.structure || 'auto') === 'auto' ? ` · ${esc(TQImport.STRUCTURES[I0.structure])}` : ''}`;
        if ($('#wizPreview')) TQCharts.render($('#wizPreview'), { type: 'table' }, prev, { type: 'table', compact: true });
        const [a, z] = ds.info.months;
        const T = ds.info.totals || { byYear: {} };
        const yrs = Object.keys(T.byYear).sort();
        const hasC = ds.info.hasCost;
        const sugg = T.suspicious ? TQImport.suggestRevenue(W.parts.sales) : null;
        const totalsHTML = `<div class="totals-check">
          <div class="totals-title">בדיקת סבירות: האם אלה המספרים שאתם מכירים?</div>
          <table class="data-table"><thead><tr><th>שנה</th><th class="n">שורות</th><th class="n">סה״כ מכירות</th>${hasC ? '<th class="n">סה״כ עלות</th><th class="n">% רווח</th>' : ''}</tr></thead><tbody>
          ${yrs.map((y) => { const t = T.byYear[y]; const mg = t.revenue ? (t.revenue - t.cost) / t.revenue * 100 : null; return `<tr><td>${y}</td><td class="n">${t.rows.toLocaleString('en-US')}</td><td class="n"><bdi>₪${Math.round(t.revenue).toLocaleString('en-US')}</bdi></td>${hasC ? `<td class="n"><bdi>₪${Math.round(t.cost).toLocaleString('en-US')}</bdi></td><td class="n ${mg == null || mg < -10 || mg > 85 ? 'neg' : ''}"><bdi>${mg == null ? '—' : mg.toFixed(1) + '%'}</bdi></td>` : ''}</tr>`; }).join('')}
          </tbody></table>
          <div class="totals-map">הסכום נלקח מ: <b>${esc(W.parts.sales.map.revenue || ('מחיר ליחידה × כמות'))}</b>${W.parts.sales.map.cost ? ` · העלות מ: <b>${esc(W.parts.sales.map.cost)}</b>` : W.parts.sales.map.unit_cost ? ` · העלות מ: <b>${esc(W.parts.sales.map.unit_cost)} × כמות</b>` : ''}${W.parts.sales.map.units ? ` · הכמות מ: <b>${esc(W.parts.sales.map.units)}</b>` : ''}</div>
          ${T.suspicious ? `<div class="totals-alert">⚠ אחוז הרווח הכולל הוא ${T.margin.toFixed(1)}%. זה כמעט בטוח סימן שעמודת הסכום או העלות לא נכונה.${sugg ? ` העמודה <b>${esc(sugg.h)}</b> נותנת אחוז רווח של ${sugg.margin.toFixed(1)}%. <button type="button" class="btn btn-primary" id="applySugg">להשתמש בה כסכום</button>` : ' בדקו בהתאמה למעלה איזו עמודה היא סה״כ השורה.'}</div>` : ''}
        </div>`;
        sum.innerHTML = `<span class="ok">הקובץ נקרא בהצלחה: ${ds.customers.length.toLocaleString('en-US')} לקוחות · ${new Set(ds.sales.map((r) => r.product)).size.toLocaleString('en-US')} מוצרים · ${TQCharts.prettyKey(a)} – ${TQCharts.prettyKey(z)}${ds.inventory.length ? ` · ${ds.inventory.length} שורות מלאי` : ''}</span>${ds.warnings.filter((w) => !/^אחוז הרווח הגולמי שיצא/.test(w)).length ? `<ul>${ds.warnings.filter((w) => !/^אחוז הרווח הגולמי שיצא/.test(w)).map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}${totalsHTML}`;
        const ap = $('#applySugg');
        if (ap) ap.addEventListener('click', () => { W.parts.sales.map.revenue = sugg.h; store.set(headerKey('sales', W.parts.sales.headers), W.parts.sales.map); renderSlots(); });
        $('#wizLoad').disabled = false;
        $('#wizLoad').textContent = T.suspicious ? 'לטעון בכל זאת' : 'טעינה ושמירה';
      } catch (e) {
        W.ds = null;
        sum.innerHTML = `<span class="err">${esc(e.message)}</span>`;
        $('#wizLoad').disabled = true;
      }
    }, 120);
  }

  async function commitImport() {
    if (!W.ds) return;
    const ds = W.ds;
    $('#wizLoad').disabled = true;
    let saved = true;
    try {
      await TQImport.save('dataset', ds);
      const raw = {};
      Object.entries(W.parts).forEach(([k, P]) => { if (P) raw[k] = { fileName: P.fileName, headers: P.headers, rows: P.rows, map: P.map, structure: P.structure, headerRow: P.headerRow, encoding: P.encoding, sheet: P.sheet, sheets: [P.sheet] }; });
      await TQImport.save('raw', raw).catch(() => {});
    } catch (e) { saved = false; console.error(e); }
    loadUserData(ds);
    $('#dataModal').classList.remove('open');
    $$('.msg', $('#stream')).forEach((m) => m.remove());
    $('#welcome').hidden = false;
    E.ctx.last = null;
    setLock(null);
    const top = topCustomers(1)[0];
    if (top) openBrief(top.customer_id, null);
    toast(saved ? 'הנתונים נטענו ונשמרו במחשב שלך. הם יישארו גם אחרי רענון.' : 'הנתונים נטענו, אבל הדפדפן לא אפשר לשמור אותם. אחרי רענון יהיה צריך לטעון שוב.');
  }

  async function clearUserData() {
    await TQImport.clear('dataset');
    await TQImport.clear('raw');
    W.parts = { sales: null, customers: null, inventory: null };
    S.dataset = 'demo'; S.userInfo = null;
    E.setInfo({ isUser: false });
    loadBuiltin();
    renderStarters();
    setMeetings(demoMeetings(), 'פגישות דמו');
    setLock(null);
    closeSchema();
    toast('הנתונים השמורים נמחקו מהמחשב. חזרה לנתוני הדמו.');
  }

  function downloadTemplate() {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      ['קוד לקוח', 'שם לקוח', 'רשת', 'עיר', 'סוכן', 'תאריך', 'מק״ט', 'שם מוצר', 'קטגוריה', 'כמות', 'סכום לפני מע״מ', 'עלות'],
      [1004, 'סופר דוגמה רמת גן', 'רשת דוגמה', 'רמת גן', 'דנה', '15/10/2026', 'A100', 'קפה טורקי 200 גרם', 'שתייה חמה', 24, 432.5, 301]
    ]), 'מכירות');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      ['קוד לקוח', 'שם לקוח', 'מסגרת אשראי', 'יתרה פתוחה', 'תנאי תשלום'],
      [1004, 'סופר דוגמה רמת גן', 150000, 62000, 'שוטף+60']
    ]), 'לקוחות');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      ['קוד לקוח', 'שם מוצר', 'כמות במלאי', 'תאריך ספירה'],
      [1004, 'קפה טורקי 200 גרם', 36, '29/11/2026']
    ]), 'מלאי');
    XLSX.writeFile(wb, 'AccountBrief-template.xlsx');
  }

  function bindImport() {
    $('#importBtn').addEventListener('click', () => openDataModal());
    $('#wizLoad').addEventListener('click', commitImport);
    $('#wizTemplate').addEventListener('click', downloadTemplate);
    $('#wizGeneric').addEventListener('click', () => {
      const P = W.parts.sales;
      if (!P) return;
      $('#dataModal').classList.remove('open');
      loadGeneric(P.rows, P.fileName);
    });
  }

  // ============================================================ meetings calendar
  const pad2 = (n) => String(n).padStart(2, '0');
  const hhmm = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  function dayLabel(d) {
    const diff = Math.round((dayStart(d) - dayStart(new Date())) / 864e5);
    if (diff === 0) return 'היום';
    if (diff === 1) return 'מחר';
    if (diff === -1) return 'אתמול';
    return d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' });
  }

  function demoMeetings() {
    const n = new Date();
    const at = (off, h, m, dur) => {
      const start = new Date(n.getFullYear(), n.getMonth(), n.getDate() + off, h, m);
      return { start: start.getTime(), end: start.getTime() + (dur || 60) * 60000 };
    };
    if (S.dataset === 'user' && E) {
      const top = topCustomers(4);
      const slots = [[0, 9, 30], [0, 11, 0], [0, 14, 30], [1, 10, 0]];
      const kinds = ['פגישת סחר', 'שיחת מעקב הזמנות', 'מו״מ מבצעים', 'סקירת מדפים'];
      return top.map((c, i) => ({ ...at(...slots[i]), title: `${kinds[i]} | לקוח ${c.customer_id} (${c.customer_name})` }));
    }
    return [
      { ...at(0, 9, 0, 30), title: 'שיחת מעקב הזמנות | לקוח 1009 (שוק עירוני הרצל)' },
      { ...at(0, 10, 30), title: 'פגישת סחר שנתית | לקוח 1004 (סופר גל דיזנגוף)', location: 'דיזנגוף 50, תל אביב' },
      { ...at(0, 14, 0), title: 'מו״מ מבצעים | לקוח 1012' },
      { ...at(0, 16, 30, 45), title: 'סקירת מדפים רבעונית | לקוח 1017' },
      { ...at(1, 11, 0), title: 'הצגת קטגוריית בריאות | לקוח 1013' }
    ];
  }

  function enrichMeeting(m) {
    const text = [m.title, m.location, m.description].filter(Boolean).join(' ');
    m.customer = S.mode === 'builtin' && E ? E.findCustomer(text) : null;
    m.chain = !m.customer && S.mode === 'builtin' && E ? E.findChain(text) : null;
    m.label = String(m.title || 'פגישה ללא כותרת').split('|')[0].trim();
    return m;
  }

  function setMeetings(list, source, restoring) {
    CAL.meetings = list.map((m) => ({ ...m })).map(enrichMeeting).sort((a, z) => a.start - z.start);
    if (!restoring) {
      if (/דמו/.test(source)) store.set('ab.meetings', null);
      else store.set('ab.meetings', { source, list: CAL.meetings.map(({ start, end, allDay, title, location, description }) => ({ start, end, allDay, title, location, description })) });
    }
    CAL.source = source;
    $('#calSource').textContent = source;
    $('#calGoogle').classList.toggle('on', /Google/.test(source));
    renderMeetings();
  }

  function renderMeetings() {
    const ol = $('#meetings');
    if (!ol) return;
    const now = Date.now();
    if (!CAL.meetings.length) {
      ol.innerHTML = '<li class="meetings-empty">אין פגישות להצגה. ייבאו יומן או התחברו ל-Google Calendar.</li>';
      return;
    }
    let lastDay = null;
    ol.innerHTML = CAL.meetings.map((m, i) => {
      const d = new Date(m.start);
      const day = dayLabel(d);
      const sep = day !== lastDay ? `<li class="day-sep">${esc(day)}</li>` : '';
      lastDay = day;
      const mins = Math.round((m.start - now) / 60000);
      let badge = '';
      if (!m.customer && !m.chain) badge = '<span class="m-badge nocust">ללא קוד לקוח</span>';
      else if (now >= m.start && now < m.end) badge = '<span class="m-badge now">עכשיו</span>';
      else if (mins > 0 && mins <= 120) badge = `<span class="m-badge soon">בעוד ${mins < 60 ? mins + ' דק׳' : Math.floor(mins / 60) + ':' + pad2(mins % 60) + ' ש׳'}</span>`;
      else if (m.end <= now) badge = '<span class="m-badge">הסתיימה</span>';
      const dur = m.end && m.allDay !== true ? Math.round((m.end - m.start) / 60000) : null;
      const cust = m.customer ? `<b><bdi>#${esc(m.customer.customer_id)}</bdi></b> · ${esc(m.customer.customer_name)}` : m.chain ? `<b>רשת</b> · ${esc(m.chain)}` : esc(m.location || 'לא זוהה לקוח בכותרת');
      return `${sep}<li><button type="button" class="meeting ${m.end <= now ? 'past' : ''} ${CAL.active === m ? 'active' : ''}" data-meeting="${i}">
        <span class="m-time">${m.allDay ? 'כל היום' : hhmm(d)}${dur ? `<small>${dur} דק׳</small>` : ''}</span>
        <span style="min-width:0"><div class="m-title">${esc(m.label)}</div><div class="m-cust">${cust}</div></span>
        ${badge}</button></li>`;
    }).join('');
  }

  function bindCalendar() {
    $('#meetings').addEventListener('click', (e) => {
      const b = e.target.closest('[data-meeting]');
      if (!b) return;
      const m = CAL.meetings[+b.dataset.meeting];
      if (!m.customer && !m.chain) { toast('לא מצאתי קוד לקוח או שם רשת בכותרת הפגישה. הוסיפו למשל "לקוח 1004" לכותרת.'); return; }
      openBrief(m.customer ? { kind: 'customer', id: m.customer.customer_id } : { kind: 'chain', chain: m.chain }, m);
    });
    // quick customer search
    $('#quickSearch').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = $('#custSearch').value.trim();
      if (!v) return;
      const t = findTarget(v);
      if (!t) { toast(`לא נמצא לקוח או רשת עבור "${v}"`); return; }
      $('#custSearch').value = '';
      $('#custSearch').blur();
      openBrief(t, null);
    });
    $('#custSearch').addEventListener('change', () => {
      if (/ · /.test($('#custSearch').value)) $('#quickSearch').requestSubmit();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { e.preventDefault(); $('#custSearch').focus(); }
    });
    $('#lockClear').addEventListener('click', () => { setLock(null); toast('הסינון לפי לקוח נוקה. השאלות ירוצו על כל הנתונים.'); });

    // modals
    const open = (id) => { $(id).classList.add('open'); $(id).setAttribute('aria-hidden', 'false'); };
    const close = (el) => { el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); };
    $('#calImport').addEventListener('click', () => open('#importModal'));
    $('#calGoogle').addEventListener('click', () => { $('#gClientId').value = store.get('ab.gClientId', ''); open('#googleModal'); });
    $$('.modal').forEach((m) => {
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) close(m); });
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('.modal.open').forEach(close); });

    $('#icsInput').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        const list = parseICS(await f.text());
        if (!list.length) throw new Error('לא נמצאו אירועים בקובץ');
        setMeetings(list, `קובץ ${f.name}`);
        close($('#importModal'));
        toast(`נטענו ${list.length} פגישות מהקובץ`);
      } catch (err) { toast('שגיאה בקריאת היומן: ' + err.message); }
    });
    $('#pasteApply').addEventListener('click', () => {
      const list = parsePasted($('#pasteMeetings').value);
      if (!list.length) { toast('לא זיהיתי פגישות. כתבו שורה כמו: 10:30 - פגישת סחר | לקוח 1004'); return; }
      setMeetings(list, 'רשימה מודבקת');
      close($('#importModal'));
      toast(`נטענו ${list.length} פגישות`);
    });
    $('#resetDemo').addEventListener('click', () => { setMeetings(demoMeetings(), 'פגישות דמו'); close($('#importModal')); });

    $('#gConnect').addEventListener('click', googleConnect);
    $('#gTokenFetch').addEventListener('click', () => {
      const t = $('#gToken').value.trim();
      if (!t) { gStatus('הדביקו Access Token.', 'err'); return; }
      fetchGoogleEvents(t);
    });
    $('#gSimulate').addEventListener('click', simulateGoogle);
  }

  // .ics → meetings (VEVENT with SUMMARY / DTSTART / DTEND / LOCATION / DESCRIPTION)
  function parseICS(text) {
    const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
    const unesc = (v) => v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
    const toDate = (v) => {
      const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(v.trim());
      if (!m) return null;
      const [, y, mo, d, h, mi, se, z] = m;
      if (h == null) return { t: new Date(+y, +mo - 1, +d).getTime(), allDay: true };
      return { t: z ? Date.UTC(+y, +mo - 1, +d, +h, +mi, +(se || 0)) : new Date(+y, +mo - 1, +d, +h, +mi, +(se || 0)).getTime(), allDay: false };
    };
    const events = [];
    let cur = null;
    lines.forEach((line) => {
      if (line === 'BEGIN:VEVENT') { cur = {}; return; }
      if (line === 'END:VEVENT') { if (cur && cur.start) events.push(cur); cur = null; return; }
      if (!cur) return;
      const i = line.indexOf(':');
      if (i < 0) return;
      const name = line.slice(0, i).split(';')[0].toUpperCase();
      const val = line.slice(i + 1);
      if (name === 'SUMMARY') cur.title = unesc(val);
      else if (name === 'LOCATION') cur.location = unesc(val);
      else if (name === 'DESCRIPTION') cur.description = unesc(val).slice(0, 400);
      else if (name === 'DTSTART') { const d = toDate(val); if (d) { cur.start = d.t; cur.allDay = d.allDay; } }
      else if (name === 'DTEND') { const d = toDate(val); if (d) cur.end = d.t; }
    });
    events.forEach((e) => { if (!e.end) e.end = e.start + 3600000; });
    const from = dayStart(new Date()), to = from + 14 * 864e5;
    const upcoming = events.filter((e) => e.end >= from && e.start < to);
    return (upcoming.length ? upcoming : events.sort((a, z) => z.start - a.start).slice(0, 20)).slice(0, 40);
  }

  // "10:30 - פגישת סחר | לקוח 1004" / "מחר 09:15 – ..." / "26/11 14:00 ..."
  function parsePasted(text) {
    const out = [];
    const base = new Date();
    String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((line) => {
      let off = 0, date = null;
      if (/^(מחר|tomorrow)/i.test(line)) off = 1;
      let m = /(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?/.exec(line);
      if (m && !/^\d{1,2}:\d{2}/.test(m[0])) {
        const y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : base.getFullYear();
        date = new Date(y, +m[2] - 1, +m[1]);
      }
      const t = /(\d{1,2}):(\d{2})(?:\s*[-–]\s*(\d{1,2}):(\d{2}))?/.exec(line);
      const d = date || new Date(base.getFullYear(), base.getMonth(), base.getDate() + off);
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), t ? +t[1] : 9, t ? +t[2] : 0).getTime();
      const end = t && t[3] ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), +t[3], +t[4]).getTime() : start + 3600000;
      const title = line.replace(/^(מחר|היום|tomorrow|today)\s*/i, '').replace(m && date ? m[0] : '', '').replace(t ? t[0] : '', '').replace(/^[\s\-–|:·]+/, '').trim();
      out.push({ start, end, title: title || line });
    });
    return out;
  }

  // Google Calendar API (Google Identity Services token flow, read-only scope)
  function gStatus(msg, cls) { const el = $('#gStatus'); el.textContent = msg; el.className = 'g-status ' + (cls || ''); }
  function loadScript(src) {
    return new Promise((res, rej) => {
      if (document.querySelector(`script[src="${src}"]`)) return res();
      const sc = Object.assign(document.createElement('script'), { src, async: true, onload: res, onerror: () => rej(new Error('לא ניתן לטעון את ספריית ההתחברות של Google')) });
      document.head.appendChild(sc);
    });
  }
  async function googleConnect() {
    const clientId = $('#gClientId').value.trim();
    if (!/\.apps\.googleusercontent\.com$/.test(clientId)) { gStatus('הזינו Client ID תקין שמסתיים ב-apps.googleusercontent.com', 'err'); return; }
    store.set('ab.gClientId', clientId);
    try {
      gStatus('טוען את חלון ההתחברות של Google…');
      await loadScript('https://accounts.google.com/gsi/client');
      const client = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'https://www.googleapis.com/auth/calendar.readonly',
        callback: (resp) => {
          if (resp.error) { gStatus('ההתחברות נכשלה: ' + resp.error, 'err'); return; }
          fetchGoogleEvents(resp.access_token);
        }
      });
      client.requestAccessToken();
    } catch (e) { gStatus(e.message, 'err'); }
  }
  async function fetchGoogleEvents(token) {
    gStatus('מושך פגישות מ-Google Calendar…');
    const from = new Date(dayStart(new Date())).toISOString(), to = new Date(dayStart(new Date()) + 7 * 864e5).toISOString();
    try {
      const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=50&timeMin=${encodeURIComponent(from)}&timeMax=${encodeURIComponent(to)}`;
      const r = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
      if (r.status === 401) throw new Error('הטוקן לא תקף או שפג תוקפו');
      if (!r.ok) throw new Error(`Google החזיר שגיאה ${r.status}`);
      const data = await r.json();
      const list = (data.items || []).map((it) => {
        const allDay = !it.start.dateTime;
        const start = new Date(it.start.dateTime || it.start.date + 'T00:00:00').getTime();
        const end = new Date((it.end && (it.end.dateTime || it.end.date + 'T00:00:00')) || start + 3600000).getTime();
        return { start, end, allDay, title: it.summary || '(ללא כותרת)', location: it.location, description: it.description };
      });
      setMeetings(list, 'Google Calendar');
      gStatus(`סונכרנו ${list.length} פגישות ל-7 הימים הקרובים ✓`, 'ok');
      setTimeout(() => $$('.modal.open').forEach((m) => m.classList.remove('open')), 900);
    } catch (e) {
      gStatus('לא הצלחתי למשוך פגישות: ' + e.message + '. בדיקה אפשרית: האם הדומיין רשום ב-Authorized JavaScript origins?', 'err');
    }
  }
  async function simulateGoogle() {
    const head = $('.cal-head');
    const bar = Object.assign(document.createElement('div'), { className: 'sync-bar' });
    head.after(bar);
    const steps = ['מתחבר ל-Google Calendar (סימולציה)…', 'מאמת הרשאת calendar.readonly…', 'מושך אירועים ל-7 הימים הקרובים…'];
    for (const st of steps) { gStatus(st); await sleep(450); }
    const list = demoMeetings();
    const n = new Date();
    list.splice(2, 0, { start: new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12, 0).getTime(), end: new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12, 45).getTime(), title: 'ישיבת צוות מכירות שבועית', location: 'חדר ישיבות 2' });
    list.push({ start: new Date(n.getFullYear(), n.getMonth(), n.getDate() + 2, 10, 0).getTime(), end: new Date(n.getFullYear(), n.getMonth(), n.getDate() + 2, 11, 0).getTime(), title: 'חידוש הסכם שנתי', description: 'customer #1002 · סופר גל חורב' });
    setMeetings(list, 'Google Calendar · סימולציה');
    bar.remove();
    gStatus(`סונכרנו ${list.length} פגישות (סימולציה) ✓`, 'ok');
    setTimeout(() => $$('.modal.open').forEach((m) => m.classList.remove('open')), 900);
  }

  // ============================================================ context lock
  const normTarget = (t) => (t == null ? null : typeof t === 'object' ? t : { kind: 'customer', id: E.ctx.meta.custById[t] ? E.ctx.meta.custById[t].customer_id : t });
  function lockLabel(t) {
    if (t.kind === 'chain') return { text: `מסונן לפי רשת ${t.chain}`, name: `רשת ${t.chain}`, tag: `רשת ${t.chain}` };
    const c = E.ctx.meta.custById[t.id];
    if (t.kind === 'branch') return { text: `מסונן לפי סניף ${t.branch} · ${c.customer_name}`, name: `סניף ${t.branch}`, tag: `סניף ${t.branch}` };
    return { text: `מסונן לפי לקוח \u2066#${c.customer_id}\u2069 · ${c.customer_name}`, name: c.customer_name, tag: `לקוח #${c.customer_id}` };
  }
  function setLock(target) {
    S.lock = normTarget(target);
    const chip = $('#lockChip');
    if (!S.lock) {
      chip.hidden = true;
      $('#question').placeholder = 'שאלו על מכירות, רווחיות, צמיחה או מלאי…';
      CAL.active = null; renderMeetings();
      return;
    }
    const L = lockLabel(S.lock);
    $('#lockLabel').textContent = L.text;
    chip.hidden = false;
    $('#question').placeholder = `שאלו על ${L.name}, למשל: ${S.lock.kind === 'branch' ? 'מה הרווחיות בסניף?' : 'מה ההכנסות לפי סניף?'}`;
    E.ctx.last = null;
  }

  // customer code, customer name, branch, or chain name inside free text
  function findTarget(text) {
    if (S.mode !== 'builtin') return null;
    const c = E.findCustomer(text);
    if (c) return { kind: 'customer', id: c.customer_id };
    const ch = E.findChain(text);
    return ch ? { kind: 'chain', chain: ch } : null;
  }

  // ============================================================ 360° account brief
  function nextMeetingFor(t) {
    const now = Date.now();
    t = normTarget(t);
    const ms = CAL.meetings.filter((m) => (t.kind === 'chain'
      ? (m.chain === t.chain || (m.customer && m.customer.chain === t.chain))
      : m.customer && m.customer.customer_id === t.id));
    return ms.find((m) => m.end > now) || ms[ms.length - 1] || null;
  }

  function openBrief(target, meeting, opts) {
    opts = opts || {};
    if (S.mode !== 'builtin') { toast('תדרוך לקוח זמין על הדאטה-סט המובנה. חזרו אליו דרך "מבנה הנתונים".'); return; }
    target = normTarget(target);
    const br = E.brief(target);
    if (!br) { toast('לא נמצא לקוח או רשת בשם הזה'); return; }
    meeting = meeting || nextMeetingFor(target);
    CAL.active = meeting || null;
    renderMeetings();
    setLock(br.target);
    const L = lockLabel(br.target);
    const asks = br.branches.length ? BRANCH_ASKS : LOCKED_ASKS;
    if (S.view !== 'canvas') setView('canvas');
    const c = br.customer;
    const a = {
      kind: 'brief', brief: br, meeting, question: `תדרוך 360° · ${c.customer_name}`, title: 'תדרוך לפגישה',
      rows: [], viz: { type: 'brief' }, ms: br.ms, sql: null, chips: ['תדרוך 360°'],
      insight: { headline: `תדרוך מוכן: ${esc(L.name)}`, bullets: br.talking.map((t) => t.text) },
      followups: asks.slice(0, 3), asks
    };
    S.answers.push(a);
    S.current = S.answers.length - 1;
    $('#welcome').hidden = true;
    $$('.followups', $('#stream')).forEach((f) => f.remove());
    const when = meeting ? `${dayLabel(new Date(meeting.start))} ${hhmm(new Date(meeting.start))} · ${meeting.label}` : 'ללא פגישה ביומן';
    const stream = $('#stream');
    stream.insertAdjacentHTML('beforeend', `
      <div class="msg msg-user"><div class="bubble">${opts.opening ? 'הפגישה הבאה שלי' : 'תדרוך'}: ${esc(L.name)}</div></div>
      <div class="msg msg-ai"><div class="avatar">AB</div><div class="ai-body">
        <div class="ai-card" data-idx="${S.current}">
          <div class="ai-headline">הכנתי תדרוך ל<b>${esc(L.name)}</b>: ${br.branches.length ? `${br.branches.length} סניפים, ` : ''}${br.talking.length} נקודות לשיחה, ${br.points.length} פריטים לבדיקה.</div>
          <div class="ai-meta"><span class="lock-tag"><bdi>${esc(L.tag)}</bdi></span><span>${esc(when)}</span><span class="sep"></span><bdi>${br.ms.toFixed(0)}ms</bdi><span class="open-link">בקנבס ${ICON.arrow}</span></div>
        </div>
        <div class="followups"><div class="followups-label">${ICON.spark} מכאן כל שאלה תרוץ על ${br.kind === 'chain' ? 'הרשת הזו' : br.kind === 'branch' ? 'הסניף הזה' : 'הלקוח הזה'}</div>${a.followups.map((f) => `<button type="button" class="chip-q" data-q="${esc(f)}">${ICON.arrow}<span>${esc(f)}</span></button>`).join('')}</div>
      </div></div>`);
    markActiveCard();
    renderArtifact(a, true);
    updateHistoryNav();
    scrollStream();
    if (!opts.opening && window.matchMedia('(max-width: 860px)').matches) setTimeout(() => $('.canvas-area').scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
  }

  const TYPE_LABEL = { lost: 'הופסק', decline: 'ירידה חדה', white: 'White Space', stock: 'חוסר במלאי', excess: 'עודף מלאי' };
  const FMT = TQEngine.FMT;
  const fmtDate = (iso) => { const [y, m, d] = String(iso).split('-'); return `${d}/${m}/${y}`; };

  function renderBrief(a, animate) {
    const stage = $('#stage');
    const br = a.brief, c = br.customer, k = br.kpi;
    const m = a.meeting;
    const utilCls = br.util >= 85 ? 'risk' : br.util >= 70 ? 'warn' : '';
    const I = br.info || {};
    const hasCost = I.hasCost !== false, hasInv = I.hasInventory !== false;
    const lmLabel = TQCharts.prettyKey(br.lastMonth);
    const yoyCls = k.yoy == null ? '' : k.yoy >= 0 ? 'pos' : 'neg';
    const groups = { all: br.points.length, lostdecl: br.points.filter((p) => p.type === 'lost' || p.type === 'decline').length, white: br.points.filter((p) => p.type === 'white').length, stock: br.points.filter((p) => p.type === 'stock' || p.type === 'excess').length };
    const grpOf = (t) => (t === 'lost' || t === 'decline' ? 'lostdecl' : t === 'white' ? 'white' : 'stock');
    const art = document.createElement('article');
    art.className = 'artifact brief' + (animate ? ' enter' : '');
    art.innerHTML = `
      <div class="brief-top">
        <div class="art-chips"><span class="chip intent">תדרוך 360°</span><span class="chip">מכירות עד ${esc(lmLabel)}</span>${hasInv && E.ctx.meta.snapshot ? `<span class="chip">מלאי נכון ל-${esc(fmtDate(E.ctx.meta.snapshot))}</span>` : ''}${I.isUser ? '<span class="chip">הנתונים שלך</span>' : ''}</div>
        <div class="art-actions"><button type="button" class="btn brief-btn" data-print><svg class="ic" viewBox="0 0 24 24"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z"/></svg> הכן דף תדרוך לפגישה (PDF)</button></div>
      </div>
      <section class="profile">
        <div class="cust-id ${br.kind}"><div><small>${esc(br.badge)}</small><b>${br.kind === 'chain' ? br.branches.length || '' : br.kind === 'branch' ? '' : esc(c.customer_id)}</b>${br.kind === 'chain' ? '<small>סניפים</small>' : br.kind === 'branch' ? `<small>#${esc(c.customer_id)}</small>` : ''}</div></div>
        <div style="min-width:0">
          <h2>${br.kind === 'chain' ? 'רשת ' : br.kind === 'branch' ? 'סניף ' : ''}${esc(c.customer_name)}</h2>
          <div class="profile-meta">${br.kind === 'branch' ? `<span>של <button type="button" class="link-btn" data-open-parent>${esc(c.parent_name)} · #${esc(c.customer_id)}</button></span>` : ''}${br.kind === 'customer' && c.chain && c.chain !== 'ללא רשת' && c.chain !== c.customer_name ? (E.chains().includes(c.chain) ? `<span>רשת <button type="button" class="link-btn" data-open-chain="${esc(c.chain)}">${esc(c.chain)}</button></span>` : `<span>רשת <b>${esc(c.chain)}</b></span>`) : ''}${br.branches.length && br.kind !== 'chain' ? `<span><b>${br.branches.length}</b> סניפים</span>` : ''}${[['עיר', c.city], ['מנהל תיק', c.account_manager], ['תנאי תשלום', c.payment_terms]].filter(([, v]) => v).map(([k, v]) => `<span>${k} <b>${esc(v)}</b></span>`).join('')}</div>
          ${m ? `<div class="next-meet"><svg class="ic" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>פגישה: ${esc(dayLabel(new Date(m.start)))} ${m.allDay ? '' : hhmm(new Date(m.start))} · ${esc(m.label)}</div>` : '<div class="next-meet" style="background:var(--bg-2);color:var(--muted)">אין פגישה מתוזמנת ביומן</div>'}
        </div>
        <div class="credit">
          ${br.util != null ? `<div class="credit-row"><span>ניצול מסגרת אשראי</span><b><bdi>${FMT.pct(br.util)}</bdi></b></div>
          <div class="meter ${utilCls}"><i style="width:${Math.min(100, br.util).toFixed(1)}%"></i></div>
          <small><bdi>${FMT.money(c.open_balance || 0)}</bdi> בשימוש מתוך <bdi>${FMT.money(c.credit_limit)}</bdi></small>` : '<div class="credit-row"><span>מסגרת אשראי</span><b>—</b></div><small class="data-missing">לא נטען קובץ לקוחות עם מסגרת אשראי</small>'}
          ${c.last_order_date ? `<div class="last-order ${br.daysSince > 45 ? 'warn' : ''}">הזמנה אחרונה: ${esc(fmtDate(c.last_order_date))} (${br.daysSince <= 0 ? 'היום' : `לפני ${br.daysSince} ימים`})</div>` : ''}
        </div>
      </section>
      <div class="brief-kpis">
        <div class="kpi primary"><div class="kpi-label">מכירות מתחילת השנה (YTD)</div><div class="kpi-value"><bdi>${FMT.money(k.ytd_revenue)}</bdi></div><div class="kpi-sub">ינו׳–${esc(lmLabel.split(' ')[0])} ${esc(br.lastMonth.slice(0, 4))}</div></div>
        <div class="kpi"><div class="kpi-label">צמיחה מול תקופה מקבילה</div><div class="kpi-value ${yoyCls}"><bdi>${FMT.signedPct(k.yoy)}</bdi></div><div class="kpi-sub">מול <bdi>${FMT.money(k.ytd_prev_revenue)}</bdi> אשתקד</div></div>
        <div class="kpi"><div class="kpi-label">אחוז רווח גולמי ממוצע</div>${hasCost && k.ytd_margin_pct != null && Math.abs(k.ytd_margin_pct) > 100 ? '<div class="kpi-value">—</div><div class="kpi-sub neg">חשד לטעות בעמודת העלות או הסכום</div>' : hasCost ? `<div class="kpi-value"><bdi>${FMT.pct(k.ytd_margin_pct)}</bdi></div><div class="kpi-sub ${k.ytd_margin_pct < k.chain_margin_pct ? 'neg' : 'pos'}">${esc(br.cmpLabel)} <bdi>${FMT.pct(k.chain_margin_pct)}</bdi></div>` : '<div class="kpi-value">—</div><div class="kpi-sub">אין עמודת עלות בקובץ</div>'}</div>
        <div class="kpi"><div class="kpi-label">יתרת מלאי נוכחית</div>${hasInv && k.stock_value != null ? `<div class="kpi-value"><bdi>${FMT.money(k.stock_value)}</bdi></div><div class="kpi-sub ${k.shortage_items ? 'neg' : ''}">${k.shortage_items || 0} פריטים בסיכון חוסר</div>` : '<div class="kpi-value">—</div><div class="kpi-sub">לא נטען קובץ מלאי</div>'}</div>
      </div>
      <div class="brief-grid">
        <div style="min-width:0"><div class="layer-label">מגמת רכישות חודשית · 12 חודשים מול אשתקד</div><div class="brief-trend"></div></div>
        <div style="min-width:0"><div class="layer-label">נקודות שיחה מומלצות</div><ol class="tp-list">${br.talking.map((t) => `<li class="${t.tone}">${t.text}</li>`).join('')}</ol></div>
      </div>
      ${br.branches.length ? branchTableHTML(br) : ''}
      <div class="layer-label">נקודות תורפה והזדמנויות לפגישה</div>
      <div class="pt-filter" role="group" aria-label="סינון">
        <button type="button" class="active" data-grp="all">הכול (${groups.all})</button>
        <button type="button" data-grp="lostdecl">ירדו או הופסקו (${groups.lostdecl})</button>
        <button type="button" data-grp="white">White Space (${groups.white})</button>
        <button type="button" data-grp="stock">התראות מלאי (${groups.stock})</button>
      </div>
      <div class="table-wrap"><table class="data-table points-table"><thead><tr><th>סוג</th><th>מוצר</th><th>קטגוריה</th><th>פירוט</th><th>פעולה מומלצת</th></tr></thead><tbody>
        ${br.points.map((p, i) => `<tr data-grp="${grpOf(p.type)}" class="${i >= 10 ? 'extra' : ''}"><td><span class="badge ${p.type}">${TYPE_LABEL[p.type]}</span></td><td class="prod">${esc(p.product)}</td><td class="cat">${esc(p.category)}</td><td><bdi>${esc(p.detail)}</bdi></td><td class="act">${esc(p.action)}</td></tr>`).join('') || '<tr><td colspan="5">לא נמצאו נקודות תורפה. הלקוח במצב טוב.</td></tr>'}
      </tbody></table></div>
      <div class="brief-ask">${(a.asks || LOCKED_ASKS).map((q) => `<button type="button" class="chip-q" data-q="${esc(q)}">${ICON.arrow}<span>${esc(q)}</span></button>`).join('')}</div>
      <details class="drawer-x sql-drawer brief-sql">
        <summary><span class="sql-badge">SQL</span><span>${Object.keys(br.queries).length} השאילתות שבנו את התדרוך</span><span class="meta">AlaSQL · ${br.ms.toFixed(1)} ms</span>${ICON.chev}</summary>
        <div class="sql-body">${Object.values(br.queries).map((q) => `<div class="sql-q-label">${esc(q.label)} · ${q.rows.length} שורות</div><pre class="sql-code">${highlightSQL(q.sql)}</pre>`).join('')}</div>
      </details>`;
    const old = stage.firstElementChild;
    const mount = () => {
      stage.innerHTML = '';
      stage.appendChild(art);
      stage.scrollTop = 0;
      TQCharts.renderBriefTrend($('.brief-trend', art), br.trend);
      $$('.pt-filter button', art).forEach((btn) => btn.addEventListener('click', () => {
        $$('.pt-filter button', art).forEach((x) => x.classList.toggle('active', x === btn));
        $$('.points-table tbody tr[data-grp]', art).forEach((tr) => { tr.hidden = btn.dataset.grp !== 'all' && tr.dataset.grp !== btn.dataset.grp; });
      }));
      $('[data-print]', art).addEventListener('click', () => printBrief(a));
      $$('[data-branch-open]', art).forEach((tr) => tr.addEventListener('click', () => openBrief(JSON.parse(tr.dataset.branchOpen), null)));
      const par = $('[data-open-parent]', art); if (par) par.addEventListener('click', () => openBrief({ kind: 'customer', id: br.target.id }, null));
      const chn = $('[data-open-chain]', art); if (chn) chn.addEventListener('click', () => openBrief({ kind: 'chain', chain: chn.dataset.openChain }, null));
    };
    if (animate && old && !old.classList.contains('skeleton')) { old.classList.add('leave'); setTimeout(mount, 180); } else mount();
  }

  function branchTableHTML(br) {
    const max = Math.max(...br.branches.map((r) => r.share_pct), 1);
    const g = (v) => (v == null ? '<span class="data-missing">—</span>' : `<span class="${v >= 0 ? 'pos' : 'neg'}"><bdi>${FMT.signedPct(v)}</bdi></span>`);
    const I = br.info || {};
    return `<div class="layer-label">ניתוח סניפים · ${br.branches.length} סניפים · לחצו על סניף לתדרוך שלו</div>
      <div class="table-wrap"><table class="data-table branch-table"><thead><tr><th>סניף</th><th class="n">מכירות YTD</th><th>נתח</th><th class="n">מול אשתקד</th><th class="n">3 ח׳ מול אשתקד</th>${I.hasCost !== false ? '<th class="n">% רווח</th>' : ''}<th>חודש הזמנה אחרון</th>${I.hasInventory !== false ? '<th class="n">חוסרים</th>' : ''}</tr></thead><tbody>
      ${br.branches.map((r, i) => `<tr class="click ${i >= 12 ? 'extra' : ''} ${r.inactive ? 'idle' : ''}" data-branch-open='${esc(JSON.stringify(r.open))}' tabindex="0">
        <td class="prod">${esc(r.branch)}${r.inactive ? ' <span class="badge lost">לא הזמין 60 יום</span>' : r.g3 != null && r.g3 < -15 ? ' <span class="badge decline">בירידה</span>' : ''}</td>
        <td class="n"><bdi>${FMT.money(r.ytd_revenue)}</bdi></td>
        <td><span class="share-bar"><i style="width:${(r.share_pct / max * 100).toFixed(0)}%"></i></span><bdi>${FMT.pct(r.share_pct)}</bdi></td>
        <td class="n">${g(r.yoy)}</td><td class="n">${g(r.g3)}</td>
        ${I.hasCost !== false ? `<td class="n"><bdi>${FMT.pct(r.margin_pct)}</bdi></td>` : ''}
        <td>${r.last_month ? esc(TQCharts.prettyKey(r.last_month)) : '—'}</td>
        ${I.hasInventory !== false ? `<td class="n ${r.shortage_items ? 'neg' : ''}">${r.shortage_items || 0}</td>` : ''}</tr>`).join('')}
      </tbody></table></div>`;
  }

  async function printBrief(a) {
    const c = a.brief.customer;
    $('#printTitle').textContent = `תדרוך לפגישה · ${lockLabel(a.brief.target).name}${a.brief.kind === 'customer' ? ` (#${c.customer_id})` : ''}`;
    $('#printDate').textContent = (a.meeting ? `פגישה: ${new Date(a.meeting.start).toLocaleString('he-IL', { dateStyle: 'medium', timeStyle: 'short' })} · ` : '') + `הופק ${new Date().toLocaleDateString('he-IL')}`;
    if (S.view !== 'canvas') setView('canvas');
    $$('#stage .points-table tbody tr').forEach((tr) => { tr.hidden = false; });
    document.documentElement.classList.add('print-brief');
    await sleep(60);
    $$('#stage .chart-wrap canvas').forEach((cv) => {
      const img = new Image();
      img.className = 'print-img';
      img.src = cv.toDataURL('image/png');
      img.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block';
      cv.style.display = 'none';
      cv.parentNode.appendChild(img);
    });
    window.print();
  }

  // ------------------------------------------------------------ toast
  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2400);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
