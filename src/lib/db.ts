import { supabase } from './supabase'
import { logger } from './logger'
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
    throw new Error(error.message || 'Could not load profile')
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

// ── FOOD SEARCH with real USDA nutrition ─────────────────────
// Handles both SR Legacy and Foundation Foods nutrient naming + units,
// and filters nutrient rows so Supabase's 1,000-row cap never truncates foods.

const TARGET_NUTRIENT_NAMES = [
  'Energy',
  'Energy (Atwater General Factors)',
  'Energy (Atwater Specific Factors)',
  'Protein',
  'Adjusted Protein',
  'Total lipid (fat)',
  'Total fat (NLEA)',
  'Lipids',
  'Carbohydrate, by difference',
  'Carbohydrate, by summation',
  'Carbohydrates',
  'Fiber, total dietary',
  'Total dietary fiber (AOAC 2011.25)',
  'Sodium, Na',
  'Total Sugars',
  'Sugars, Total',
  'Sugars, total including NLEA',
  'Sugars, added',
  'Fatty acids, total saturated',
  'Fatty acids, total sat., NLEA',
]

interface ParsedNutrients {
  energyKcal: number
  energyAtwaterGen: number
  energyAtwaterSpec: number
  energyKj: number
  protein: number
  carbs: number
  fat: number
  satFat: number
  fiber: number
  sodium: number
  sugar: number
}

function emptyNutrients(): ParsedNutrients {
  return {
    energyKcal: 0,
    energyAtwaterGen: 0,
    energyAtwaterSpec: 0,
    energyKj: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    satFat: 0,
    fiber: 0,
    sodium: 0,
    sugar: 0,
  }
}

function accumulateNutrient(target: ParsedNutrients, rawName: string, rawUnits: string, amt: number) {
  const name = rawName.trim()
  const unit = rawUnits.trim().toUpperCase()

  if (name === 'Energy') {
    if (unit === 'KJ') {
      target.energyKj = Math.max(target.energyKj, amt)
    } else {
      target.energyKcal = Math.max(target.energyKcal, amt)
    }
    return
  }
  if (name === 'Energy (Atwater General Factors)') {
    target.energyAtwaterGen = Math.max(target.energyAtwaterGen, amt)
    return
  }
  if (name === 'Energy (Atwater Specific Factors)') {
    target.energyAtwaterSpec = Math.max(target.energyAtwaterSpec, amt)
    return
  }
  if (name === 'Protein' || (name === 'Adjusted Protein' && target.protein === 0)) {
    target.protein = amt
    return
  }
  if (
    name === 'Carbohydrate, by difference' ||
    (name === 'Carbohydrate, by summation' && target.carbs === 0) ||
    (name === 'Carbohydrates' && target.carbs === 0)
  ) {
    target.carbs = amt
    return
  }
  if (
    name === 'Total lipid (fat)' ||
    (name === 'Total fat (NLEA)' && target.fat === 0) ||
    (name === 'Lipids' && target.fat === 0)
  ) {
    target.fat = amt
    return
  }
  if (
    name === 'Fatty acids, total saturated' ||
    (name === 'Fatty acids, total sat., NLEA' && target.satFat === 0)
  ) {
    target.satFat = amt
    return
  }
  if (
    name === 'Fiber, total dietary' ||
    (name === 'Total dietary fiber (AOAC 2011.25)' && target.fiber === 0)
  ) {
    target.fiber = amt
    return
  }
  if (name === 'Sodium, Na') {
    target.sodium = amt
    return
  }
  if (
    name === 'Total Sugars' ||
    name === 'Sugars, Total' ||
    name === 'Sugars, total including NLEA' ||
    (name === 'Sugars, added' && target.sugar === 0)
  ) {
    target.sugar = Math.max(target.sugar, amt)
  }
}

async function fetchNutrientRows(foodIds: Array<string | number>): Promise<any[]> {
  // Primary fast query: filter only relevant nutrients via !inner join
  const { data, error } = await supabase
    .from('food_nutrients')
    .select(`
      food_id,
      amount,
      core_nutrients!inner ( name, units )
    `)
    .in('food_id', foodIds)
    .in('core_nutrients.name', TARGET_NUTRIENT_NAMES)
    .limit(2000)

  if (!error && data) return data

  // Fallback: chunk by 8 food IDs so each chunk stays well under the 1,000-row limit
  const rows: any[] = []
  for (let i = 0; i < foodIds.length; i += 8) {
    const slice = foodIds.slice(i, i + 8)
    const res = await supabase
      .from('food_nutrients')
      .select(`
        food_id,
        amount,
        core_nutrients ( name, units )
      `)
      .in('food_id', slice)
      .limit(1000)
    if (!res.error && res.data) rows.push(...res.data)
  }
  return rows
}

