import { supabase } from './supabase'
import type { UserProfile, FoodLog, ActivityLog, FoodItem } from './types'

// ── PROFILE ──────────────────────────────────────────────────

export async function getProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .single()
  if (error) {
    if (error.code === 'PGRST116') return null // no row yet — normal for new user
    console.error('getProfile:', error)
    return null
  }
  return data as UserProfile
}

export async function saveProfile(profile: UserProfile): Promise<boolean> {
  const { error } = await supabase
    .from('user_profiles')
    .upsert({
      id:                  profile.id,
      name:                profile.name,
      age:                 profile.age,
      gender:              profile.gender,
      height_cm:           (profile as any).height_cm  || (profile as any).height  || 170,
      weight_kg:           (profile as any).weight_kg  || (profile as any).weight  || 70,
      bmi:                 profile.bmi,
      health_conditions:   (profile as any).health_conditions   || (profile as any).healthConditions   || [],
      activity_level:      (profile as any).activity_level      || (profile as any).activityLevel      || 'light',
      dietary_preferences: (profile as any).dietary_preferences || (profile as any).dietaryPreferences || [],
      daily_calorie_goal:  (profile as any).daily_calorie_goal  || (profile as any).dailyCalorieGoal   || 2000,
      onboarding_complete: (profile as any).onboarding_complete ?? (profile as any).isComplete ?? false,
    })
  if (error) { console.error('saveProfile:', error); return false }
  return true
}

// ── FOOD SEARCH with real nutrition ──────────────────────────
// Schema: foods → food_nutrients (food_id) → core_nutrients (id)
// Nutrient names we care about from core_nutrients.name:
//   'Energy'                        → calories (kcal)
//   'Protein'                       → protein_g
//   'Total lipid (fat)'             → fat_g
//   'Carbohydrate, by difference'   → carbs_g
//   'Fiber, total dietary'          → fiber_g
//   'Sodium, Na'                    → sodium_mg
//   'Sugars, total including NLEA'  → sugar_g
//   'Fatty acids, total saturated'  → saturated_fat_g

async function attachNutrients(foods: any[]): Promise<FoodItem[]> {
  if (foods.length === 0) return []

  const foodIds = foods.map(f => f.id)

  // Fetch all nutrients for these foods in one query
  const { data: nutrientRows, error } = await supabase
    .from('food_nutrients')
    .select(`
      food_id,
      amount,
      core_nutrients ( name, units )
    `)
    .in('food_id', foodIds)

  if (error) {
    console.error('attachNutrients:', error)
    // Return foods without nutrition rather than failing
    return foods.map(f => mapFood(f, {}))
  }

  // Group by food_id
  const nutrientMap: Record<string, Record<string, number>> = {}
  for (const row of (nutrientRows || [])) {
    const fid  = row.food_id
    const name = (row.core_nutrients as any)?.name || ''
    const amt  = parseFloat(row.amount) || 0
    if (!nutrientMap[fid]) nutrientMap[fid] = {}
    nutrientMap[fid][name] = amt
  }

  return foods.map(f => mapFood(f, nutrientMap[f.id] || {}))
}

function mapFood(f: any, n: Record<string, number>): FoodItem {
  return {
    id:              String(f.id),
    slug:            String(f.id),
    name:            f.name        || 'Unknown',
    category:        f.category_id || 'General',
    emoji:           getFoodEmoji(f.name),
    serving_desc:    '100g',
    calories:        n['Energy']                       || 0,
    protein_g:       n['Protein']                      || 0,
    carbs_g:         n['Carbohydrate, by difference']  || 0,
    fat_g:           n['Total lipid (fat)']            || 0,
    saturated_fat_g: n['Fatty acids, total saturated'] || 0,
    fiber_g:         n['Fiber, total dietary']         || 0,
    sodium_mg:       n['Sodium, Na']                   || 0,
    sugar_g:         n['Sugars, total including NLEA'] || 0,
    ingredients:     [],
    health_score:    calcHealthScore(n),
  } as FoodItem
}

function calcHealthScore(n: Record<string, number>): number {
  // Simple score: penalise saturated fat, sodium, sugar / reward protein, fiber
  let score = 7
  if ((n['Fatty acids, total saturated'] || 0) > 5)  score -= 1
  if ((n['Sodium, Na']                   || 0) > 400) score -= 1
  if ((n['Sugars, total including NLEA'] || 0) > 10)  score -= 1
  if ((n['Protein']                      || 0) > 15)  score += 1
  if ((n['Fiber, total dietary']         || 0) > 3)   score += 1
  return Math.max(1, Math.min(10, score))
}

export async function searchFoods(query: string): Promise<FoodItem[]> {
  console.log('[Āhāra] Searching USDA foods for:', query)
  const { data, error } = await supabase
    .from('foods')
    .select('id, name, category_id, data_type_id')
    .ilike('name', `%${query}%`)
    .limit(15)
  if (error) { console.error('searchFoods:', error); return [] }
  console.log('[Āhāra] Found', data?.length, 'foods, fetching nutrients...')
  return attachNutrients(data || [])
}

export async function getAllFoods(): Promise<FoodItem[]> {
  const { data, error } = await supabase
    .from('foods')
    .select('id, name, category_id, data_type_id')
    .limit(30)
  if (error) { console.error('getAllFoods:', error); return [] }
  return attachNutrients(data || [])
}

