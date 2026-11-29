import {
  FILL_TYPE,
  SAVE_REQUEST_TYPE,
  acceptHeightMessage,
  acceptReadyMessage,
  acceptResponseMessage,
  buildSrcdoc,
  chooseWeek,
  compactLatestLine,
  ensureWeeklyFields,
  fillWeekSelect,
  isWeeklyTabActive,
  localApiBase,
  normalizeISOWeek,
  officeStatusLine,
  pendingFillFields,
  readRequestHeaders,
  replaceWeekSearch,
  resolveOwner,
  responseRequestHeaders,
  taipeiISOWeek,
  weekFromSearch,
} from './weekly-embed-bridge.js';

const state = {
  owner: 'hy',
  currentWeek: '',
  selectedWeek: '',
  requestedWeek: '',
  request: 0,
  loaded: false,
  pendingFields: null,
};

function apiBase() {
  let stored = '';
  try { stored = window.localStorage.getItem('hy_weekly_api') || ''; } catch (error) { stored = ''; }
  return localApiBase(window.API || '', window.location.search, stored);
}

const REASONS = {
  unauthorized: '請重新登入後再送出',
  bot_cannot_submit: '只有你本人可以送出回應',
  bad_fields: '回應欄位不完整，沒有送出',
  not_uploaded: '這週的週報還沒放上來',
  payload_too_large: '內容太大，沒有送出',
};

function boot() {
  state.owner = resolveOwner(window.WEEKLY_EMBED_OWNER);
  state.currentWeek = taipeiISOWeek(new Date());
  state.requestedWeek = weekFromSearch(window.location.search);
  const params = new URLSearchParams(window.location.search);
  const weeklyTab = document.querySelector('[data-tab="weekly"]');
  const frame = document.getElementById('weeklyFrame');
  if (!weeklyTab || !frame) return;
  frame.setAttribute('sandbox', 'allow-scripts allow-forms');
  frame.setAttribute('referrerpolicy', 'no-referrer');
  frame.setAttribute('scrolling', 'no');
  frame.style.overflow = 'hidden';
  if (params.get('tab') === 'weekly') {
    document.querySelectorAll('.tab').forEach((item) => item.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach((item) => item.classList.remove('active'));
    weeklyTab.classList.add('active');
    document.getElementById('tab-weekly').classList.add('active');
    state.loaded = true;
    loadList();
  }
  weeklyTab.addEventListener('click', () => {
    if (state.loaded) return;
    state.loaded = true;
    loadList();
  });
  window.addEventListener('message', onFrameMessage);
  bindHeaderButtons();
}

function bindHeaderButtons() {
  const saveBtn = document.getElementById('saveBtn');
  if (saveBtn) {
    saveBtn.addEventListener('click', (event) => {
      if (!isWeeklyTabActive(document)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      requestIframeSave();
    }, true);
  }
  const refreshBtn = document.getElementById('refreshBtn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      if (!isWeeklyTabActive(document)) return;
      if (state.selectedWeek) loadWeek(state.selectedWeek);
      else loadList();
    });
  }
}

function requestIframeSave() {
  const frame = document.getElementById('weeklyFrame');
  if (!frame || frame.hidden || !frame.contentWindow || !state.selectedWeek) {
    window.showToast('週報還沒載入，沒有送出', 'error');
    return;
  }
  frame.contentWindow.postMessage({ type: SAVE_REQUEST_TYPE }, '*');
}

function fillIframe(frame, fields) {
  if (!frame || !frame.contentWindow || !fields) return;
  frame.contentWindow.postMessage({ type: FILL_TYPE, fields }, '*');
}

function syncWeekParam(week) {
  if (!normalizeISOWeek(week) || typeof history === 'undefined' || typeof history.replaceState !== 'function') return;
  try {
    const next = replaceWeekSearch(window.location.search, week);
    const current = String(window.location.search || '').replace(/^\?/, '');
    if (next === current) return;
    const hash = window.location.hash || '';
    history.replaceState(history.state, '', window.location.pathname + (next ? '?' + next : '') + hash);
  } catch (error) {
    return;
  }
}

function ensureWeekMenu() {
  const existing = document.getElementById('weeklySelect');
  if (existing) return existing;
  const content = document.getElementById('weeklyContent');
  if (!content) return null;
  const toolbar = document.createElement('div');
  toolbar.className = 'weekly-toolbar';
  toolbar.id = 'weeklyToolbar';
  const label = document.createElement('label');
  label.htmlFor = 'weeklySelect';
  label.textContent = '週次';
  const select = document.createElement('select');
  select.id = 'weeklySelect';
  select.className = 'weekly-select';
  select.addEventListener('change', () => {
    const picked = normalizeISOWeek(select.value);
    if (!picked || picked === state.selectedWeek) return;
    state.requestedWeek = picked;
    loadWeek(picked);
  });
  toolbar.appendChild(label);
  toolbar.appendChild(select);
  content.insertBefore(toolbar, content.firstChild);
  return select;
}

function renderWeekMenu(weeks, selected) {
  const select = ensureWeekMenu();
  if (!select) return;
  fillWeekSelect(select, weeks, selected);
}

