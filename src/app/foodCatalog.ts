export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export type RiskLevel = "low" | "medium" | "high";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";

export interface FoodItem {
  id: string;
  slug?: string;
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

export interface FoodLogEntry {
  id: string;
  foodId: string;
  date: string;
  mealType: MealType;
  servings: number;
  food_name?: string;
  calories?: number;
}

export interface PhysicalActivity {
  id: string;
  type: string;
  emoji: string;
  duration: number;
  caloriesBurned: number;
  date: string;
}

export interface UserProfile {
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

export interface HealthRisk {
  id: string;
  name: string;
  icon: string;
  level: RiskLevel;
  score: number;
  description: string;
  culpritFoods: string[];
  recommendation: string;
}

// ===== ACTIVITY CATALOG (MET-based for real calorie burn estimates) =====

export interface ActivityPreset {
  id: string;
  category: string;
  name: string;
  emoji: string;
  met: number; // kcal = MET * weight_kg * (duration_min / 60)
  hint: string;
}

export const ACTIVITY_CATEGORIES = [
  "Walking",
  "Running & Cardio",
  "Cycling",
  "Gym & Strength",
  "Yoga & Mobility",
  "Sports & Dance",
  "Daily & Custom",
] as const;

export const ACTIVITY_PRESETS: ActivityPreset[] = [
  // Walking variants (stroll vs normal vs brisk vs slope/hills vs stairs)
  { id: "walk-stroll", category: "Walking", name: "Casual / Stroll Walk", emoji: "🚶", met: 2.5, hint: "Slow pace, window shopping, light stroll" },
  { id: "walk-normal", category: "Walking", name: "Normal Walk", emoji: "🚶", met: 3.5, hint: "Steady everyday walking pace (~4.5 km/h)" },
  { id: "walk-brisk", category: "Walking", name: "Brisk Walk", emoji: "🚶‍♂️", met: 4.3, hint: "Purposeful fast walk (~5.5–6 km/h)" },
  { id: "walk-uphill", category: "Walking", name: "Uphill / Slope / Hill Walk", emoji: "⛰️", met: 6.0, hint: "Incline treadmill, slopes, hilly terrain" },
  { id: "walk-stairs", category: "Walking", name: "Stair Climbing", emoji: "🪜", met: 8.0, hint: "Climbing stairs or stair-stepper" },

  // Running & Cardio
  { id: "run-jog", category: "Running & Cardio", name: "Light Jog", emoji: "🏃", met: 7.0, hint: "Easy conversational pace" },
  { id: "run-mod", category: "Running & Cardio", name: "Running (Moderate)", emoji: "🏃‍♂️", met: 9.8, hint: "Steady 8–10 km/h run" },
  { id: "run-hill", category: "Running & Cardio", name: "Trail / Uphill Run", emoji: "🏔️", met: 11.0, hint: "Hilly or outdoor trail run" },
  { id: "cardio-hiit", category: "Running & Cardio", name: "HIIT / Jump Rope", emoji: "⚡", met: 11.5, hint: "High-intensity intervals or skipping" },

  // Cycling
  { id: "cycle-easy", category: "Cycling", name: "Leisure Cycling", emoji: "🚲", met: 4.0, hint: "Casual flat ride (<16 km/h)" },
  { id: "cycle-mod", category: "Cycling", name: "Moderate Cycling", emoji: "🚴", met: 6.8, hint: "Steady fitness ride or spin bike" },
  { id: "cycle-hill", category: "Cycling", name: "Vigorous / Uphill Cycling", emoji: "🚵", met: 10.0, hint: "Fast pace or steep climbs" },

  // Gym & Strength
  { id: "gym-weights", category: "Gym & Strength", name: "Weight Training", emoji: "🏋️", met: 3.8, hint: "Machines, dumbbells, resistance sets" },
  { id: "gym-bodyweight", category: "Gym & Strength", name: "Bodyweight / Calisthenics", emoji: "🤸", met: 4.5, hint: "Push-ups, squats, core circuits" },
  { id: "gym-vigorous", category: "Gym & Strength", name: "Heavy Strength / CrossFit", emoji: "💪", met: 6.0, hint: "Compound lifts with short rest" },

  // Yoga & Mobility
  { id: "yoga-stretch", category: "Yoga & Mobility", name: "Stretching / Mobility", emoji: "🧘", met: 2.3, hint: "Gentle recovery & flexibility" },
  { id: "yoga-hatha", category: "Yoga & Mobility", name: "Yoga / Pranayama", emoji: "🧘‍♀️", met: 2.8, hint: "Hatha yoga & mindful breathing" },
  { id: "yoga-power", category: "Yoga & Mobility", name: "Power Yoga / Surya Namaskar", emoji: "🔥", met: 4.2, hint: "Continuous dynamic flow" },

  // Sports & Dance
  { id: "sport-badminton", category: "Sports & Dance", name: "Badminton / Tennis", emoji: "🏸", met: 5.5, hint: "Court rally & footwork" },
  { id: "sport-swim", category: "Sports & Dance", name: "Swimming", emoji: "🏊", met: 7.0, hint: "Freestyle / breaststroke laps" },
  { id: "sport-team", category: "Sports & Dance", name: "Cricket / Football / Basketball", emoji: "⚽", met: 7.2, hint: "Active field or court play" },
  { id: "sport-dance", category: "Sports & Dance", name: "Dance / Zumba", emoji: "💃", met: 5.5, hint: "Cardio dance workout" },

  // Daily & Miscellaneous
  { id: "misc-chores", category: "Daily & Custom", name: "Household Chores / Cleaning", emoji: "🧹", met: 3.0, hint: "Sweeping, mopping, active housework" },
  { id: "misc-garden", category: "Daily & Custom", name: "Gardening / Yard Work", emoji: "🌱", met: 3.8, hint: "Digging, planting, watering" },
  { id: "misc-errands", category: "Daily & Custom", name: "Carrying Groceries / Errands", emoji: "🛍️", met: 4.2, hint: "Walking with bags or stairs" },
  { id: "misc-custom", category: "Daily & Custom", name: "Custom Activity", emoji: "✨", met: 4.0, hint: "Enter any activity, duration & calories" },
];

export function estimateCaloriesBurned(met: number, weightKg: number, durationMin: number): number {
  const safeWeight = weightKg > 25 ? weightKg : 70;
  const safeMins = Math.max(1, durationMin);
  return Math.max(5, Math.round(met * safeWeight * (safeMins / 60)));
}

// ===== CURATED LOCAL FOODS (Fallback & Quick-Pick Staples) =====

export const FOODS: FoodItem[] = [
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
  {
    id: "dal-tadka", name: "Moong / Toor Dal Bowl", category: "Indian Staples", emoji: "🍛",
    serving: "1 bowl (200g)", calories: 198, protein: 11, carbs: 28, fat: 4.5, saturatedFat: 0.8,
    fiber: 6.5, sodium: 290, sugar: 1.5, healthScore: 9,
    ingredients: ["lentils", "turmeric", "cumin", "curry leaves", "salt"],
  },
  {
    id: "sprouts-bowl", name: "Steamed Sprouts Salad", category: "Indian Staples", emoji: "🌱",
    serving: "1 bowl (150g)", calories: 135, protein: 9.5, carbs: 21, fat: 1.2, saturatedFat: 0.2,
    fiber: 6.2, sodium: 120, sugar: 2, healthScore: 10,
    ingredients: ["moong sprouts", "tomato", "cucumber", "lemon"],
  },
];

export const RISKY_INGREDIENTS = new Set([
  "vegetable oil", "high fructose corn syrup", "corn syrup", "salt",
  "processed meat", "refined flour", "sugar", "artificial flavor",
  "butter", "cream", "phosphoric acid", "caramel color",
  "white bun", "white bread", "white rice", "refined pasta",
  "added sugars", "maple syrup", "artificial vitamins",
]);

// ===== DATE & RUNTIME FOOD CACHE =====

export const dateOffset = (n: number): string => {
  const date = new Date();
  date.setDate(date.getDate() - n);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().split("T")[0];
};

const DB_FOOD_CACHE: Record<string, FoodItem> = {};

export function registerDbFood(food: FoodItem) {
  DB_FOOD_CACHE[food.id] = food;
  if (food.slug) DB_FOOD_CACHE[food.slug] = food;
}

export function mapDbFoodToUi(r: any): FoodItem {
  return {
    id:           String(r.slug || r.id),
    slug:         String(r.slug || r.id),
    name:         r.name || "Unknown Food",
    category:     r.category || "USDA Food",
    emoji:        r.emoji || "🍽️",
    serving:      r.serving_desc || r.serving || "100g",
    calories:     Number(r.calories) || 0,
    protein:      Number(r.protein_g ?? r.protein) || 0,
    carbs:        Number(r.carbs_g ?? r.carbs) || 0,
    fat:          Number(r.fat_g ?? r.fat) || 0,
    saturatedFat: Number(r.saturated_fat_g ?? r.saturatedFat) || 0,
    fiber:        Number(r.fiber_g ?? r.fiber) || 0,
    sodium:       Number(r.sodium_mg ?? r.sodium) || 0,
    sugar:        Number(r.sugar_g ?? r.sugar) || 0,
    ingredients:  Array.isArray(r.ingredients) ? r.ingredients : [],
    healthScore:  Number(r.health_score ?? r.healthScore) || 6,
  };
}

export function getFoodById(id: string): FoodItem | undefined {
  const local = FOODS.find((f) => f.id === id);
  if (local) return local;
  return DB_FOOD_CACHE[id];
}

export function foodFromLog(log: FoodLogEntry): FoodItem | undefined {
  const found = getFoodById(log.foodId);
  if (found) return found;
  if (log.food_name) {
    return {
      id: log.foodId,
      slug: log.foodId,
      name: log.food_name,
      category: "Logged Food",
      emoji: "🍽️",
      serving: "1 serving",
      calories: log.calories || 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      saturatedFat: 0,
      fiber: 0,
      sodium: 0,
      sugar: 0,
      ingredients: [],
      healthScore: 6,
    };
  }
  return undefined;
}

export const getLogsForDate = (logs: FoodLogEntry[], date: string) =>
  logs.filter((l) => l.date === date);

export const getActivitiesForDate = (activities: PhysicalActivity[], date: string) =>
  activities.filter((a) => a.date === date);

export const calcBurnedCalories = (activities: PhysicalActivity[], date?: string): number => {
  const filtered = date ? getActivitiesForDate(activities, date) : activities;
  return filtered.reduce((sum, a) => sum + (Number(a.caloriesBurned) || 0), 0);
};

export const calcActiveMinutes = (activities: PhysicalActivity[], date?: string): number => {
  const filtered = date ? getActivitiesForDate(activities, date) : activities;
  return filtered.reduce((sum, a) => sum + (Number(a.duration) || 0), 0);
};

export const calcNutrients = (logs: FoodLogEntry[], date?: string) => {
  const filtered = date ? getLogsForDate(logs, date) : logs;
  return filtered.reduce(
    (acc, log) => {
      const food = getFoodById(log.foodId) || foodFromLog(log);
      if (!food) return acc;
      const s = log.servings || 1;
      const cal = food.calories > 0 ? food.calories : (log.calories || 0);
      return {
        calories: acc.calories + cal * s,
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

// ===== HEALTH SCORE & RISK ENGINE (with Activity Offset) =====

export const calcHealthScore = (
  logs: FoodLogEntry[],
  profile: UserProfile,
  activities: PhysicalActivity[] = []
): number => {
  const cutoff = dateOffset(6);
  const recentLogs = logs.filter((l) => l.date >= cutoff);
  const recentActs = activities.filter((a) => a.date >= cutoff);

  const weeklyActiveMins = calcActiveMinutes(recentActs);
  // Up to +12 bonus points for hitting 150+ active minutes per week
  const activityBonus = Math.min(12, Math.round((weeklyActiveMins / 150) * 12));

  if (recentLogs.length === 0) {
    return Math.min(100, 75 + Math.min(10, activityBonus));
  }

  // Count distinct active logging days in last 7 days so 1 day of logs isn't divided by 7
  const activeDays = Math.max(1, new Set(recentLogs.map((l) => l.date)).size);

  const totalServings = recentLogs.reduce((s, l) => s + l.servings, 0);
  const avgFoodScore =
    recentLogs.reduce((acc, log) => {
      const food = getFoodById(log.foodId) || foodFromLog(log);
      return acc + (food ? food.healthScore * log.servings : 6);
    }, 0) / Math.max(1, totalServings);

  const weekNutrients = calcNutrients(recentLogs);
  const weekBurned = calcBurnedCalories(recentActs);
  const avgDailyNetCalories = Math.max(0, (weekNutrients.calories - weekBurned) / activeDays);
  const goal = Math.max(1200, profile.dailyCalorieGoal || 2000);
  const calorieScore = Math.max(
    0,
    100 - (Math.abs(avgDailyNetCalories - goal) / goal) * 100
  );

  const baseScore = Math.round(avgFoodScore * 6.8 + calorieScore * 0.25 + activityBonus);
  return Math.max(15, Math.min(100, baseScore));
};

export const analyzeRisks = (
  logs: FoodLogEntry[],
  profile: UserProfile,
  activities: PhysicalActivity[] = []
): HealthRisk[] => {
  const cutoff = dateOffset(6);
  const recentLogs = logs.filter((l) => l.date >= cutoff);
  const recentActs = activities.filter((a) => a.date >= cutoff);
  const weeklyActiveMins = calcActiveMinutes(recentActs);
  const weeklyBurned = calcBurnedCalories(recentActs);

  // Exercise offset: up to 15 pts reduction on metabolic/cardio risk scores
  const exerciseOffset = Math.min(15, Math.round((weeklyActiveMins / 150) * 15));

  if (recentLogs.length === 0) {
    return [
      {
        id: "cholesterol",
        name: "Heart & Lipid Balance",
        icon: "🫀",
        level: "low",
        score: 12,
        description: "No meals logged yet this week. As you log meals, we'll track saturated fat and cooking oils against your profile.",
        culpritFoods: [],
        recommendation: "Log today's meals to see personalised lipid and oil insights.",
      },
      {
        id: "hypertension",
        name: "Sodium & Blood Pressure",
        icon: "🩺",
        level: "low",
        score: 10,
        description: "Weekly sodium tracking starts automatically once you add your first meal.",
        culpritFoods: [],
        recommendation: "Prefer home-cooked meals with moderate salt, lemon, and herbs.",
      },
      {
        id: "diabetes",
        name: "Glycemic & Sugar Load",
        icon: "🩸",
        level: "low",
        score: 10,
        description: "Track beverages, snacks, and grains to monitor added sugar exposure.",
        culpritFoods: [],
        recommendation: "Pair carbs with protein or fiber (like sprouts, dal, or nuts) for steady energy.",
      },
    ];
  }

  const activeDays = Math.max(1, new Set(recentLogs.map((l) => l.date)).size);
  const weekNutrients = calcNutrients(recentLogs);

  const foodFreq: Record<string, number> = {};
  recentLogs.forEach((l) => {
    foodFreq[l.foodId] = (foodFreq[l.foodId] || 0) + l.servings;
  });

  const culpritsFor = (minSatFat?: number, minSodium?: number, minSugar?: number) =>
    Object.entries(foodFreq)
      .filter(([id, count]) => {
        if (count < 1) return false;
        const food = getFoodById(id);
        if (!food) return false;
        if (minSatFat !== undefined && food.saturatedFat < minSatFat) return false;
        if (minSodium !== undefined && food.sodium < minSodium) return false;
        if (minSugar !== undefined && food.sugar < minSugar) return false;
        return true;
      })
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => getFoodById(id)!.name)
      .slice(0, 3);

  const dailySatFat = weekNutrients.saturatedFat / activeDays;
  const dailySodium = weekNutrients.sodium / activeDays;
  const dailySugar  = weekNutrients.sugar / activeDays;

  const satFatScore = Math.max(5, Math.min(100, Math.round((dailySatFat / 20) * 100) - exerciseOffset));
  const sodiumScore = Math.max(5, Math.min(100, Math.round((dailySodium / 2300) * 100) - Math.round(exerciseOffset * 0.5)));
  const sugarScore  = Math.max(5, Math.min(100, Math.round((dailySugar / 36) * 100) - exerciseOffset));

  const avgDailyFoodCal = weekNutrients.calories / activeDays;
  const avgDailyBurned  = weeklyBurned / activeDays;
  const avgDailyNetCal  = Math.max(0, avgDailyFoodCal - avgDailyBurned);
  const goal = Math.max(1200, profile.dailyCalorieGoal || 2000);
  const calorieScore = Math.min(
    100,
    Math.max(10, Math.round(45 + ((avgDailyNetCal - goal) / goal) * 100))
  );

  const avgFiber = weekNutrients.fiber / activeDays;
  const fiberScore = Math.min(100, Math.max(5, Math.round(((28 - avgFiber) / 28) * 100)));

  const lvl = (score: number): RiskLevel => (score >= 70 ? "high" : score >= 40 ? "medium" : "low");
  const familyHeart = profile.healthConditions.some((c) => c.toLowerCase().includes("heart") || c.toLowerCase().includes("cholesterol"));
  const hasDiabetes = profile.healthConditions.some((c) => c.toLowerCase().includes("diabet"));
  const hasHypertension = profile.healthConditions.some((c) => c.toLowerCase().includes("hypertension"));

  const offsetNote =
    weeklyActiveMins > 0
      ? ` (${weeklyActiveMins} min of activity offset your score by ${exerciseOffset} pts!)`
      : "";

  return [
    {
      id: "cholesterol",
      name: "Heart & Lipid Balance",
      icon: "🫀",
      level: familyHeart && satFatScore > 42 ? "high" : lvl(satFatScore),
      score: satFatScore,
      description: `Avg saturated fat: ${dailySatFat.toFixed(1)}g/day (target <20g).${familyHeart ? " Prioritised for your heart/cholesterol history." : ""}${offsetNote}`,
      culpritFoods: culpritsFor(3),
      recommendation: "Swap deep-fried snacks for roasted chana or almonds, and moderate butter or refined seed oils.",
    },
    {
      id: "hypertension",
      name: "Sodium & Blood Pressure",
      icon: "🩺",
      level: hasHypertension && sodiumScore > 42 ? "high" : lvl(sodiumScore),
      score: sodiumScore,
      description: `Avg sodium: ${Math.round(dailySodium)}mg/day (target <2,300mg).${hasHypertension ? " Extra important given your blood pressure profile." : ""}`,
      culpritFoods: culpritsFor(undefined, 300),
      recommendation: "Balance salty meals with potassium-rich foods (banana, coconut water, spinach) and fresh spices.",
    },
    {
      id: "diabetes",
      name: "Glycemic & Sugar Load",
      icon: "🩸",
      level: hasDiabetes && sugarScore > 40 ? "high" : lvl(sugarScore),
      score: sugarScore,
      description: `Avg sugar: ${dailySugar.toFixed(1)}g/day (target <36g). ${profile.bmi > 25 ? `With BMI ${profile.bmi}, steady blood sugar helps energy & weight.` : ""}${offsetNote}`,
      culpritFoods: culpritsFor(undefined, undefined, 14),
      recommendation: "Pair carbs with protein/fiber (dal, sprouts, Greek yogurt) and skip sweetened drinks.",
    },
    {
      id: "weight",
      name: "Net Calorie Balance",
      icon: "⚖️",
      level: lvl(calorieScore),
      score: calorieScore,
      description: `Avg net intake: ${Math.round(avgDailyNetCal)} kcal/day (${Math.round(avgDailyFoodCal)} food − ${Math.round(avgDailyBurned)} burned) vs ${goal} kcal goal.`,
      culpritFoods: [],
      recommendation: "Even a 30–45 min brisk or uphill walk creates healthy calorie buffer while improving insulin sensitivity.",
    },
    {
      id: "fiber",
      name: "Daily Fiber Intake",
      icon: "🌱",
      level: lvl(fiberScore),
      score: fiberScore,
      description: `Avg fiber: ${avgFiber.toFixed(1)}g/day (target: 25–30g). Adequate fiber supports gut health and cholesterol clearance.`,
      culpritFoods: [],
      recommendation: "Add dal, sprouts, oats, broccoli, or whole fruits to hit 25g+ effortlessly.",
    },
  ];
};
