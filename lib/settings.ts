'use client'

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'

const KEY = 'zudui:settings'
let transient = ''

export type Settings = { theme: 'light' | 'dark'; notify: boolean; shuffleSound: boolean }
const DEFAULTS: Settings = { theme: 'light', notify: true, shuffleSound: true }

function subscribe(onChange: () => void) {
  window.addEventListener(KEY, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(KEY, onChange)
    window.removeEventListener('storage', onChange)
  }
}

function readSettings() {
  try {
    return transient || localStorage.getItem(KEY) || ''
  } catch {
    return transient
  }
}

export function useSettings() {
  const raw = useSyncExternalStore(subscribe, readSettings, () => '')
  const settings = useMemo<Settings>(() => {
    try {
      return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS
    } catch {
      return DEFAULTS
    }
  }, [raw])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark')
  }, [settings.theme])

  const update = useCallback((patch: Partial<Settings>) => {
    const next = JSON.stringify({ ...settings, ...patch })
    try {
      localStorage.setItem(KEY, next)
      transient = ''
    } catch {
      transient = next
    }
    window.dispatchEvent(new Event(KEY))
  }, [settings])

  return { settings, update }
}