async function attachNutrients(foods: any[]): Promise<FoodItem[]> {
  if (foods.length === 0) return []

  const foodIds = foods.map(f => f.id)
  const nutrientRows = await fetchNutrientRows(foodIds)

  const nutrientMap: Record<string, ParsedNutrients> = {}
  for (const row of nutrientRows) {
    const fid = String(row.food_id)
    const cn = Array.isArray(row.core_nutrients) ? row.core_nutrients[0] : row.core_nutrients
    const name = cn?.name || ''
    const units = cn?.units || ''
    const amt = parseFloat(row.amount) || 0
    if (!name) continue
    if (!nutrientMap[fid]) nutrientMap[fid] = emptyNutrients()
    accumulateNutrient(nutrientMap[fid], name, units, amt)
  }

  return foods.map(f => mapFood(f, nutrientMap[String(f.id)] || emptyNutrients()))
}

function round1(val: number): number {
  return Math.round(val * 10) / 10
}

function mapFood(f: any, n: ParsedNutrients): FoodItem {
  const protein = round1(n.protein)
  const carbs   = round1(n.carbs)
  const fat     = round1(n.fat)
  const satFat  = round1(n.satFat)
  const fiber   = round1(n.fiber)
  const sodium  = Math.round(n.sodium)
  const sugar   = round1(n.sugar)

  // Priority for calories: explicit KCAL -> Atwater General -> Atwater Specific -> kJ/4.184 -> macro calculation
  const rawCalories =
    n.energyKcal ||
    n.energyAtwaterGen ||
    n.energyAtwaterSpec ||
    (n.energyKj > 0 ? n.energyKj / 4.184 : 0) ||
    (protein * 4 + carbs * 4 + fat * 9)

  const calories = Math.round(rawCalories)
  const cleanName = formatUsdaName(f.name || 'Unknown')

  return {
    id:              String(f.id),
    slug:            String(f.id),
    name:            cleanName,
    category:        String(f.category_id || 'USDA Food'),
    emoji:           getFoodEmoji(cleanName),
    serving_desc:    '100g',
    calories,
    protein_g:       protein,
    carbs_g:         carbs,
    fat_g:           fat,
    saturated_fat_g: satFat,
    fiber_g:         fiber,
    sodium_mg:       sodium,
    sugar_g:         sugar,
    ingredients:     inferIngredientsFromUsda(f.name || '', { satFat, sodium, sugar, fat }),
    health_score:    calcHealthScore({ satFat, sodium, sugar, protein, fiber }),
  }
}

function formatUsdaName(raw: string): string {
  // Keep readable while trimming trailing USDA codes if any
  return raw.replace(/\s+/g, ' ').trim()
}

function inferIngredientsFromUsda(
  rawName: string,
  stats: { satFat: number; sodium: number; sugar: number; fat: number }
): string[] {
  const lower = rawName.toLowerCase()
  const tags = new Set<string>()

  // Primary base food from first comma-separated segment
  const primary = lower.split(',')[0]?.trim()
  if (primary && primary.length > 1 && !['snacks', 'beverages', 'fast foods', 'sweets', 'cereals'].includes(primary)) {
    tags.add(primary)
  }

  // Match known risk-tracked ingredients from description & nutrient profile
  if (lower.includes('fried') || lower.includes('chips') || lower.includes('vegetable oil') || lower.includes('canola') || lower.includes('soybean oil') || lower.includes('sunflower')) {
    tags.add('vegetable oil')
  }
  if (lower.includes('butter')) tags.add('butter')
  if (lower.includes('cream')) tags.add('cream')
  if (lower.includes('white bread') || lower.includes('bread, white')) tags.add('white bread')
  if (lower.includes('white rice') || lower.includes('rice, white')) tags.add('white rice')
  if (lower.includes('enriched') || lower.includes('wheat flour, white') || lower.includes('pastry') || lower.includes('cookie') || lower.includes('cake') || lower.includes('cracker')) {
    tags.add('refined flour')
  }
  if (lower.includes('bacon') || lower.includes('sausage') || lower.includes('salami') || lower.includes('ham') || lower.includes('frankfurter') || lower.includes('hot dog')) {
    tags.add('processed meat')
  }
  if (lower.includes('corn syrup') || lower.includes('cola') || lower.includes('soda')) {
    tags.add('high fructose corn syrup')
  }
  if (lower.includes('sweetened') || lower.includes('syrup') || lower.includes('candy') || lower.includes('frosting') || (stats.sugar >= 15 && !lower.includes('raw') && !lower.includes('fruit'))) {
    tags.add('added sugars')
  }
  if (lower.includes('salted') || lower.includes('with salt') || stats.sodium >= 400) {
    tags.add('salt')
  }

  return Array.from(tags).slice(0, 6)
}

