import { useState, useEffect, useCallback } from 'react'
import type { User } from '@supabase/supabase-js'
import { getProfile, saveProfile, getFoodLogs, getActivityLogs, getAllFoods } from '../lib/db'
import type { UserProfile, FoodLog, ActivityLog, FoodItem } from '../lib/types'

const daysAgo = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString().split('T')[0]
}

const CACHE_KEY = 'ahara_profile_cache'

// Save profile to localStorage so tab switches don't flash onboarding
const cacheProfile = (profile: UserProfile) => {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(profile)) } catch {}
}
const getCachedProfile = (): UserProfile | null => {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}
const clearCache = () => {
  try { localStorage.removeItem(CACHE_KEY) } catch {}
}

export function useAppData(user: User | null) {
  // Seed from cache immediately — prevents blank flash on tab switch
  const [profile,    setProfileState] = useState<UserProfile | null>(getCachedProfile)
  const [foodLogs,   setFoodLogs]     = useState<FoodLog[]>([])
  const [activities, setActivities]   = useState<ActivityLog[]>([])
  const [foods,      setFoods]        = useState<FoodItem[]>([])
  const [loading,    setLoading]      = useState(true)
  const [error,      setError]        = useState<string | null>(null)

  useEffect(() => {
    if (!user) {
      clearCache()
      setProfileState(null)
      setFoodLogs([])
      setActivities([])
      setLoading(false)
      console.log('[Āhāra] No user — cleared state')
      return
    }

    async function loadAll() {
      // If we have a cached profile, show loading=false immediately
      // so the app renders — then refresh in background
      const cached = getCachedProfile()
      if (cached) {
        setLoading(false)
        console.log('[Āhāra] Profile loaded from cache instantly')
      } else {
        setLoading(true)
      }

      setError(null)
      console.log('[Āhāra] Fetching from Supabase...')

      try {
        const [prof, logs, acts, allFoods] = await Promise.all([
          getProfile(user.id),
          getFoodLogs(user.id, daysAgo(30)),
          getActivityLogs(user.id, daysAgo(30)),
          getAllFoods(),
        ])

        console.log('[Āhāra] ✅ Profile:', prof)
        console.log('[Āhāra] ✅ Food logs:', logs?.length, 'entries')
        console.log('[Āhāra] ✅ Activities:', acts?.length, 'entries')
        console.log('[Āhāra] ✅ Food items in DB:', allFoods?.length)

        if (prof) {
          cacheProfile(prof)
          setProfileState(prof)
        }
        setFoodLogs(logs || [])
        setActivities(acts || [])
        setFoods(allFoods || [])
      } catch (e) {
        console.error('[Āhāra] ❌ Load failed:', e)
        setError('Failed to load data. Please refresh.')
      } finally {
        setLoading(false)
      }
    }

    loadAll()
  }, [user])

  const updateProfile = useCallback(async (updates: Partial<UserProfile>) => {
    if (!user) return false
    const current = profile || ({} as UserProfile)
    const updated = { ...current, ...updates, id: user.id }
    console.log('[Āhāra] Saving profile to Supabase...', updated)
    const ok = await saveProfile(updated as UserProfile)
    if (ok) {
      console.log('[Āhāra] ✅ Profile saved')
      cacheProfile(updated as UserProfile)
      setProfileState(updated as UserProfile)
    } else {
      console.error('[Āhāra] ❌ Profile save failed')
    }
    return ok
  }, [user, profile])

  const appendFoodLog = useCallback((log: FoodLog) => {
    console.log('[Āhāra] ✅ Food log added:', log)
    setFoodLogs(prev => [log, ...prev])
  }, [])

  const removeFoodLog = useCallback((id: string) => {
    console.log('[Āhāra] Food log removed:', id)
    setFoodLogs(prev => prev.filter(l => l.id !== id))
  }, [])

  const appendActivity = useCallback((act: ActivityLog) => {
    console.log('[Āhāra] ✅ Activity logged:', act)
    setActivities(prev => [act, ...prev])
  }, [])

  return {
    profile, foodLogs, activities, foods,
    loading, error,
    updateProfile, appendFoodLog, removeFoodLog, appendActivity,
    setProfileState,
  }
}
