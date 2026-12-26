// 手機行事曆：四曆篩選、週一切換、直向時間軸。
import { addDays, formatSpanTime, isPointTime, weekStartMonday, weekdayUtc } from './time.mjs'
import { lifeDomainOf, LIFE_DOMAINS } from './filters.mjs'
import { landmarkById } from './landmarks.mjs'
import { personById } from './cast.mjs'

export const CAL_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'personal', label: '個人' },
  { id: 'work', label: '本業' },
  { id: 'family', label: '家庭' },
  { id: 'side', label: '副業' },
]

export function filterEventsByDomain(events = [], domain = 'all') {
  const rows = Array.isArray(events) ? events : []
  if (!domain || domain === 'all') return rows
  return rows.filter(ev => lifeDomainOf(ev) === domain)
}

export function mondayWeekDays(ymd) {
  const start = weekStartMonday(ymd)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function shiftWeek(ymd, deltaWeeks) {
  return addDays(weekStartMonday(ymd), Number(deltaWeeks) * 7)
}

export function domainDots(events = []) {
  const seen = new Set((Array.isArray(events) ? events : []).map(ev => lifeDomainOf(ev)))
  return LIFE_DOMAINS.map(d => d.id).filter(id => seen.has(id))
}

export function weekdayLabel(ymd) {
  return ['日', '一', '二', '三', '四', '五', '六'][weekdayUtc(ymd)]
}

export function buildVerticalTimeline({
  events = [],
  gaps = [],
  recByGapId = {},
} = {}) {
  const rows = []
  for (const event of events) {
    if (!event || event.allDay) continue
    const botId = event.bot || landmarkById(event.landmark).bot
    rows.push({
      type: 'event',
      id: event.id || `${event.start}-${event.title}`,
      start: event.start,
      end: event.end,
      timeLabel: formatSpanTime(event.start, event.end),
      point: isPointTime(event.start, event.end) || !!event.lifeLog,
      lifeLog: !!event.lifeLog,
      title: event.title,
      domain: lifeDomainOf(event),
      landmark: event.landmark,
      place: event.location || landmarkById(event.landmark).name,
      botId,
      botName: personById(botId)?.name || 'HY',
      event,
    })
  }
  for (const gap of gaps) {
    rows.push({
      type: 'gap',
      id: gap.id,
      start: gap.start,
      end: gap.end,
      hours: gap.hours,
      rec: recByGapId?.[gap.id] || null,
      gap,
    })
  }
  return rows.sort((a, b) => String(a.start).localeCompare(String(b.start)))
}

export function eventsAtLandmark(events = [], logs = [], landmarkId) {
  const ev = (Array.isArray(events) ? events : []).filter(item => item.landmark === landmarkId)
  const lg = (Array.isArray(logs) ? logs : []).filter(item => item.landmark === landmarkId)
  return { events: ev, logs: lg }
}
