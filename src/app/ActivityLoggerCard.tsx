import { useState, useEffect } from "react";
import { Activity, ChevronDown, Pencil, Trash2, Check, X, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_PRESETS,
  estimateCaloriesBurned,
  dateOffset,
  type ActivityPreset,
  type PhysicalActivity,
} from "./foodCatalog";
import { addActivityLog, updateActivityLog, deleteActivityLog } from "../lib/db";

interface Props {
  userId?: string;
  weightKg: number;
  activities: PhysicalActivity[];
  setActivities: React.Dispatch<React.SetStateAction<PhysicalActivity[]>>;
  defaultOpen?: boolean;
}

const DURATION_CHIPS = [
  { label: "15m", mins: 15 },
  { label: "30m", mins: 30 },
  { label: "45m", mins: 45 },
  { label: "1h", mins: 60 },
  { label: "1.5h", mins: 90 },
  { label: "2h", mins: 120 },
];

export default function ActivityLoggerCard({
  userId,
  weightKg,
  activities,
  setActivities,
  defaultOpen = false,
}: Props) {
  const TODAY = dateOffset(0);
  const [open, setOpen] = useState(defaultOpen);
  const [category, setCategory] = useState<string>("Walking");
  const [selectedPreset, setSelectedPreset] = useState<ActivityPreset>(ACTIVITY_PRESETS[1]); // Normal Walk
  const [customName, setCustomName] = useState("");
  const [durationMin, setDurationMin] = useState<number>(30);
  const [customCalories, setCustomCalories] = useState<string>("");
  const [saving, setSaving] = useState(false);

  // Edit existing activity state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editType, setEditType] = useState("");
  const [editEmoji, setEditEmoji] = useState("🏃");
  const [editDuration, setEditDuration] = useState<number>(30);
  const [editCalories, setEditCalories] = useState<number>(150);
  const [editBaseRate, setEditBaseRate] = useState<number>(5); // kcal per min ratio when editing

  // Keep preset synced when category changes
  useEffect(() => {
    const firstInCat = ACTIVITY_PRESETS.find((p) => p.category === category);
    if (firstInCat) {
      setSelectedPreset(firstInCat);
      setCustomCalories("");
    }
  }, [category]);

  const autoCalories = estimateCaloriesBurned(selectedPreset.met, weightKg, durationMin);
  const effectiveCalories =
    customCalories.trim() !== "" ? Math.max(1, Math.round(Number(customCalories) || 0)) : autoCalories;

  const isCustomPreset = selectedPreset.id === "misc-custom";
  const presetsInCategory = ACTIVITY_PRESETS.filter((p) => p.category === category);

  const handleAddActivity = async () => {
    const finalName = isCustomPreset
      ? customName.trim() || "Custom Activity"
      : selectedPreset.name;
    const mins = Math.max(1, Math.round(durationMin || 30));
    const cal = Math.max(1, effectiveCalories);

    if (isCustomPreset && !customName.trim()) {
      toast.error("Please enter a name for your custom activity.");
      return;
    }

    setSaving(true);
    const tempId = `temp-act-${Date.now()}`;
    const optimistic: PhysicalActivity = {
      id: tempId,
      type: finalName,
      emoji: selectedPreset.emoji,
      duration: mins,
      caloriesBurned: cal,
      date: TODAY,
    };

    setActivities((prev) => [optimistic, ...prev]);

    if (userId) {
      const saved = await addActivityLog(userId, finalName, selectedPreset.emoji, mins, cal, TODAY);
      if (saved) {
        setActivities((prev) =>
          prev.map((a) => (a.id === tempId ? { ...optimistic, id: saved.id } : a))
        );
        toast.success(`Logged ${finalName} (${mins} min · -${cal} kcal)`);
        if (isCustomPreset) setCustomName("");
        setCustomCalories("");
      } else {
        setActivities((prev) => prev.filter((a) => a.id !== tempId));
        toast.error("Couldn't save activity — check your connection.");
      }
    } else {
      toast.success(`Logged ${finalName}`);
    }
    setSaving(false);
  };

  const startEditing = (act: PhysicalActivity) => {
    setEditingId(act.id);
    setEditType(act.type);
    setEditEmoji(act.emoji || "🏃");
    setEditDuration(act.duration || 30);
    setEditCalories(act.caloriesBurned || 150);
    setEditBaseRate((act.caloriesBurned || 150) / Math.max(1, act.duration || 30));
  };

  const handleEditDurationChange = (newMins: number) => {
    const safeMins = Math.max(1, newMins);
    setEditDuration(safeMins);
    setEditCalories(Math.max(5, Math.round(editBaseRate * safeMins)));
  };

  const saveEdit = async (act: PhysicalActivity) => {
    const cleanName = editType.trim() || act.type;
    const mins = Math.max(1, Math.round(editDuration));
    const cal = Math.max(1, Math.round(editCalories));

    const previous = activities;
    setActivities((prev) =>
      prev.map((a) =>
        a.id === act.id
          ? { ...a, type: cleanName, emoji: editEmoji, duration: mins, caloriesBurned: cal }
          : a
      )
    );
    setEditingId(null);

    if (userId && !act.id.startsWith("temp-")) {
      const updated = await updateActivityLog(act.id, {
        activity_type: cleanName,
        emoji: editEmoji,
        duration_min: mins,
        calories_burned: cal,
      });
      if (!updated) {
        setActivities(previous);
        toast.error("Couldn't update activity — check your connection (or run supabase_phase1_fixes.sql).");
      } else {
        toast.success("Activity updated");
      }
    }
  };

  const handleDelete = async (act: PhysicalActivity) => {
    const previous = activities;
    setActivities((prev) => prev.filter((a) => a.id !== act.id));

    if (userId && !act.id.startsWith("temp-")) {
      const ok = await deleteActivityLog(act.id);
      if (!ok) {
        setActivities(previous);
        toast.error("Couldn't delete activity — check your connection (or run supabase_phase1_fixes.sql).");
      } else {
        toast.success(`Removed ${act.type}`);
      }
    }
  };

  const recentActivities = activities.slice(0, 8);
  const todayBurned = activities
    .filter((a) => a.date === TODAY)
    .reduce((s, a) => s + (a.caloriesBurned || 0), 0);

  return (
    <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-4 hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-2.5 text-left">
          <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4 text-primary" />
          </div>
          <div>
            <div className="font-medium text-sm text-foreground">Log & Edit Physical Activity</div>
            <div className="text-xs text-muted-foreground">
              {todayBurned > 0
                ? `Today burned: -${Math.round(todayBurned)} kcal · Offsets net calories & score`
                : "Walking paces, slopes, workouts & custom durations"}
            </div>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="border-t border-border px-4 pb-4 pt-3 space-y-4">
          {/* Category Tabs */}
          <div>
            <div className="text-xs font-medium text-muted-foreground mb-2">1. Choose category</div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {ACTIVITY_CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors border ${
                    category === cat
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-muted/50 text-foreground border-border hover:bg-muted"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Specific Activity Variants */}
          <div>
            <div className="text-xs font-medium text-muted-foreground mb-2">
              2. Select intensity / style
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {presetsInCategory.map((preset) => {
                const isSelected = selectedPreset.id === preset.id;
                const estForDuration = estimateCaloriesBurned(preset.met, weightKg, durationMin);
                return (
                  <button
                    type="button"
                    key={preset.id}
                    onClick={() => {
                      setSelectedPreset(preset);
                      setCustomCalories("");
                    }}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? "bg-primary/10 border-primary ring-1 ring-primary/30"
                        : "bg-muted/30 border-border hover:bg-muted/60"
                    }`}
                  >
                    <span className="text-xl mt-0.5 shrink-0">{preset.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground truncate">{preset.name}</span>
                        <span className="font-mono text-xs text-green-700 font-medium shrink-0">
                          ~{estForDuration} kcal
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{preset.hint}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Activity Name Input (when Custom selected) */}
          {isCustomPreset && (
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                Activity description
              </label>
              <input
                type="text"
                placeholder="e.g. Evening hill trek, Dog walk, Badminton match..."
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="w-full bg-background border border-border rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-primary"
              />
            </div>
          )}

          {/* Duration & Calorie Customization */}
          <div className="bg-muted/30 rounded-xl p-3.5 border border-border space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-medium text-muted-foreground">3. Duration & Calories</span>
              <div className="flex flex-wrap gap-1">
                {DURATION_CHIPS.map((chip) => (
                  <button
                    type="button"
                    key={chip.mins}
                    onClick={() => setDurationMin(chip.mins)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition-colors ${
                      durationMin === chip.mins
                        ? "bg-primary text-primary-foreground"
                        : "bg-card border border-border text-foreground hover:bg-muted"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Minutes</label>
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={durationMin}
                  onChange={(e) => setDurationMin(Math.max(1, parseInt(e.target.value) || 0))}
                  className="w-full bg-card border border-border rounded-xl px-3 py-2 text-sm font-mono outline-none focus:border-primary"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-muted-foreground">Calories burned</label>
                  {customCalories !== "" && (
                    <button
                      type="button"
                      onClick={() => setCustomCalories("")}
                      className="text-[11px] text-primary hover:underline"
                    >
                      Auto ({autoCalories})
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  placeholder={String(autoCalories)}
                  value={customCalories !== "" ? customCalories : autoCalories}
                  onChange={(e) => setCustomCalories(e.target.value)}
                  className="w-full bg-card border border-border rounded-xl px-3 py-2 text-sm font-mono outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="text-xs text-muted-foreground flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>Based on your {weightKg}kg profile · Updates net daily calories</span>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleAddActivity}
                className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors disabled:opacity-60 shrink-0"
              >
                {saving ? "Saving..." : `+ Log (-${effectiveCalories} kcal)`}
              </button>
            </div>
          </div>

          {/* Logged Activities List (Editable & Deletable) */}
          {recentActivities.length > 0 && (
            <div className="pt-1">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                Your Logged Activities
              </div>
              <div className="divide-y divide-border rounded-xl border border-border bg-background overflow-hidden">
                {recentActivities.map((act) => {
                  const isEditing = editingId === act.id;
                  return (
                    <div key={act.id} className="p-3">
                      {isEditing ? (
                        <div className="space-y-2.5">
                          <div className="grid sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={editType}
                              onChange={(e) => setEditType(e.target.value)}
                              className="sm:col-span-1 bg-card border border-border rounded-lg px-2.5 py-1.5 text-sm outline-none focus:border-primary"
                              placeholder="Activity name"
                            />
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={1}
                                value={editDuration}
                                onChange={(e) => handleEditDurationChange(parseInt(e.target.value) || 1)}
                                className="w-full bg-card border border-border rounded-lg px-2.5 py-1.5 text-sm font-mono outline-none focus:border-primary"
                              />
                              <span className="text-xs text-muted-foreground shrink-0">min</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={1}
                                value={editCalories}
                                onChange={(e) => setEditCalories(Math.max(1, parseInt(e.target.value) || 1))}
                                className="w-full bg-card border border-border rounded-lg px-2.5 py-1.5 text-sm font-mono outline-none focus:border-primary"
                              />
                              <span className="text-xs text-muted-foreground shrink-0">kcal</span>
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-border text-muted-foreground hover:text-foreground"
                            >
                              <X className="w-3.5 h-3.5" /> Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEdit(act)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs bg-primary text-primary-foreground font-medium"
                            >
                              <Check className="w-3.5 h-3.5" /> Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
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
                          <div className="font-mono text-xs sm:text-sm text-green-600 font-medium shrink-0">
                            -{act.caloriesBurned} kcal
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditing(act)}
                              title="Edit activity"
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(act)}
                              title="Delete activity"
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