function calcHealthScore(n: { satFat: number; sodium: number; sugar: number; protein: number; fiber: number }): number {
  let score = 7
  if (n.satFat > 5)    score -= 1
  if (n.satFat > 10)   score -= 1
  if (n.sodium > 400)  score -= 1
  if (n.sodium > 800)  score -= 1
  if (n.sugar > 12)    score -= 1
  if (n.sugar > 22)    score -= 1
  if (n.protein >= 12) score += 1
  if (n.fiber >= 3)    score += 1
  if (n.fiber >= 6)    score += 1
  return Math.max(1, Math.min(10, score))
}

export async function searchFoods(query: string): Promise<FoodItem[]> {
  const trimmed = query.trim()
  if (!trimmed) return []
  logger.info('Search', `Searching USDA foods for "${trimmed}"`)
  const { data, error } = await supabase
    .from('foods')
    .select('id, name, category_id, data_type_id')
    .ilike('name', `%${trimmed}%`)
    .limit(20)
  if (error) {
    logger.error('Search', `searchFoods failed for "${trimmed}"`, error)
    return []
  }
  const enriched = await attachNutrients(data || [])
  logger.info('Search', `Returned ${enriched.length} USDA items for "${trimmed}"`)
  return enriched
}

export async function getAllFoods(): Promise<FoodItem[]> {
  const { data, error } = await supabase
    .from('foods')
    .select('id, name, category_id, data_type_id')
    .limit(24)
  if (error) { console.error('getAllFoods:', error); return [] }
  return attachNutrients(data || [])
}

export async function getFoodsByIds(ids: string[]): Promise<FoodItem[]> {
  const numericIds = Array.from(new Set(ids.filter(id => /^\d+$/.test(String(id)))))
  if (numericIds.length === 0) return []
  const { data, error } = await supabase
    .from('foods')
    .select('id, name, category_id, data_type_id')
    .in('id', numericIds)
  if (error) { console.error('getFoodsByIds:', error); return [] }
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
  if (error) {
    console.error('getFoodLogs:', error)
    throw new Error(error.message || 'Could not load food logs')
  }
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
): Promise<FoodLog | null> {
  const { data, error } = await supabase
    .from('food_logs')
    .insert({
      user_id:     userId,
      food_id:     foodId,
      food_name:   foodName,
      meal_type:   mealType,
      servings:    servings,
      calories:    Math.round(calories),
      logged_date: date,
    })
    .select('*')
    .single()
  if (error) {
    logger.error('DB', `addFoodLog failed for "${foodName}"`, error)
    return null
  }
  logger.info('DB', `Saved food log "${foodName}" (id=${data?.id})`)
  return data as FoodLog
}

export async function deleteFoodLog(logId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('food_logs')
    .delete()
    .eq('id', logId)
    .select('id')
  if (error) {
    logger.error('DB', `deleteFoodLog error (id=${logId})`, error)
    return false
  }
  if (!data || data.length === 0) {
    logger.warn('DB', `deleteFoodLog: 0 rows deleted for id=${logId} (check RLS DELETE policy)`)
    return false
  }
  logger.info('DB', `Deleted food log id=${logId}`)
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
  if (error) {
    console.error('getActivityLogs:', error)
    throw new Error(error.message || 'Could not load activity logs')
  }
  return (data || []) as ActivityLog[]
}

export async function addActivityLog(
  userId: string,
  activityType: string,
  emoji: string,
  durationMin: number,
  caloriesBurned: number,
  date: string
): Promise<ActivityLog | null> {
  const { data, error } = await supabase
    .from('activity_logs')
    .insert({
      user_id:         userId,
      activity_type:   activityType,
      emoji:           emoji,
      duration_min:    Math.round(durationMin),
      calories_burned: Math.round(caloriesBurned),
      logged_date:     date,
    })
    .select('*')
    .single()
  if (error) {
    logger.error('DB', `addActivityLog failed for "${activityType}"`, error)
    return null
  }
  logger.info('DB', `Saved activity "${activityType}" (${durationMin}m, -${caloriesBurned} kcal)`)
  return data as ActivityLog
}

