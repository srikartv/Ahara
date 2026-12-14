import { useState, useMemo, useEffect, useRef } from "react";
import { Toaster, toast } from "sonner";
import { useAuth } from "../hooks/useAuth";
import { useAppData, clearProfileCache } from "../hooks/useAppData";
import AuthScreen from "../AuthScreen";
import ActivityLoggerCard from "./ActivityLoggerCard";
import {
  FOODS,
  RISKY_INGREDIENTS,
  dateOffset,
  registerDbFood,
  mapDbFoodToUi,
  getFoodById,
  foodFromLog,
  getLogsForDate,
  calcNutrients,
  calcBurnedCalories,
  calcHealthScore,
  analyzeRisks,
  type MealType,
  type ActivityLevel,
  type FoodItem,
  type FoodLogEntry,
  type PhysicalActivity,
  type UserProfile,
} from "./foodCatalog";
import {
  addFoodLog,
  deleteFoodLog,
  searchFoods,
  saveProfile,
  deleteUserAccount,
} from "../lib/db";
import { supabase } from "../lib/supabase";
import { logger } from "../lib/logger";
import {
  Activity,
  AlertTriangle,
  CheckCircle,
  Heart,
  Home,
  Info,
  Lightbulb,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  User,
  Utensils,
  X,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

interface AppState {
  userId?: string;
  userEmail?: string;
  profile: UserProfile;
  foodLogs: FoodLogEntry[];
  activities: PhysicalActivity[];
  setFoodLogs: React.Dispatch<React.SetStateAction<FoodLogEntry[]>>;
  setActivities: React.Dispatch<React.SetStateAction<PhysicalActivity[]>>;
  setProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  setView: (view: string) => void;
  openActivitySection: () => void;
  autoExpandActivity: boolean;
  clearAutoExpandActivity: () => void;
  requestSignOut: () => void;
}

const EMPTY_PROFILE: UserProfile = {
  name: "",
  age: 28,
  gender: "male",
  height: 170,
  weight: 70,
  bmi: 24.2,
  healthConditions: [],
  activityLevel: "light",
  dietaryPreferences: [],
  dailyCalorieGoal: 2000,
  isComplete: false,
};

// ===== CONFIRMATION MODAL =====

function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  danger = false,
  requireWord,
  loading = false,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  requireWord?: string;
  loading?: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (!open) setTyped("");
  }, [open]);

  if (!open) return null;

  const canConfirm = !requireWord || typed.trim().toUpperCase() === requireWord.toUpperCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-card border border-border rounded-2xl shadow-xl w-full max-w-md p-5 sm:p-6 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between gap-3 mb-2">
          <h3 className="font-serif text-xl text-foreground">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="text-muted-foreground hover:text-foreground p-1 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed mb-4">{description}</p>

        {requireWord && (
          <div className="mb-4">
            <label className="text-xs font-medium text-foreground block mb-1.5">
              Type <span className="font-mono font-bold text-red-600">{requireWord}</span> to confirm
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requireWord}
              disabled={loading}
              className="w-full bg-background border border-border rounded-xl px-3.5 py-2.5 text-sm font-mono outline-none focus:border-red-500"
            />
          </div>
        )}

        {error && (
          <div className="mb-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
            {error}
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading || !canConfirm}
            className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 ${
              danger
                ? "bg-red-600 text-white hover:bg-red-700"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            }`}
          >
            {loading ? "Please wait..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ===== ONBOARDING =====

function OnboardingFlow({
  onComplete,
  onSignOut,
}: {
  onComplete: (p: UserProfile) => Promise<void>;
  onSignOut: () => void;
}) {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    age: "",
    gender: "male" as "male" | "female" | "other",
    height: "",
    weight: "",
    healthConditions: [] as string[],
    dietaryPreferences: [] as string[],
    activityLevel: "light" as ActivityLevel,
  });

  const CONDITIONS = [
    "Diabetes",
    "Hypertension",
    "High Cholesterol",
    "Heart Disease",
    "Family history: heart disease",
    "Thyroid disorder",
  ];

  const PREFERENCES = ["Vegetarian", "Eggetarian", "Vegan", "High Protein", "Low Sodium"];

  const toggle = (arr: string[], val: string) =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const handleNext = () => {
    if (step === 0 && !form.name.trim()) {
      toast.error("Please enter your name to continue.");
      return;
    }
    if (step === 1 && (!form.height || !form.weight)) {
      toast.error("Please enter your height and weight to calculate your BMI & calorie target.");
      return;
    }
    setStep((s) => s + 1);
  };

  const submit = async () => {
    setSaving(true);
    const h = parseFloat(form.height) || 170;
    const w = parseFloat(form.weight) || 70;
    const a = parseInt(form.age) || 28;
    const bmi = parseFloat((w / (h / 100) ** 2).toFixed(1));
    const bmr =
      form.gender === "male"
        ? 88.36 + 13.4 * w + 4.8 * h - 5.7 * a
        : 447.6 + 9.2 * w + 3.1 * h - 4.3 * a;
    const multipliers: Record<ActivityLevel, number> = {
      sedentary: 1.2,
      light: 1.375,
      moderate: 1.55,
      active: 1.725,
      very_active: 1.9,
    };
    await onComplete({
      name: form.name.trim() || "User",
      age: a,
      gender: form.gender,
      height: h,
      weight: w,
      bmi,
      healthConditions: form.healthConditions,
      activityLevel: form.activityLevel,
      dietaryPreferences: form.dietaryPreferences,
      dailyCalorieGoal: Math.round(bmr * multipliers[form.activityLevel]),
      isComplete: true,
    });
    setSaving(false);
  };

  const titles = ["About you", "Your body", "Health & food habits", "Daily activity"];
  const subtitles = [
    "Let's personalise Āhāra for you — no fake prefilled data",
    "Used to calculate your BMI and baseline energy needs",
    "Helps tailor ingredient alerts and smart food suggestions",
    "Sets your daily net-calorie target",
  ];

  const steps = [
    <div key="s0" className="space-y-4">
      <div>
        <label className="text-sm font-medium text-white/80 block mb-1.5">Your name</label>
        <input
          className="w-full bg-white/10 border border-white/25 rounded-xl px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-white/60 transition-colors"
          placeholder="e.g. Srikar"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-sm font-medium text-white/80 block mb-1.5">Age</label>
          <input
            type="number"
            min={10}
            max={110}
            className="w-full bg-white/10 border border-white/25 rounded-xl px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-white/60 transition-colors"
            placeholder="26"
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
            min={100}
            max={250}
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
            min={25}
            max={300}
            className="w-full bg-white/10 border border-white/25 rounded-xl px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-white/60 transition-colors"
            placeholder="72"
            value={form.weight}
            onChange={(e) => setForm({ ...form, weight: e.target.value })}
          />
        </div>
      </div>
      {form.height && form.weight && Number(form.height) > 50 && (
        <div className="bg-white/10 rounded-xl p-4 text-center border border-white/15">
          <div className="text-white/60 text-xs uppercase tracking-wide mb-1">Your BMI</div>
          <div className="font-mono text-4xl text-white font-medium">
            {(parseFloat(form.weight) / (parseFloat(form.height) / 100) ** 2).toFixed(1)}
          </div>
          <div className="text-white/70 text-sm mt-1.5">
            {(() => {
              const bmi = parseFloat(form.weight) / (parseFloat(form.height) / 100) ** 2;
              if (bmi < 18.5) return "Underweight";
              if (bmi < 25) return "✓ Normal weight";
              if (bmi < 30) return "Overweight";
              return "Obese";
            })()}
          </div>
        </div>
      )}
    </div>,

    <div key="s2" className="space-y-4">
      <div>
        <p className="text-white/70 text-xs font-medium uppercase tracking-wide mb-2">
          Health history (you or family)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {CONDITIONS.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() =>
                setForm({ ...form, healthConditions: toggle(form.healthConditions, c) })
              }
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
      </div>
      <div>
        <p className="text-white/70 text-xs font-medium uppercase tracking-wide mb-2">
          Dietary preferences (optional)
        </p>
        <div className="flex flex-wrap gap-2">
          {PREFERENCES.map((pref) => (
            <button
              type="button"
              key={pref}
              onClick={() =>
                setForm({ ...form, dietaryPreferences: toggle(form.dietaryPreferences, pref) })
              }
              className={`px-3 py-1.5 rounded-full text-xs transition-colors border ${
                form.dietaryPreferences.includes(pref)
                  ? "bg-white text-primary font-medium border-white"
                  : "bg-white/10 text-white/80 border-white/20 hover:bg-white/20"
              }`}
            >
              {pref}
            </button>
          ))}
        </div>
      </div>
    </div>,

    <div key="s3" className="space-y-2">
      {[
        { value: "sedentary", label: "Sedentary", desc: "Desk job, minimal planned exercise" },
        { value: "light", label: "Lightly Active", desc: "Light walking or exercise 1–3 days/week" },
        { value: "moderate", label: "Moderately Active", desc: "Workouts or brisk walks 3–5 days/week" },
        { value: "active", label: "Very Active", desc: "Intense training 6–7 days/week" },
      ].map((opt) => (
        <button
          type="button"
          key={opt.value}
          onClick={() => setForm({ ...form, activityLevel: opt.value as ActivityLevel })}
          className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors border ${
            form.activityLevel === opt.value
              ? "bg-white text-primary border-white"
              : "bg-white/10 text-white border-white/20 hover:bg-white/20"
          }`}
        >
          <div className="font-medium text-sm">{opt.label}</div>
          <div
            className={`text-xs mt-0.5 ${
              form.activityLevel === opt.value ? "text-primary/70" : "text-white/55"
            }`}
          >
            {opt.desc}
          </div>
        </button>
      ))}
    </div>,
  ];

  return (
    <div className="min-h-screen bg-primary flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3">
            🌿
          </div>
          <h1 className="font-serif text-3xl text-white">Āhāra</h1>
          <p className="text-white/60 text-sm mt-1">Conscious nutrition & ingredient vigilance</p>
        </div>

        <div className="flex gap-1.5 mb-5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                i <= step ? "bg-white" : "bg-white/20"
              }`}
            />
          ))}
        </div>

        <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-5 sm:p-6 border border-white/20">
          <div className="mb-5">
            <div className="text-xs font-mono text-white/50 uppercase tracking-widest mb-1">
              Step {step + 1} of 4
            </div>
            <h2 className="font-serif text-2xl text-white">{titles[step]}</h2>
            <p className="text-white/60 text-sm mt-0.5">{subtitles[step]}</p>
          </div>

          {steps[step]}

          <div className="flex gap-3 mt-6">
            {step > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setStep(step - 1)}
                className="flex-1 py-3 rounded-xl border border-white/30 text-white/90 text-sm font-medium hover:bg-white/10 transition-colors"
              >
                Back
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={step < 3 ? handleNext : submit}
              className="flex-1 py-3 rounded-xl bg-white text-primary text-sm font-semibold hover:bg-white/90 transition-colors disabled:opacity-60"
            >
              {saving ? "Saving..." : step < 3 ? "Continue" : "Start Tracking →"}
            </button>
          </div>
        </div>

        <div className="text-center mt-4">
          <button
            type="button"
            onClick={onSignOut}
            className="text-white/45 text-xs hover:text-white/80 transition-colors"
          >
            Signed in with the wrong email? Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

// ===== DASHBOARD VIEW =====

function DashboardView({ state }: { state: AppState }) {
  const { profile, foodLogs, activities, setView, openActivitySection } = state;
  const TODAY = dateOffset(0);

  const todayNutrients = useMemo(() => calcNutrients(foodLogs, TODAY), [foodLogs, TODAY]);
  const todayBurned = useMemo(() => calcBurnedCalories(activities, TODAY), [activities, TODAY]);
  const netCalories = Math.max(0, Math.round(todayNutrients.calories - todayBurned));

  const healthScore = useMemo(
    () => calcHealthScore(foodLogs, profile, activities),
    [foodLogs, profile, activities]
  );
  const risks = useMemo(
    () => analyzeRisks(foodLogs, profile, activities),
    [foodLogs, profile, activities]
  );

  const todayLogs = useMemo(
    () =>
      getLogsForDate(foodLogs, TODAY)
        .map((log) => ({ log, food: getFoodById(log.foodId) || foodFromLog(log) }))
        .filter((x) => x.food),
    [foodLogs, TODAY]
  );

  const weeklyData = useMemo(() => {
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return Array.from({ length: 7 }, (_, i) => {
      const date = dateOffset(6 - i);
      const n = calcNutrients(foodLogs, date);
      const burned = calcBurnedCalories(activities, date);
      const net = Math.max(0, Math.round(n.calories - burned));
      return {
        day: dayNames[new Date(date + "T12:00:00").getDay()],
        calories: net,
        foodCalories: Math.round(n.calories),
        burnedCalories: Math.round(burned),
        goal: profile.dailyCalorieGoal,
        isToday: date === TODAY,
      };
    });
  }, [foodLogs, activities, profile.dailyCalorieGoal, TODAY]);

  const macroGoals = {
    protein: Math.max(45, Math.round(profile.weight * 1.4)),
    carbs: Math.round((profile.dailyCalorieGoal * 0.45) / 4),
    fat: Math.round((profile.dailyCalorieGoal * 0.3) / 9),
    fiber: 28,
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const scoreBg =
    healthScore >= 70
      ? "bg-green-50 border-green-100"
      : healthScore >= 50
      ? "bg-amber-50 border-amber-100"
      : "bg-red-50 border-red-100";
  const scoreText =
    healthScore >= 70
      ? "text-green-700"
      : healthScore >= 50
      ? "text-amber-700"
      : "text-red-700";

  const topRisks = risks.filter((r) => r.level !== "low").slice(0, 2);
  const remaining = Math.round(profile.dailyCalorieGoal + todayBurned - todayNutrients.calories);
  const over = remaining < 0;
  const caloriePercent = Math.min(100, Math.max(0, (netCalories / Math.max(1, profile.dailyCalorieGoal)) * 100));

  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div className="min-w-0">
          <p className="text-muted-foreground text-xs sm:text-sm">
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          <h1 className="font-serif text-2xl lg:text-3xl text-foreground mt-0.5 truncate">
            {greeting}, {(profile.name || "Friend").split(" ")[0]} 👋
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setView("risks")}
          className={`${scoreBg} border rounded-2xl px-3.5 py-2.5 text-center min-w-[74px] shrink-0 hover:opacity-90 transition-opacity`}
        >
          <div className={`font-mono text-2xl font-medium ${scoreText}`}>{healthScore}</div>
          <div className="text-[11px] text-muted-foreground leading-tight">
            Health
            <br />
            Score
          </div>
        </button>
      </div>

      {/* Net Calorie Card (Food - Burned = Net) */}
      <div className="bg-card rounded-2xl border border-border p-4 sm:p-5 mb-4 shadow-sm">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <div className="text-xs text-muted-foreground uppercase tracking-wide font-medium">
              Today&apos;s Net Calories
            </div>
            <div className="flex items-baseline gap-2 mt-1 flex-wrap">
              <span className="font-mono text-3xl font-medium text-foreground">{netCalories}</span>
              <span className="text-muted-foreground text-sm">/ {profile.dailyCalorieGoal} kcal</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground uppercase tracking-wide font-medium">
              {over ? "Over Goal" : "Remaining"}
            </div>
            <div
              className={`font-mono text-xl font-medium mt-1 ${
                over ? "text-red-500" : "text-primary"
              }`}
            >
              {over ? `+${Math.abs(remaining)}` : remaining} kcal
            </div>
          </div>
        </div>

        <div className="w-full bg-muted rounded-full h-2.5 mb-3">
          <div
            className={`h-2.5 rounded-full transition-all ${over ? "bg-red-500" : "bg-primary"}`}
            style={{ width: `${caloriePercent}%` }}
          />
        </div>

        {/* Food vs Exercise Breakdown */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-xs">
          <div className="bg-muted/40 rounded-xl px-2.5 py-2">
            <div className="text-muted-foreground">🍽️ Food Intake</div>
            <div className="font-mono font-medium text-foreground mt-0.5">
              {Math.round(todayNutrients.calories)} kcal
            </div>
          </div>
          <button
            type="button"
            onClick={openActivitySection}
            className="bg-green-50/70 hover:bg-green-50 border border-green-100 rounded-xl px-2.5 py-2 text-left transition-colors"
          >
            <div className="text-green-700">🔥 Burned</div>
            <div className="font-mono font-medium text-green-700 mt-0.5">
              -{Math.round(todayBurned)} kcal
            </div>
          </button>
          <div className="bg-muted/40 rounded-xl px-2.5 py-2">
            <div className="text-muted-foreground">⚡ Net Balance</div>
            <div className="font-mono font-medium text-foreground mt-0.5">{netCalories} kcal</div>
          </div>
        </div>
      </div>

      {/* Macros (2x2 on small mobile, 4-col on sm+) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
        {[
          { label: "Protein", val: todayNutrients.protein, goal: macroGoals.protein, unit: "g", color: "bg-blue-500" },
          { label: "Carbs", val: todayNutrients.carbs, goal: macroGoals.carbs, unit: "g", color: "bg-yellow-500" },
          { label: "Fat", val: todayNutrients.fat, goal: macroGoals.fat, unit: "g", color: "bg-orange-500" },
          { label: "Fiber", val: todayNutrients.fiber, goal: macroGoals.fiber, unit: "g", color: "bg-green-500" },
        ].map((macro) => (
          <div key={macro.label} className="bg-card rounded-xl border border-border p-3 shadow-sm">
            <div className="text-xs text-muted-foreground">{macro.label}</div>
            <div className="font-mono text-lg font-medium text-foreground mt-0.5">
              {Math.round(macro.val)}
              <span className="text-xs text-muted-foreground">{macro.unit}</span>
            </div>
            <div className="w-full bg-muted rounded-full h-1.5 mt-2">
              <div
                className={`h-1.5 rounded-full ${macro.color}`}
                style={{ width: `${Math.min(100, (macro.val / Math.max(1, macro.goal)) * 100)}%` }}
              />
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              {macro.goal}
              {macro.unit} goal
            </div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        {/* Weekly Net Calorie Chart */}
        <div className="bg-card rounded-2xl border border-border p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-foreground text-sm">7-Day Net Calorie Trend</h3>
            <span className="text-[11px] text-muted-foreground">Food − Exercise</span>
          </div>
          <ResponsiveContainer width="100%" height={130}>
            <BarChart data={weeklyData} margin={{ top: 4, right: 4, bottom: 0, left: -22 }}>
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#6B7E6B" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 9, fill: "#6B7E6B" }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  fontSize: 11,
                  borderRadius: 10,
                  border: "1px solid rgba(43,104,73,0.18)",
                  background: "#fff",
                }}
                formatter={(_val: number, _name: string, props: any) => {
                  const p = props?.payload;
                  if (!p) return [`${_val} kcal`, "Net"];
                  return [
                    `${p.calories} net (${p.foodCalories} food − ${p.burnedCalories} burned)`,
                    "Calories",
                  ];
                }}
              />
              <Bar dataKey="calories" radius={[4, 4, 0, 0]}>
                {weeklyData.map((entry, i) => (
                  <Cell
                    key={i}
                    fill={
                      entry.calories > entry.goal
                        ? "#EF4444"
                        : entry.isToday
                        ? "#2B6849"
                        : "#86EFAC"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-3 mt-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-green-300 inline-block" /> Under goal
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-primary inline-block" /> Today
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> Over goal
            </span>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-card rounded-2xl border border-border p-4 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium text-foreground text-sm">Physical Activity</h3>
              <button
                type="button"
                onClick={openActivitySection}
                className="text-primary text-xs font-medium hover:underline"
              >
                + Log / Edit
              </button>
            </div>
            {activities.length > 0 ? (
              <div className="space-y-1">
                {activities.slice(0, 3).map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center gap-3 py-2 border-b border-border last:border-0"
                  >
                    <span className="text-xl shrink-0">{act.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">{act.type}</div>
                      <div className="text-xs text-muted-foreground">
                        {act.duration} min ·{" "}
                        {act.date === TODAY
                          ? "Today"
                          : act.date === dateOffset(1)
                          ? "Yesterday"
                          : act.date}
                      </div>
                    </div>
                    <div className="font-mono text-sm text-green-600 font-medium shrink-0">
                      -{act.caloriesBurned} kcal
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <Activity className="w-8 h-8 text-muted-foreground/40 mb-2" />
                <p className="text-muted-foreground text-sm">No activity logged yet</p>
                <button
                  type="button"
                  onClick={openActivitySection}
                  className="mt-1.5 text-primary text-xs font-medium hover:underline"
                >
                  Log a walk or workout →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Risk alerts */}
      {topRisks.length > 0 && (
        <div className="bg-card rounded-2xl border border-border p-4 shadow-sm mb-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-foreground text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" /> Focus Nudges This Week
            </h3>
            <button
              type="button"
              onClick={() => setView("risks")}
              className="text-primary text-xs font-medium hover:underline"
            >
              See all →
            </button>
          </div>
          <div className="space-y-3">
            {topRisks.map((risk) => (
              <div key={risk.id} className="flex items-start gap-3">
                <span className="text-xl shrink-0">{risk.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground">{risk.name}</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-mono font-medium ${
                        risk.level === "high"
                          ? "bg-orange-100 text-orange-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {risk.level === "high" ? "EASE UP" : "WATCH"}
                    </span>
                  </div>
                  {risk.culpritFoods.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Top contributors: {risk.culpritFoods.join(", ")}
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`font-mono text-lg font-medium ${
                      risk.score >= 70 ? "text-orange-600" : "text-amber-600"
                    }`}
                  >
                    {risk.score}
                  </div>
                  <div className="text-xs text-muted-foreground">/ 100</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* New-user starter nudge when 0 logs */}
      {foodLogs.length === 0 && (
        <div className="bg-secondary border border-border rounded-2xl p-4 mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Lightbulb className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-foreground">
                Ready for your first meal, {(profile.name || "Friend").split(" ")[0]}!
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                Check tailored starter staples in Suggestions, or search 300,000+ USDA foods in Log Food.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setView("suggestions")}
            className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-medium shrink-0 hover:bg-primary/90"
          >
            Suggestions →
          </button>
        </div>
      )}

      {/* Today's log */}
      <div className="bg-card rounded-2xl border border-border p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-medium text-foreground text-sm">Today&apos;s Food Log</h3>
          <button
            type="button"
            onClick={() => setView("log")}
            className="text-primary text-xs font-medium hover:underline"
          >
            + Log Food
          </button>
        </div>
        {todayLogs.length > 0 ? (
          <div className="divide-y divide-border">
            {todayLogs.slice(0, 6).map(({ log, food }) => (
              <div key={log.id} className="flex items-center gap-3 py-2.5">
                <span className="text-xl shrink-0">{food!.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-foreground truncate">{food!.name}</div>
                  <div className="text-xs text-muted-foreground capitalize">
                    {log.mealType} · {log.servings !== 1 ? `${log.servings}× ` : ""}
                    {food!.serving}
                  </div>
                </div>
                <div className="font-mono text-sm text-foreground shrink-0">
                  {Math.round((food!.calories || log.calories || 0) * log.servings)} kcal
                </div>
              </div>
            ))}
            {todayLogs.length > 6 && (
              <button
                type="button"
                onClick={() => setView("log")}
                className="text-primary text-xs font-medium py-2.5 block w-full text-center"
              >
                +{todayLogs.length - 6} more · View all
              </button>
            )}
          </div>
        ) : (
          <div className="text-center py-8">
            <div className="text-4xl mb-2">🍽️</div>
            <p className="text-muted-foreground text-sm">Nothing logged yet today</p>
            <button
              type="button"
              onClick={() => setView("log")}
              className="mt-2 text-primary text-sm font-medium hover:underline"
            >
              Start logging →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ===== LOG FOOD VIEW =====

function LogFoodView({ state }: { state: AppState }) {
  const {
    userId,
    profile,
    foodLogs,
    setFoodLogs,
    activities,
    setActivities,
    autoExpandActivity,
    clearAutoExpandActivity,
  } = state;
  const TODAY = dateOffset(0);

  const [search, setSearch] = useState("");
  const [mealType, setMealType] = useState<MealType>("lunch");
  const [servings, setServings] = useState<number>(1);
  const [expandedFood, setExpandedFood] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  const [dbResults, setDbResults] = useState<FoodItem[]>(() => FOODS.slice(0, 10));
  const [dbLoading, setDbLoading] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activityRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (autoExpandActivity && activityRef.current) {
      activityRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      clearAutoExpandActivity();
    }
  }, [autoExpandActivity, clearAutoExpandActivity]);

  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);

    if (!search.trim()) {
      setDbResults(FOODS.slice(0, 10));
      setDbLoading(false);
      return;
    }

    searchTimer.current = setTimeout(async () => {
      setDbLoading(true);
      const q = search.trim().toLowerCase();
      const localMatches = FOODS.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q) ||
          f.ingredients.some((i) => i.toLowerCase().includes(q))
      );

      try {
        const results = await searchFoods(search);
        const mapped = results.map((r) => {
          const item = mapDbFoodToUi(r);
          registerDbFood(item);
          return item;
        });

        // Combine local curated matches first (rich ingredients) + USDA matches without duplicates
        const seenNames = new Set(localMatches.map((f) => f.name.toLowerCase()));
        const combined = [
          ...localMatches,
          ...mapped.filter((m) => !seenNames.has(m.name.toLowerCase())),
        ];
        setDbResults(combined);
      } catch (err) {
        console.error("[Āhāra] Food search failed:", err);
        toast.error("USDA search unavailable — showing offline foods.");
        setDbResults(localMatches);
      } finally {
        setDbLoading(false);
      }
    }, 300);

    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, [search]);

  const todayLogs = useMemo(
    () =>
      getLogsForDate(foodLogs, TODAY)
        .map((log) => ({ log, food: getFoodById(log.foodId) || foodFromLog(log) }))
        .filter((x) => x.food),
    [foodLogs, TODAY]
  );

  const grouped = useMemo(() => {
    const groups: Record<MealType, typeof todayLogs> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    todayLogs.forEach((item) => {
      const m = groups[item.log.mealType] ? item.log.mealType : "snack";
      groups[m].push(item);
    });
    return groups;
  }, [todayLogs]);

  const addFood = async (food: FoodItem) => {
    const tempId = `temp-food-${Date.now()}`;
    const chosenServings = servings > 0 ? servings : 1;
    registerDbFood(food);

    const optimisticEntry: FoodLogEntry = {
      id: tempId,
      foodId: food.id,
      date: TODAY,
      mealType,
      servings: chosenServings,
      food_name: food.name,
      calories: food.calories || 0,
    };

    setFoodLogs((prev) => [optimisticEntry, ...prev]);
    setAddedId(food.id);
    setTimeout(() => setAddedId(null), 1500);

    if (userId) {
      const saved = await addFoodLog(
        userId,
        food.id,
        food.name,
        mealType,
        chosenServings,
        food.calories || 0,
        TODAY
      );
      if (saved) {
        // Replace temporary client ID with real Supabase UUID so deleting immediately works!
        setFoodLogs((prev) =>
          prev.map((l) => (l.id === tempId ? { ...optimisticEntry, id: saved.id } : l))
        );
        toast.success(`Added ${food.name} to ${mealType}`);
      } else {
        setFoodLogs((prev) => prev.filter((l) => l.id !== tempId));
        toast.error("Couldn't save meal — check your connection.");
      }
    }
  };

  const removeLog = async (log: FoodLogEntry, foodName: string) => {
    const previous = foodLogs;
    setFoodLogs((prev) => prev.filter((l) => l.id !== log.id));

    if (userId && !log.id.startsWith("temp-")) {
      const ok = await deleteFoodLog(log.id);
      if (!ok) {
        setFoodLogs(previous);
        toast.error(
          "Couldn't delete meal from database — check connection or run supabase_phase1_fixes.sql in Supabase."
        );
      } else {
        toast.success(`Removed ${foodName}`);
      }
    }
  };

  const mealEmojis: Record<MealType, string> = {
    breakfast: "☀️",
    lunch: "🍱",
    dinner: "🌙",
    snack: "🍿",
  };

  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="font-serif text-2xl text-foreground">Log Food & Activity</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          Track meals, customize portions, and log workouts to update net calories
        </p>
      </div>

      {/* Meal type + Serving size row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {(["breakfast", "lunch", "dinner", "snack"] as MealType[]).map((type) => (
            <button
              type="button"
              key={type}
              onClick={() => setMealType(type)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                mealType === type
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-card border border-border text-foreground hover:bg-muted"
              }`}
            >
              <span>{mealEmojis[type]}</span>
              <span className="capitalize">{type}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-xs text-muted-foreground mr-1">Portion:</span>
          {[0.5, 1, 1.5, 2].map((s) => (
            <button
              type="button"
              key={s}
              onClick={() => setServings(s)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-medium border transition-colors ${
                servings === s
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border hover:bg-muted"
              }`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          className="w-full bg-card border border-border rounded-xl pl-10 pr-9 py-3 text-sm outline-none focus:border-primary transition-colors shadow-sm"
          placeholder="Search foods or ingredients (e.g. dal, oats, banana, chicken, chips)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Food search results */}
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-2.5 border-b border-border bg-muted/40 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide truncate">
            {search ? `Results for "${search}"` : "Quick Staples & Popular Foods"}
          </span>
          <span className="text-xs text-muted-foreground shrink-0">
            {dbLoading ? "⏳ Searching USDA..." : `${dbResults.length} items`}
          </span>
        </div>
        <div className="divide-y divide-border max-h-[400px] overflow-y-auto">
          {dbResults.map((food) => (
            <div key={food.id}>
              <div className="flex items-center gap-3 px-4 py-3">
                <span className="text-2xl shrink-0">{food.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground break-words">
                      {food.name}
                    </span>
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded font-mono font-medium ${
                        food.healthScore >= 8
                          ? "bg-green-100 text-green-700"
                          : food.healthScore >= 5
                          ? "bg-amber-100 text-amber-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {food.healthScore}/10
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {servings !== 1 ? `${servings}× (${food.serving})` : food.serving} ·{" "}
                    <span className="font-mono font-medium text-foreground">
                      {Math.round(food.calories * servings)} kcal
                    </span>{" "}
                    · P {Math.round(food.protein * servings)}g · C {Math.round(food.carbs * servings)}g · F{" "}
                    {Math.round(food.fat * servings)}g
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedFood(expandedFood === food.id ? null : food.id)}
                    className="text-xs text-primary mt-1 hover:underline"
                  >
                    {expandedFood === food.id ? "▲ Hide details" : "▼ Ingredients & full macros"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => addFood(food)}
                  aria-label={`Add ${food.name}`}
                  className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-all shadow-sm ${
                    addedId === food.id
                      ? "bg-green-500 text-white scale-90"
                      : "bg-primary text-primary-foreground hover:bg-primary/90"
                  }`}
                >
                  {addedId === food.id ? (
                    <CheckCircle className="w-4 h-4" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                </button>
              </div>

              {expandedFood === food.id && (
                <div className="px-4 pb-4 bg-muted/20 border-t border-border">
                  <div className="pt-3">
                    {food.ingredients.length > 0 && (
                      <>
                        <div className="text-xs font-medium text-muted-foreground mb-2">
                          Detected / Key Ingredients
                        </div>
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
                              {RISKY_INGREDIENTS.has(ing) ? "⚠️ " : "✓ "}
                              {ing}
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { label: "Protein", val: (food.protein * servings).toFixed(1), unit: "g" },
                        { label: "Carbs", val: (food.carbs * servings).toFixed(1), unit: "g" },
                        { label: "Fat", val: (food.fat * servings).toFixed(1), unit: "g" },
                        { label: "Fiber", val: (food.fiber * servings).toFixed(1), unit: "g" },
                        { label: "Sat. Fat", val: (food.saturatedFat * servings).toFixed(1), unit: "g" },
                        { label: "Sugar", val: (food.sugar * servings).toFixed(1), unit: "g" },
                        { label: "Sodium", val: Math.round(food.sodium * servings), unit: "mg" },
                        { label: "Calories", val: Math.round(food.calories * servings), unit: "kcal" },
                      ].map((n) => (
                        <div
                          key={n.label}
                          className="text-center bg-card rounded-lg p-2 border border-border"
                        >
                          <div className="font-mono text-sm font-medium text-foreground">
                            {n.val}
                            {n.unit}
                          </div>
                          <div className="text-xs text-muted-foreground">{n.label}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
          {dbResults.length === 0 && !dbLoading && (
            <div className="py-10 text-center text-muted-foreground text-sm">
              No foods matching &quot;{search}&quot;
            </div>
          )}
        </div>
      </div>

      {/* Today's Food Log Grouped */}
      <div>
        <h2 className="font-medium text-foreground mb-3">Today&apos;s Meals</h2>
        {(["breakfast", "lunch", "dinner", "snack"] as MealType[]).map((meal) => {
          const items = grouped[meal];
          if (items.length === 0) return null;
          const total = items.reduce(
            (s, { log, food }) => s + (food!.calories || log.calories || 0) * log.servings,
            0
          );
          return (
            <div
              key={meal}
              className="bg-card rounded-2xl border border-border shadow-sm mb-3 overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/20">
                <span className="font-medium text-sm text-foreground capitalize">
                  {mealEmojis[meal]} {meal}
                </span>
                <span className="font-mono text-sm text-muted-foreground">
                  {Math.round(total)} kcal
                </span>
              </div>
              <div className="divide-y divide-border">
                {items.map(({ log, food }) => (
                  <div key={log.id} className="flex items-start gap-3 px-4 py-3">
                    <span className="text-xl mt-0.5 shrink-0">{food!.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-foreground break-words">
                        {food!.name}
                        {log.servings !== 1 && (
                          <span className="ml-1.5 text-xs font-mono text-muted-foreground">
                            ({log.servings}×)
                          </span>
                        )}
                      </div>
                      {food!.ingredients.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {food!.ingredients
                            .filter((i) => RISKY_INGREDIENTS.has(i))
                            .slice(0, 3)
                            .map((ing) => (
                              <span
                                key={ing}
                                className="text-xs bg-red-50 text-red-600 px-1.5 py-0.5 rounded-full border border-red-100"
                              >
                                ⚠️ {ing}
                              </span>
                            ))}
                          {food!.ingredients
                            .filter((i) => !RISKY_INGREDIENTS.has(i))
                            .slice(0, 2)
                            .map((ing) => (
                              <span
                                key={ing}
                                className="text-xs bg-green-50 text-green-600 px-1.5 py-0.5 rounded-full border border-green-100"
                              >
                                {ing}
                              </span>
                            ))}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm text-foreground">
                        {Math.round((food!.calories || log.calories || 0) * log.servings)}
                      </div>
                      <div className="text-xs text-muted-foreground">kcal</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeLog(log, food!.name)}
                      title="Delete meal log"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {todayLogs.length === 0 && (
          <div className="text-center py-10 bg-card rounded-2xl border border-border border-dashed">
            <div className="text-4xl mb-2">🍽️</div>
            <p className="text-muted-foreground text-sm">
              Search above and tap + to log your first meal today
            </p>
          </div>
        )}
      </div>

      {/* Physical Activity Logger & Editor */}
      <div ref={activityRef}>
        <ActivityLoggerCard
          userId={userId}
          weightKg={profile.weight || 70}
          activities={activities}
          setActivities={setActivities}
          defaultOpen={autoExpandActivity}
        />
      </div>
    </div>
  );
}

// ===== HEALTH RISKS / WEEKLY INSIGHTS VIEW =====

function HealthRisksView({ state }: { state: AppState }) {
  const { profile, foodLogs, activities } = state;
  const risks = useMemo(
    () => analyzeRisks(foodLogs, profile, activities),
    [foodLogs, profile, activities]
  );
  const healthScore = useMemo(
    () => calcHealthScore(foodLogs, profile, activities),
    [foodLogs, profile, activities]
  );

  const ingredientFreq = useMemo(() => {
    const recentLogs = foodLogs.filter((l) => l.date >= dateOffset(6));
    const freq: Record<string, number> = {};
    recentLogs.forEach((log) => {
      const food = getFoodById(log.foodId);
      if (!food) return;
      food.ingredients.forEach((ing) => {
        freq[ing] = (freq[ing] || 0) + log.servings;
      });
    });
    return Object.entries(freq).sort((a, b) => b[1] - a[1]);
  }, [foodLogs]);

  const riskyIngFreq = ingredientFreq.filter(([ing]) => RISKY_INGREDIENTS.has(ing)).slice(0, 7);
  const maxCount = riskyIngFreq[0]?.[1] || 1;

  const scoreColor = healthScore >= 70 ? "#16A34A" : healthScore >= 50 ? "#D97706" : "#DC2626";
  const circumference = 2 * Math.PI * 42;

  const levelCfg = {
    low: {
      color: "text-green-700",
      bg: "bg-green-50",
      bar: "bg-green-400",
      label: "Looking good",
      border: "border-green-100",
    },
    medium: {
      color: "text-amber-700",
      bg: "bg-amber-50",
      bar: "bg-amber-400",
      label: "Worth watching",
      border: "border-amber-100",
    },
    high: {
      color: "text-orange-700",
      bg: "bg-orange-50",
      bar: "bg-orange-400",
      label: "Ease up this week",
      border: "border-orange-100",
    },
  };

  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto">
      <div className="mb-5">
        <h1 className="font-serif text-2xl text-foreground">Your Weekly Insights</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          Personalised nudges from your 7-day meals, ingredients, and exercise offsets
        </p>
      </div>

      {/* Score ring (stacks cleanly on mobile) */}
      <div className="bg-card rounded-2xl border border-border p-5 shadow-sm mb-4">
        <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
          <div className="relative w-28 h-28 shrink-0">
            <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="42" fill="none" stroke="#EEF3EF" strokeWidth="8" />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke={scoreColor}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={`${(healthScore / 100) * circumference} ${circumference}`}
                style={{ transition: "stroke-dasharray 0.8s ease" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-medium" style={{ color: scoreColor }}>
                {healthScore}
              </span>
              <span className="text-xs text-muted-foreground">/ 100</span>
            </div>
          </div>
          <div className="flex-1">
            <h2 className="font-serif text-xl text-foreground">
              {foodLogs.length === 0
                ? "Your clean baseline 🌱"
                : healthScore >= 70
                ? "Great week so far 🌱"
                : healthScore >= 50
                ? "Room to improve ✨"
                : "Let's turn this around 💪"}
            </h2>
            <p className="text-muted-foreground text-sm mt-1 leading-relaxed">
              {foodLogs.length === 0
                ? "Log meals and physical activities to see how ingredients and exercise dynamically shape your weekly health trajectory."
                : healthScore >= 70
                ? "Your food choices and activity levels are keeping you well balanced!"
                : healthScore >= 50
                ? "A few smart food swaps or a brisk walk can lift your score quickly."
                : "Small daily shifts add up fast — check the constructive swaps below."}
            </p>
            <div className="flex justify-center sm:justify-start gap-6 mt-3">
              {[
                {
                  level: "ease up",
                  count: risks.filter((r) => r.level === "high").length,
                  color: "text-orange-600",
                },
                {
                  level: "watch",
                  count: risks.filter((r) => r.level === "medium").length,
                  color: "text-amber-600",
                },
                {
                  level: "good",
                  count: risks.filter((r) => r.level === "low").length,
                  color: "text-green-600",
                },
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
          <div className="flex items-center gap-2 mb-2">
            <Info className="w-4 h-4 text-amber-600 shrink-0" />
            <h3 className="font-medium text-amber-800 text-sm">
              Ingredients appearing often this week
            </h3>
          </div>
          <p className="text-xs text-amber-700/80 mb-3">
            Being mindful of cumulative frequency helps protect long-term metabolic balance:
          </p>
          <div className="space-y-2">
            {riskyIngFreq.map(([ing, count]) => (
              <div key={ing} className="flex items-center gap-3">
                <div className="w-28 sm:w-36 text-xs text-amber-900 font-medium truncate shrink-0">
                  {ing}
                </div>
                <div className="flex-1 bg-amber-100 rounded-full h-2">
                  <div
                    className="bg-amber-400 h-2 rounded-full transition-all"
                    style={{ width: `${(count / maxCount) * 100}%` }}
                  />
                </div>
                <div className="font-mono text-xs text-amber-800 w-10 text-right shrink-0">
                  {Math.round(count * 10) / 10}×
                </div>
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
            <div
              key={risk.id}
              className={`bg-card rounded-2xl border shadow-sm p-4 ${
                risk.level === "high"
                  ? "border-orange-100"
                  : risk.level === "medium"
                  ? "border-amber-100"
                  : "border-border"
              }`}
            >
              <div className="flex items-start gap-3 mb-3">
                <span className="text-2xl shrink-0">{risk.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-medium text-foreground">{risk.name}</h3>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${cfg.bg} ${cfg.color}`}
                    >
                      {cfg.label}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                    {risk.description}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className={`font-mono text-lg font-medium ${cfg.color}`}>{risk.score}</div>
                  <div className="text-xs text-muted-foreground">/ 100</div>
                </div>
              </div>

              <div className="w-full bg-muted rounded-full h-2 mb-3">
                <div
                  className={`h-2 rounded-full ${cfg.bar} transition-all`}
                  style={{ width: `${risk.score}%` }}
                />
              </div>

              {risk.culpritFoods.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  <span className="text-xs text-muted-foreground font-medium">
                    Top contributors:
                  </span>
                  {risk.culpritFoods.map((f) => (
                    <span
                      key={f}
                      className="text-xs bg-muted text-foreground px-2.5 py-0.5 rounded-full border border-border"
                    >
                      {f}
                    </span>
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

// ===== SUGGESTIONS VIEW (Works for both New Users & Active Logs) =====

function SuggestionsView({ state }: { state: AppState }) {
  const { userId, profile, foodLogs, activities, setFoodLogs } = state;
  const TODAY = dateOffset(0);
  const [addingId, setAddingId] = useState<string | null>(null);

  const risks = useMemo(
    () => analyzeRisks(foodLogs, profile, activities),
    [foodLogs, profile, activities]
  );
  const recentLogs = useMemo(
    () => foodLogs.filter((l) => l.date >= dateOffset(6)),
    [foodLogs]
  );
  const weekNutrients = useMemo(() => calcNutrients(recentLogs), [recentLogs]);

  const suggestions = useMemo(() => {
    const highRisks = risks.filter((r) => r.level !== "low").map((r) => r.id);
    const condText = profile.healthConditions.join(" ").toLowerCase();
    const isVeg = profile.dietaryPreferences.some((p) =>
      ["vegetarian", "vegan"].includes(p.toLowerCase())
    );
    const activeDays = Math.max(1, new Set(recentLogs.map((l) => l.date)).size);
    const avgFiber = recentLogs.length > 0 ? weekNutrients.fiber / activeDays : 0;
    const avgProtein = recentLogs.length > 0 ? weekNutrients.protein / activeDays : 0;

    const result: Array<{
      food: FoodItem;
      reason: string;
      priority: "high" | "medium";
      tag: string;
    }> = [];

    const add = (foodId: string, reason: string, priority: "high" | "medium", tag: string) => {
      const food = getFoodById(foodId);
      if (!food) return;
      if (isVeg && ["salmon", "grilled-chicken", "eggs-toast", "cheeseburger"].includes(food.id)) {
        return;
      }
      result.push({ food, reason, priority, tag });
    };

    // Starter & condition-aware picks
    add(
      "dal-tadka",
      "Clean plant protein + 6.5g fiber with anti-inflammatory turmeric and minimal saturated fat.",
      "high",
      "Everyday Staple"
    );
    add(
      "sprouts-bowl",
      "High-fiber, low-glycemic micronutrient boost — great for steady morning energy and metabolic health.",
      "high",
      "Fiber + Protein"
    );

    if (highRisks.includes("cholesterol") || condText.includes("heart") || condText.includes("cholesterol")) {
      add(
        "almonds",
        "Monounsaturated fats and soluble fiber help support healthy LDL cholesterol — ideal crunchy snack swap.",
        "high",
        "Heart Health"
      );
      add(
        "broccoli",
        "Soluble fiber binds bile acids in the gut and supports cardiovascular health.",
        "high",
        "Fiber + Heart"
      );
      add(
        "salmon",
        "Rich in omega-3 fatty acids to support healthy triglycerides and lipid balance.",
        "high",
        "Heart Health"
      );
    }

    if (highRisks.includes("diabetes") || condText.includes("diabet") || profile.bmi >= 25) {
      add(
        "greek-yogurt",
        "17g protein with low sugar — helps blunt post-meal glucose spikes.",
        "high",
        "Blood Sugar"
      );
      add(
        "avocado-toast",
        "Whole-grain fiber + healthy fats slow down carbohydrate absorption.",
        "medium",
        "Blood Sugar"
      );
    }

    if (recentLogs.length === 0 || avgFiber < 20) {
      add(
        "oatmeal",
        "Rich in beta-glucan soluble fiber for gut health, satiety, and cholesterol balance.",
        "high",
        "Fiber Boost"
      );
      add(
        "apple",
        "4.4g natural pectin fiber — satisfies sweet cravings without refined sugar.",
        "medium",
        "Smart Swap"
      );
      add(
        "brown-rice",
        "3.5g fiber per cup and gentler glycemic impact compared to polished white rice.",
        "medium",
        "Fiber Boost"
      );
    }

    if (recentLogs.length === 0 || avgProtein < profile.weight * 1.1) {
      add(
        "grilled-chicken",
        "31g lean protein per 100g with minimal saturated fat.",
        "high",
        "Lean Protein"
      );
    }

    if (highRisks.includes("hypertension") || condText.includes("hypertension")) {
      add(
        "banana",
        "Natural potassium helps counterbalance dietary sodium to support healthy blood pressure.",
        "high",
        "Sodium Balance"
      );
    } else {
      add(
        "banana",
        "Quick pre-walk potassium and clean energy without artificial additives.",
        "medium",
        "Clean Energy"
      );
    }

    const seen = new Set<string>();
    return result
      .filter(({ food }) => {
        if (seen.has(food.id)) return false;
        seen.add(food.id);
        return true;
      })
      .slice(0, 8);
  }, [risks, recentLogs, weekNutrients, profile]);

  const addToLog = async (food: FoodItem) => {
    setAddingId(food.id);
    const tempId = `temp-sug-${Date.now()}`;
    registerDbFood(food);

    const optimistic: FoodLogEntry = {
      id: tempId,
      foodId: food.id,
      date: TODAY,
      mealType: "snack",
      servings: 1,
      food_name: food.name,
      calories: food.calories,
    };

    setFoodLogs((prev) => [optimistic, ...prev]);

    if (userId) {
      const saved = await addFoodLog(userId, food.id, food.name, "snack", 1, food.calories, TODAY);
      if (saved) {
        setFoodLogs((prev) =>
          prev.map((l) => (l.id === tempId ? { ...optimistic, id: saved.id } : l))
        );
        toast.success(`Added ${food.name} to today's log!`);
      } else {
        setFoodLogs((prev) => prev.filter((l) => l.id !== tempId));
        toast.error("Couldn't save suggestion — check your connection.");
      }
    }
    setAddingId(null);
  };

  const tagColors: Record<string, string> = {
    "Heart Health": "bg-red-100 text-red-700",
    "Blood Sugar": "bg-purple-100 text-purple-700",
    "Fiber Boost": "bg-green-100 text-green-700",
    "Lean Protein": "bg-blue-100 text-blue-700",
    "Fiber + Heart": "bg-emerald-100 text-emerald-700",
    "Fiber + Protein": "bg-teal-100 text-teal-700",
    "Everyday Staple": "bg-emerald-100 text-emerald-800",
    "Smart Swap": "bg-amber-100 text-amber-700",
    "Sodium Balance": "bg-cyan-100 text-cyan-700",
    "Clean Energy": "bg-lime-100 text-lime-800",
  };

  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto">
      <div className="mb-5">
        <h1 className="font-serif text-2xl text-foreground">Smart Food Suggestions</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          Tailored to your health profile, BMI, and recent ingredient patterns
        </p>
      </div>

      <div className="bg-secondary border border-border rounded-2xl p-4 mb-5 flex gap-3 items-start">
        <Lightbulb className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-medium text-foreground">
            {foodLogs.length === 0
              ? `Starter picks for ${profile.name || "you"}`
              : `Personalised for ${profile.name || "you"}`}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            {foodLogs.length === 0
              ? "Since your log is fresh, we selected clean staples matched to your onboarding profile (BMI, activity level, and health history). Tap any item to log it directly."
              : `Matched against ${risks.filter((r) => r.level !== "low").length} active focus areas from your last 7 days.`}
          </p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        {suggestions.map(({ food, reason, priority, tag }) => (
          <div
            key={food.id}
            className={`bg-card rounded-2xl border shadow-sm p-4 flex flex-col justify-between transition-shadow hover:shadow-md ${
              priority === "high" ? "border-primary/25" : "border-border"
            }`}
          >
            <div>
              <div className="flex items-start gap-3 mb-3">
                <span className="text-3xl shrink-0">{food.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-medium text-foreground text-sm">{food.name}</h3>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        tagColors[tag] || "bg-muted text-muted-foreground"
                      }`}
                    >
                      {tag}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{reason}</p>
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-2 text-xs text-muted-foreground font-mono mb-3">
                <span>{food.calories} kcal</span>
                <span>·</span>
                <span>P {food.protein}g</span>
                <span>·</span>
                <span>Fiber {food.fiber}g</span>
                <span>·</span>
                <span
                  className={`font-medium ${
                    food.healthScore >= 8 ? "text-green-600" : "text-amber-600"
                  }`}
                >
                  Score {food.healthScore}/10
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={addingId === food.id}
              onClick={() => addToLog(food)}
              className="w-full bg-primary text-primary-foreground text-xs py-2.5 rounded-xl font-medium hover:bg-primary/90 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Plus className="w-3.5 h-3.5" />
              {addingId === food.id ? "Adding..." : "Add to Today's Log"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ===== PROFILE VIEW =====

function ProfileView({ state }: { state: AppState }) {
  const { userId, userEmail, profile, setProfile, foodLogs, activities, requestSignOut } = state;
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...profile });

  // Delete account modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    setForm({ ...profile });
  }, [profile]);

  const handleDeleteAccount = async () => {
    if (!userId) return;
    setDeleting(true);
    setDeleteError("");
    const res = await deleteUserAccount(userId);
    if (!res.ok) {
      setDeleteError(res.error || "Could not delete account. Please check your connection.");
      setDeleting(false);
      return;
    }
    clearProfileCache();
    localStorage.clear();
    toast.success("Your account and data have been permanently deleted.");
    window.location.reload();
  };

  const bmiLabel =
    profile.bmi < 18.5
      ? "Underweight"
      : profile.bmi < 25
      ? "Normal"
      : profile.bmi < 30
      ? "Overweight"
      : "Obese";
  const bmiColor =
    profile.bmi < 18.5
      ? "text-blue-600"
      : profile.bmi < 25
      ? "text-green-600"
      : profile.bmi < 30
      ? "text-amber-600"
      : "text-red-600";
  const bmiPos = Math.max(2, Math.min(98, ((profile.bmi - 12) / 28) * 100));

  const recentLogs = useMemo(
    () => foodLogs.filter((l) => l.date >= dateOffset(6)),
    [foodLogs]
  );
  const activeDays = Math.max(1, new Set(recentLogs.map((l) => l.date)).size);
  const weekNutrients = useMemo(() => calcNutrients(recentLogs), [recentLogs]);
  const healthScore = useMemo(
    () => calcHealthScore(foodLogs, profile, activities),
    [foodLogs, profile, activities]
  );

  const activityLabels: Record<ActivityLevel, string> = {
    sedentary: "Sedentary",
    light: "Lightly Active",
    moderate: "Moderately Active",
    active: "Very Active",
    very_active: "Athlete",
  };

  const save = async () => {
    setSaving(true);
    const safeH = Math.max(100, Number(form.height) || 170);
    const safeW = Math.max(25, Number(form.weight) || 70);
    const bmi = parseFloat((safeW / (safeH / 100) ** 2).toFixed(1));
    const updated: UserProfile = {
      ...form,
      height: safeH,
      weight: safeW,
      bmi,
      isComplete: true,
    };

    if (userId) {
      const ok = await saveProfile({
        id: userId,
        name: updated.name,
        age: updated.age,
        gender: updated.gender,
        height_cm: updated.height,
        weight_kg: updated.weight,
        bmi: updated.bmi,
        health_conditions: updated.healthConditions,
        activity_level: updated.activityLevel,
        dietary_preferences: updated.dietaryPreferences,
        daily_calorie_goal: updated.dailyCalorieGoal,
        onboarding_complete: true,
      });
      if (!ok) {
        toast.error("Couldn't save profile — check your connection.");
        setSaving(false);
        return;
      }
      toast.success("Profile saved!");
    }

    setProfile(updated);
    setEditing(false);
    setSaving(false);
  };

  const scoreColor =
    healthScore >= 70
      ? "text-green-300"
      : healthScore >= 50
      ? "text-amber-300"
      : "text-red-300";

  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="font-serif text-2xl text-foreground">My Profile</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Health biometrics, goals, and account settings
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setForm({ ...profile });
              setEditing(!editing);
            }}
            className={`text-sm px-4 py-2 rounded-xl font-medium transition-colors ${
              editing
                ? "bg-muted text-muted-foreground hover:bg-muted/80"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            }`}
          >
            {editing ? "Cancel" : "Edit Profile"}
          </button>
          <button
            type="button"
            onClick={requestSignOut}
            className="inline-flex items-center gap-1.5 text-sm px-3.5 py-2 rounded-xl font-medium bg-card text-foreground hover:bg-muted transition-colors border border-border"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </div>

      {/* Identity banner */}
      <div className="bg-primary rounded-2xl p-5 mb-4 text-primary-foreground">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center text-2xl font-bold shrink-0">
            {(profile.name || "U").charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-medium truncate">{profile.name || "User"}</h2>
            {userEmail && (
              <div className="flex items-center gap-1.5 text-primary-foreground/85 text-xs mt-0.5 truncate">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{userEmail}</span>
              </div>
            )}
            <p className="text-primary-foreground/75 text-xs sm:text-sm mt-0.5 capitalize">
              {profile.age} yrs · {profile.gender} · {activityLabels[profile.activityLevel]}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className={`font-mono text-3xl font-medium ${scoreColor}`}>{healthScore}</div>
            <div className="text-primary-foreground/65 text-xs">Health Score</div>
          </div>
        </div>
      </div>

      {editing ? (
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm mb-4">
          <h3 className="font-medium text-foreground mb-4">Edit Your Details</h3>
          <div className="space-y-3">
            {userEmail && (
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">
                  Account Email (verified)
                </label>
                <input
                  disabled
                  value={userEmail}
                  className="w-full bg-muted/60 border border-border rounded-xl px-3 py-2.5 text-sm text-muted-foreground cursor-not-allowed"
                />
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Name</label>
                <input
                  className="w-full border border-border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Age</label>
                <input
                  type="number"
                  className="w-full border border-border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors"
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: parseInt(e.target.value) || form.age })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">
                  Height (cm)
                </label>
                <input
                  type="number"
                  className="w-full border border-border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors"
                  value={form.height}
                  onChange={(e) =>
                    setForm({ ...form, height: parseFloat(e.target.value) || form.height })
                  }
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  className="w-full border border-border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors"
                  value={form.weight}
                  onChange={(e) =>
                    setForm({ ...form, weight: parseFloat(e.target.value) || form.weight })
                  }
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">
                  Activity Level
                </label>
                <select
                  value={form.activityLevel}
                  onChange={(e) =>
                    setForm({ ...form, activityLevel: e.target.value as ActivityLevel })
                  }
                  className="w-full border border-border rounded-xl px-3 py-2.5 text-sm bg-card outline-none focus:border-primary"
                >
                  <option value="sedentary">Sedentary</option>
                  <option value="light">Lightly Active</option>
                  <option value="moderate">Moderately Active</option>
                  <option value="active">Very Active</option>
                  <option value="very_active">Athlete</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">
                  Daily Calorie Goal (kcal)
                </label>
                <input
                  type="number"
                  className="w-full border border-border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors"
                  value={form.dailyCalorieGoal}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      dailyCalorieGoal: parseInt(e.target.value) || form.dailyCalorieGoal,
                    })
                  }
                />
              </div>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={save}
              className="w-full bg-primary text-primary-foreground py-3 rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Stats grid */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mb-4">
            {[
              { label: "Height", val: `${profile.height} cm`, emoji: "📏" },
              { label: "Weight", val: `${profile.weight} kg`, emoji: "⚖️" },
              { label: "Daily Goal", val: `${profile.dailyCalorieGoal} kcal`, emoji: "🎯" },
            ].map((s) => (
              <div
                key={s.label}
                className="bg-card rounded-xl border border-border p-3 shadow-sm text-center"
              >
                <div className="text-2xl mb-1">{s.emoji}</div>
                <div className="font-mono text-xs sm:text-sm font-medium text-foreground">
                  {s.val}
                </div>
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
            <div className="relative">
              <div className="h-4 rounded-full overflow-hidden flex shadow-inner">
                <div className="w-[23%] bg-blue-300" title="Underweight" />
                <div className="w-[23%] bg-green-400" title="Normal" />
                <div className="w-[18%] bg-amber-400" title="Overweight" />
                <div className="flex-1 bg-red-400" title="Obese" />
              </div>
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-foreground border-2 border-white shadow"
                style={{ left: `${bmiPos}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground mt-2">
              <span>12</span>
              <span>18.5</span>
              <span>25</span>
              <span>30</span>
              <span>40</span>
            </div>
          </div>

          {/* Weekly nutrition summary */}
          <div className="bg-card rounded-2xl border border-border p-4 shadow-sm mb-4">
            <h3 className="font-medium text-foreground mb-3">
              {recentLogs.length > 0 ? "Active-Day Nutrition Averages" : "7-Day Nutrition Summary"}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  label: "Avg Daily Calories",
                  val: recentLogs.length > 0 ? `${Math.round(weekNutrients.calories / activeDays)} kcal` : "—",
                  ok: recentLogs.length === 0 || Math.abs(weekNutrients.calories / activeDays - profile.dailyCalorieGoal) < 300,
                },
                {
                  label: "Avg Daily Protein",
                  val: recentLogs.length > 0 ? `${Math.round(weekNutrients.protein / activeDays)}g` : "—",
                  ok: recentLogs.length === 0 || weekNutrients.protein / activeDays >= profile.weight * 1.1,
                },
                {
                  label: "Avg Daily Fiber",
                  val: recentLogs.length > 0 ? `${(weekNutrients.fiber / activeDays).toFixed(1)}g` : "—",
                  ok: recentLogs.length === 0 || weekNutrients.fiber / activeDays >= 20,
                },
                {
                  label: "Avg Daily Sodium",
                  val: recentLogs.length > 0 ? `${Math.round(weekNutrients.sodium / activeDays)}mg` : "—",
                  ok: recentLogs.length === 0 || weekNutrients.sodium / activeDays < 2300,
                },
              ].map((s) => (
                <div key={s.label} className="bg-muted/50 rounded-xl p-3">
                  <div className="font-mono text-sm font-medium text-foreground">{s.val}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
                  <div
                    className={`text-xs font-medium mt-1.5 ${
                      recentLogs.length === 0
                        ? "text-muted-foreground"
                        : s.ok
                        ? "text-green-600"
                        : "text-amber-600"
                    }`}
                  >
                    {recentLogs.length === 0
                      ? "Log meals to track"
                      : s.ok
                      ? "✓ On track"
                      : "⚠ Needs attention"}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Health conditions */}
          {profile.healthConditions.length > 0 && (
            <div className="bg-card rounded-2xl border border-border p-4 shadow-sm mb-4">
              <h3 className="font-medium text-foreground mb-3 flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" /> Health History
              </h3>
              <div className="flex flex-wrap gap-2">
                {profile.healthConditions.map((c) => (
                  <span
                    key={c}
                    className="text-xs sm:text-sm bg-amber-50 text-amber-800 px-3 py-1.5 rounded-full border border-amber-200"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Danger Zone: Delete Account */}
          <div className="mt-6 border border-red-200 rounded-2xl p-4 sm:p-5 bg-red-50/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-red-700">Danger zone</div>
                <p className="text-xs text-red-600/85 mt-0.5 leading-relaxed">
                  Permanently deletes your profile, meal logs, and activity history. This action
                  cannot be undone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteError("");
                  setShowDeleteModal(true);
                }}
                className="text-sm px-4 py-2.5 rounded-xl font-medium bg-white text-red-600 hover:bg-red-50 transition-colors border border-red-200 shrink-0"
              >
                Delete my account
              </button>
            </div>
          </div>
        </>
      )}

      <ConfirmModal
        open={showDeleteModal}
        title="Delete your account permanently?"
        description="All of your profile settings, logged meals, and physical activity records will be permanently erased from Āhāra."
        confirmLabel="Permanently Delete Account"
        danger
        requireWord="DELETE"
        loading={deleting}
        error={deleteError}
        onConfirm={handleDeleteAccount}
        onCancel={() => {
          if (!deleting) setShowDeleteModal(false);
        }}
      />
    </div>
  );
}

// ===== NAVIGATION =====

function Sidebar({
  currentView,
  setView,
  onSignOut,
}: {
  currentView: string;
  setView: (v: string) => void;
  onSignOut: () => void;
}) {
  const nav = [
    { id: "dashboard", label: "Dashboard", icon: Home },
    { id: "log", label: "Log Food & Activity", icon: Utensils },
    { id: "risks", label: "Weekly Insights", icon: Heart },
    { id: "suggestions", label: "Suggestions", icon: Lightbulb },
    { id: "profile", label: "My Profile", icon: User },
  ];
  return (
    <aside className="hidden lg:flex flex-col w-60 min-h-screen bg-card border-r border-border py-6 px-4 fixed left-0 top-0 z-20">
      <div className="flex items-center gap-2.5 px-2 mb-8">
        <div className="w-8 h-8 bg-primary rounded-xl flex items-center justify-center text-base">
          🌿
        </div>
        <span className="font-serif text-xl text-foreground">Āhāra</span>
      </div>
      <nav className="space-y-1 flex-1">
        {nav.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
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
      <div className="px-2 pt-4 border-t border-border space-y-3">
        <p className="text-xs text-muted-foreground leading-relaxed">
          Know what you eat. Track cumulative ingredients, activity offsets, and long-term balance.
        </p>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-red-600 transition-colors py-1"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign out
        </button>
      </div>
    </aside>
  );
}

function BottomNav({
  currentView,
  setView,
}: {
  currentView: string;
  setView: (v: string) => void;
}) {
  const nav = [
    { id: "dashboard", label: "Home", icon: Home },
    { id: "log", label: "Log", icon: Utensils },
    { id: "risks", label: "Insights", icon: Heart },
    { id: "suggestions", label: "Tips", icon: Lightbulb },
    { id: "profile", label: "Profile", icon: User },
  ];
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card/95 backdrop-blur-md border-t border-border flex lg:hidden z-20">
      {nav.map(({ id, label, icon: Icon }) => (
        <button
          type="button"
          key={id}
          onClick={() => setView(id)}
          className={`flex-1 flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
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

// ===== MAIN APP =====

export default function App() {
  const [currentView, setCurrentView] = useState("dashboard");
  const [localLogs, setLocalLogs] = useState<FoodLogEntry[]>([]);
  const [localActivities, setLocalActivities] = useState<PhysicalActivity[]>([]);
  const [localProfile, setLocalProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [autoExpandActivity, setAutoExpandActivity] = useState(false);

  // Sign-out confirmation modal state
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const {
    user,
    loading: authLoading,
    isPasswordRecovery,
    clearRecoveryMode,
  } = useAuth();
  const {
    profile,
    foodLogs,
    activities,
    foods,
    loading,
    error: dataError,
    updateProfile,
  } = useAppData(user);

  // Register any DB/USDA foods into the lookup cache so logged DB items keep full macros on reload
  useEffect(() => {
    foods.forEach((f) => registerDbFood(mapDbFoodToUi(f)));
  }, [foods]);

  // Reset local state when user logs out
  useEffect(() => {
    if (!user) {
      setLocalLogs([]);
      setLocalActivities([]);
      setLocalProfile(EMPTY_PROFILE);
      setCurrentView("dashboard");
    }
  }, [user]);

  // Sync real profile from Supabase
  useEffect(() => {
    if (!profile) {
      setLocalProfile(EMPTY_PROFILE);
      return;
    }
    const isComplete = Boolean(
      (profile as any).onboarding_complete || (profile as any).isComplete
    );
    setLocalProfile({
      name: profile.name || "User",
      age: profile.age || 25,
      gender: (profile.gender as any) || "male",
      height: (profile as any).height_cm || 170,
      weight: (profile as any).weight_kg || 70,
      bmi: profile.bmi || 22,
      healthConditions: (profile as any).health_conditions || [],
      activityLevel: (profile as any).activity_level || "light",
      dietaryPreferences: (profile as any).dietary_preferences || [],
      dailyCalorieGoal: (profile as any).daily_calorie_goal || 2000,
      isComplete,
    });
  }, [profile]);

  // Sync real food logs (including empty array for new users!)
  useEffect(() => {
    setLocalLogs(
      foodLogs.map((log: any) => ({
        id: log.id,
        foodId: String(log.food_item_id || log.food_id || log.foodId || ""),
        date: log.logged_date || log.date || "",
        mealType: (log.meal_type || log.mealType || "snack") as MealType,
        servings: Number(log.servings) || 1,
        food_name: log.food_name || "",
        calories: Number(log.calories) || 0,
      }))
    );
  }, [foodLogs]);

  // Sync real activities (including empty array for new users!)
  useEffect(() => {
    setLocalActivities(
      activities.map((act: any) => ({
        id: act.id,
        type: act.activity_type || act.type || "Exercise",
        emoji: act.emoji || "🏃",
        duration: Number(act.duration_min ?? act.duration) || 30,
        caloriesBurned: Number(act.calories_burned ?? act.caloriesBurned) || 0,
        date: act.logged_date || act.date || "",
      }))
    );
  }, [activities]);

  const confirmSignOut = async () => {
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
      clearProfileCache();
      setShowSignOutModal(false);
    } catch {
      toast.error("Couldn't sign out cleanly — please try again.");
    } finally {
      setSigningOut(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#2D4A3E",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          color: "#fff",
          gap: "12px",
        }}
      >
        <div style={{ fontSize: "40px" }}>🌿</div>
        <div style={{ fontSize: "15px", opacity: 0.75 }}>Loading Āhāra...</div>
      </div>
    );
  }

  if (isPasswordRecovery) {
    return (
      <>
        <Toaster position="top-center" richColors closeButton />
        <AuthScreen recoveryMode onRecoveryComplete={clearRecoveryMode} />
      </>
    );
  }

  if (!user) {
    return (
      <>
        <Toaster position="top-center" richColors closeButton />
        <AuthScreen />
      </>
    );
  }

  const isComplete = profile
    ? Boolean((profile as any).onboarding_complete || (profile as any).isComplete)
    : localProfile.isComplete;

  if (!isComplete) {
    return (
      <>
        <Toaster position="top-center" richColors closeButton />
        <OnboardingFlow
          onSignOut={() => setShowSignOutModal(true)}
          onComplete={async (p: UserProfile) => {
            const ok = await updateProfile({
              name: p.name,
              age: p.age,
              gender: p.gender,
              height_cm: p.height,
              weight_kg: p.weight,
              bmi: p.bmi,
              health_conditions: p.healthConditions,
              activity_level: p.activityLevel,
              dietary_preferences: p.dietaryPreferences,
              daily_calorie_goal: p.dailyCalorieGoal,
              onboarding_complete: true,
            });
            if (!ok) {
              toast.error("Couldn't save onboarding profile — check your connection.");
              return;
            }
            setLocalProfile({ ...p, isComplete: true });
            toast.success(`Welcome to Āhāra, ${p.name.split(" ")[0]}!`);
          }}
        />
        <ConfirmModal
          open={showSignOutModal}
          title="Sign out of Āhāra?"
          description="You can sign back in anytime to finish setting up your profile."
          confirmLabel="Sign out"
          loading={signingOut}
          onConfirm={confirmSignOut}
          onCancel={() => setShowSignOutModal(false)}
        />
      </>
    );
  }

  const appState: AppState = {
    userId: user.id,
    userEmail: user.email,
    profile: localProfile,
    foodLogs: localLogs,
    activities: localActivities,
    setFoodLogs: setLocalLogs,
    setActivities: setLocalActivities,
    setProfile: setLocalProfile,
    setView: (nextView: string) => {
      logger.info("UI", `Navigated to view: ${nextView}`);
      setCurrentView(nextView);
    },
    openActivitySection: () => {
      setAutoExpandActivity(true);
      setCurrentView("log");
    },
    autoExpandActivity,
    clearAutoExpandActivity: () => setAutoExpandActivity(false),
    requestSignOut: () => setShowSignOutModal(true),
  };

  return (
    <div className="min-h-screen bg-background">
      <Toaster position="top-center" richColors closeButton />
      <Sidebar
        currentView={currentView}
        setView={setCurrentView}
        onSignOut={() => setShowSignOutModal(true)}
      />
      <div className="lg:pl-60">
        {dataError && (
          <div className="mx-4 lg:mx-6 mt-4 bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-red-700">
            <span>⚠️ {dataError}</span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1 font-medium px-2.5 py-1 rounded-lg bg-white border border-red-200 hover:bg-red-50 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        )}
        <div className="min-h-screen overflow-y-auto pb-24 lg:pb-10">
          {currentView === "dashboard" && <DashboardView state={appState} />}
          {currentView === "log" && <LogFoodView state={appState} />}
          {currentView === "risks" && <HealthRisksView state={appState} />}
          {currentView === "suggestions" && <SuggestionsView state={appState} />}
          {currentView === "profile" && <ProfileView state={appState} />}
        </div>
      </div>
      <BottomNav currentView={currentView} setView={setCurrentView} />

      <ConfirmModal
        open={showSignOutModal}
        title="Sign out of Āhāra?"
        description="Your profile, meals, and activity logs are safely saved to your account."
        confirmLabel="Sign out"
        loading={signingOut}
        onConfirm={confirmSignOut}
        onCancel={() => setShowSignOutModal(false)}
      />
    </div>
  );
}
