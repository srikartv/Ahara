import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useAuth } from '../hooks/useAuth'
import { useAppData } from '../hooks/useAppData'
import AuthScreen from '../AuthScreen'
import {
  Activity, AlertTriangle, BarChart3, CheckCircle,
  ChevronDown, ChevronRight, Flame, Heart, Home,
  Leaf, Plus, Search, Settings, Shield, Lightbulb,
  TrendingDown, TrendingUp, User, Utensils, X, Zap,
  Apple, Droplets, Coffee, Info
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell
} from "recharts";

// ===== TYPES =====



type MealType = "breakfast" | "lunch" | "dinner" | "snack";
type RiskLevel = "low" | "medium" | "high";
type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";

interface FoodItem {
  id: string;
  name: string;
  category: string;
  emoji: string;
  serving: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  saturatedFat: number;
  fiber: number;
  sodium: number;
  sugar: number;
  ingredients: string[];
  healthScore: number;
}

interface FoodLogEntry {
  id: string;
  foodId: string;
  date: string;
  mealType: MealType;
  servings: number;
  food_name?: string;   // stored for DB-sourced foods
  calories?: number;    // stored for quick display
}

interface PhysicalActivity {
  id: string;
  type: string;
  emoji: string;
  duration: number;
  caloriesBurned: number;
  date: string;
}

interface UserProfile {
  name: string;
  age: number;
  gender: "male" | "female" | "other";
  height: number;
  weight: number;
  bmi: number;
  healthConditions: string[];
  activityLevel: ActivityLevel;
  dietaryPreferences: string[];
  dailyCalorieGoal: number;
  isComplete: boolean;
}

interface HealthRisk {
  id: string;
  name: string;
  icon: string;
  level: RiskLevel;
  score: number;
  description: string;
  culpritFoods: string[];
  recommendation: string;
}

interface AppState {
  profile: UserProfile;
  foodLogs: FoodLogEntry[];
  activities: PhysicalActivity[];
  setFoodLogs: React.Dispatch<React.SetStateAction<FoodLogEntry[]>>;
  setActivities: React.Dispatch<React.SetStateAction<PhysicalActivity[]>>;
  setProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  setView: (view: string) => void;
}

// ===== FOOD DATABASE =====

const FOODS: FoodItem[] = [
  {
    id: "potato-chips", name: "Potato Chips", category: "Snacks", emoji: "🍟",
    serving: "30g (1 oz)", calories: 152, protein: 2, carbs: 15, fat: 9.5, saturatedFat: 3,
    fiber: 1.2, sodium: 170, sugar: 0.3, healthScore: 2,
    ingredients: ["potato", "vegetable oil", "salt", "artificial flavor"],
  },
  {
    id: "cheeseburger", name: "Cheeseburger", category: "Fast Food", emoji: "🍔",
    serving: "1 burger", calories: 535, protein: 26, carbs: 40, fat: 29, saturatedFat: 11,
    fiber: 2, sodium: 980, sugar: 8, healthScore: 2,
    ingredients: ["beef patty", "cheese", "white bun", "ketchup", "processed meat", "salt"],
  },
  {
    id: "cola", name: "Cola (355ml)", category: "Beverages", emoji: "🥤",
    serving: "355ml", calories: 155, protein: 0, carbs: 40, fat: 0, saturatedFat: 0,
    fiber: 0, sodium: 45, sugar: 39, healthScore: 1,
    ingredients: ["carbonated water", "high fructose corn syrup", "caramel color", "phosphoric acid", "caffeine"],
  },
  {
    id: "oatmeal", name: "Oatmeal", category: "Breakfast", emoji: "🥣",
    serving: "1 cup cooked", calories: 166, protein: 6, carbs: 28, fat: 3.5, saturatedFat: 0.7,
    fiber: 4, sodium: 9, sugar: 0.6, healthScore: 9,
    ingredients: ["rolled oats", "water"],
  },
  {
    id: "banana", name: "Banana", category: "Fruits", emoji: "🍌",
    serving: "1 medium", calories: 105, protein: 1.3, carbs: 27, fat: 0.4, saturatedFat: 0.1,
    fiber: 3.1, sodium: 1, sugar: 14, healthScore: 9,
    ingredients: ["banana"],
  },
  {
    id: "pizza-slice", name: "Pizza Slice", category: "Fast Food", emoji: "🍕",
    serving: "1 slice (107g)", calories: 285, protein: 12, carbs: 36, fat: 10, saturatedFat: 4.5,
    fiber: 2.5, sodium: 640, sugar: 3.6, healthScore: 3,
    ingredients: ["refined flour", "tomato sauce", "mozzarella cheese", "vegetable oil", "salt"],
  },
  {
    id: "grilled-chicken", name: "Grilled Chicken", category: "Proteins", emoji: "🍗",
    serving: "100g", calories: 165, protein: 31, carbs: 0, fat: 3.6, saturatedFat: 1,
    fiber: 0, sodium: 74, sugar: 0, healthScore: 10,
    ingredients: ["chicken breast", "olive oil", "herbs", "spices"],
  },
  {
    id: "caesar-salad", name: "Caesar Salad", category: "Salads", emoji: "🥗",
    serving: "1 bowl (200g)", calories: 180, protein: 8, carbs: 12, fat: 11, saturatedFat: 3,
    fiber: 3, sodium: 470, sugar: 2, healthScore: 6,
    ingredients: ["romaine lettuce", "parmesan", "croutons", "caesar dressing"],
  },
  {
    id: "coffee", name: "Black Coffee", category: "Beverages", emoji: "☕",
    serving: "240ml", calories: 5, protein: 0.3, carbs: 1, fat: 0.1, saturatedFat: 0,
    fiber: 0, sodium: 5, sugar: 0, healthScore: 7,
    ingredients: ["coffee beans", "water"],
  },
  {
    id: "eggs-toast", name: "Scrambled Eggs & Toast", category: "Breakfast", emoji: "🍳",
    serving: "2 eggs + 2 toast", calories: 330, protein: 18, carbs: 28, fat: 16, saturatedFat: 5,
    fiber: 2, sodium: 520, sugar: 3, healthScore: 6,
    ingredients: ["eggs", "white bread", "butter", "salt"],
  },
  {
    id: "oj", name: "Orange Juice", category: "Beverages", emoji: "🍊",
    serving: "240ml", calories: 112, protein: 1.7, carbs: 26, fat: 0.5, saturatedFat: 0,
    fiber: 0.5, sodium: 2, sugar: 21, healthScore: 5,
    ingredients: ["orange juice", "added sugars"],
  },
  {
    id: "fried-rice", name: "Fried Rice", category: "Grains", emoji: "🍚",
    serving: "1 cup (196g)", calories: 356, protein: 8, carbs: 56, fat: 11, saturatedFat: 2,
    fiber: 2, sodium: 730, sugar: 2, healthScore: 4,
    ingredients: ["white rice", "vegetable oil", "soy sauce", "eggs", "salt"],
  },
  {
    id: "granola-bar", name: "Granola Bar", category: "Snacks", emoji: "🍫",
    serving: "1 bar (47g)", calories: 193, protein: 4, carbs: 30, fat: 7, saturatedFat: 2.5,
    fiber: 2, sodium: 110, sugar: 12, healthScore: 4,
    ingredients: ["oats", "honey", "sugar", "vegetable oil", "corn syrup"],
  },
  {
    id: "salmon", name: "Grilled Salmon", category: "Proteins", emoji: "🐟",
    serving: "100g fillet", calories: 208, protein: 28, carbs: 0, fat: 10, saturatedFat: 2.3,
    fiber: 0, sodium: 59, sugar: 0, healthScore: 10,
    ingredients: ["atlantic salmon", "olive oil", "lemon", "herbs"],
  },
  {
    id: "broccoli", name: "Steamed Broccoli", category: "Vegetables", emoji: "🥦",
    serving: "1 cup (156g)", calories: 55, protein: 3.7, carbs: 11, fat: 0.6, saturatedFat: 0.1,
    fiber: 5.1, sodium: 64, sugar: 2.8, healthScore: 10,
    ingredients: ["broccoli"],
  },
  {
    id: "ice-cream", name: "Ice Cream", category: "Desserts", emoji: "🍦",
    serving: "1 scoop (132g)", calories: 273, protein: 4.6, carbs: 31, fat: 15, saturatedFat: 9,
    fiber: 0.7, sodium: 107, sugar: 28, healthScore: 2,
    ingredients: ["cream", "milk", "sugar", "corn syrup", "artificial flavor"],
  },
  {
    id: "pasta", name: "Spaghetti Marinara", category: "Grains", emoji: "🍝",
    serving: "1 cup (220g)", calories: 320, protein: 11, carbs: 62, fat: 4, saturatedFat: 0.8,
    fiber: 4, sodium: 380, sugar: 6, healthScore: 5,
    ingredients: ["refined pasta", "tomato sauce", "olive oil", "garlic"],
  },
  {
    id: "pancakes", name: "Pancakes", category: "Breakfast", emoji: "🥞",
    serving: "2 pancakes (150g)", calories: 350, protein: 8, carbs: 52, fat: 12, saturatedFat: 5,
    fiber: 1.5, sodium: 560, sugar: 14, healthScore: 3,
    ingredients: ["refined flour", "eggs", "butter", "sugar", "milk", "maple syrup"],
  },
  {
    id: "bagel", name: "Bagel + Cream Cheese", category: "Breakfast", emoji: "🥯",
    serving: "1 bagel + 2 tbsp", calories: 378, protein: 13, carbs: 60, fat: 11, saturatedFat: 5.5,
    fiber: 2.5, sodium: 680, sugar: 6, healthScore: 3,
    ingredients: ["refined flour", "cream cheese", "salt", "yeast", "sugar"],
  },
  {
    id: "greek-yogurt", name: "Greek Yogurt", category: "Dairy", emoji: "🫙",
    serving: "170g container", calories: 100, protein: 17, carbs: 6, fat: 0.7, saturatedFat: 0.3,
    fiber: 0, sodium: 65, sugar: 4, healthScore: 9,
    ingredients: ["whole milk", "live cultures"],
  },
  {
    id: "apple", name: "Apple", category: "Fruits", emoji: "🍎",
    serving: "1 medium (182g)", calories: 95, protein: 0.5, carbs: 25, fat: 0.3, saturatedFat: 0,
    fiber: 4.4, sodium: 2, sugar: 19, healthScore: 9,
    ingredients: ["apple"],
  },
  {
    id: "almonds", name: "Almonds", category: "Snacks", emoji: "🥜",
    serving: "28g (~23 nuts)", calories: 164, protein: 6, carbs: 6, fat: 14, saturatedFat: 1,
    fiber: 3.5, sodium: 0, sugar: 1.2, healthScore: 9,
    ingredients: ["almonds"],
  },
  {
    id: "brown-rice", name: "Brown Rice", category: "Grains", emoji: "🍚",
    serving: "1 cup cooked (195g)", calories: 216, protein: 5, carbs: 45, fat: 1.8, saturatedFat: 0.4,
    fiber: 3.5, sodium: 10, sugar: 0.7, healthScore: 8,
    ingredients: ["brown rice", "water"],
  },
  {
    id: "avocado-toast", name: "Avocado Toast", category: "Breakfast", emoji: "🥑",
    serving: "1 slice with avocado", calories: 215, protein: 5, carbs: 24, fat: 12, saturatedFat: 2,
    fiber: 6, sodium: 300, sugar: 2, healthScore: 8,
    ingredients: ["whole grain bread", "avocado", "lemon", "salt"],
  },
  {
    id: "cereal", name: "Breakfast Cereal + Milk", category: "Breakfast", emoji: "🥣",
    serving: "1 cup with milk", calories: 180, protein: 8, carbs: 35, fat: 2, saturatedFat: 0.5,
    fiber: 3, sodium: 240, sugar: 10, healthScore: 4,
    ingredients: ["corn", "sugar", "refined grains", "artificial vitamins", "salt", "milk"],
  },
];

