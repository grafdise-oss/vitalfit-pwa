// VitalFit Local Storage & State Persistence Engine
// Stores all user data locally on the phone (Android/iOS) via localStorage

const STORAGE_KEY = 'vitalfit_state_v1';

export function getAgeGroup(age) {
  const n = Number(age) || 30;
  if (n < 30) return 'young';
  if (n <= 40) return 'adult';
  if (n <= 60) return 'mature';
  return 'senior';
}

export const AGE_GROUPS = {
  young: {
    id: 'young',
    label: 'Joven',
    range: 'Menos de 30 años',
    shortRange: '< 30 años',
    badge: 'Energía y Potencia',
    description: 'Sesiones dinámicas con ejercicios compuestos, agilidad y progresión atlética.',
    defaultRestSec: 20,
    tempoDefault: 1.0,
    recommendedTextSize: 'normal',
  },
  adult: {
    id: 'adult',
    label: 'Adulto',
    range: '30 a 40 años',
    shortRange: '30–40 años',
    badge: 'Rendimiento y Salud',
    description: 'Fuerza funcional, quema metabólica eficiente y cuidado postural para el día a día.',
    defaultRestSec: 25,
    tempoDefault: 1.0,
    recommendedTextSize: 'normal',
  },
  mature: {
    id: 'mature',
    label: 'Maduro',
    range: '41 a 60 años',
    shortRange: '41–60 años',
    badge: 'Fuerza y Articulaciones',
    description: 'Bajo impacto articular, tonificación sólida, movilidad de espalda y vitalidad sostenida.',
    defaultRestSec: 30,
    tempoDefault: 0.9,
    recommendedTextSize: 'normal',
  },
  senior: {
    id: 'senior',
    label: 'Mayor / Senior',
    range: 'Más de 60 años',
    shortRange: '60+ años',
    badge: 'Movilidad y Equilibrio',
    description: 'Cero impacto, ejercicios con silla o pared, fuerza segura para la autonomía y prevención de caídas.',
    defaultRestSec: 35,
    tempoDefault: 0.75,
    recommendedTextSize: 'large',
  },
};

export const GOALS = {
  fat_loss: {
    id: 'fat_loss',
    label: 'Pérdida de grasa',
    shortLabel: 'Perder grasa',
    icon: 'flame',
    color: '#ea580c',
    tagline: 'Quema calórica inteligente, ritmo metabólico y preservación muscular.',
    weeklyTargetSessions: 4,
    weeklyTargetMinutes: 90,
  },
  muscle_gain: {
    id: 'muscle_gain',
    label: 'Ganancia muscular',
    shortLabel: 'Ganar músculo',
    icon: 'dumbbell',
    color: '#059669',
    tagline: 'Sobrecarga progresiva con tiempo bajo tensión y pesos caseros o mancuernas.',
    weeklyTargetSessions: 4,
    weeklyTargetMinutes: 100,
  },
  maintenance: {
    id: 'maintenance',
    label: 'Mantenimiento y Salud',
    shortLabel: 'Mantenimiento',
    icon: 'heart',
    color: '#0284c7',
    tagline: 'Energía diaria, articulaciones sanas, fuerza base y hábito sostenible.',
    weeklyTargetSessions: 3,
    weeklyTargetMinutes: 70,
  },
};

const DEFAULT_STATE = {
  version: 1,
  onboarded: false,
  profile: {
    name: '',
    age: 35,
    ageGroup: 'adult',
    goal: 'fat_loss',
    level: 'beginner',      // 'beginner' | 'intermediate' | 'advanced'
    equipment: 'household', // 'bodyweight' | 'household' | 'dumbbells'
    currentWeight: 75,
    targetWeight: 70,
    heightCm: 170,
    daysPerWeek: 4,
    createdAt: null,
  },
  preferences: {
    theme: 'light',         // 'light' | 'dark'
    textSize: 'normal',     // 'normal' | 'large'
    voiceCoach: true,
    soundFx: true,
    tempoMultiplier: 1.0,   // 0.75 | 1.0 | 1.25
  },
  program: {
    startedAt: null,
    completedDays: [],      // array of day numbers 1..28
    currentDay: 1,
  },
  history: [],              // { id, dateISO, dayNumber, title, durationSec, calories, exercisesCount, rating, goal }
  weightLog: [],            // { dateISO, weight }
  streak: {
    current: 0,
    best: 0,
    lastWorkoutDate: null,  // YYYY-MM-DD
  },
  badges: [],               // badge ids unlocked
};

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return deepClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...deepClone(DEFAULT_STATE),
      ...parsed,
      profile: { ...DEFAULT_STATE.profile, ...(parsed.profile || {}) },
      preferences: { ...DEFAULT_STATE.preferences, ...(parsed.preferences || {}) },
      program: { ...DEFAULT_STATE.program, ...(parsed.program || {}) },
      streak: { ...DEFAULT_STATE.streak, ...(parsed.streak || {}) },
      history: Array.isArray(parsed.history) ? parsed.history : [],
      weightLog: Array.isArray(parsed.weightLog) ? parsed.weightLog : [],
      badges: Array.isArray(parsed.badges) ? parsed.badges : [],
    };
  } catch (e) {
    console.warn('Error loading VitalFit state:', e);
    return deepClone(DEFAULT_STATE);
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    console.error('Error saving VitalFit state:', e);
    return false;
  }
}

