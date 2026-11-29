import test from 'node:test'
import assert from 'node:assert/strict'

function pageDom() {
  const byId = new Map()
  function createElement(tag) {
    let idValue = ''
    const el = {
      tag,
      className: '',
      htmlFor: '',
      hidden: false,
      textContent: '',
      value: '',
      srcdoc: '',
      children: [],
      style: {},
      attrs: {},
      listeners: {},
      contentWindow: null,
      onload: null,
      ownerDocument: null,
    }
    Object.defineProperty(el, 'id', {
      get() { return idValue },
      set(value) {
        if (idValue) byId.delete(idValue)
        idValue = value || ''
        if (idValue) byId.set(idValue, el)
      },
    })
    Object.defineProperty(el, 'firstChild', {
      get() { return el.children[0] || null },
    })
    el.classList = {
      add(name) {
        if (!el.classList.contains(name)) el.className = (el.className + ' ' + name).trim()
      },
      remove(name) {
        el.className = el.className.split(/\s+/).filter((item) => item && item !== name).join(' ')
      },
      contains(name) { return el.className.split(/\s+/).includes(name) },
    }
    el.setAttribute = (name, value) => { el.attrs[name] = value }
    el.removeAttribute = (name) => { delete el.attrs[name] }
    el.addEventListener = (type, fn) => {
      el.listeners[type] = el.listeners[type] || []
      el.listeners[type].push(fn)
    }
    el.appendChild = (child) => {
      el.children.push(child)
      return child
    }
    el.insertBefore = (child, before) => {
      const index = el.children.indexOf(before)
      if (index < 0) el.children.push(child)
      else el.children.splice(index, 0, child)
      return child
    }
    el.removeChild = (child) => {
      const index = el.children.indexOf(child)
      if (index >= 0) el.children.splice(index, 1)
      return child
    }
    el.replaceChildren = (...nodes) => {
      el.children = []
      for (const node of nodes) el.appendChild(node)
    }
    return el
  }

  const document = {
    createElement(tag) {
      const el = createElement(tag)
      el.ownerDocument = document
      return el
    },
    getElementById(id) { return byId.get(id) || null },
    querySelector(selector) {
      return walk(body).find((el) => matches(el, selector)) || null
    },
    querySelectorAll(selector) {
      return walk(body).filter((el) => matches(el, selector))
    },
  }

  function matches(el, selector) {
    if (selector === '[data-tab="weekly"]') return el.attrs['data-tab'] === 'weekly'
    if (selector === '.tab') return el.classList.contains('tab')
    if (selector === '.tab-content') return el.classList.contains('tab-content')
    return false
  }
  function walk(el, out = []) {
    out.push(el)
    for (const child of el.children) walk(child, out)
    return out
  }

  const body = createElement('body')
  const weeklyTab = document.createElement('div')
  weeklyTab.className = 'tab'
  weeklyTab.attrs['data-tab'] = 'weekly'
  const tabWeekly = document.createElement('div')
  tabWeekly.id = 'tab-weekly'
  tabWeekly.className = 'tab-content'
  const content = document.createElement('div')
  content.id = 'weeklyContent'
  const status = document.createElement('div')
  status.id = 'weeklyStatus'
  status.textContent = '載入中…'
  const empty = document.createElement('div')
  empty.id = 'weeklyEmpty'
  empty.hidden = true
  const emptyTitle = document.createElement('div')
  emptyTitle.id = 'weeklyEmptyTitle'
  const emptyBody = document.createElement('p')
  emptyBody.id = 'weeklyEmptyBody'
  empty.appendChild(emptyTitle)
  empty.appendChild(emptyBody)
  const latest = document.createElement('div')
  latest.id = 'weeklyLatest'
  latest.hidden = true
  const office = document.createElement('div')
  office.id = 'weeklyOffice'
  office.hidden = true
  const frame = document.createElement('iframe')
  frame.id = 'weeklyFrame'
  frame.hidden = true
  frame.contentWindow = {}
  content.appendChild(status)
  content.appendChild(empty)
  content.appendChild(latest)
  content.appendChild(office)
  content.appendChild(frame)
  tabWeekly.appendChild(content)
  body.appendChild(weeklyTab)
  body.appendChild(tabWeekly)
  const saveBtn = document.createElement('button')
  saveBtn.id = 'saveBtn'
  const refreshBtn = document.createElement('button')
  refreshBtn.id = 'refreshBtn'
  body.appendChild(saveBtn)
  body.appendChild(refreshBtn)

  return { document, body, frame, content, saveBtn }
}

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