// ===== RISKY INGREDIENTS SET =====

const RISKY_INGREDIENTS = new Set([
  "vegetable oil", "high fructose corn syrup", "corn syrup", "salt",
  "processed meat", "refined flour", "sugar", "artificial flavor",
  "butter", "cream", "phosphoric acid", "caramel color",
  "white bun", "white bread", "white rice", "refined pasta",
  "added sugars", "maple syrup", "artificial vitamins",
]);

// ===== MOCK DATA =====

const dateOffset = (n: number): string => {
  const date = new Date();
  date.setDate(date.getDate() - n);
  return date.toISOString().split("T")[0];
};

const TODAY = dateOffset(0);

const MOCK_PROFILE: UserProfile = {
  name: "Alex Chen", age: 32, gender: "male", height: 175, weight: 82, bmi: 26.8,
  healthConditions: ["Family history: heart disease"],
  activityLevel: "light", dietaryPreferences: [],
  dailyCalorieGoal: 2200, isComplete: false,
};

const MOCK_LOGS: FoodLogEntry[] = [
  { id: "l1", foodId: "oatmeal", date: TODAY, mealType: "breakfast", servings: 1 },
  { id: "l2", foodId: "coffee", date: TODAY, mealType: "breakfast", servings: 1 },
  { id: "l3", foodId: "potato-chips", date: TODAY, mealType: "snack", servings: 1 },
  { id: "l4", foodId: "cheeseburger", date: TODAY, mealType: "lunch", servings: 1 },
  { id: "l5", foodId: "cola", date: TODAY, mealType: "lunch", servings: 1 },
  { id: "l6", foodId: "cereal", date: dateOffset(1), mealType: "breakfast", servings: 1 },
  { id: "l7", foodId: "banana", date: dateOffset(1), mealType: "snack", servings: 1 },
  { id: "l8", foodId: "potato-chips", date: dateOffset(1), mealType: "snack", servings: 1 },
  { id: "l9", foodId: "pizza-slice", date: dateOffset(1), mealType: "lunch", servings: 2 },
  { id: "l10", foodId: "cola", date: dateOffset(1), mealType: "dinner", servings: 1 },
  { id: "l11", foodId: "eggs-toast", date: dateOffset(2), mealType: "breakfast", servings: 1 },
  { id: "l12", foodId: "oj", date: dateOffset(2), mealType: "breakfast", servings: 1 },
  { id: "l13", foodId: "granola-bar", date: dateOffset(2), mealType: "snack", servings: 1 },
  { id: "l14", foodId: "fried-rice", date: dateOffset(2), mealType: "lunch", servings: 1 },
  { id: "l15", foodId: "cola", date: dateOffset(2), mealType: "dinner", servings: 1 },
  { id: "l16", foodId: "oatmeal", date: dateOffset(3), mealType: "breakfast", servings: 1 },
  { id: "l17", foodId: "coffee", date: dateOffset(3), mealType: "breakfast", servings: 1 },
  { id: "l18", foodId: "potato-chips", date: dateOffset(3), mealType: "snack", servings: 1 },
  { id: "l19", foodId: "caesar-salad", date: dateOffset(3), mealType: "lunch", servings: 1 },
  { id: "l20", foodId: "grilled-chicken", date: dateOffset(3), mealType: "dinner", servings: 1 },
  { id: "l21", foodId: "bagel", date: dateOffset(4), mealType: "breakfast", servings: 1 },
  { id: "l22", foodId: "coffee", date: dateOffset(4), mealType: "breakfast", servings: 1 },
  { id: "l23", foodId: "potato-chips", date: dateOffset(4), mealType: "snack", servings: 1 },
  { id: "l24", foodId: "cheeseburger", date: dateOffset(4), mealType: "lunch", servings: 1 },
  { id: "l25", foodId: "cola", date: dateOffset(4), mealType: "dinner", servings: 1 },
  { id: "l26", foodId: "pancakes", date: dateOffset(5), mealType: "breakfast", servings: 1 },
  { id: "l27", foodId: "oj", date: dateOffset(5), mealType: "breakfast", servings: 1 },
  { id: "l28", foodId: "ice-cream", date: dateOffset(5), mealType: "snack", servings: 1 },
  { id: "l29", foodId: "pasta", date: dateOffset(5), mealType: "dinner", servings: 1 },
  { id: "l30", foodId: "oatmeal", date: dateOffset(6), mealType: "breakfast", servings: 1 },
  { id: "l31", foodId: "banana", date: dateOffset(6), mealType: "snack", servings: 1 },
  { id: "l32", foodId: "potato-chips", date: dateOffset(6), mealType: "snack", servings: 1 },
  { id: "l33", foodId: "pizza-slice", date: dateOffset(6), mealType: "lunch", servings: 2 },
  { id: "l34", foodId: "grilled-chicken", date: dateOffset(6), mealType: "dinner", servings: 1 },
];

const MOCK_ACTIVITIES: PhysicalActivity[] = [
  { id: "a1", type: "Morning Walk", emoji: "🚶", duration: 30, caloriesBurned: 150, date: dateOffset(1) },
  { id: "a2", type: "Gym Workout", emoji: "💪", duration: 60, caloriesBurned: 350, date: dateOffset(3) },
  { id: "a3", type: "Cycling", emoji: "🚴", duration: 45, caloriesBurned: 280, date: dateOffset(5) },
];

// ===== UTILITIES =====

// Runtime cache for DB-fetched foods (USDA results)
const DB_FOOD_CACHE: Record<string, FoodItem> = {}

const registerDbFood = (food: FoodItem) => {
  DB_FOOD_CACHE[food.id] = food
  DB_FOOD_CACHE[food.slug || food.id] = food
}

const getFoodById = (id: string): FoodItem | undefined => {
  // Check local FOODS array first
  const local = FOODS.find((f) => f.id === id)
  if (local) return local
  // Fall back to DB cache
  return DB_FOOD_CACHE[id]
}

// Build a minimal FoodItem from a food log that has food_name stored
const foodFromLog = (log: FoodLogEntry & { food_name?: string; calories?: number }): FoodItem | undefined => {
  const found = getFoodById(log.foodId)
  if (found) return found
  // If not in cache but we have the name stored in the log, create a minimal display item
  if (log.food_name) {
    return {
      id:           log.foodId,
      slug:         log.foodId,
      name:         log.food_name,
      category:     'General',
      emoji:        '🍽️',
      serving_desc: '1 serving',
      serving:      '1 serving',
      calories:     log.calories || 0,
      protein:      0, carbs: 0, fat: 0,
      saturatedFat: 0, fiber: 0, sodium: 0, sugar: 0,
      protein_g:    0, carbs_g: 0, fat_g: 0,
      saturated_fat_g: 0, fiber_g: 0, sodium_mg: 0, sugar_g: 0,
      ingredients:  [],
      healthScore:  5,
      health_score: 5,
    } as unknown as FoodItem
  }
  return undefined
}
const getLogsForDate = (logs: FoodLogEntry[], date: string) => logs.filter((l) => l.date === date);

const calcNutrients = (logs: FoodLogEntry[], date?: string) => {
  const filtered = date ? getLogsForDate(logs, date) : logs;
  return filtered.reduce(
    (acc, log) => {
      const food = getFoodById(log.foodId) || foodFromLog(log as any);
      if (!food) return acc;
      const s = log.servings;
      return {
        calories: acc.calories + food.calories * s,
        protein: acc.protein + food.protein * s,
        carbs: acc.carbs + food.carbs * s,
        fat: acc.fat + food.fat * s,
        saturatedFat: acc.saturatedFat + food.saturatedFat * s,
        fiber: acc.fiber + food.fiber * s,
        sodium: acc.sodium + food.sodium * s,
        sugar: acc.sugar + food.sugar * s,
      };
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0, saturatedFat: 0, fiber: 0, sodium: 0, sugar: 0 }
  );
};

const calcHealthScore = (logs: FoodLogEntry[], profile: UserProfile): number => {
  const recentLogs = logs.filter((l) => l.date >= dateOffset(6));
  if (recentLogs.length === 0) return 72;
  const totalServings = recentLogs.reduce((s, l) => s + l.servings, 0);
  const avgFoodScore =
    recentLogs.reduce((acc, log) => {
      const food = getFoodById(log.foodId);
      return acc + (food ? food.healthScore * log.servings : 5);
    }, 0) / Math.max(1, totalServings);
  const weekNutrients = calcNutrients(recentLogs);
  const avgDailyCalories = weekNutrients.calories / 7;
  const calorieScore = Math.max(0, 100 - (Math.abs(avgDailyCalories - profile.dailyCalorieGoal) / profile.dailyCalorieGoal) * 100);
  return Math.min(100, Math.round(avgFoodScore * 7 + calorieScore * 0.3));
};