export function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function completeOnboarding(state, formData) {
  const age = Math.max(12, Math.min(100, Number(formData.age) || 35));
  const ageGroup = getAgeGroup(age);
  const currentWeight = Number(formData.currentWeight) || 72;
  let targetWeight = Number(formData.targetWeight);
  if (!targetWeight || Number.isNaN(targetWeight)) {
    if (formData.goal === 'fat_loss') targetWeight = Math.max(45, currentWeight - 5);
    else if (formData.goal === 'muscle_gain') targetWeight = currentWeight + 3;
    else targetWeight = currentWeight;
  }

  const next = deepClone(state);
  next.onboarded = true;
  next.profile = {
    ...next.profile,
    name: (formData.name || 'Atleta').trim(),
    age,
    ageGroup,
    goal: formData.goal || 'maintenance',
    level: formData.level || 'beginner',
    equipment: formData.equipment || 'household',
    currentWeight,
    targetWeight,
    heightCm: Number(formData.heightCm) || 170,
    daysPerWeek: Number(formData.daysPerWeek) || (ageGroup === 'senior' ? 3 : 4),
    createdAt: next.profile.createdAt || new Date().toISOString(),
  };

  // Auto-adapt accessibility & tempo for age cohort on initial setup
  if (ageGroup === 'senior') {
    next.preferences.textSize = 'large';
    next.preferences.tempoMultiplier = 0.75;
  } else if (ageGroup === 'mature') {
    next.preferences.tempoMultiplier = 1.0;
  }

  next.program.startedAt = next.program.startedAt || new Date().toISOString();

  // Record starting weight if empty
  const today = getTodayKey();
  if (next.weightLog.length === 0 && currentWeight > 0) {
    next.weightLog.push({ dateISO: today, weight: currentWeight });
  }

  saveState(next);
  return next;
}

export function logWeightEntry(state, weight) {
  const val = Math.round(Number(weight) * 10) / 10;
  if (!val || val < 25 || val > 250) return state;
  const next = deepClone(state);
  const today = getTodayKey();
  const idx = next.weightLog.findIndex((entry) => entry.dateISO === today);
  if (idx >= 0) {
    next.weightLog[idx].weight = val;
  } else {
    next.weightLog.push({ dateISO: today, weight: val });
  }
  next.weightLog.sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  next.profile.currentWeight = val;
  saveState(next);
  return next;
}

export function recordWorkoutCompletion(state, sessionSummary) {
  const next = deepClone(state);
  const today = getTodayKey();

  const record = {
    id: `w_${Date.now()}`,
    dateISO: today,
    timestamp: new Date().toISOString(),
    dayNumber: sessionSummary.dayNumber || null,
    title: sessionSummary.title,
    durationSec: Math.max(30, Math.round(sessionSummary.durationSec || 600)),
    calories: Math.max(10, Math.round(sessionSummary.calories || 80)),
    exercisesCount: sessionSummary.exercisesCount || 6,
    rating: sessionSummary.rating || 'perfecto',
    goal: next.profile.goal,
  };

  next.history.unshift(record);

  // Mark program day completed
  if (sessionSummary.dayNumber && !next.program.completedDays.includes(sessionSummary.dayNumber)) {
    next.program.completedDays.push(sessionSummary.dayNumber);
    next.program.completedDays.sort((a, b) => a - b);
    // Advance currentDay to next incomplete day
    let nextDay = 1;
    while (nextDay <= 28 && next.program.completedDays.includes(nextDay)) {
      nextDay++;
    }
    next.program.currentDay = Math.min(28, nextDay);
  }

  // Update streak
  const lastDate = next.streak.lastWorkoutDate;
  if (lastDate !== today) {
    if (lastDate) {
      const prev = new Date(`${lastDate}T12:00:00`);
      const curr = new Date(`${today}T12:00:00`);
      const diffDays = Math.round((curr - prev) / 86400000);
      if (diffDays <= 2) {
        // Allow 1 rest day without breaking healthy fitness streak
        next.streak.current += 1;
      } else {
        next.streak.current = 1;
      }
    } else {
      next.streak.current = 1;
    }
    next.streak.lastWorkoutDate = today;
    if (next.streak.current > next.streak.best) {
      next.streak.best = next.streak.current;
    }
  }

  // Evaluate badges
  next.badges = computeBadges(next);

  saveState(next);
  return next;
}

