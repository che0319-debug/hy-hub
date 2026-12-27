// 本週總結：優先吃 week-summary；404 時用既有行程與日記組合，不噴錯。
import { highlightEvents, lifeDomainOf, LIFE_DOMAINS } from './filters.mjs'
import { domainHours } from './lifeStats.mjs'
import { addDays, weekdayUtc } from './time.mjs'

const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六']

export function weekdayLabelFull(ymd) {
  return `週${WEEKDAY[weekdayUtc(ymd)]}`
}

function asList(value) {
  return Array.isArray(value) ? value : []
}

export function extractWeekMeta(payload) {
  if (!payload || payload.error) return { footprints: [], warnings: [] }
  return {
    footprints: asList(payload.footprints),
    warnings: asList(payload.warnings),
  }
}

export function footprintForDay(footprints, ymd, fallbackHighlight = '') {
  const hit = asList(footprints).find(row => row?.date === ymd)
  if (hit) {
    return {
      date: ymd,
      weekday_label: hit.weekday_label || weekdayLabelFull(ymd),
      highlight: hit.highlight || fallbackHighlight || '這天行程較少',
    }
  }
  return {
    date: ymd,
    weekday_label: weekdayLabelFull(ymd),
    highlight: fallbackHighlight || '這天行程較少',
  }
}

function itemFromEvent(ev) {
  return {
    date: ev.date,
    weekday_label: ev.weekday_label || weekdayLabelFull(ev.date),
    title: ev.title,
    source: lifeDomainOf(ev),
  }
}

function isCapability(ev) {
  const domain = lifeDomainOf(ev)
  return domain === 'work' || domain === 'side' || /會議|簡報|開發|課程|研究|工研院/.test(ev.title || '')
}

function isExperience(ev) {
  const domain = lifeDomainOf(ev)
  return domain === 'family' || domain === 'personal' || /skin\s*bar|健檢|健身|走走|採買|保養/i.test(ev.title || '')
}

export function fallbackWeekSummary({
  weekStart,
  weekDays = [],
  weekEvents = [],
  lifeLogs = [],
  nextWeekRows = [],
  nextWeekNote = '',
} = {}) {
  const start = weekStart || weekDays[0] || ''
  const days = weekDays.length
    ? weekDays
    : (start ? Array.from({ length: 7 }, (_, i) => addDays(start, i)) : [])
  const highlights = highlightEvents(weekEvents).filter(ev => days.includes(ev.date) && !ev.allDay)
  const footprints = days.map(day => {
    const rows = highlights.filter(ev => ev.date === day)
    const logs = asList(lifeLogs).filter(log => (log.date || log.day) === day)
    const bits = []
    if (rows[0]) bits.push(rows.slice(0, 2).map(ev => ev.title).join('、'))
    if (logs[0]) bits.push(`足跡：${logs[0].title || logs[0].text || '生活紀錄'}`)
    return {
      date: day,
      weekday_label: weekdayLabelFull(day),
      highlight: bits.join('；') || '這天行程較少',
    }
  })
  const capabilityItems = highlights.filter(isCapability).slice(0, 6).map(itemFromEvent)
  const experienceItems = highlights.filter(isExperience).slice(0, 6).map(itemFromEvent)
  const hours = domainHours(weekEvents, [], { dates: days })
  const totalMin = hours.reduce((n, row) => n + (row.minutes || 0), 0) || 1
  const buckets = hours.map(row => ({
    domain: row.id,
    label: row.label,
    count: row.count,
    minutes: row.minutes,
    hours: row.hours,
    pct: Math.round(((row.minutes || 0) / totalMin) * 1000) / 10,
  }))
  const capText = capabilityItems.length
    ? `這週能力面主要推進在${capabilityItems.slice(0, 2).map(item => item.title).join('、')}。`
    : '這週能力面還沒有明顯推進紀錄。'
  const expText = experienceItems.length
    ? `這週體驗面留下了${experienceItems.slice(0, 2).map(item => item.title).join('、')}。`
    : '這週體驗面還沒有特別留下的片段。'
  return {
    source: 'fallback',
    week_start: start || days[0] || '',
    week_end: days[6] || (start ? addDays(start, 6) : ''),
    footprints,
    week_review: `${capText} ${expText}`,
    capability_growth: { summary: capText, items: capabilityItems },
    experience_growth: { summary: expText, items: experienceItems },
    time_distribution: {
      summary: buckets.some(b => b.count) ? '依本週真實行程估算時間分配。' : '這週還沒有可統計的行程時數。',
      buckets,
    },
    next_week: {
      rows: asList(nextWeekRows).slice(0, 6),
      note: nextWeekNote || (nextWeekRows.length ? '' : '下週還沒有特別行程。'),
    },
    life_logs: asList(lifeLogs),
  }
}

export function normalizeWeekSummary(payload, fallbackInput = {}) {
  if (!payload || payload.missing || payload.error) return fallbackWeekSummary(fallbackInput)
  const fallback = fallbackWeekSummary(fallbackInput)
  const footprints = asList(payload.footprints).length ? payload.footprints : fallback.footprints
  const capability = payload.capability_growth && typeof payload.capability_growth === 'object'
    ? {
      summary: payload.capability_growth.summary || fallback.capability_growth.summary,
      items: asList(payload.capability_growth.items),
    }
    : fallback.capability_growth
  const experience = payload.experience_growth && typeof payload.experience_growth === 'object'
    ? {
      summary: payload.experience_growth.summary || fallback.experience_growth.summary,
      items: asList(payload.experience_growth.items),
    }
    : fallback.experience_growth
  const buckets = asList(payload.time_distribution?.buckets)
  const time = buckets.length
    ? {
      summary: payload.time_distribution.summary || fallback.time_distribution.summary,
      buckets: buckets.map(row => ({
        domain: row.domain,
        label: row.label || LIFE_DOMAINS.find(d => d.id === row.domain)?.label || row.domain,
        count: Number(row.count) || 0,
        minutes: Number(row.minutes) || 0,
        hours: Number(row.hours) || 0,
        pct: Number(row.pct) || 0,
      })),
    }
    : fallback.time_distribution
  const nextRows = asList(payload.next_week?.rows)
  return {
    source: 'live',
    week_start: payload.week_start || fallback.week_start,
    week_end: payload.week_end || fallback.week_end,
    footprints,
    week_review: payload.week_review || fallback.week_review,
    capability_growth: capability,
    experience_growth: experience,
    time_distribution: time,
    next_week: {
      rows: nextRows.length ? nextRows : fallback.next_week.rows,
      note: payload.next_week?.note || fallback.next_week.note,
    },
    life_logs: asList(payload.life_logs).length ? payload.life_logs : fallback.life_logs,
  }
}

export function mergeFootprints(primary, secondary) {
  const map = new Map()
  for (const row of [...asList(secondary), ...asList(primary)]) {
    if (!row?.date) continue
    map.set(row.date, {
      date: row.date,
      weekday_label: row.weekday_label || weekdayLabelFull(row.date),
      highlight: row.highlight || '',
    })
  }
  return [...map.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)))
}
