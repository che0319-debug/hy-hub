import { useEffect, useState } from 'react'
import { isMobileWidth } from './mobileHome.mjs'

export default function useMobileViewport() {
  const [mobile, setMobile] = useState(() => (
    typeof window !== 'undefined' ? isMobileWidth(window.innerWidth) : false
  ))

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const sync = () => setMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  return mobile
}
