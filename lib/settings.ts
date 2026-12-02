'use client'

import { useCallback, useEffect, useState } from 'react'

const KEY = 'zudui:settings'

export type Settings = { theme: 'light' | 'dark'; notify: boolean }

const DEFAULTS: Settings = { theme: 'light', notify: true }

function applyTheme(t: Settings['theme']) {
  document.documentElement.classList.toggle('dark', t === 'dark')
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) {
        const v = { ...DEFAULTS, ...JSON.parse(raw) } as Settings
        setSettings(v)
        applyTheme(v.theme)
      }
    } catch {}
  }, [])

  const update = useCallback(
    (patch: Partial<Settings>) => {
      const next = { ...settings, ...patch }
      setSettings(next)
      applyTheme(next.theme)
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
      } catch {}
    },
    [settings],
  )

  return { settings, update }
}