export async function updateActivityLog(
  logId: string,
  updates: {
    activity_type: string
    emoji: string
    duration_min: number
    calories_burned: number
  }
): Promise<ActivityLog | null> {
  const { data, error } = await supabase
    .from('activity_logs')
    .update({
      activity_type:   updates.activity_type,
      emoji:           updates.emoji,
      duration_min:    Math.round(updates.duration_min),
      calories_burned: Math.round(updates.calories_burned),
    })
    .eq('id', logId)
    .select('*')
    .single()
  if (error) {
    logger.error('DB', `updateActivityLog failed for id=${logId}`, error)
    return null
  }
  logger.info('DB', `Updated activity id=${logId}`)
  return data as ActivityLog
}

export async function deleteActivityLog(logId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('activity_logs')
    .delete()
    .eq('id', logId)
    .select('id')
  if (error) {
    logger.error('DB', `deleteActivityLog error (id=${logId})`, error)
    return false
  }
  if (!data || data.length === 0) {
    logger.warn('DB', `deleteActivityLog: 0 rows deleted for id=${logId} (check RLS DELETE policy)`)
    return false
  }
  logger.info('DB', `Deleted activity id=${logId}`)
  return true
}

// ── ACCOUNT DELETION ─────────────────────────────────────────

export async function deleteUserAccount(userId: string): Promise<{ ok: boolean; error?: string }> {
  try {
    // 1. Delete all user rows in application tables first (works immediately via RLS)
    const [logsDel, actsDel] = await Promise.all([
      supabase.from('food_logs').delete().eq('user_id', userId),
      supabase.from('activity_logs').delete().eq('user_id', userId),
    ])
    if (logsDel.error) console.warn('delete food_logs warning:', logsDel.error)
    if (actsDel.error) console.warn('delete activity_logs warning:', actsDel.error)

    // Best-effort cleanup of optional user_foods table
    await supabase.from('user_foods').delete().eq('submitted_by', userId)

    const profDel = await supabase.from('user_profiles').delete().eq('id', userId)
    if (profDel.error) {
      console.error('delete user_profiles error:', profDel.error)
      return { ok: false, error: profDel.error.message || 'Could not delete profile data.' }
    }

    // 2. Try RPC `delete_user` (if added in SQL Editor) to remove auth.users row
    const rpcRes = await supabase.rpc('delete_user')
    if (rpcRes.error) {
      // 3. Fallback: try Edge Function if deployed
      const session = (await supabase.auth.getSession()).data.session
      const fnUrl =
        import.meta.env.VITE_SUPABASE_FUNCTIONS_URL ||
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`
      if (session?.access_token && import.meta.env.VITE_SUPABASE_URL) {
        try {
          await fetch(`${fnUrl}/delete-account`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.access_token}`,
            },
          })
        } catch {
          // Edge function optional; all user tables are already wiped
        }
      }
    }

    await supabase.auth.signOut()
    return { ok: true }
  } catch (err: any) {
    console.error('deleteUserAccount failed:', err)
    return { ok: false, error: err?.message || 'Account deletion failed. Check your connection.' }
  }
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

export function getFoodEmoji(name: string): string {
  const n = (name || '').toLowerCase()
  if (n.includes('chicken') || n.includes('turkey'))    return '🍗'
  if (n.includes('beef')    || n.includes('steak'))     return '🥩'
  if (n.includes('fish')    || n.includes('salmon'))    return '🐟'
  if (n.includes('shrimp')  || n.includes('prawn'))     return '🍤'
  if (n.includes('egg'))                                return '🥚'
  if (n.includes('milk')    || n.includes('dairy'))     return '🥛'
  if (n.includes('cheese')  || n.includes('paneer'))    return '🧀'
  if (n.includes('yogurt')  || n.includes('curd'))      return '🫙'
  if (n.includes('butter')  || n.includes('ghee'))      return '🧈'
  if (n.includes('rice'))                               return '🍚'
  if (n.includes('bread')   || n.includes('wheat'))     return '🍞'
  if (n.includes('pasta')   || n.includes('noodle'))    return '🍝'
  if (n.includes('oat')     || n.includes('cereal'))    return '🥣'
  if (n.includes('apple'))                              return '🍎'
  if (n.includes('banana'))                             return '🍌'
  if (n.includes('orange')  || n.includes('citrus'))    return '🍊'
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
