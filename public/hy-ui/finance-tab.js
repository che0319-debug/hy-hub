/* 個人看板「個人理財」分頁（只在 personal-dashboard.html 載入）。
 * 資料只從後端 /api/personal-finance 讀寫（需登入）；不存 localStorage／sessionStorage、不寫進 repo。
 * 分頁第一次打開才去讀，離開頁面就沒了。依賴頁面上的 API、getHeaders、refreshAccessToken、isAuthStatus。 */
(function () {
  var PAGE_URL = 'https://cursor.com/canvas/store-3c8bb4ce-5199-4f07-ae50-a4bc32c426b7/3424ed10-6150-46f6-a792-14ce2dd75b20';
  var root = document.getElementById('financeRoot');
  if (!root) return;
  var calc = window.HYFinanceCalc;
  var st = { loaded: false, loading: false, profile: null, updatedAt: null, plan: null, planCount: 0,
             history: null, dirty: false, saving: false, error: '' };

  var SECTIONS = {
    debts: { title: '負債', add: '新增一筆負債', fields: [
      ['name', '名稱', 'text', '例：信用貸款'], ['balance', '餘額（元）', 'num'], ['monthly_payment', '月付（元）', 'num'],
      ['annual_rate', '年利率（%）', 'num'], ['payoff', '預計還清', 'month'] ] },
    incomes: { title: '每月收入', add: '新增收入', fields: [
      ['name', '名稱', 'text', '例：薪資'], ['monthly', '每月（元）', 'num'], ['passive', '被動收入', 'check'] ] },
    expenses: { title: '每月支出', add: '新增支出', note: '生活支出，不含負債月付（月付在負債填）。', fields: [
      ['name', '名稱', 'text', '例：生活費'], ['monthly', '每月（元）', 'num'] ] },
    assets: { title: '資產', add: '新增資產', fields: [
      ['name', '名稱', 'text', '例：存款'], ['value', '金額（元）', 'num'] ] }
  };
  var METRICS = [
    ['net_cash_flow', '淨現金流', 'money', '收入 − 支出 − 每月還款'],
    ['total_debt', '債務總額', 'money', '各筆負債餘額加總'],
    ['monthly_debt_payment', '每月還款', 'money', '各筆負債月付加總'],
    ['debt_payment_ratio', '還款佔收入比', 'pct', '每月還款 ÷ 收入'],
    ['emergency_months', '備用金月數', 'months', '可動用資金 ÷（支出 + 每月還款）'],
    ['passive_coverage', '被動收入覆蓋率', 'pct', '被動收入 ÷（支出 + 每月還款）']
  ];
  var NEEDS = { net_cash_flow: ['incomes', 'expenses', 'debts'], total_debt: ['debts'], monthly_debt_payment: ['debts'],
    debt_payment_ratio: ['debts', 'incomes'], emergency_months: ['available_funds', 'expenses', 'debts'],
    passive_coverage: ['incomes', 'expenses', 'debts'] };
  var NEED_LABEL = { debts: '負債（或勾沒有負債）', incomes: '收入', expenses: '支出', available_funds: '可動用資金' };

  function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rid() { return 'r' + Math.random().toString(36).slice(2, 10); }
  function money(v) { return (v < 0 ? '−' : '') + 'NT$ ' + Math.abs(Math.round(v)).toLocaleString('zh-TW'); }
  function fmt(v, kind) {
    if (v === null || v === undefined) return '—';
    if (kind === 'pct') return (v * 100).toFixed(1) + '%';
    if (kind === 'months') return v.toFixed(1) + ' 個月';
    return money(v);
  }
  function taipei(iso) {
    if (!iso) return '';
    try { return new Date(iso).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) + '（台北）'; }
    catch (x) { return iso; }
  }
  function blank() { return { debts: [], no_debt: false, assets: [], incomes: [], expenses: [], available_funds: null, goal: { amount: null, deadline: '', target: '' } }; }

  function request(method, path, body) {
    var opts = { method: method, cache: 'no-store', headers: body ? window.getHeaders({ 'Content-Type': 'application/json' }) : window.getHeaders() };
    if (body) opts.body = JSON.stringify(body);
    return fetch(window.API + path, opts).then(function (r) {
      if (window.isAuthStatus(r.status)) {
        return window.refreshAccessToken().then(function (ok) {
          if (!ok) { var x = new Error('auth'); x.status = r.status; throw x; }
          opts.headers = body ? window.getHeaders({ 'Content-Type': 'application/json' }) : window.getHeaders();
          return fetch(window.API + path, opts);
        });
      }
      return r;
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var x = new Error(d.error || ('HTTP ' + r.status)); x.status = r.status; throw x; }
        return d;
      });
    });
  }

  function load() {
    if (st.loading) return;
    st.loading = true; st.error = ''; render();
    request('GET', '/api/personal-finance').then(function (d) {
      var p = d.profile || blank();
      st.profile = { debts: p.debts || [], no_debt: !!p.no_debt, assets: p.assets || [], incomes: p.incomes || [],
        expenses: p.expenses || [], available_funds: p.available_funds == null ? null : p.available_funds,
        goal: p.goal || { amount: null, deadline: '', target: '' } };
      st.updatedAt = p.updated_at || null; st.plan = d.latest_plan || null; st.planCount = d.plan_count || 0;
      st.history = null; st.loaded = true; st.dirty = false;
    }).catch(function (x) {
      st.error = window.isAuthStatus(x.status) ? 'auth' : 'offline';
    }).then(function () { st.loading = false; render(); });
  }

  function save() {
    if (!st.loaded || st.saving) return;
    st.saving = true; renderSaveBar();
    request('PUT', '/api/personal-finance', { profile: st.profile, base_updated_at: st.updatedAt }).then(function (d) {
      st.updatedAt = d.profile.updated_at; st.dirty = false;
      window.showToast && window.showToast('已儲存理財資料', 'success');
    }).catch(function (x) {
      var msg = x.status === 409 ? '資料在別處被改過，請按「重新讀取」後再存' : (window.isAuthStatus(x.status) ? '登入已過期，請重新登入網站' : '沒有存成功：' + x.message);
      window.showToast && window.showToast(msg, 'error');
      st.saveError = msg;
    }).then(function () { st.saving = false; renderSaveBar(); renderMetrics(); });
  }

  function loadHistory() {
    request('GET', '/api/personal-finance/plans').then(function (d) { st.history = d.versions || []; renderPlan(); })
      .catch(function () { st.history = 'error'; renderPlan(); });
  }

  // ── render ──
  function render() {
    if (!st.loaded) {
      var msg = st.loading ? '<div class="hy-empty">載入中…</div>'
        : st.error === 'auth' ? '<div class="hy-alert">尚未登入，看不到理財資料。<a href="./" target="_top">請先登入網站</a>，再回到這個分頁。</div>'
        : st.error ? '<div class="hy-alert is-bad">讀不到理財資料（後端沒回應）。稍後按「重新讀取」。</div>' : '';
      root.innerHTML = head() + msg;
      bindHead();
      return;
    }
    root.innerHTML = head()
      + '<div class="fin-grid">'
      +   '<div class="hy-stack fin-main">'
      +     '<section class="hy-card is-focus" id="finMetrics"></section>'
      +     sectionCard('debts') + sectionCard('incomes') + sectionCard('expenses') + sectionCard('assets')
      +     fundsCard()
      +   '</div>'
      +   '<div class="hy-stack fin-side">'
      +     '<section class="hy-card" id="finPlan"></section>'
      +     goalCard()
      +     '<section class="hy-card"><h3 class="hy-card-title">相關頁面</h3><ul class="hy-list"><li><a href="' + PAGE_URL + '" target="_blank" rel="noopener noreferrer">個人債務與收支（Page）<span aria-hidden="true">↗</span></a></li></ul></section>'
      +   '</div>'
      + '</div>';
    bindHead(); bindForms(); renderMetrics(); renderPlan(); renderSaveBar();
  }

  function head() {
    return '<div class="hy-pagehead"><div><h2 class="hy-title">個人理財</h2>'
      + '<p class="hy-lede">只有你（登入後）和 Buffett 看得到。<span id="finSaved"></span></p></div>'
      + '<div class="fin-actions"><button class="hy-btn" type="button" id="finReload">重新讀取</button>'
      + '<button class="hy-btn is-primary" type="button" id="finSave"' + (st.loaded ? '' : ' disabled') + '>儲存理財資料</button></div></div>';
  }
  function bindHead() {
    root.querySelector('#finReload').addEventListener('click', function () {
      if (st.dirty && !window.confirm('還有沒存的修改，重新讀取會丟掉。要繼續嗎？')) return;
      st.loaded = false; load();
    });
    root.querySelector('#finSave').addEventListener('click', save);
  }
  function renderSaveBar() {
    var b = root.querySelector('#finSave'), s = root.querySelector('#finSaved');
    if (b) { b.disabled = !st.loaded || st.saving; b.textContent = st.saving ? '儲存中…' : '儲存理財資料'; }
    if (s) s.textContent = st.dirty ? ' 有修改還沒存。' : (st.updatedAt ? ' 最後儲存：' + taipei(st.updatedAt) : ' 還沒存過資料。');
  }

  function field(sec, i, f, row) {
    var key = f[0], label = f[1], type = f[2], v = row[key];
    var id = 'fin-' + sec + '-' + i + '-' + key;
    if (type === 'check') {
      return '<label class="fin-check" for="' + id + '"><input type="checkbox" id="' + id + '" data-sec="' + sec + '" data-i="' + i + '" data-k="' + key + '"' + (v ? ' checked' : '') + '> ' + label + '</label>';
    }
    var attrs = type === 'num' ? ' type="number" inputmode="decimal" min="0" step="any"' : type === 'month' ? ' type="month"' : ' type="text" maxlength="60"';
    return '<label class="fin-field" for="' + id + '"><span>' + label + '</span><input id="' + id + '"' + attrs
      + ' data-sec="' + sec + '" data-i="' + i + '" data-k="' + key + '" data-t="' + type + '" value="' + e(v == null ? '' : v) + '"'
      + (f[3] ? ' placeholder="' + e(f[3]) + '"' : '') + '></label>';
  }
  function sectionCard(sec) {
    var S = SECTIONS[sec], rows = st.profile[sec];
    var body = rows.length ? rows.map(function (row, i) {
      return '<div class="fin-row fin-row-' + sec + '">' + S.fields.map(function (f) { return field(sec, i, f, row); }).join('')
        + '<button class="hy-btn is-danger fin-del" type="button" data-del="' + sec + '" data-i="' + i + '" aria-label="刪除這一筆">刪除</button></div>';
    }).join('') : '<div class="hy-empty">還沒填。' + (sec === 'debts' ? '有負債就新增一筆；沒有就勾「目前沒有負債」。' : '按下方按鈕新增。') + '</div>';
    var extra = sec === 'debts' ? '<label class="fin-check"><input type="checkbox" id="finNoDebt"' + (st.profile.no_debt ? ' checked' : '') + (rows.length ? ' disabled' : '') + '> 目前沒有負債</label>' : '';
    return '<section class="hy-card fin-sec" data-sec="' + sec + '"><div class="hy-card-head"><h3 class="hy-card-title">' + S.title + '</h3><span class="hy-note">' + rows.length + ' 筆</span></div>'
      + (S.note ? '<p class="hy-note">' + S.note + '</p>' : '') + '<div class="fin-rows">' + body + '</div>'
      + '<div class="fin-foot"><button class="hy-btn" type="button" data-add="' + sec + '">' + S.add + '</button>' + extra + '</div></section>';
  }
  function fundsCard() {
    var v = st.profile.available_funds;
    return '<section class="hy-card"><h3 class="hy-card-title">可動用資金</h3><p class="hy-note">隨時能拿來用的錢（活存、短期存款），算備用金月數用。</p>'
      + '<div class="fin-row"><label class="fin-field" for="finFunds"><span>金額（元）</span><input id="finFunds" type="number" inputmode="decimal" min="0" step="any" value="' + e(v == null ? '' : v) + '"></label></div></section>';
  }
  function goalCard() {
    var g = st.profile.goal || {};
    return '<section class="hy-card"><h3 class="hy-card-title">目標設定</h3><p class="hy-note">Buffett 依這個目標寫規劃。</p><div class="fin-goal">'
      + '<label class="fin-field" for="finGoalAmount"><span>投入金額（元）</span><input id="finGoalAmount" type="number" inputmode="decimal" min="0" step="any" value="' + e(g.amount == null ? '' : g.amount) + '" placeholder="例：100000"></label>'
      + '<label class="fin-field" for="finGoalDeadline"><span>期限</span><input id="finGoalDeadline" type="date" value="' + e(g.deadline || '') + '"></label>'
      + '<label class="fin-field" for="finGoalTarget"><span>目標</span><input id="finGoalTarget" type="text" maxlength="200" value="' + e(g.target || '') + '" placeholder="例：現金流轉正"></label>'
      + '</div></section>';
  }

  function renderMetrics() {
    var el = root.querySelector('#finMetrics');
    if (!el || !st.profile) return;
    var m = calc.computeMetrics(st.profile), miss = calc.missingInputs(st.profile);
    var cells = METRICS.map(function (d) {
      var v = m[d[0]], lack = v === null ? NEEDS[d[0]].filter(function (k) { return miss.indexOf(k) >= 0; }) : [];
      var tone = d[0] === 'net_cash_flow' && v !== null ? (v < 0 ? ' is-bad' : ' is-good') : '';
      return '<div class="fin-metric"><div class="fin-metric-label">' + d[1] + '</div><div class="fin-metric-value' + tone + '">' + fmt(v, d[2]) + '</div>'
        + '<div class="fin-metric-hint">' + (lack.length ? '缺：' + lack.map(function (k) { return NEED_LABEL[k]; }).join('、') : (v === null ? '分母是 0，無法計算' : d[3])) + '</div></div>';
    }).join('');
    el.innerHTML = '<div class="hy-card-head"><h3 class="hy-card-title">現在的財務狀況</h3><span class="hy-note">每月；邊填邊算</span></div><div class="fin-metrics">' + cells + '</div>';
  }

  function planBody(p) {
    function list(items) { return items && items.length ? '<ul>' + items.map(function (x) { return '<li>' + e(x) + '</li>'; }).join('') + '</ul>' : '<span class="hy-note">（沒寫）</span>'; }
    return (p.summary ? '<p class="fin-plan-summary">' + e(p.summary) + '</p>' : '')
      + '<dl class="hy-kv"><dt>策略</dt><dd>' + e(p.strategy).replace(/\n/g, '<br>') + '</dd><dt>理由</dt><dd>' + list(p.reasons) + '</dd>'
      + '<dt>下一步</dt><dd>' + list(p.next_steps) + '</dd><dt>更新</dt><dd>' + e(taipei(p.created_at)) + '・第 ' + p.version + ' 版</dd></dl>';
  }
  function renderPlan() {
    var el = root.querySelector('#finPlan');
    if (!el) return;
    var p = st.plan;
    var html = '<div class="hy-card-head"><h3 class="hy-card-title">Buffett 最新規劃</h3>' + (p ? '<span class="hy-pill" data-s="ai">第 ' + p.version + ' 版</span>' : '<span class="hy-pill" data-s="wait">還沒有</span>') + '</div>';
    html += p ? planBody(p) : '<div class="hy-empty" style="margin-top:12px">Buffett 還沒寫規劃。先把資料存好，再請 Buffett 讀取並寫回規劃。</div>';
    if (st.planCount > 1) {
      html += '<details class="fin-history" id="finHistory"' + (st.history ? ' open' : '') + '><summary>看歷次版本（共 ' + st.planCount + ' 版）</summary>';
      if (st.history === 'error') html += '<p class="hy-note">讀不到歷次版本，稍後再試。</p>';
      else if (st.history) html += st.history.slice(1).map(function (v) { return '<div class="fin-old">' + planBody(v) + '</div>'; }).join('');
      else html += '<p class="hy-note">載入中…</p>';
      html += '</details>';
    }
    el.innerHTML = html;
    var d = el.querySelector('#finHistory');
    if (d) d.addEventListener('toggle', function () { if (d.open && !st.history) loadHistory(); });
  }

  function changed() { st.dirty = true; st.saveError = ''; renderMetrics(); renderSaveBar(); }
  function parseNum(v) { if (v === '' || v == null) return null; var n = Number(v); return isFinite(n) ? n : null; }
  function bindForms() {
    root.querySelectorAll('input[data-sec]').forEach(function (inp) {
      inp.addEventListener(inp.type === 'checkbox' ? 'change' : 'input', function () {
        var row = st.profile[inp.dataset.sec][+inp.dataset.i];
        row[inp.dataset.k] = inp.type === 'checkbox' ? inp.checked : (inp.dataset.t === 'num' ? parseNum(inp.value) : inp.value);
        changed();
      });
    });
    root.querySelectorAll('[data-add]').forEach(function (b) {
      b.addEventListener('click', function () {
        var sec = b.dataset.add, row = { id: rid(), name: '' };
        SECTIONS[sec].fields.forEach(function (f) { if (f[0] !== 'name') row[f[0]] = f[2] === 'check' ? false : (f[2] === 'num' ? null : ''); });
        if (sec === 'debts') st.profile.no_debt = false;
        st.profile[sec].push(row); st.dirty = true; render();
        var last = root.querySelectorAll('.fin-sec[data-sec="' + sec + '"] .fin-row');
        var first = last.length && last[last.length - 1].querySelector('input');
        if (first) first.focus();
      });
    });
    root.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () { st.profile[b.dataset.del].splice(+b.dataset.i, 1); st.dirty = true; render(); });
    });
    var nd = root.querySelector('#finNoDebt');
    if (nd) nd.addEventListener('change', function () { st.profile.no_debt = nd.checked; changed(); });
    var funds = root.querySelector('#finFunds');
    funds.addEventListener('input', function () { st.profile.available_funds = parseNum(funds.value); changed(); });
    var g = st.profile.goal;
    root.querySelector('#finGoalAmount').addEventListener('input', function (ev) { g.amount = parseNum(ev.target.value); changed(); });
    root.querySelector('#finGoalDeadline').addEventListener('input', function (ev) { g.deadline = ev.target.value; changed(); });
    root.querySelector('#finGoalTarget').addEventListener('input', function (ev) { g.target = ev.target.value; changed(); });
  }

  window.addEventListener('beforeunload', function (ev) { if (st.dirty) { ev.preventDefault(); ev.returnValue = ''; } });
  // 分頁第一次打開才讀資料。
  var tab = document.querySelector('.tab[data-tab="finance"]');
  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () { document.body.classList.toggle('fin-active', t === tab); });
  });
  if (tab) tab.addEventListener('click', function () { if (!st.loaded && !st.loading) load(); });
  if (tab && tab.classList.contains('active')) load();

})();
