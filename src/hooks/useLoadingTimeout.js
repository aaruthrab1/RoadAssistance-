import { useEffect, useState } from 'react'

import { LOADING_MAX_MS } from '../lib/loadingMessages'

/** Caps visible loading UI — after maxMs, loading is treated as done (show content/error/empty). */
export function useLoadingTimeout(isLoading, maxMs = LOADING_MAX_MS) {
  const [pastDeadline, setPastDeadline] = useState(false)

  useEffect(() => {
    if (!isLoading) {
      setPastDeadline(false)
      return undefined
    }

    setPastDeadline(false)
    const timer = window.setTimeout(() => setPastDeadline(true), maxMs)
    return () => window.clearTimeout(timer)
  }, [isLoading, maxMs])

  return {
    showLoading: Boolean(isLoading) && !pastDeadline,
    pastDeadline,
  }
}