async function loadList() {
  try {
    const response = await fetch(apiBase() + '/api/weekly-embed/list?owner=' + encodeURIComponent(state.owner), {
      cache: 'no-store',
      headers: readRequestHeaders(window),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    const serverCurrent = normalizeISOWeek(data && data.current_week) || state.currentWeek;
    state.currentWeek = serverCurrent;
    const weeks = data && Array.isArray(data.weeks) ? data.weeks : [];
    const week = chooseWeek({
      requestedWeek: state.requestedWeek,
      currentWeek: serverCurrent,
      weeks,
    });
    renderWeekMenu(weeks, week);
    loadWeek(week);
  } catch (error) {
    showStatus('週報沒有載入。請重新登入後再試。');
    window.console.error('[weekly]', error);
  }
}

async function loadWeek(week) {
  const picked = normalizeISOWeek(week);
  if (!picked) return;
  state.selectedWeek = picked;
  state.requestedWeek = picked;
  syncWeekParam(picked);
  const token = ++state.request;
  const frame = document.getElementById('weeklyFrame');
  resetFrame(frame);
  document.getElementById('weeklyEmpty').hidden = true;
  document.getElementById('weeklyLatest').hidden = true;
  renderOffice(null);
  showStatus('載入中…');
  let response;
  try {
    response = await fetch(apiBase() + '/api/weekly-embed?owner=' + encodeURIComponent(state.owner) + '&week=' + encodeURIComponent(picked), {
      cache: 'no-store',
      headers: readRequestHeaders(window),
    });
  } catch (error) {
    if (token !== state.request) return;
    showStatus('載入失敗');
    window.console.error('[weekly]', error);
    return;
  }
  if (token !== state.request) return;
  const data = await response.json().catch(() => ({}));
  if (response.status === 404 && data.reason === 'not_uploaded') {
    showNotUploaded(picked);
    return;
  }
  if (!response.ok || data.ok === false) {
    showStatus('載入失敗');
    window.showToast('週報沒有載入', 'error');
    return;
  }
  showReport(data);
}

function resetFrame(frame) {
  frame.hidden = true;
  frame.removeAttribute('srcdoc');
  frame.style.height = '0px';
  frame.style.overflow = 'hidden';
  frame.setAttribute('scrolling', 'no');
}

function showStatus(text) {
  const status = document.getElementById('weeklyStatus');
  status.hidden = !text;
  status.textContent = text || '';
}

function showNotUploaded(week) {
  showStatus('');
  document.getElementById('weeklyFrame').hidden = true;
  document.getElementById('weeklyLatest').hidden = true;
  renderOffice(null);
  const empty = document.getElementById('weeklyEmpty');
  empty.hidden = false;
  document.getElementById('weeklyEmptyTitle').textContent = '本週週報還沒放上來（' + week + '）';
  document.getElementById('weeklyEmptyBody').textContent = '等這週的週報上傳後，重新整理這頁就會出現。';
}

function showReport(data) {
  document.getElementById('weeklyEmpty').hidden = true;
  showStatus('');
  renderLatest(data.latest);
  renderOffice(data.office);
  const frame = document.getElementById('weeklyFrame');
  state.pendingFields = pendingFillFields(data.latest);
  frame.onload = () => {
    if (state.selectedWeek !== data.week) return;
    fillIframe(frame, state.pendingFields);
  };
  frame.hidden = false;
  frame.srcdoc = buildSrcdoc(data.html || '', state.pendingFields);
}

function renderLatest(latest) {
  const box = document.getElementById('weeklyLatest');
  const line = compactLatestLine(latest);
  if (!line) {
    box.hidden = true;
    box.textContent = '';
    return;
  }
  box.hidden = false;
  box.textContent = line;
}

function renderOffice(office) {
  const box = document.getElementById('weeklyOffice');
  if (!box) return;
  const line = officeStatusLine(office);
  if (!line) {
    box.hidden = true;
    box.textContent = '';
    return;
  }
  box.hidden = false;
  box.textContent = line;
}

function onFrameMessage(event) {
  const frame = document.getElementById('weeklyFrame');
  if (!frame || !frame.contentWindow) return;
  const height = acceptHeightMessage(event, frame.contentWindow);
  if (height) {
    frame.style.height = height + 'px';
    frame.style.overflow = 'hidden';
    frame.setAttribute('scrolling', 'no');
    return;
  }
  if (acceptReadyMessage(event, frame.contentWindow)) {
    fillIframe(frame, state.pendingFields);
    return;
  }
  const accepted = acceptResponseMessage(event, frame.contentWindow, {
    week: state.selectedWeek,
    owner: state.owner,
  });
  if (!accepted) return;
  if (accepted.rejected === 'owner_mismatch') {
    window.showToast('這份週報的 owner 和這個頁面不符，沒有送出', 'error');
    return;
  }
  sendResponse(accepted);
}

async function sendResponse(accepted) {
  const fields = ensureWeeklyFields(accepted.fields);
  try {
    const response = await fetch(apiBase() + '/api/weekly-embed/responses', {
      method: 'POST',
      headers: responseRequestHeaders(window),
      body: JSON.stringify({ week: accepted.week, owner: state.owner, fields }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok === false) {
      window.showToast(REASONS[data.reason] || '沒有送出', 'error');
      return;
    }
    window.showToast('已儲存', 'success');
    state.pendingFields = pendingFillFields(data.latest);
    renderLatest(data.latest);
    renderOffice(data.office);
  } catch (error) {
    window.showToast('沒有送出', 'error');
    window.console.error('[weekly]', error);
  }
}

boot();