// ── FOOD LOGS ────────────────────────────────────────────────

export async function getFoodLogs(userId: string, fromDate: string): Promise<FoodLog[]> {
  const { data, error } = await supabase
    .from('food_logs')
    .select('*')
    .eq('user_id', userId)
    .gte('logged_date', fromDate)
    .order('logged_date', { ascending: false })
  if (error) { console.error('getFoodLogs:', error); return [] }
  return (data || []) as FoodLog[]
}

export async function addFoodLog(
  userId: string,
  foodId: string,
  foodName: string,
  mealType: string,
  servings: number,
  calories: number,
  date: string
): Promise<boolean> {
  const { error } = await supabase
    .from('food_logs')
    .insert({
      user_id:     userId,
      food_id:     foodId,
      food_name:   foodName,
      meal_type:   mealType,
      servings:    servings,
      calories:    calories,
      logged_date: date,
    })
  if (error) { console.error('addFoodLog:', error); return false }
  return true
}

export async function deleteFoodLog(logId: string): Promise<boolean> {
  const { error } = await supabase
    .from('food_logs')
    .delete()
    .eq('id', logId)
  if (error) { console.error('deleteFoodLog:', error); return false }
  return true
}

// ── ACTIVITY LOGS ────────────────────────────────────────────

export async function getActivityLogs(userId: string, fromDate: string): Promise<ActivityLog[]> {
  const { data, error } = await supabase
    .from('activity_logs')
    .select('*')
    .eq('user_id', userId)
    .gte('logged_date', fromDate)
    .order('logged_date', { ascending: false })
  if (error) { console.error('getActivityLogs:', error); return [] }
  return (data || []) as ActivityLog[]
}

export async function addActivityLog(
  userId: string,
  activityType: string,
  emoji: string,
  durationMin: number,
  caloriesBurned: number,
  date: string
): Promise<boolean> {
  const { error } = await supabase
    .from('activity_logs')
    .insert({
      user_id:         userId,
      activity_type:   activityType,
      emoji:           emoji,
      duration_min:    durationMin,
      calories_burned: caloriesBurned,
      logged_date:     date,
    })
  if (error) { console.error('addActivityLog:', error); return false }
  return true
}

// ── USER SUBMITTED FOODS ──────────────────────────────────────

export async function submitNewFood(
  userId: string,
  name: string,
  ingredients: string[]
): Promise<boolean> {
  const { error } = await supabase
    .from('user_foods')
    .insert({ submitted_by: userId, name, ingredients, source: 'user_submitted' })
  if (error) { console.error('submitNewFood:', error); return false }
  return true
}

// ── EMOJI HELPER ─────────────────────────────────────────────

function getFoodEmoji(name: string): string {
  const n = (name || '').toLowerCase()
  if (n.includes('chicken') || n.includes('turkey'))    return '🍗'
  if (n.includes('beef')    || n.includes('steak'))     return '🥩'
  if (n.includes('fish')    || n.includes('salmon'))    return '🐟'
  if (n.includes('shrimp')  || n.includes('prawn'))     return '🍤'
  if (n.includes('egg'))                                return '🥚'
  if (n.includes('milk')    || n.includes('dairy'))     return '🥛'
  if (n.includes('cheese'))                             return '🧀'
  if (n.includes('yogurt')  || n.includes('curd'))      return '🫙'
  if (n.includes('butter'))                             return '🧈'
  if (n.includes('rice'))                               return '🍚'
  if (n.includes('bread')   || n.includes('wheat'))     return '🍞'
  if (n.includes('pasta')   || n.includes('noodle'))    return '🍝'
  if (n.includes('oat')     || n.includes('cereal'))    return '🥣'
  if (n.includes('apple'))                              return '🍎'
  if (n.includes('banana'))                             return '🍌'
  if (n.includes('orange'))                             return '🍊'
  if (n.includes('broccoli')|| n.includes('spinach'))   return '🥦'
  if (n.includes('carrot'))                             return '🥕'
  if (n.includes('potato'))                             return '🥔'
  if (n.includes('tomato'))                             return '🍅'
  if (n.includes('onion'))                              return '🧅'
  if (n.includes('garlic'))                             return '🧄'
  if (n.includes('coffee'))                             return '☕'
  if (n.includes('tea'))                                return '🍵'
  if (n.includes('juice'))                              return '🧃'
  if (n.includes('water'))                              return '💧'
  if (n.includes('pizza'))                              return '🍕'
  if (n.includes('burger'))                             return '🍔'
  if (n.includes('salad'))                              return '🥗'
  if (n.includes('soup'))                               return '🍲'
  if (n.includes('nut')     || n.includes('almond'))    return '🥜'
  if (n.includes('sugar')   || n.includes('sweet'))     return '🍬'
  if (n.includes('cake')    || n.includes('cookie'))    return '🍰'
  if (n.includes('oil'))                                return '🫙'
  if (n.includes('dal')     || n.includes('lentil'))    return '🍛'
  if (n.includes('curry'))                              return '🍛'
  if (n.includes('roti')    || n.includes('chapati'))   return '🫓'
  return '🍽️'
}
