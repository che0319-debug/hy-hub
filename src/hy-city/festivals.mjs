// 依台灣日期偵測節慶。農曆節日用已知國定假日對照，不另接外部曆法 API。
const LUNAR_NEW_YEAR = {
  2025: '2025-01-29',
  2026: '2026-02-17',
  2027: '2027-02-06',
  2028: '2028-01-26',
}

const DRAGON_BOAT = { 2025: '2025-05-31', 2026: '2026-06-19', 2027: '2027-06-09', 2028: '2028-05-28' }
const MID_AUTUMN = { 2025: '2025-10-06', 2026: '2026-09-25', 2027: '2027-09-15', 2028: '2028-10-03' }
const QINGMING = { 2025: '2025-04-04', 2026: '2026-04-05', 2027: '2027-04-05', 2028: '2028-04-04' }

function yearOf(ymd) {
  return Number(String(ymd).slice(0, 4))
}

function inRange(ymd, start, end) {
  return ymd >= start && ymd <= end
}

function add(ymd, n) {
  const d = new Date(ymd + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function detectFestival(ymd) {
  const y = yearOf(ymd)
  const md = String(ymd).slice(5)
  const hits = []

  if (md === '01-01') hits.push({ id: 'newyear', name: '開國紀念日', decor: 'lantern', line: '新的一年，先把今天過得舒服就好。' })
  if (md === '12-31' || md === '01-01') hits.push({ id: 'eve', name: '跨年', decor: 'spark', line: '跨年的街上比較亮，記得留一點時間給自己。' })
  if (md === '02-28') hits.push({ id: 'peace', name: '和平紀念日', decor: 'lantern', line: '連假步調可以慢一點。' })
  if (md === '04-04' || ymd === QINGMING[y]) hits.push({ id: 'qingming', name: '兒童節／清明', decor: 'bloom', line: '春天連假，適合出門走走。' })
  if (md === '10-10') hits.push({ id: 'national', name: '國慶日', decor: 'lantern', line: '國慶連假，行程可以鬆一點。' })
  if (md === '12-25') hits.push({ id: 'christmas', name: '聖誕／行憲', decor: 'spark', line: '街上有燈，回家的路也可以慢慢走。' })

  const cny = LUNAR_NEW_YEAR[y]
  if (cny && inRange(ymd, add(cny, -1), add(cny, 4))) {
    hits.push({ id: 'cny', name: '農曆新年', decor: 'lantern', line: '過年好。今天想休息就休息，想出門再出門。' })
  }
  if (ymd === DRAGON_BOAT[y]) hits.push({ id: 'dragon', name: '端午', decor: 'bloom', line: '端午安康。吃飽了再安排下一步。' })
  if (ymd === MID_AUTUMN[y]) hits.push({ id: 'moon', name: '中秋', decor: 'spark', line: '月亮出來了，晚上留一點空白也好。' })

  // 連假：節日前後一天也給淡裝飾
  const primary = hits[0] || null
  if (!primary) {
    const neighbors = [add(ymd, -1), add(ymd, 1)].map(d => detectFestivalLite(d)).filter(Boolean)
    if (neighbors[0]) {
      return { id: 'holiday', name: '連假', decor: 'lantern', line: '連假期間，空檔可以拿來補一個小願望。', nearby: neighbors[0].name }
    }
  }
  return primary
}

function detectFestivalLite(ymd) {
  const y = yearOf(ymd)
  const md = String(ymd).slice(5)
  if (['01-01', '02-28', '10-10', '12-25', '12-31'].includes(md)) return { name: '節日' }
  if (LUNAR_NEW_YEAR[y] && inRange(ymd, LUNAR_NEW_YEAR[y], add(LUNAR_NEW_YEAR[y], 3))) return { name: '農曆新年' }
  if (ymd === DRAGON_BOAT[y] || ymd === MID_AUTUMN[y] || ymd === QINGMING[y]) return { name: '節日' }
  return null
}

export function festivalEggLine(festival, weather) {
  if (!festival) return ''
  if (weather?.raining) return `${festival.line} 下雨就撐傘慢慢走。`
  return festival.line
}