const analyzeRisks = (logs: FoodLogEntry[], profile: UserProfile): HealthRisk[] => {
  const recentLogs = logs.filter((l) => l.date >= dateOffset(6));
  const weekNutrients = calcNutrients(recentLogs);

  const foodFreq: Record<string, number> = {};
  recentLogs.forEach((l) => { foodFreq[l.foodId] = (foodFreq[l.foodId] || 0) + l.servings; });

  const culpritsFor = (minSatFat?: number, minSodium?: number, minSugar?: number) =>
    Object.entries(foodFreq)
      .filter(([id, count]) => {
        if (count < 2) return false;
        const food = getFoodById(id);
        if (!food) return false;
        if (minSatFat !== undefined && food.saturatedFat < minSatFat) return false;
        if (minSodium !== undefined && food.sodium < minSodium) return false;
        if (minSugar !== undefined && food.sugar < minSugar) return false;
        return true;
      })
      .map(([id]) => getFoodById(id)!.name)
      .slice(0, 3);

  const satFatScore = Math.min(100, Math.round((weekNutrients.saturatedFat / 140) * 100));
  const sodiumScore = Math.min(100, Math.round((weekNutrients.sodium / 16100) * 100));
  const sugarScore = Math.min(100, Math.round((weekNutrients.sugar / 252) * 100));
  const avgDailyCalories = weekNutrients.calories / 7;
  const calorieScore = Math.min(100, Math.max(0, Math.round(50 + ((avgDailyCalories - profile.dailyCalorieGoal) / profile.dailyCalorieGoal) * 100)));
  const avgFiber = weekNutrients.fiber / 7;
  const fiberScore = Math.min(100, Math.max(0, Math.round(((25 - avgFiber) / 25) * 100)));

  const lvl = (score: number): RiskLevel => (score >= 70 ? "high" : score >= 40 ? "medium" : "low");
  const familyHeart = profile.healthConditions.some((c) => c.toLowerCase().includes("heart"));

  return [
    {
      id: "cholesterol", name: "High Cholesterol", icon: "🫀",
      level: familyHeart && satFatScore > 40 ? "high" : lvl(satFatScore),
      score: satFatScore,
      description: `Weekly saturated fat: ${Math.round(weekNutrients.saturatedFat)}g (limit: 140g). ${familyHeart ? "Your family history of heart disease amplifies this risk significantly." : ""}`,
      culpritFoods: culpritsFor(3),
      recommendation: "Swap fried snacks for unsalted nuts. Choose lean meats and cook with olive oil instead of butter.",
    },
    {
      id: "hypertension", name: "Hypertension", icon: "🩺",
      level: lvl(sodiumScore), score: sodiumScore,
      description: `Weekly sodium intake: ${Math.round(weekNutrients.sodium)}mg (limit: 16,100mg). Consistently high sodium elevates blood pressure over time.`,
      culpritFoods: culpritsFor(undefined, 300),
      recommendation: "Cut down on fast food. Season meals with herbs, lemon, and spices rather than salt.",
    },
    {
      id: "diabetes", name: "Blood Sugar / Diabetes", icon: "🩸",
      level: lvl(sugarScore), score: sugarScore,
      description: `Weekly added sugar: ${Math.round(weekNutrients.sugar)}g (limit: 252g). ${profile.bmi > 25 ? `Your BMI of ${profile.bmi} further elevates this risk.` : "High sugar intake increases insulin resistance."}`,
      culpritFoods: culpritsFor(undefined, undefined, 15),
      recommendation: "Replace soda and sugary drinks with sparkling water. Avoid foods containing corn syrup.",
    },
    {
      id: "weight", name: "Weight Management", icon: "⚖️",
      level: lvl(calorieScore), score: calorieScore,
      description: `Avg daily intake: ${Math.round(avgDailyCalories)} kcal vs your goal of ${profile.dailyCalorieGoal} kcal. ${avgDailyCalories > profile.dailyCalorieGoal ? `That's ${Math.round(avgDailyCalories - profile.dailyCalorieGoal)} extra calories per day.` : "Your calorie intake is well-managed."}`,
      culpritFoods: [],
      recommendation: "Include protein with every meal to increase satiety. Log all snacks — they add up quickly.",
    },
    {
      id: "fiber", name: "Fiber Deficiency", icon: "🌱",
      level: lvl(fiberScore), score: fiberScore,
      description: `Avg daily fiber: ${avgFiber.toFixed(1)}g (target: 25–38g). Low fiber is linked to digestive issues, elevated cholesterol, and increased colon cancer risk.`,
      culpritFoods: [],
      recommendation: "Add legumes, whole grains, and vegetables to every meal. Snack on apples or almonds instead of chips.",
    },
  ];
};

// ===== ONBOARDING =====

