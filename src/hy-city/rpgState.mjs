// RPG 雙經驗條、世界狀態與彩蛋。404 時給零值預設，不報錯。

export const RPG_WEATHERS = ['sunny', 'breezy', 'light_rain', 'fireworks']

function emptyBar() {
  return { value: 0, progress_pct: 0, rank_label: '見習冒險者', weekly_cap: 40 }
}

function normalizeBar(raw) {
  const cap = Math.max(1, Number(raw?.weekly_cap) || 40)
  const value = Math.max(0, Number(raw?.value) || 0)
  const pct = raw?.progress_pct != null
    ? Math.max(0, Math.min(100, Number(raw.progress_pct) || 0))
    : Math.min(100, Math.round(value * 100 / cap))
  return {
    value,
    progress_pct: pct,
    rank_label: String(raw?.rank_label || '見習冒險者'),
    weekly_cap: cap,
  }
}

export function fallbackRpgState(date = '') {
  return {
    date,
    missing: true,
    xp: { capability: emptyBar(), experience: emptyBar() },
    world_state: {
      weather: 'sunny',
      gym_cobweb: false,
      status_line: '城市還醒著，你走多少都算數。',
    },
    easter_eggs: [],
    diary_ready: false,
  }
}

export function normalizeEgg(raw) {
  if (!raw?.egg_id) return null
  return {
    egg_id: String(raw.egg_id),
    type: String(raw.type || 'daily_chest'),
    title: String(raw.title || '角落彩蛋'),
    description: String(raw.description || '打開只會得到一句溫柔的旁白。'),
    claimed: !!raw.claimed,
  }
}

export function normalizeRpgState(payload, date = '') {
  if (!payload || payload.missing) return fallbackRpgState(date || payload?.date || '')
  const weather = RPG_WEATHERS.includes(payload?.world_state?.weather)
    ? payload.world_state.weather
    : 'sunny'
  return {
    date: payload.date || date,
    missing: false,
    week_start: payload.week_start || '',
    week_end: payload.week_end || '',
    xp: {
      capability: normalizeBar(payload?.xp?.capability),
      experience: normalizeBar(payload?.xp?.experience),
    },
    world_state: {
      weather,
      gym_cobweb: !!payload?.world_state?.gym_cobweb,
      status_line: String(payload?.world_state?.status_line || '城市還醒著，你走多少都算數。'),
    },
    easter_eggs: (Array.isArray(payload.easter_eggs) ? payload.easter_eggs : []).map(normalizeEgg).filter(Boolean),
    diary_ready: !!payload.diary_ready,
  }
}

export function applyXpDelta(xp, delta) {
  const next = {
    capability: { ...(xp?.capability || emptyBar()) },
    experience: { ...(xp?.experience || emptyBar()) },
  }
  for (const key of ['capability', 'experience']) {
    const add = Number(delta?.[key]) || 0
    if (!add) continue
    const cap = Math.max(1, Number(next[key].weekly_cap) || 40)
    next[key].value = Math.max(0, (Number(next[key].value) || 0) + add)
    next[key].progress_pct = Math.min(100, Math.round(next[key].value * 100 / cap))
  }
  return next
}

export function unclaimedEggs(eggs) {
  return (Array.isArray(eggs) ? eggs : []).filter(egg => egg && !egg.claimed)
}

export function markEggClaimed(eggs, eggId) {
  return (Array.isArray(eggs) ? eggs : []).map(egg => (
    egg.egg_id === eggId ? { ...egg, claimed: true } : egg
  ))
}

export function xpToastText(delta, fallback = '') {
  const exp = Number(delta?.experience) || 0
  const cap = Number(delta?.capability) || 0
  const parts = []
  if (exp) parts.push(`體驗 +${exp}`)
  if (cap) parts.push(`能力 +${cap}`)
  return parts.join('、') || fallback
}
