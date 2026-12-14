import { useState, useEffect, useCallback } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  getProfile,
  saveProfile,
  getFoodLogs,
  getActivityLogs,
  getAllFoods,
  getFoodsByIds,
} from '../lib/db'
import { logger } from '../lib/logger'
import type { UserProfile, FoodLog, ActivityLog, FoodItem } from '../lib/types'

const daysAgo = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString().split('T')[0]
}

const CACHE_KEY = 'ahara_profile_cache'

const cacheProfile = (profile: UserProfile) => {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(profile)) } catch {}
}
const getCachedProfile = (userId?: string): UserProfile | null => {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as UserProfile
    if (userId && parsed.id && parsed.id !== userId) return null
    return parsed
  } catch { return null }
}
export const clearProfileCache = () => {
  try { localStorage.removeItem(CACHE_KEY) } catch {}
}

export function useAppData(user: User | null) {
  const [profile,    setProfileState] = useState<UserProfile | null>(() => getCachedProfile(user?.id))
  const [foodLogs,   setFoodLogs]     = useState<FoodLog[]>([])
  const [activities, setActivities]   = useState<ActivityLog[]>([])
  const [foods,      setFoods]        = useState<FoodItem[]>([])
  const [loading,    setLoading]      = useState(true)
  const [error,      setError]        = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    if (!user) {
      clearProfileCache()
      setProfileState(null)
      setFoodLogs([])
      setActivities([])
      setFoods([])
      setError(null)
      setLoading(false)
      return
    }

    const userId = user.id

    async function loadAll() {
      const cached = getCachedProfile(userId)
      if (cached) {
        setProfileState(cached)
        setLoading(false)
      } else {
        setProfileState(null)
        setLoading(true)
      }

      setError(null)

      try {
        const [prof, logs, acts, sampleFoods] = await Promise.all([
          getProfile(userId),
          getFoodLogs(userId, daysAgo(30)),
          getActivityLogs(userId, daysAgo(30)),
          getAllFoods(),
        ])

        if (cancelled) return

        // Hydrate any USDA foods referenced in the user's logs so macros & ingredients persist on reload
        const loggedIds = (logs || [])
          .map(l => String(l.food_id || l.food_item_id || ''))
          .filter(Boolean)
        const existingIds = new Set((sampleFoods || []).map(f => String(f.id)))
        const missingIds = loggedIds.filter(id => !existingIds.has(id))
        const extraFoods = missingIds.length > 0 ? await getFoodsByIds(missingIds) : []

        if (cancelled) return

        if (prof) {
          cacheProfile(prof)
          setProfileState(prof)
        } else {
          clearProfileCache()
          setProfileState(null)
        }

        logger.info('DB', 'Initial Supabase sync succeeded', {
          hasProfile: Boolean(prof),
          onboardingComplete: Boolean((prof as any)?.onboarding_complete),
          foodLogsCount: logs?.length ?? 0,
          activitiesCount: acts?.length ?? 0,
          hydratedFoodsCount: (sampleFoods?.length ?? 0) + extraFoods.length,
        })

        setFoodLogs(logs || [])
        setActivities(acts || [])
        setFoods([...(sampleFoods || []), ...extraFoods])
      } catch (e: any) {
        if (cancelled) return
        logger.error('DB', 'Initial Supabase sync failed', e)
        setError(e?.message || "Couldn't load your latest data — check your connection.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadAll()
    return () => { cancelled = true }
  }, [user?.id])

  const updateProfile = useCallback(async (updates: Partial<UserProfile>) => {
    if (!user) return false
    const current = profile || ({} as UserProfile)
    const updated = { ...current, ...updates, id: user.id } as UserProfile
    const ok = await saveProfile(updated)
    if (ok) {
      cacheProfile(updated)
      setProfileState(updated)
    }
    return ok
  }, [user, profile])

  return {
    profile,
    foodLogs,
    activities,
    foods,
    loading,
    error,
    setFoodLogs,
    setActivities,
    updateProfile,
    setProfileState,
  }
}