export const BADGE_DEFINITIONS = [
  { id: 'first_step', name: 'Primer Paso', desc: 'Completa tu primera sesión', icon: '🌟' },
  { id: 'streak_3', name: 'En Racha', desc: '3 sesiones consecutivas', icon: '🔥' },
  { id: 'week_1', name: 'Semana 1 Superada', desc: 'Completa 4 días de tu plan', icon: '🏅' },
  { id: 'cal_1000', name: 'Motor Activo', desc: 'Acumula 1.000 kcal quemadas', icon: '⚡' },
  { id: 'sessions_10', name: 'Constancia Real', desc: 'Completa 10 entrenamientos', icon: '💪' },
  { id: 'plan_half', name: 'Ecuador del Plan', desc: '14 días del programa completados', icon: '🎯' },
  { id: 'plan_done', name: 'Maestro VitalFit', desc: 'Completa los 28 días del plan', icon: '🏆' },
];

export function computeBadges(state) {
  const earned = new Set(state.badges || []);
  const totalSessions = state.history.length;
  const totalCals = state.history.reduce((sum, h) => sum + (h.calories || 0), 0);
  const daysDone = state.program.completedDays.length;

  if (totalSessions >= 1) earned.add('first_step');
  if (state.streak.best >= 3) earned.add('streak_3');
  if (daysDone >= 4) earned.add('week_1');
  if (totalCals >= 1000) earned.add('cal_1000');
  if (totalSessions >= 10) earned.add('sessions_10');
  if (daysDone >= 14) earned.add('plan_half');
  if (daysDone >= 28) earned.add('plan_done');

  return Array.from(earned);
}

export function getWeeklyStats(state) {
  const now = new Date();
  const days = [];
  let totalMinutes = 0;
  let totalCalories = 0;
  let sessionsThisWeek = 0;

  // Last 7 days (Mon..Sun or rolling 7 days ending today)
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = getTodayKey(d);
    const label = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d.getDay()];
    const dayWorkouts = state.history.filter((h) => h.dateISO === key);
    const mins = Math.round(dayWorkouts.reduce((s, h) => s + (h.durationSec || 0), 0) / 60);
    const cals = dayWorkouts.reduce((s, h) => s + (h.calories || 0), 0);
    totalMinutes += mins;
    totalCalories += cals;
    if (dayWorkouts.length > 0) sessionsThisWeek += dayWorkouts.length;
    days.push({ key, label, minutes: mins, calories: cals, count: dayWorkouts.length, isToday: i === 0 });
  }

  return { days, totalMinutes, totalCalories, sessionsThisWeek };
}

export function exportBackupJSON(state) {
  return JSON.stringify(state, null, 2);
}

export function importBackupJSON(jsonString) {
  const parsed = JSON.parse(jsonString);
  if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
    throw new Error('Archivo de copia de seguridad no válido.');
  }
  const merged = {
    ...deepClone(DEFAULT_STATE),
    ...parsed,
    profile: { ...DEFAULT_STATE.profile, ...parsed.profile },
    preferences: { ...DEFAULT_STATE.preferences, ...parsed.preferences },
    program: { ...DEFAULT_STATE.program, ...parsed.program },
    streak: { ...DEFAULT_STATE.streak, ...parsed.streak },
  };
  saveState(merged);
  return merged;
}

export function resetAllData() {
  localStorage.removeItem(STORAGE_KEY);
  return deepClone(DEFAULT_STATE);
}
