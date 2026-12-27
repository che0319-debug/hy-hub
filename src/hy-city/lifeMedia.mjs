// 隨手記拍照／語音：轉 base64、組 payload，失敗時讓使用者改打字。

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result || '')
      const comma = text.indexOf(',')
      resolve(comma >= 0 ? text.slice(comma + 1) : text)
    }
    reader.onerror = () => reject(reader.error || new Error('讀檔失敗'))
    reader.readAsDataURL(blob)
  })
}

export function photoContentType(file) {
  const type = String(file?.type || '').toLowerCase()
  if (type === 'image/png' || type === 'image/webp' || type === 'image/jpeg') return type
  if (type === 'image/jpg') return 'image/jpeg'
  return 'image/jpeg'
}

export async function photoPayloadFromFile(file) {
  if (!file) return null
  return {
    file,
    image_base64: await blobToBase64(file),
    content_type: photoContentType(file),
  }
}

export function canRecordAudio() {
  return typeof window !== 'undefined'
    && !!window.MediaRecorder
    && !!navigator?.mediaDevices?.getUserMedia
}

export function pickRecorderMime() {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return ''
  return types.find(type => MediaRecorder.isTypeSupported(type)) || ''
}

export function audioFilename(mime) {
  if (String(mime).includes('mp4')) return 'clip.m4a'
  if (String(mime).includes('ogg')) return 'clip.ogg'
  if (String(mime).includes('wav')) return 'clip.wav'
  return 'clip.webm'
}

export function resolveMediaUrl(photoUrl, apiBase = '') {
  const raw = String(photoUrl || '')
  if (!raw) return ''
  if (/^https?:\/\//.test(raw) || raw.startsWith('blob:') || raw.startsWith('data:')) return raw
  return `${apiBase || ''}${raw.startsWith('/') ? raw : `/${raw}`}`
}