test('family boot loads the previous uploaded week with getHeaders and can switch weeks', async () => {
  const { document, frame, content } = pageDom()
  const calls = []
  const toasts = []
  const listeners = []
  const location = {
    pathname: '/family-dashboard.html',
    search: '?tab=weekly',
    hash: '#kept',
  }
  const headers = { 'Cache-Control': 'no-store', Authorization: 'Bearer family-token' }
  globalThis.document = document
  globalThis.history = {
    state: { keep: true },
    replaceState(state, _title, url) {
      this.state = state
      const parsed = new URL(url, 'http://127.0.0.1')
      location.pathname = parsed.pathname
      location.search = parsed.search
      location.hash = parsed.hash
    },
  }
  globalThis.window = {
    WEEKLY_EMBED_OWNER: 'family',
    API: 'https://example.test',
    location,
    console,
    localStorage: { getItem() { return '' } },
    addEventListener(type, fn) { listeners.push({ type, fn }) },
    showToast(message) { toasts.push(message) },
    getHeaders(extra) {
      const next = Object.assign({}, headers)
      if (extra) Object.assign(next, extra)
      return next
    },
    postHeaders() {
      return this.getHeaders({ 'Content-Type': 'application/json' })
    },
  }
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options })
    if (String(url).includes('/api/weekly-embed/list')) {
      return jsonResponse({
        ok: true,
        current_week: '2026-W49',
        weeks: [
          { week: '2026-W48', title: '上週', has_response: true },
          { week: '2026-W47', title: '再上週', has_response: false },
        ],
      })
    }
    if (String(url).includes('/api/weekly-embed/responses')) {
      return jsonResponse({
        ok: true,
        latest: {
          submitted_at_taipei: '2026-11-28T10:00:00+08:00',
          submitted_by: 'family',
          fields: { D1: '2' },
        },
        office: null,
      })
    }
    if (String(url).includes('week=2026-W47')) {
      return jsonResponse({ ok: false, reason: 'not_uploaded' }, 404)
    }
    return jsonResponse({
      ok: true,
      week: '2026-W48',
      html: '<!doctype html><html><body><form id="weekly-response"></form></body></html>',
      latest: {
        submitted_at_taipei: '2026-11-28T10:00:00+08:00',
        submitted_by: 'family',
        fields: { D1: '2' },
      },
      office: null,
    })
  }

  await import('../public/hy-ui/weekly-embed-page.js')
  await waitFor(() => calls.some((call) => call.url.includes('week=2026-W48')))

  const list = calls.find((call) => call.url.includes('/list'))
  assert.match(list.url, /owner=family/)
  assert.equal(list.options.headers.Authorization, 'Bearer family-token')
  assert.equal(list.options.headers['Cache-Control'], 'no-store')
  const weekCall = calls.find((call) => call.url.includes('week=2026-W48') && !call.url.includes('/responses'))
  assert.equal(weekCall.options.headers.Authorization, 'Bearer family-token')

  const select = document.getElementById('weeklySelect')
  assert.ok(select)
  assert.equal(content.children[0].id, 'weeklyToolbar')
  assert.equal(select.className, 'weekly-select')
  assert.deepEqual(select.children.map((option) => option.value), ['2026-W48', '2026-W47'])
  assert.equal(select.value, '2026-W48')
  assert.equal(location.search, '?tab=weekly&week=2026-W48')
  assert.equal(location.hash, '#kept')
  assert.equal(frame.hidden, false)

  const onMessage = listeners.find((item) => item.type === 'message').fn
  onMessage({
    source: frame.contentWindow,
    data: { type: 'hy-weekly-response', week: '2026-W48', owner: 'family', fields: { D1: '2' } },
  })
  await waitFor(() => toasts.includes('已儲存'))
  const posted = calls.find((call) => call.url.includes('/responses'))
  assert.equal(posted.options.method, 'POST')
  assert.equal(posted.options.headers.Authorization, 'Bearer family-token')
  assert.equal(posted.options.headers['Content-Type'], 'application/json')
  assert.equal(JSON.parse(posted.options.body).week, '2026-W48')

  select.value = '2026-W47'
  select.listeners.change[0]()
  await waitFor(() => document.getElementById('weeklyEmpty').hidden === false)
  assert.match(document.getElementById('weeklyEmptyTitle').textContent, /2026-W47/)
  assert.equal(location.search, '?tab=weekly&week=2026-W47')
  assert.equal(content.children[0].id, 'weeklyToolbar')
})

async function waitFor(predicate) {
  for (let i = 0; i < 30; i += 1) {
    if (predicate()) return
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  throw new Error('timed out waiting for weekly page')
}
