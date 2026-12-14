export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active'

export interface UserProfile {
  id: string
  name: string
  age: number
  gender: 'male' | 'female' | 'other'
  height_cm: number
  weight_kg: number
  bmi: number
  health_conditions: string[]
  activity_level: ActivityLevel
  dietary_preferences: string[]
  daily_calorie_goal: number
  onboarding_complete: boolean
}

export interface FoodItem {
  id: string
  slug: string
  name: string
  category: string
  emoji: string
  serving_desc: string
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  saturated_fat_g: number
  fiber_g: number
  sodium_mg: number
  sugar_g: number
  ingredients: string[]
  health_score: number
}

export interface FoodLog {
  id: string
  user_id: string
  food_id?: string
  food_item_id?: string
  food_name?: string
  calories?: number
  logged_date: string
  meal_type: MealType
  servings: number
  food_item?: FoodItem
}

export interface ActivityLog {
  id: string
  user_id: string
  activity_type: string
  emoji: string
  duration_min: number
  calories_burned: number
  logged_date: string
}