function OnboardingFlow({ onComplete }: { onComplete: (p: UserProfile) => void }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    name: "", age: "", gender: "male" as "male" | "female" | "other",
    height: "", weight: "",
    healthConditions: [] as string[],
    activityLevel: "light" as ActivityLevel,
  });

  const CONDITIONS = [
    "Diabetes", "Hypertension", "High Cholesterol", "Heart Disease",
    "Family history: heart disease", "Thyroid disorder",
  ];

  const toggle = (arr: string[], val: string) =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const submit = () => {
    const h = parseFloat(form.height) || 170;
    const w = parseFloat(form.weight) || 70;
    const a = parseInt(form.age) || 28;
    const bmi = parseFloat((w / ((h / 100) ** 2)).toFixed(1));
    const bmr = form.gender === "male"
      ? 88.36 + 13.4 * w + 4.8 * h - 5.7 * a
      : 447.6 + 9.2 * w + 3.1 * h - 4.3 * a;
    const multipliers: Record<ActivityLevel, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 };
    onComplete({
      name: form.name || "User",
      age: a, gender: form.gender, height: h, weight: w, bmi,
      healthConditions: form.healthConditions,
      activityLevel: form.activityLevel,
      dietaryPreferences: [],
      dailyCalorieGoal: Math.round(bmr * multipliers[form.activityLevel]),
      isComplete: true,
    });
  };

  const titles = ["About you", "Your body", "Health history", "Lifestyle"];
  const subtitles = [
    "Let's start with the basics",
    "We calculate BMI and calorie targets from these",
    "This helps us flag relevant health risks",
    "We use this to set your daily calorie goal",
  ];

  const steps = [
    <div key="s0" className="space-y-4">
      <div>
        <label className="text-sm font-medium text-white/80 block mb-1.5">Your name</label>
        <input
          className="w-full bg-white/10 border border-white/25 rounded-xl px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-white/60 transition-colors"
          placeholder="e.g. Alex Chen"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-sm font-medium text-white/80 block mb-1.5">Age</label>
          <input
            type="number"
            className="w-full bg-white/10 border border-white/25 rounded-xl px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-white/60 transition-colors"
            placeholder="32"
            value={form.age}
            onChange={(e) => setForm({ ...form, age: e.target.value })}
          />
        </div>
        <div>
          <label className="text-sm font-medium text-white/80 block mb-1.5">Gender</label>
          <select
            className="w-full bg-white/10 border border-white/25 rounded-xl px-4 py-3 text-white outline-none focus:border-white/60 transition-colors"
            value={form.gender}
            onChange={(e) => setForm({ ...form, gender: e.target.value as typeof form.gender })}
          >
            <option value="male" className="text-black bg-white">Male</option>
            <option value="female" className="text-black bg-white">Female</option>
            <option value="other" className="text-black bg-white">Other</option>
          </select>
        </div>
      </div>
    </div>,

    <div key="s1" className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-sm font-medium text-white/80 block mb-1.5">Height (cm)</label>
          <input
            type="number"
            className="w-full bg-white/10 border border-white/25 rounded-xl px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-white/60 transition-colors"
            placeholder="175"
            value={form.height}
            onChange={(e) => setForm({ ...form, height: e.target.value })}
          />
        </div>
        <div>
          <label className="text-sm font-medium text-white/80 block mb-1.5">Weight (kg)</label>
          <input
            type="number"
            className="w-full bg-white/10 border border-white/25 rounded-xl px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-white/60 transition-colors"
            placeholder="75"
            value={form.weight}
            onChange={(e) => setForm({ ...form, weight: e.target.value })}
          />
        </div>
      </div>
      {form.height && form.weight && (
        <div className="bg-white/10 rounded-xl p-4 text-center border border-white/15">
          <div className="text-white/60 text-xs uppercase tracking-wide mb-1">Your BMI</div>
          <div className="font-mono text-4xl text-white font-medium">
            {(parseFloat(form.weight) / ((parseFloat(form.height) / 100) ** 2)).toFixed(1)}
          </div>
          <div className="text-white/60 text-sm mt-1.5">
            {(() => {
              const bmi = parseFloat(form.weight) / ((parseFloat(form.height) / 100) ** 2);
              if (bmi < 18.5) return "Underweight";
              if (bmi < 25) return "✓ Normal weight";
              if (bmi < 30) return "Overweight";
              return "Obese";
            })()}
          </div>
        </div>
      )}
    </div>,

    <div key="s2" className="space-y-2">
      <p className="text-white/60 text-sm mb-3">Select any conditions that apply to you or your family:</p>
      <div className="grid grid-cols-2 gap-2">
        {CONDITIONS.map((c) => (
          <button
            key={c}
            onClick={() => setForm({ ...form, healthConditions: toggle(form.healthConditions, c) })}
            className={`text-left px-3 py-2.5 rounded-xl text-sm transition-colors border ${
              form.healthConditions.includes(c)
                ? "bg-white text-primary font-medium border-white"
                : "bg-white/10 text-white/80 border-white/20 hover:bg-white/20"
            }`}
          >
            {c}
          </button>
        ))}
      </div>
      {form.healthConditions.length === 0 && (
        <p className="text-white/40 text-xs text-center pt-2">None selected — you can skip this step</p>
      )}
    </div>,

    <div key="s3" className="space-y-2">
      {[
        { value: "sedentary", label: "Sedentary", desc: "Desk job, little to no exercise" },
        { value: "light", label: "Lightly Active", desc: "Light exercise 1–3 days/week" },
        { value: "moderate", label: "Moderately Active", desc: "Moderate exercise 3–5 days/week" },
        { value: "active", label: "Very Active", desc: "Hard exercise 6–7 days/week" },
      ].map((opt) => (
        <button
          key={opt.value}
          onClick={() => setForm({ ...form, activityLevel: opt.value as ActivityLevel })}
          className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors border ${
            form.activityLevel === opt.value
              ? "bg-white text-primary border-white"
              : "bg-white/10 text-white border-white/20 hover:bg-white/20"
          }`}
        >
          <div className="font-medium text-sm">{opt.label}</div>
          <div className={`text-xs mt-0.5 ${form.activityLevel === opt.value ? "text-primary/60" : "text-white/50"}`}>{opt.desc}</div>
        </button>
      ))}
    </div>,
  ];

  return (
    <div className="min-h-screen bg-primary flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4">🌿</div>
          <h1 className="font-serif text-3xl text-white">NutriTrack</h1>
          <p className="text-white/50 text-sm mt-1">Ingredient-aware food & health tracking</p>
        </div>

        <div className="flex gap-1.5 mb-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`h-1 flex-1 rounded-full transition-all duration-300 ${i <= step ? "bg-white" : "bg-white/20"}`} />
          ))}
        </div>

        <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 border border-white/20">
          <div className="mb-5">
            <div className="text-xs font-mono text-white/40 uppercase tracking-widest mb-1">Step {step + 1} of 4</div>
            <h2 className="font-serif text-2xl text-white">{titles[step]}</h2>
            <p className="text-white/50 text-sm mt-0.5">{subtitles[step]}</p>
          </div>

          {steps[step]}

          <div className="flex gap-3 mt-6">
            {step > 0 && (
              <button
                onClick={() => setStep(step - 1)}
                className="flex-1 py-3 rounded-xl border border-white/30 text-white/80 text-sm font-medium hover:bg-white/10 transition-colors"
              >
                Back
              </button>
            )}
            <button
              onClick={step < 3 ? () => setStep(step + 1) : submit}
              className="flex-1 py-3 rounded-xl bg-white text-primary text-sm font-medium hover:bg-white/90 transition-colors"
            >
              {step < 3 ? "Continue" : "Build My Profile →"}
            </button>
          </div>
        </div>

        <div className="text-center mt-5">
          <button
            onClick={() => onComplete({ ...MOCK_PROFILE, isComplete: true })}
            className="text-white/35 text-xs hover:text-white/55 transition-colors underline underline-offset-2"
          >
            Skip onboarding — load Alex&apos;s demo profile
          </button>
        </div>
      </div>
    </div>
  );
}

// ===== DASHBOARD VIEW =====

function DashboardView({ state }: { state: AppState }) {
  const { profile, foodLogs, activities, setView } = state;
  const todayNutrients = useMemo(() => calcNutrients(foodLogs, TODAY), [foodLogs]);
  const healthScore = useMemo(() => calcHealthScore(foodLogs, profile), [foodLogs, profile]);
  const risks = useMemo(() => analyzeRisks(foodLogs, profile), [foodLogs, profile]);

  const todayLogs = useMemo(
    () => getLogsForDate(foodLogs, TODAY).map((log) => ({ log, food: getFoodById(log.foodId) || foodFromLog(log as any) })).filter((x) => x.food),
    [foodLogs]
  );

  const weeklyData = useMemo(() => {
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return Array.from({ length: 7 }, (_, i) => {
      const date = dateOffset(6 - i);
      const n = calcNutrients(foodLogs, date);
      return {
        day: dayNames[new Date(date + "T12:00:00").getDay()],
        calories: Math.round(n.calories),
        goal: profile.dailyCalorieGoal,
        isToday: date === TODAY,
      };
    });
  }, [foodLogs, profile]);

  const macroGoals = {
    protein: Math.round(profile.weight * 1.6),
    carbs: Math.round((profile.dailyCalorieGoal * 0.45) / 4),
    fat: Math.round((profile.dailyCalorieGoal * 0.3) / 9),
    fiber: 30,
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const scoreColor = healthScore >= 70 ? "#16A34A" : healthScore >= 50 ? "#D97706" : "#DC2626";
  const scoreBg = healthScore >= 70 ? "bg-green-50 border-green-100" : healthScore >= 50 ? "bg-amber-50 border-amber-100" : "bg-red-50 border-red-100";
  const scoreText = healthScore >= 70 ? "text-green-700" : healthScore >= 50 ? "text-amber-700" : "text-red-700";
  const topRisks = risks.filter((r) => r.level !== "low").slice(0, 2);
  const caloriePercent = Math.min(100, (todayNutrients.calories / profile.dailyCalorieGoal) * 100);
  const over = todayNutrients.calories > profile.dailyCalorieGoal;

  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto">
      <div className="flex items-start justify-between mb-6">
        <div>
          <p className="text-muted-foreground text-sm">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
          <h1 className="font-serif text-2xl lg:text-3xl text-foreground mt-0.5">
            {greeting}, {profile.name.split(" ")[0]} 👋
          </h1>
        </div>
        <div className={`${scoreBg} border rounded-2xl px-4 py-3 text-center min-w-[76px]`}>
          <div className={`font-mono text-2xl font-medium ${scoreText}`}>{healthScore}</div>
          <div className="text-xs text-muted-foreground leading-tight">Health<br />Score</div>
        </div>
      </div>

      {/* Calorie card */}
      <div className="bg-card rounded-2xl border border-border p-5 mb-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Today&apos;s Calories</div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-mono text-3xl font-medium text-foreground">{Math.round(todayNutrients.calories)}</span>
              <span className="text-muted-foreground text-sm">/ {profile.dailyCalorieGoal} kcal</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Remaining</div>
            <div className={`font-mono text-xl font-medium mt-1 ${over ? "text-red-500" : "text-primary"}`}>
              {over ? `+${Math.round(todayNutrients.calories - profile.dailyCalorieGoal)}` : Math.round(profile.dailyCalorieGoal - todayNutrients.calories)} kcal
            </div>
          </div>
        </div>
        <div className="w-full bg-muted rounded-full h-2.5">
          <div
            className={`h-2.5 rounded-full transition-all ${over ? "bg-red-500" : "bg-primary"}`}
            style={{ width: `${caloriePercent}%` }}
          />
        </div>
        {over && <p className="text-xs text-red-500 mt-1.5">You&apos;ve exceeded your daily goal</p>}
      </div>

      {/* Macros */}
      <div className="grid grid-cols-4 gap-2.5 mb-4">
        {[
          { label: "Protein", val: todayNutrients.protein, goal: macroGoals.protein, unit: "g", color: "bg-blue-500" },
          { label: "Carbs", val: todayNutrients.carbs, goal: macroGoals.carbs, unit: "g", color: "bg-yellow-500" },
          { label: "Fat", val: todayNutrients.fat, goal: macroGoals.fat, unit: "g", color: "bg-orange-500" },
          { label: "Fiber", val: todayNutrients.fiber, goal: macroGoals.fiber, unit: "g", color: "bg-green-500" },
        ].map((macro) => (
          <div key={macro.label} className="bg-card rounded-xl border border-border p-3 shadow-sm">
            <div className="text-xs text-muted-foreground">{macro.label}</div>
            <div className="font-mono text-lg font-medium text-foreground mt-0.5">
              {Math.round(macro.val)}<span className="text-xs text-muted-foreground">{macro.unit}</span>
            </div>
            <div className="w-full bg-muted rounded-full h-1.5 mt-2">
              <div className={`h-1.5 rounded-full ${macro.color}`} style={{ width: `${Math.min(100, (macro.val / macro.goal) * 100)}%` }} />
            </div>
            <div className="text-xs text-muted-foreground mt-1">{macro.goal}{macro.unit} goal</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        {/* Weekly chart */}
        <div className="bg-card rounded-2xl border border-border p-4 shadow-sm">
          <h3 className="font-medium text-foreground text-sm mb-3">7-Day Calorie Trend</h3>
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={weeklyData} margin={{ top: 0, right: 0, bottom: 0, left: -24 }}>
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#6B7E6B" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 9, fill: "#6B7E6B" }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ fontSize: 11, borderRadius: 8, border: "1px solid rgba(43,104,73,0.15)", background: "#fff" }}
                formatter={(val: number) => [`${val} kcal`, "Calories"]}
              />
              <Bar dataKey="calories" radius={[4, 4, 0, 0]}>
                {weeklyData.map((entry, i) => (
                  <Cell key={i} fill={entry.calories > entry.goal ? "#EF4444" : entry.isToday ? "#2B6849" : "#86EFAC"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="flex gap-3 mt-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-300 inline-block" /> Under goal</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-primary inline-block" /> Today</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> Over goal</span>
          </div>
        </div>

        {/* Activity */}
        <div className="bg-card rounded-2xl border border-border p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-foreground text-sm">Recent Activity</h3>
            <button onClick={() => setView("log")} className="text-primary text-xs font-medium hover:underline">+ Log</button>
          </div>
          {activities.length > 0 ? (
            <div className="space-y-1">
              {activities.slice(0, 3).map((act) => (
                <div key={act.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                  <span className="text-xl">{act.emoji}</span>
                  <div className="flex-1">
                    <div className="text-sm font-medium text-foreground">{act.type}</div>
                    <div className="text-xs text-muted-foreground">{act.duration} min · {act.date === TODAY ? "Today" : act.date === dateOffset(1) ? "Yesterday" : act.date}</div>
                  </div>
                  <div className="font-mono text-sm text-green-600 font-medium">-{act.caloriesBurned} kcal</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Activity className="w-8 h-8 text-muted-foreground/40 mb-2" />
              <p className="text-muted-foreground text-sm">No activity logged yet</p>
            </div>
          )}
        </div>
      </div>

      {/* Risk alerts */}
      {topRisks.length > 0 && (
        <div className="bg-card rounded-2xl border border-border p-4 shadow-sm mb-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-foreground text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" /> Active Health Alerts
            </h3>
            <button onClick={() => setView("risks")} className="text-primary text-xs font-medium hover:underline">See all →</button>
          </div>
          <div className="space-y-3">
            {topRisks.map((risk) => (
              <div key={risk.id} className="flex items-start gap-3">
                <span className="text-xl shrink-0">{risk.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground">{risk.name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-mono font-medium ${risk.level === "high" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}>
                      {risk.level.toUpperCase()}
                    </span>
                  </div>
                  {risk.culpritFoods.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-0.5">Linked to: {risk.culpritFoods.join(", ")}</p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div className={`font-mono text-lg font-medium ${risk.score >= 70 ? "text-red-600" : "text-amber-600"}`}>{risk.score}</div>
                  <div className="text-xs text-muted-foreground">/ 100</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Today's log */}
      <div className="bg-card rounded-2xl border border-border p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-medium text-foreground text-sm">Today&apos;s Food Log</h3>
          <button onClick={() => setView("log")} className="text-primary text-xs font-medium hover:underline">+ Log Food</button>
        </div>
        {todayLogs.length > 0 ? (
          <div className="divide-y divide-border">
            {todayLogs.slice(0, 6).map(({ log, food }) => (
              <div key={log.id} className="flex items-center gap-3 py-2.5">
                <span className="text-xl">{food!.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-foreground">{food!.name}</div>
                  <div className="text-xs text-muted-foreground capitalize">{log.mealType} · {food!.serving}</div>
                </div>
                <div className="font-mono text-sm text-foreground">{Math.round(food!.calories * log.servings)} kcal</div>
              </div>
            ))}
            {todayLogs.length > 6 && (
              <button onClick={() => setView("log")} className="text-primary text-xs font-medium py-2.5 block w-full text-center">
                +{todayLogs.length - 6} more · View all
              </button>
            )}
          </div>
        ) : (
          <div className="text-center py-10">
            <div className="text-4xl mb-2">🍽️</div>
            <p className="text-muted-foreground text-sm">Nothing logged yet today</p>
            <button onClick={() => setView("log")} className="mt-2 text-primary text-sm font-medium hover:underline">Start logging →</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ===== LOG FOOD VIEW =====

function LogFoodView({ state }: { state: AppState }) {
  const { foodLogs, setFoodLogs, activities, setActivities } = state;
  const supabaseUser = (window as any).__aharaUser;
  const [search, setSearch]           = useState("");
  const [mealType, setMealType]       = useState<MealType>("lunch");
  const [expandedFood, setExpandedFood] = useState<string | null>(null);
  const [addedId, setAddedId]         = useState<string | null>(null);
  const [showActivity, setShowActivity] = useState(false);

  // ── Real DB food search ─────────────────────────────────
  const [dbResults,    setDbResults]  = useState<FoodItem[]>([]);
  const [dbLoading,    setDbLoading]  = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Debounce — wait 300ms after user stops typing
    if (searchTimer.current) clearTimeout(searchTimer.current)

    if (!search.trim()) {
      // Show first 8 local foods as default (instant, no DB call)
      setDbResults(FOODS.slice(0, 8) as unknown as FoodItem[])
      return
    }

    searchTimer.current = setTimeout(async () => {
      setDbLoading(true)
      console.log('[Āhāra] Searching DB for:', search)
      try {
        const { searchFoods } = await import('../lib/db')
        const results = await searchFoods(search)
        console.log('[Āhāra] ✅ DB search returned:', results.length, 'results')
        if (results.length > 0) {
          // Map DB fields to FoodItem shape the UI expects
          const mapped = results.map((r: any) => ({
            id:           r.slug || r.id,
            name:         r.name,
            category:     r.category    || 'General',
            emoji:        r.emoji       || '🍽️',
            serving:      r.serving_desc || '1 serving',
            calories:     r.calories    || 0,
            protein:      r.protein_g   || 0,
            carbs:        r.carbs_g     || 0,
            fat:          r.fat_g       || 0,
            saturatedFat: r.saturated_fat_g || 0,
            fiber:        r.fiber_g     || 0,
            sodium:       r.sodium_mg   || 0,
            sugar:        r.sugar_g     || 0,
            ingredients:  r.ingredients || [],
            healthScore:  r.health_score || 5,
          }))
          setDbResults(mapped)
        } else {
          // DB found nothing — fall back to local FOODS filter
          console.log('[Āhāra] DB empty, falling back to local search')
          const q = search.toLowerCase()
          const local = FOODS.filter(
            (f) => f.name.toLowerCase().includes(q) ||
                   f.category.toLowerCase().includes(q) ||
                   f.ingredients.some((i) => i.includes(q))
          )
          setDbResults(local as unknown as FoodItem[])
        }
      } catch (err) {
        console.error('[Āhāra] ❌ DB search failed, using local:', err)
        const q = search.toLowerCase()
        const local = FOODS.filter(
          (f) => f.name.toLowerCase().includes(q) ||
                 f.category.toLowerCase().includes(q) ||
                 f.ingredients.some((i) => i.includes(q))
        )
        setDbResults(local as unknown as FoodItem[])
      } finally {
        setDbLoading(false)
      }
    }, 300)

    return () => { if (searchTimer.current) clearTimeout(searchTimer.current) }
  }, [search])

  // Init with local foods on mount
  useEffect(() => {
    setDbResults(FOODS.slice(0, 8) as unknown as FoodItem[])
  }, [])

  const searchResults = dbResults;
  // ── End real DB search ───────────────────────────────────

  const todayLogs = useMemo(
    () => getLogsForDate(foodLogs, TODAY).map((log) => ({ log, food: getFoodById(log.foodId) || foodFromLog(log as any) })).filter((x) => x.food),
    [foodLogs]
  );

  const grouped = useMemo(() => {
    const groups: Record<MealType, typeof todayLogs> = { breakfast: [], lunch: [], dinner: [], snack: [] };
    todayLogs.forEach((item) => groups[item.log.mealType].push(item));
    return groups;
  }, [todayLogs]);

  const addFood = async (food: FoodItem) => {
    const tempId = `l${Date.now()}`
    // Register in runtime cache so getFoodById can find it
    registerDbFood(food)
    // Optimistic update — includes food_name and calories for display
    setFoodLogs((prev) => [
      ...prev,
      {
        id:        tempId,
        foodId:    food.id,
        date:      TODAY,
        mealType,
        servings:  1,
        food_name: food.name,
        calories:  food.calories || 0,
      },
    ])
    setAddedId(food.id)
    setTimeout(() => setAddedId(null), 1800)
    // Persist to Supabase
    if (supabaseUser) {
      const { addFoodLog } = await import('../lib/db')
      const ok = await addFoodLog(
        supabaseUser.id,
        food.id,
        food.name,
        mealType,
        1,
        food.calories || 0,
        TODAY
      )
      console.log('[Āhāra]', ok ? '✅ Food saved to Supabase:' : '❌ Food save failed:', food.name)
    }
  };

  const removeLog = (logId: string) => setFoodLogs((prev) => prev.filter((l) => l.id !== logId));
  // const removeLog = async (logId: string) => {
  //   setFoodLogs((prev) => prev.filter((l) => l.id !== logId));
  //   if (supabaseUser) {
  //     const { deleteFoodLog } = await import("../lib/db");
  //     const ok = await deleteFoodLog(logId);
  //     console.log(
  //       "[Āhāra]",
  //       ok ? "✅ Food log deleted from Supabase:" : "❌ Food log delete failed:",
  //       logId,
  //     );
  //   }
  // };
  const addActivity = async (type: string, emoji: string, duration: number, cal: number) => {
    // Optimistic update
    setActivities((prev) => [
      ...prev,
      { id: `a${Date.now()}`, type, emoji, duration, caloriesBurned: cal, date: TODAY },
    ])
    setShowActivity(false)
    // Persist to Supabase
    if (supabaseUser) {
      const { addActivityLog } = await import('../lib/db')
      const ok = await addActivityLog(supabaseUser.id, type, emoji, duration, cal, TODAY)
      console.log('[Āhāra]', ok ? '✅ Activity saved:' : '❌ Activity save failed:', type)
    }
  };

  const mealEmojis: Record<MealType, string> = { breakfast: "☀️", lunch: "🍱", dinner: "🌙", snack: "🍿" };
  const ACTIVITY_OPTIONS = [
    { type: "Walking", emoji: "🚶", duration: 30, cal: 150 },
    { type: "Running", emoji: "🏃", duration: 30, cal: 300 },
    { type: "Cycling", emoji: "🚴", duration: 45, cal: 280 },
    { type: "Swimming", emoji: "🏊", duration: 30, cal: 270 },
    { type: "Gym Workout", emoji: "💪", duration: 60, cal: 350 },
    { type: "Yoga", emoji: "🧘", duration: 45, cal: 180 },
  ];

  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto">
      <div className="mb-5">
        <h1 className="font-serif text-2xl text-foreground">Log Food</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Track meals and see ingredient-level health insights</p>
      </div>

      {/* Meal type */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1 scrollbar-none">
        {(["breakfast", "lunch", "dinner", "snack"] as MealType[]).map((type) => (
          <button
            key={type}
            onClick={() => setMealType(type)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
              mealType === type ? "bg-primary text-primary-foreground shadow-sm" : "bg-card border border-border text-foreground hover:bg-muted"
            }`}
          >
            <span>{mealEmojis[type]}</span>
            <span className="capitalize">{type}</span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          className="w-full bg-card border border-border rounded-xl pl-10 pr-4 py-3 text-sm outline-none focus:border-primary transition-colors shadow-sm"
          placeholder="Search by food name or ingredient (e.g. &quot;oats&quot;, &quot;vegetable oil&quot;)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Food list */}
      <div className="bg-card rounded-2xl border border-border shadow-sm mb-5 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-border bg-muted/40 flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            {search ? `Results for "${search}"` : "Popular Foods"}
          </span>
          <span className="text-xs text-muted-foreground">
            {dbLoading ? '⏳ Searching...' : `${searchResults.length} items ${search ? '(DB)' : '(local)'}`}
          </span>
        </div>
        <div className="divide-y divide-border max-h-[420px] overflow-y-auto">
          {searchResults.map((food) => (
            <div key={food.id}>
              <div className="flex items-center gap-3 px-4 py-3">
                <span className="text-2xl shrink-0">{food.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{food.name}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded font-mono font-medium ${
                      food.healthScore >= 8 ? "bg-green-100 text-green-700" :
                      food.healthScore >= 5 ? "bg-amber-100 text-amber-700" :
                      "bg-red-100 text-red-700"
                    }`}>{food.healthScore}/10</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">{food.serving} · {food.calories} kcal · {food.category}</div>
                  <button
                    onClick={() => setExpandedFood(expandedFood === food.id ? null : food.id)}
                    className="text-xs text-primary mt-0.5 hover:underline"
                  >
                    {expandedFood === food.id ? "▲ Hide" : "▼ Ingredients & nutrition"}
                  </button>
                </div>
                <button
                  onClick={() => addFood(food)}
                  className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-all shadow-sm ${
                    addedId === food.id
                      ? "bg-green-500 text-white scale-90"
                      : "bg-primary text-primary-foreground hover:bg-primary/90"
                  }`}
                >
                  {addedId === food.id ? <CheckCircle className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </button>
              </div>

              {expandedFood === food.id && (
                <div className="px-4 pb-4 bg-muted/20 border-t border-border">
                  <div className="pt-3">
                    <div className="text-xs font-medium text-muted-foreground mb-2">Ingredients</div>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {food.ingredients.map((ing) => (
                        <span
                          key={ing}
                          className={`text-xs px-2.5 py-1 rounded-full border font-medium ${
                            RISKY_INGREDIENTS.has(ing)
                              ? "bg-red-50 text-red-700 border-red-200"
                              : "bg-green-50 text-green-700 border-green-200"
                          }`}
                        >
                          {RISKY_INGREDIENTS.has(ing) ? "⚠️ " : "✓ "}{ing}
                        </span>
                      ))}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: "Protein", val: food.protein, unit: "g" },
                        { label: "Carbs", val: food.carbs, unit: "g" },
                        { label: "Fat", val: food.fat, unit: "g" },
                        { label: "Fiber", val: food.fiber, unit: "g" },
                      ].map((n) => (
                        <div key={n.label} className="text-center bg-card rounded-lg p-2 border border-border">
                          <div className="font-mono text-sm font-medium text-foreground">{n.val}{n.unit}</div>
                          <div className="text-xs text-muted-foreground">{n.label}</div>
                        </div>
                      ))}
                    </div>
                    {food.ingredients.some((i) => RISKY_INGREDIENTS.has(i)) && (
                      <div className="mt-3 bg-red-50 border border-red-200 rounded-lg p-2.5 text-xs text-red-700">
                        <strong>Risk note:</strong> Contains ingredients linked to cholesterol or blood sugar concerns. Consume in moderation.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
          {searchResults.length === 0 && (
            <div className="py-10 text-center text-muted-foreground text-sm">No foods matching &quot;{search}&quot;</div>
          )}
        </div>
      </div>

      {/* Today's log grouped */}
      <div className="mb-4">
        <h2 className="font-medium text-foreground mb-3">Today&apos;s Log</h2>
        {(["breakfast", "lunch", "dinner", "snack"] as MealType[]).map((meal) => {
          const items = grouped[meal];
          if (items.length === 0) return null;
          const total = items.reduce((s, { log, food }) => s + food!.calories * log.servings, 0);
          return (
            <div key={meal} className="bg-card rounded-2xl border border-border shadow-sm mb-3 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/20">
                <span className="font-medium text-sm text-foreground capitalize">{mealEmojis[meal]} {meal}</span>
                <span className="font-mono text-sm text-muted-foreground">{Math.round(total)} kcal</span>
              </div>
              <div className="divide-y divide-border">
                {items.map(({ log, food }) => (
                  <div key={log.id} className="flex items-start gap-3 px-4 py-3">
                    <span className="text-xl mt-0.5">{food!.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-foreground">{food!.name}</div>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {food!.ingredients.filter((i) => RISKY_INGREDIENTS.has(i)).slice(0, 3).map((ing) => (
                          <span key={ing} className="text-xs bg-red-50 text-red-600 px-1.5 py-0.5 rounded-full border border-red-100">⚠️ {ing}</span>
                        ))}
                        {food!.ingredients.filter((i) => !RISKY_INGREDIENTS.has(i)).slice(0, 2).map((ing) => (
                          <span key={ing} className="text-xs bg-green-50 text-green-600 px-1.5 py-0.5 rounded-full border border-green-100">{ing}</span>
                        ))}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm text-foreground">{Math.round(food!.calories * log.servings)}</div>
                      <div className="text-xs text-muted-foreground">kcal</div>
                    </div>
                    <button onClick={() => removeLog(log.id)} className="text-muted-foreground hover:text-red-500 transition-colors mt-0.5">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {todayLogs.length === 0 && (
          <div className="text-center py-12 bg-card rounded-2xl border border-border border-dashed">
            <div className="text-4xl mb-2">🍽️</div>
            <p className="text-muted-foreground text-sm">Search above and tap + to log your first meal</p>
          </div>
        )}
      </div>

      {/* Activity logger */}
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        <button
          onClick={() => setShowActivity(!showActivity)}
          className="w-full flex items-center justify-between px-4 py-4 hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <Activity className="w-4 h-4 text-primary" />
            <span className="font-medium text-sm text-foreground">Log Physical Activity</span>
          </div>
          <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${showActivity ? "rotate-180" : ""}`} />
        </button>
        {showActivity && (
          <div className="border-t border-border px-4 pb-4 pt-3">
            <p className="text-xs text-muted-foreground mb-3">Tap to log today&apos;s activity. Exercise improves your health score.</p>
            <div className="grid grid-cols-2 gap-2">
              {ACTIVITY_OPTIONS.map((opt) => (
                <button
                  key={opt.type}
                  onClick={() => addActivity(opt.type, opt.emoji, opt.duration, opt.cal)}
                  className="flex items-center gap-2.5 p-3 bg-muted rounded-xl hover:bg-primary hover:text-primary-foreground transition-colors group text-left"
                >
                  <span className="text-xl">{opt.emoji}</span>
                  <div>
                    <div className="text-sm font-medium">{opt.type}</div>
                    <div className="text-xs text-muted-foreground group-hover:text-primary-foreground/70">{opt.duration} min · -{opt.cal} kcal</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {/* Danger zone */}
      <div className="mt-6 border border-red-100 rounded-2xl p-4 bg-red-50/50">
        <div className="text-sm font-semibold text-red-700 mb-1">Danger zone</div>
        <p className="text-xs text-red-600/80 mb-3 leading-relaxed">
          Permanently deletes your account, profile, all food logs, and activity history. This cannot be undone.
        </p>
        {/* {deleteError && (
          <div className="text-xs text-red-700 bg-red-100 rounded-lg px-3 py-2 mb-3">
            {deleteError}
          </div>
        )}
        {!confirmDel ? (
          <button
            onClick={() => setConfirmDel(true)}
            className="text-sm px-4 py-2 rounded-xl font-medium bg-white text-red-600 hover:bg-red-50 transition-colors border border-red-200"
          >
            Delete my account
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-red-700">Are you sure? This deletes everything permanently.</p>
            <div className="flex gap-2">
              <button
                onClick={handleDeleteAccount}
                disabled={deleting}
                className="flex-1 py-2 bg-red-600 text-white text-sm font-semibold rounded-xl hover:bg-red-700 transition-colors disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Yes, delete everything"}
              </button>
              <button
                onClick={() => setConfirmDel(false)}
                disabled={deleting}
                className="flex-1 py-2 bg-white text-foreground text-sm font-medium rounded-xl border border-border hover:bg-muted transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )} */}
      </div>
    </div>
  );
}

// ===== HEALTH RISKS VIEW =====

function HealthRisksView({ state }: { state: AppState }) {
  const { profile, foodLogs } = state;
  const risks = useMemo(() => analyzeRisks(foodLogs, profile), [foodLogs, profile]);
  const healthScore = useMemo(() => calcHealthScore(foodLogs, profile), [foodLogs, profile]);

  const ingredientFreq = useMemo(() => {
    const recentLogs = foodLogs.filter((l) => l.date >= dateOffset(6));
    const freq: Record<string, number> = {};
    recentLogs.forEach((log) => {
      const food = getFoodById(log.foodId);
      if (!food) return;
      food.ingredients.forEach((ing) => { freq[ing] = (freq[ing] || 0) + log.servings; });
    });
    return Object.entries(freq).sort((a, b) => b[1] - a[1]);
  }, [foodLogs]);

  const riskyIngFreq = ingredientFreq.filter(([ing]) => RISKY_INGREDIENTS.has(ing)).slice(0, 7);
  const maxCount = riskyIngFreq[0]?.[1] || 1;

  const scoreColor = healthScore >= 70 ? "#16A34A" : healthScore >= 50 ? "#D97706" : "#DC2626";
  const circumference = 2 * Math.PI * 42;

  const levelCfg = {
    low:    { color: "text-green-700",  bg: "bg-green-50",  bar: "bg-green-400",  label: "Looking good",        border: "border-green-100" },
    medium: { color: "text-amber-700",  bg: "bg-amber-50",  bar: "bg-amber-400",  label: "Worth watching",      border: "border-amber-100" },
    high:   { color: "text-orange-700", bg: "bg-orange-50", bar: "bg-orange-400", label: "Ease up this week",   border: "border-orange-100" },
  };

  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto">
      <div className="mb-5">
        <h1 className="font-serif text-2xl text-foreground">Your Weekly Insights</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Personalised nudges based on your last 7 days</p>
      </div>

      {/* Score ring */}
      <div className="bg-card rounded-2xl border border-border p-5 shadow-sm mb-4">
        <div className="flex items-center gap-5">
          <div className="relative w-28 h-28 shrink-0">
            <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="42" fill="none" stroke="#EEF3EF" strokeWidth="8" />
              <circle
                cx="50" cy="50" r="42" fill="none"
                stroke={scoreColor} strokeWidth="8" strokeLinecap="round"
                strokeDasharray={`${(healthScore / 100) * circumference} ${circumference}`}
                style={{ transition: "stroke-dasharray 0.8s ease" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-medium" style={{ color: scoreColor }}>{healthScore}</span>
              <span className="text-xs text-muted-foreground">/ 100</span>
            </div>
          </div>
          <div className="flex-1">
            <h2 className="font-serif text-xl text-foreground">
              {healthScore >= 70 ? "Great week so far 🌱" : healthScore >= 50 ? "Room to improve ✨" : "Let's turn this around 💪"}
            </h2>
            <p className="text-muted-foreground text-sm mt-1 leading-relaxed">
              {healthScore >= 70
                ? "Your food choices this week are mostly balanced. Keep it up!"
                : healthScore >= 50
                ? "A few small tweaks this week could make a noticeable difference."
                : "No worries — small daily changes add up fast. Check the nudges below."}
            </p>
            <div className="flex gap-4 mt-3">
              {[
                { level: "ease up", count: risks.filter((r) => r.level === "high").length, color: "text-orange-600" },
                { level: "watch", count: risks.filter((r) => r.level === "medium").length, color: "text-amber-600" },
                { level: "good", count: risks.filter((r) => r.level === "low").length, color: "text-green-600" },
              ].map((s) => (
                <div key={s.level} className="text-center">
                  <div className={`font-mono text-xl font-medium ${s.color}`}>{s.count}</div>
                  <div className="text-xs text-muted-foreground capitalize">{s.level}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Risky ingredients tracker */}
      {riskyIngFreq.length > 0 && (
        <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <Info className="w-4 h-4 text-amber-600 shrink-0" />
            <h3 className="font-medium text-amber-800 text-sm">Ingredients appearing often this week</h3>
          </div>
          <p className="text-xs text-amber-700/70 mb-3">Being mindful of these can help improve your score over the next few days:</p>
          <div className="space-y-2">
            {riskyIngFreq.map(([ing, count]) => (
              <div key={ing} className="flex items-center gap-3">
                <div className="w-32 text-xs text-amber-800 font-medium truncate shrink-0">{ing}</div>
                <div className="flex-1 bg-amber-100 rounded-full h-2">
                  <div className="bg-amber-400 h-2 rounded-full transition-all" style={{ width: `${(count / maxCount) * 100}%` }} />
                </div>
                <div className="font-mono text-xs text-amber-700 w-8 text-right shrink-0">{count}×</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Risk cards */}
      <div className="space-y-3">
        {risks.map((risk) => {
          const cfg = levelCfg[risk.level];
          return (
            <div key={risk.id} className={`bg-card rounded-2xl border shadow-sm p-4 ${risk.level === "high" ? "border-orange-100" : risk.level === "medium" ? "border-amber-100" : "border-border"}`}>
              <div className="flex items-start gap-3 mb-3">
                <span className="text-2xl shrink-0">{risk.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-medium text-foreground">{risk.name}</h3>
                    <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${cfg.bg} ${cfg.color}`}>
                      {cfg.label}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{risk.description}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className={`font-mono text-lg font-medium ${cfg.color}`}>{risk.score}</div>
                  <div className="text-xs text-muted-foreground">/ 100</div>
                </div>
              </div>

              <div className="w-full bg-muted rounded-full h-2 mb-3">
                <div className={`h-2 rounded-full ${cfg.bar} transition-all`} style={{ width: `${risk.score}%` }} />
              </div>

              {risk.culpritFoods.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  <span className="text-xs text-muted-foreground font-medium">Top contributors:</span>
                  {risk.culpritFoods.map((f) => (
                    <span key={f} className="text-xs bg-muted text-foreground px-2.5 py-0.5 rounded-full border border-border">{f}</span>
                  ))}
                </div>
              )}

              <div className={`${cfg.bg} rounded-xl p-3 flex gap-2 border ${cfg.border}`}>
                <CheckCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <p className="text-xs text-foreground leading-relaxed">{risk.recommendation}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===== SUGGESTIONS VIEW =====

function SuggestionsView({ state }: { state: AppState }) {
  const { profile, foodLogs, setFoodLogs, setView } = state;
  const risks = useMemo(() => analyzeRisks(foodLogs, profile), [foodLogs, profile]);
  const weekNutrients = useMemo(() => calcNutrients(foodLogs.filter((l) => l.date >= dateOffset(6))), [foodLogs]);

  const suggestions = useMemo(() => {
    const highRisks = risks.filter((r) => r.level !== "low").map((r) => r.id);
    const avgFiber = weekNutrients.fiber / 7;
    const avgProtein = weekNutrients.protein / 7;

    const result: Array<{ food: FoodItem; reason: string; priority: "high" | "medium"; tag: string }> = [];
    const add = (foodId: string, reason: string, priority: "high" | "medium", tag: string) => {
      const food = getFoodById(foodId);
      if (food) result.push({ food, reason, priority, tag });
    };

    if (highRisks.includes("cholesterol")) {
      add("salmon", "Rich in omega-3 fatty acids which actively lower LDL (bad) cholesterol — a direct counter to your cholesterol risk.", "high", "Heart Health");
      add("almonds", "Monounsaturated fats and fiber help reduce bad cholesterol. A far better snack than potato chips.", "high", "Smart Swap");
      add("broccoli", "Soluble fiber in broccoli binds to cholesterol in the gut and helps eliminate it. Eat daily.", "high", "Fiber + Heart");
    }

    if (highRisks.includes("diabetes") || highRisks.includes("hypertension")) {
      add("greek-yogurt", "High protein with no added sugars — helps stabilize blood sugar. Replace sugary snacks.", "high", "Blood Sugar");
      add("avocado-toast", "Healthy fats and whole grain fiber create slow glucose release — prevents blood sugar spikes.", "medium", "Blood Sugar");
    }

    if (avgFiber < 15) {
      add("oatmeal", "One bowl gives 4g of soluble beta-glucan fiber — proven to lower cholesterol and improve gut health.", "high", "Fiber Boost");
      add("apple", "4.4g fiber per apple with natural sugars — a much healthier sweet fix than cola or candy.", "medium", "Fiber Boost");
      add("brown-rice", "Swap white rice for brown rice: 3.5g fiber per cup and 40% lower glycemic index.", "medium", "Fiber Boost");
    }

    if (avgProtein < profile.weight * 1.2) {
      add("grilled-chicken", "31g lean protein per 100g with almost no saturated fat. Essential for muscle maintenance.", "high", "Protein");
    }

    add("banana", "Natural potassium counteracts sodium — directly reduces hypertension risk. Easy daily snack.", "medium", "Heart Health");

    const seen = new Set<string>();
    return result.filter(({ food }) => {
      if (seen.has(food.id)) return false;
      seen.add(food.id);
      return true;
    }).slice(0, 8);
  }, [risks, weekNutrients, profile]);

  const addToLog = (foodId: string) => {
    setFoodLogs((prev) => [...prev, { id: `l${Date.now()}`, foodId, date: TODAY, mealType: "snack", servings: 1 }]);
    setView("log");
  };

  const tagColors: Record<string, string> = {
    "Heart Health": "bg-red-100 text-red-700",
    "Blood Sugar": "bg-purple-100 text-purple-700",
    "Fiber Boost": "bg-green-100 text-green-700",
    "Protein": "bg-blue-100 text-blue-700",
    "Fiber + Heart": "bg-emerald-100 text-emerald-700",
    "Smart Swap": "bg-amber-100 text-amber-700",
    "Gut Health": "bg-teal-100 text-teal-700",
  };

  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto">
      <div className="mb-5">
        <h1 className="font-serif text-2xl text-foreground">Food Suggestions</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Personalized to your health profile and recent eating patterns</p>
      </div>

      <div className="bg-secondary border border-border rounded-2xl p-4 mb-5 flex gap-3 items-start">
        <Lightbulb className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-medium text-foreground">Personalized for {profile.name}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Based on {risks.filter((r) => r.level === "high").length} high-risk and {risks.filter((r) => r.level === "medium").length} medium-risk areas identified in your last 7 days. Add any suggestion directly to today&apos;s log.
          </p>
        </div>
      </div>

      {suggestions.length > 0 ? (
        <div className="grid lg:grid-cols-2 gap-3">
          {suggestions.map(({ food, reason, priority, tag }) => (
            <div key={food.id} className={`bg-card rounded-2xl border shadow-sm p-4 transition-shadow hover:shadow-md ${priority === "high" ? "border-primary/20" : "border-border"}`}>
              <div className="flex items-start gap-3 mb-3">
                <span className="text-3xl shrink-0">{food.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-medium text-foreground text-sm">{food.name}</h3>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${tagColors[tag] || "bg-muted text-muted-foreground"}`}>{tag}</span>
                    {priority === "high" && (
                      <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Priority</span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{reason}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono mb-3">
                <span>{food.calories} kcal</span>
                <span>·</span>
                <span>P {food.protein}g</span>
                <span>·</span>
                <span>Fiber {food.fiber}g</span>
                <span>·</span>
                <span className={`font-medium ${food.healthScore >= 8 ? "text-green-600" : "text-amber-600"}`}>Score {food.healthScore}/10</span>
              </div>

              <button
                onClick={() => addToLog(food.id)}
                className="w-full bg-primary text-primary-foreground text-xs py-2.5 rounded-xl font-medium hover:bg-primary/90 transition-colors flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add to Today&apos;s Log
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-card rounded-2xl border border-border">
          <div className="text-5xl mb-4">🎉</div>
          <h2 className="font-serif text-xl text-foreground">Your diet looks great!</h2>
          <p className="text-muted-foreground text-sm mt-2 max-w-sm mx-auto">Keep logging meals to get ongoing personalized recommendations as patterns emerge.</p>
        </div>
      )}
    </div>
  );
}

// ===== PROFILE VIEW =====

function ProfileView({ state }: { state: AppState }) {
  const { profile, setProfile, foodLogs } = state;
  const supabaseUser = (window as any).__aharaUser;
  const [editing,     setEditing]     = useState(false);
  const [form,        setForm]        = useState({ ...profile });
  const [deleting,    setDeleting]    = useState(false);
  const [confirmDel,  setConfirmDel]  = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const handleSignOut = async () => {
    const { supabase } = await import('../lib/supabase')
    await supabase.auth.signOut()
    localStorage.clear()
    ;(window as any).__aharaUser = null
    ;(window as any).__aharaActivities = []
    window.location.reload()
  };

  const handleDeleteAccount = async () => {
    if (!supabaseUser) return
    setDeleting(true)
    setDeleteError("")
    try {
      const { supabase } = await import('../lib/supabase')
      const session = (await supabase.auth.getSession()).data.session
      const fnUrl = import.meta.env.VITE_SUPABASE_FUNCTIONS_URL ||
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`
      const res = await fetch(`${fnUrl}/delete-account`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`,
        },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Delete failed')
      console.log('[Āhāra] ✅ Account deleted')
      localStorage.clear()
      ;(window as any).__aharaUser = null
      window.location.reload()
    } catch (err: any) {
      setDeleteError(err.message || 'Something went wrong. Try again.')
      setDeleting(false)
      setConfirmDel(false)
    }
  };

  const bmiLabel = profile.bmi < 18.5 ? "Underweight" : profile.bmi < 25 ? "Normal" : profile.bmi < 30 ? "Overweight" : "Obese";
  const bmiColor = profile.bmi < 18.5 ? "text-blue-600" : profile.bmi < 25 ? "text-green-600" : profile.bmi < 30 ? "text-amber-600" : "text-red-600";
  const bmiPos = Math.max(2, Math.min(96, ((profile.bmi - 10) / 30) * 100));

  const weekNutrients = useMemo(() => calcNutrients(foodLogs.filter((l) => l.date >= dateOffset(6))), [foodLogs]);
  const healthScore = useMemo(() => calcHealthScore(foodLogs, profile), [foodLogs, profile]);

  const activityLabels: Record<ActivityLevel, string> = {
    sedentary: "Sedentary", light: "Lightly Active", moderate: "Moderately Active",
    active: "Very Active", very_active: "Athlete",
  };

  const save = async () => {
    const bmi = parseFloat((form.weight / ((form.height / 100) ** 2)).toFixed(1))
    const updated = { ...form, bmi, isComplete: true }
    setProfile(updated)
    setEditing(false)
    // Persist to Supabase
    if (supabaseUser) {
      const { saveProfile } = await import('../lib/db')
      const ok = await saveProfile({
        ...updated,
        id: supabaseUser.id,
        onboarding_complete: true,
      } as any)
      console.log('[Āhāra]', ok ? '✅ Profile updated in Supabase' : '❌ Profile update failed')
    }
  };

  const scoreColor = healthScore >= 70 ? "text-green-400" : healthScore >= 50 ? "text-amber-400" : "text-red-400";

  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="font-serif text-2xl text-foreground">My Profile</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Health stats and personal data</p>
        </div>
        <button
          onClick={() => { setForm({ ...profile }); setEditing(!editing); }}
          className={`text-sm px-4 py-2 rounded-xl font-medium transition-colors ${editing ? "bg-muted text-muted-foreground hover:bg-muted/80" : "bg-primary text-primary-foreground hover:bg-primary/90"}`}
        >
          {editing ? "Cancel" : "Edit Profile"}
        </button>
        <button
          onClick={handleSignOut}
          className="text-sm px-4 py-2 rounded-xl font-medium bg-red-50 text-red-600 hover:bg-red-100 transition-colors border border-red-100"
        >
          Sign out
        </button>
      </div>

      {/* Identity banner */}
      <div className="bg-primary rounded-2xl p-5 mb-4 text-primary-foreground">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center text-2xl font-bold shrink-0">
            {profile.name.charAt(0)}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-medium">{profile.name}</h2>
            <p className="text-primary-foreground/70 text-sm mt-0.5 capitalize">
              {profile.age} yrs · {profile.gender} · {activityLabels[profile.activityLevel]}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className={`font-mono text-3xl font-medium ${scoreColor}`}>{healthScore}</div>
            <div className="text-primary-foreground/60 text-xs">Health Score</div>
          </div>
        </div>
      </div>

      {editing ? (
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm mb-4">
          <h3 className="font-medium text-foreground mb-4">Edit Your Details</h3>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Name</label>
                <input className="w-full border border-border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Age</label>
                <input type="number" className="w-full border border-border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors" value={form.age} onChange={(e) => setForm({ ...form, age: parseInt(e.target.value) || form.age })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Height (cm)</label>
                <input type="number" className="w-full border border-border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors" value={form.height} onChange={(e) => setForm({ ...form, height: parseFloat(e.target.value) || form.height })} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Weight (kg)</label>
                <input type="number" className="w-full border border-border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors" value={form.weight} onChange={(e) => setForm({ ...form, weight: parseFloat(e.target.value) || form.weight })} />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1">Daily Calorie Goal (kcal)</label>
              <input type="number" className="w-full border border-border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors" value={form.dailyCalorieGoal} onChange={(e) => setForm({ ...form, dailyCalorieGoal: parseInt(e.target.value) || form.dailyCalorieGoal })} />
            </div>
            <button onClick={save} className="w-full bg-primary text-primary-foreground py-3 rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors">
              Save Changes
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Stats grid */}
          <div className="grid grid-cols-3 gap-3 mb-4">
            {[
              { label: "Height", val: `${profile.height} cm`, emoji: "📏" },
              { label: "Weight", val: `${profile.weight} kg`, emoji: "⚖️" },
              { label: "Daily Goal", val: `${profile.dailyCalorieGoal} kcal`, emoji: "🎯" },
            ].map((s) => (
              <div key={s.label} className="bg-card rounded-xl border border-border p-3 shadow-sm text-center">
                <div className="text-2xl mb-1">{s.emoji}</div>
                <div className="font-mono text-sm font-medium text-foreground">{s.val}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>

          {/* BMI */}
          <div className="bg-card rounded-2xl border border-border p-4 shadow-sm mb-4">
            <h3 className="font-medium text-foreground mb-3">BMI Indicator</h3>
            <div className="flex items-baseline gap-3 mb-4">
              <span className={`font-mono text-4xl font-medium ${bmiColor}`}>{profile.bmi}</span>
              <span className={`text-base font-medium ${bmiColor}`}>{bmiLabel}</span>
            </div>
            <div className="relative h-5 rounded-full overflow-hidden flex shadow-inner">
              <div className="w-[18.5%] bg-blue-300" title="Underweight" />
              <div className="w-[25%] bg-green-400" title="Normal" />
              <div className="w-[16.7%] bg-amber-400" title="Overweight" />
              <div className="flex-1 bg-red-400" title="Obese" />
            </div>
            <div
              className="absolute w-0.5 bg-foreground rounded-full"
              style={{ left: `calc(${bmiPos}% - 1px)`, height: "20px", marginTop: "-20px", position: "relative" }}
            >
              <div className="w-3 h-3 bg-foreground rounded-full -translate-x-1 -translate-y-1" />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground mt-1">
              <span>&lt;18.5</span><span>18.5</span><span>25</span><span>30+</span>
            </div>
          </div>

          {/* Weekly nutrition summary */}
          <div className="bg-card rounded-2xl border border-border p-4 shadow-sm mb-4">
            <h3 className="font-medium text-foreground mb-3">7-Day Nutrition Summary</h3>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Avg Daily Calories", val: `${Math.round(weekNutrients.calories / 7)} kcal`, ok: Math.abs(weekNutrients.calories / 7 - profile.dailyCalorieGoal) < 300 },
                { label: "Avg Daily Protein", val: `${Math.round(weekNutrients.protein / 7)}g`, ok: weekNutrients.protein / 7 > profile.weight * 1.2 },
                { label: "Avg Daily Fiber", val: `${(weekNutrients.fiber / 7).toFixed(1)}g`, ok: weekNutrients.fiber / 7 > 20 },
                { label: "Avg Daily Sodium", val: `${Math.round(weekNutrients.sodium / 7)}mg`, ok: weekNutrients.sodium / 7 < 2300 },
              ].map((s) => (
                <div key={s.label} className="bg-muted/50 rounded-xl p-3">
                  <div className="font-mono text-sm font-medium text-foreground">{s.val}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
                  <div className={`text-xs font-medium mt-1.5 ${s.ok ? "text-green-600" : "text-amber-600"}`}>
                    {s.ok ? "✓ On track" : "⚠ Needs attention"}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Health conditions */}
          {profile.healthConditions.length > 0 && (
            <div className="bg-card rounded-2xl border border-border p-4 shadow-sm">
              <h3 className="font-medium text-foreground mb-3 flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" /> Health History
              </h3>
              <div className="flex flex-wrap gap-2">
                {profile.healthConditions.map((c) => (
                  <span key={c} className="text-sm bg-amber-50 text-amber-800 px-3 py-1.5 rounded-full border border-amber-200">{c}</span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ===== NAVIGATION =====

function Sidebar({ currentView, setView }: { currentView: string; setView: (v: string) => void }) {
  const nav = [
    { id: "dashboard", label: "Dashboard", icon: Home },
    { id: "log", label: "Log Food", icon: Utensils },
    { id: "risks", label: "Health Risks", icon: Heart },
    { id: "suggestions", label: "Suggestions", icon: Lightbulb },
    { id: "profile", label: "My Profile", icon: User },
  ];
  return (
    <aside className="hidden lg:flex flex-col w-60 min-h-screen bg-card border-r border-border py-6 px-4 fixed left-0 top-0 z-20">
      <div className="flex items-center gap-2.5 px-2 mb-8">
        <div className="w-8 h-8 bg-primary rounded-xl flex items-center justify-center text-base">🌿</div>
        <span className="font-serif text-xl text-foreground">NutriTrack</span>
      </div>
      <nav className="space-y-0.5 flex-1">
        {nav.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setView(id)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
              currentView === id
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </button>
        ))}
      </nav>
      <div className="px-2 pt-4 border-t border-border">
        <p className="text-xs text-muted-foreground leading-relaxed">
          NutriTrack tracks ingredients, not just calories — giving you real insight into long-term health risks.
        </p>
      </div>
    </aside>
  );
}

function BottomNav({ currentView, setView }: { currentView: string; setView: (v: string) => void }) {
  const nav = [
    { id: "dashboard", label: "Home", icon: Home },
    { id: "log", label: "Log", icon: Utensils },
    { id: "risks", label: "Risks", icon: Heart },
    { id: "suggestions", label: "Tips", icon: Lightbulb },
    { id: "profile", label: "Profile", icon: User },
  ];
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border flex lg:hidden z-20">
      {nav.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => setView(id)}
          className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs font-medium transition-colors ${
            currentView === id ? "text-primary" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Icon className={`w-5 h-5 ${currentView === id ? "text-primary" : ""}`} />
          {label}
        </button>
      ))}
    </nav>
  );
}

// ===== APP =====

export default function App() {
  // ── Hooks — ALL before any return ───────────────────────
  const [currentView,     setCurrentView]     = useState("dashboard")
  const [localLogs,       setLocalLogs]       = useState<FoodLogEntry[]>(MOCK_LOGS)
  const [localActivities, setLocalActivities] = useState<PhysicalActivity[]>(MOCK_ACTIVITIES)
  const [localProfile,    setLocalProfile]    = useState<UserProfile>(MOCK_PROFILE)

  const { user, loading: authLoading } = useAuth()
  const { profile, foodLogs, activities, loading, updateProfile } = useAppData(user)

  // Expose supabase user to window so LogFoodView/ProfileView can access it
  // (avoids prop drilling through AppState)
  useEffect(() => {
    (window as any).__aharaUser = user
  }, [user])

  // Sync real profile from Supabase
  useEffect(() => {
    if (!profile) return
    const isComplete = (profile as any).onboarding_complete || (profile as any).isComplete
    if (!isComplete) return
    setLocalProfile({
      name:               profile.name || 'User',
      age:                profile.age  || 25,
      gender:             (profile.gender as any) || 'male',
      height:             (profile as any).height_cm || 170,
      weight:             (profile as any).weight_kg || 70,
      bmi:                profile.bmi  || 22,
      healthConditions:   (profile as any).health_conditions   || [],
      activityLevel:      (profile as any).activity_level      || 'light',
      dietaryPreferences: (profile as any).dietary_preferences || [],
      dailyCalorieGoal:   (profile as any).daily_calorie_goal  || 2000,
      isComplete:         true,
    })
    console.log('[Āhāra] ✅ Profile synced')
  }, [profile])

  // Sync real food logs
  useEffect(() => {
    if (foodLogs.length === 0) return
    setLocalLogs(foodLogs.map((log: any) => ({
      id:        log.id,
      foodId:    log.food_item_id || log.food_id || log.foodId || '',
      date:      log.logged_date  || log.date   || '',
      mealType:  (log.meal_type   || log.mealType || 'snack') as MealType,
      servings:  log.servings || 1,
      food_name: log.food_name || '',
      calories:  log.calories  || 0,
    })))
  }, [foodLogs])

  // Sync real activities
  useEffect(() => {
    if (activities.length === 0) return
    setLocalActivities(activities.map((act: any) => ({
      id:             act.id,
      type:           act.activity_type   || act.type  || 'Exercise',
      emoji:          act.emoji           || '🏃',
      duration:       act.duration_min    || act.duration || 30,
      caloriesBurned: act.calories_burned || act.caloriesBurned || 0,
      date:           act.logged_date     || act.date   || '',
    })))
  }, [activities])

  // ── Early returns ────────────────────────────────────────

  if (authLoading || loading) {
    return (
      <div style={{
        minHeight: '100vh', background: '#2D4A3E',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        color: '#fff', gap: '12px'
      }}>
        <div style={{ fontSize: '40px' }}>🌿</div>
        <div style={{ fontSize: '15px', opacity: 0.6 }}>Loading Āhāra...</div>
      </div>
    )
  }

  if (!user) return <AuthScreen />

  const isComplete = profile
    ? ((profile as any).onboarding_complete || (profile as any).isComplete)
    : false

  if (!isComplete) {
    return (
      <OnboardingFlow
        onComplete={async (p: UserProfile) => {
          await updateProfile({
            name:                p.name,
            age:                 p.age,
            gender:              p.gender,
            height_cm:           p.height,
            weight_kg:           p.weight,
            bmi:                 p.bmi,
            health_conditions:   p.healthConditions,
            activity_level:      p.activityLevel,
            dietary_preferences: p.dietaryPreferences,
            daily_calorie_goal:  p.dailyCalorieGoal,
            onboarding_complete: true,
          })
          setLocalProfile({ ...p, isComplete: true })
          console.log('[Āhāra] ✅ Onboarding saved')
        }}
      />
    )
  }

  const appState: AppState = {
    profile:      localProfile,
    foodLogs:     localLogs,
    activities:   localActivities,
    setFoodLogs:  setLocalLogs,
    setActivities: setLocalActivities,
    setProfile: (updater) => {
      const next = typeof updater === 'function' ? updater(localProfile) : updater
      setLocalProfile(next)
      updateProfile({
        name:                next.name,
        age:                 next.age,
        gender:              next.gender,
        height_cm:           next.height,
        weight_kg:           next.weight,
        bmi:                 next.bmi,
        health_conditions:   next.healthConditions,
        activity_level:      next.activityLevel,
        dietary_preferences: next.dietaryPreferences,
        daily_calorie_goal:  next.dailyCalorieGoal,
        onboarding_complete: true,
      })
    },
    setView: setCurrentView,
  }

  return (
    <div className="min-h-screen bg-background">
      <Sidebar currentView={currentView} setView={setCurrentView} />
      <div className="lg:pl-60">
        <div className="min-h-screen overflow-y-auto pb-20 lg:pb-8">
          {currentView === "dashboard"   && <DashboardView   state={appState} />}
          {currentView === "log"         && <LogFoodView     state={appState} />}
          {currentView === "risks"       && <HealthRisksView state={appState} />}
          {currentView === "suggestions" && <SuggestionsView state={appState} />}
          {currentView === "profile"     && <ProfileView     state={appState} />}
        </div>
      </div>
      <BottomNav currentView={currentView} setView={setCurrentView} />
    </div>
  )
}