// 同意推薦後必須二段確認，未按「確認寫入主曆」絕不送出。
import { recEndTime } from './recReview.mjs'
import { landmarkById } from './landmarks.mjs'

export function buildApproveDraft({ gap, rec } = {}) {
  if (!gap || !rec) return null
  const start = gap.start || rec.start || ''
  const end = recEndTime(gap, rec)
  return {
    title: rec.title,
    date: gap.date,
    start_time: start,
    end_time: end,
    description: rec.reason || rec.description || `HY City 推薦：${rec.title}`,
    location: landmarkById(rec.landmark).name,
    calendar: 'primary',
    all_day: false,
  }
}

export function approveRequestBody(draft) {
  if (!draft) return null
  const body = {
    confirmed_by_user: true,
    calendar: 'primary',
    title: draft.title,
    date: draft.date,
    description: draft.description || '',
    location: draft.location || '',
  }
  if (draft.all_day) body.all_day = true
  else {
    body.start_time = draft.start_time
    if (draft.end_time) body.end_time = draft.end_time
  }
  return body
}

export function canSubmitApprove({ confirmOpen, pressedConfirm } = {}) {
  return confirmOpen === true && pressedConfirm === true
}

export function approveSummary(draft) {
  if (!draft) return []
  return [
    { label: '標題', value: draft.title },
    { label: '日期', value: draft.date },
    { label: '時間', value: draft.all_day ? '整天' : `${draft.start_time}–${draft.end_time || ''}` },
    { label: '目標', value: '個人主曆 primary' },
  ]
}
