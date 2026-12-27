// VitalFit 28-Day Adaptive Program Generator
// Tailors workouts by Age Cohort (young, adult, mature, senior), Goal (fat_loss, muscle_gain, maintenance), Level, and Days/Week.

import { EXERCISE_MAP } from './exercises.js';
import { AGE_GROUPS, GOALS } from './storage.js';

// Session blueprints tailored by ageGroup & goal
const TEMPLATES = {
  // ===== SENIOR (61+ años) — Zero impact, chair & wall supported, balance + functional strength =====
  senior: {
    fat_loss: [
      {
        focus: 'Activación y Piernas Seguras',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['chair_squat', 'step_jack', 'wall_pushup', 'shadow_boxing', 'calf_raise', 'seated_core_twist'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Cardio Suave y Brazos',
        warmup: ['march_in_place', 'shoulder_mobility'],
        main: ['step_jack', 'bicep_curl_home', 'seated_knee_ext', 'shoulder_press_home', 'shadow_boxing', 'tandem_balance'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Vitalidad Cuerpo Completo',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['chair_squat', 'towel_row_standing', 'march_in_place', 'lateral_raise_home', 'calf_raise', 'tandem_balance'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
    ],
    muscle_gain: [
      {
        focus: 'Fuerza Funcional de Piernas',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['chair_squat', 'seated_knee_ext', 'calf_raise', 'glute_bridge', 'tandem_balance'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Fuerza de Brazos y Espalda',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['wall_pushup', 'towel_row_standing', 'bicep_curl_home', 'shoulder_press_home', 'lateral_raise_home'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Fuerza Integral y Equilibrio',
        warmup: ['march_in_place', 'shoulder_mobility'],
        main: ['chair_squat', 'wall_pushup', 'towel_row_standing', 'bicep_curl_home', 'seated_core_twist', 'tandem_balance'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
    ],
    maintenance: [
      {
        focus: 'Movilidad y Fuerza Diaria',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['chair_squat', 'wall_pushup', 'towel_row_standing', 'calf_raise', 'tandem_balance'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Energía y Equilibrio Activo',
        warmup: ['march_in_place', 'shoulder_mobility'],
        main: ['step_jack', 'seated_knee_ext', 'bicep_curl_home', 'shoulder_press_home', 'seated_core_twist'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Postura y Vitalidad',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['chair_squat', 'shadow_boxing', 'towel_row_standing', 'lateral_raise_home', 'tandem_balance'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
    ],
  },

  // ===== MATURE (41–60 años) — Joint-friendly low impact, solid muscle & metabolic health =====
  mature: {
    fat_loss: [
      {
        focus: 'Circuito Metabólico Sin Impacto',
        warmup: ['shoulder_mobility', 'march_in_place', 'cat_cow'],
        main: ['air_squat', 'step_jack', 'incline_pushup', 'bent_row_home', 'shadow_boxing', 'bird_dog'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Quema Calórica y Piernas Firmes',
        warmup: ['march_in_place', 'shoulder_mobility'],
        main: ['goblet_squat_home', 'step_jack', 'glute_bridge', 'shoulder_press_home', 'shadow_boxing', 'dead_bug'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Tono Total y Espalda Sana',
        warmup: ['shoulder_mobility', 'cat_cow'],
        main: ['reverse_lunge', 'towel_row_standing', 'incline_pushup', 'bicep_curl_home', 'step_jack', 'forearm_plank'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
    ],
    muscle_gain: [
      {
        focus: 'Tren Inferior y Glúteos con Peso Casero',
        warmup: ['march_in_place', 'cat_cow'],
        main: ['goblet_squat_home', 'romanian_deadlift', 'reverse_lunge', 'glute_bridge', 'calf_raise'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Pecho, Espalda y Hombros',
        warmup: ['shoulder_mobility', 'cat_cow'],
        main: ['incline_pushup', 'bent_row_home', 'shoulder_press_home', 'lateral_raise_home', 'towel_row_standing'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Fuerza Total y Brazos',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['goblet_squat_home', 'bent_row_home', 'bicep_curl_home', 'tricep_ext_home', 'bird_dog', 'forearm_plank'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
    ],
    maintenance: [
      {
        focus: 'Fuerza Saludable Cuerpo Completo',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['air_squat', 'incline_pushup', 'bent_row_home', 'glute_bridge', 'bird_dog'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Cardio Suave y Postura',
        warmup: ['march_in_place', 'cat_cow'],
        main: ['step_jack', 'towel_row_standing', 'shoulder_press_home', 'calf_raise', 'dead_bug'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Vitalidad y Equilibrio',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['goblet_squat_home', 'shadow_boxing', 'bicep_curl_home', 'lateral_raise_home', 'tandem_balance'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
    ],
  },

  // ===== ADULT (30–40 años) — Efficient metabolic & strength training =====
  adult: {
    fat_loss: [
      {
        focus: 'Quemagrasas Full Body',
        warmup: ['shoulder_mobility', 'march_in_place', 'cat_cow'],
        main: ['air_squat', 'jumping_jacks', 'floor_pushup', 'mountain_climbers', 'bent_row_home', 'forearm_plank'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Metabólico Piernas y Core',
        warmup: ['march_in_place', 'shoulder_mobility'],
        main: ['goblet_squat_home', 'high_knees', 'reverse_lunge', 'shadow_boxing', 'glute_bridge', 'dead_bug'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Circuito Cardio + Fuerza Casera',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['jumping_jacks', 'incline_pushup', 'romanian_deadlift', 'mountain_climbers', 'shoulder_press_home', 'bird_dog'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
    ],
    muscle_gain: [
      {
        focus: 'Empuje: Pecho, Hombros y Tríceps',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['floor_pushup', 'incline_pushup', 'shoulder_press_home', 'lateral_raise_home', 'tricep_ext_home', 'forearm_plank'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Tirón: Espalda, Bíceps y Core',
        warmup: ['shoulder_mobility', 'cat_cow'],
        main: ['bent_row_home', 'towel_row_standing', 'bicep_curl_home', 'romanian_deadlift', 'bird_dog', 'dead_bug'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Piernas y Glúteos con Carga Casera',
        warmup: ['march_in_place', 'cat_cow'],
        main: ['goblet_squat_home', 'reverse_lunge', 'romanian_deadlift', 'glute_bridge', 'calf_raise', 'forearm_plank'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
    ],
    maintenance: [
      {
        focus: 'Fuerza Funcional Express',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['goblet_squat_home', 'floor_pushup', 'bent_row_home', 'glute_bridge', 'forearm_plank'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Cardio Activo y Core',
        warmup: ['march_in_place', 'cat_cow'],
        main: ['step_jack', 'reverse_lunge', 'shadow_boxing', 'shoulder_press_home', 'dead_bug'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Equilibrio Muscular Total',
        warmup: ['shoulder_mobility', 'cat_cow'],
        main: ['air_squat', 'bent_row_home', 'bicep_curl_home', 'tricep_ext_home', 'bird_dog'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
    ],
  },

  // ===== YOUNG (< 30 años) — Dynamic athletic conditioning & hypertrophy =====
  young: {
    fat_loss: [
      {
        focus: 'HIIT Quemagrasas Total',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['jumping_jacks', 'goblet_squat_home', 'mountain_climbers', 'floor_pushup', 'high_knees', 'forearm_plank'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Potencia Piernas y Cardio',
        warmup: ['march_in_place', 'cat_cow'],
        main: ['air_squat', 'high_knees', 'reverse_lunge', 'shadow_boxing', 'glute_bridge', 'mountain_climbers'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Circuito Atlético Sin Excusas',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['jumping_jacks', 'floor_pushup', 'bent_row_home', 'mountain_climbers', 'shoulder_press_home', 'dead_bug'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
    ],
    muscle_gain: [
      {
        focus: 'Hipertrofia Pecho, Hombro y Tríceps',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['floor_pushup', 'incline_pushup', 'shoulder_press_home', 'lateral_raise_home', 'tricep_ext_home', 'forearm_plank'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Hipertrofia Espalda y Bíceps',
        warmup: ['shoulder_mobility', 'cat_cow'],
        main: ['bent_row_home', 'romanian_deadlift', 'towel_row_standing', 'bicep_curl_home', 'dead_bug', 'bird_dog'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Piernas de Acero en Casa',
        warmup: ['march_in_place', 'cat_cow'],
        main: ['goblet_squat_home', 'reverse_lunge', 'romanian_deadlift', 'glute_bridge', 'calf_raise', 'forearm_plank'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
    ],
    maintenance: [
      {
        focus: 'Atlético Cuerpo Completo',
        warmup: ['shoulder_mobility', 'march_in_place'],
        main: ['goblet_squat_home', 'floor_pushup', 'bent_row_home', 'jumping_jacks', 'forearm_plank'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Resistencia y Core Fuerte',
        warmup: ['march_in_place', 'cat_cow'],
        main: ['reverse_lunge', 'shadow_boxing', 'shoulder_press_home', 'mountain_climbers', 'dead_bug'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
      {
        focus: 'Fuerza y Movilidad',
        warmup: ['shoulder_mobility', 'cat_cow'],
        main: ['air_squat', 'bicep_curl_home', 'tricep_ext_home', 'glute_bridge', 'bird_dog'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      },
    ],
  },
};

const WEEK_THEMES = [
  { week: 1, name: 'Semana 1 · Activación y Técnica', intensityBoost: 0 },
  { week: 2, name: 'Semana 2 · Ritmo y Constancia', intensityBoost: 1 },
  { week: 3, name: 'Semana 3 · Progresión Activa', intensityBoost: 2 },
  { week: 4, name: 'Semana 4 · Consolidación y Logro', intensityBoost: 3 },
];

function computeDose(ex, profile, weekIndex, section) {
  const ageGroup = profile.ageGroup || 'adult';
  const level = profile.level || 'beginner';
  const goal = profile.goal || 'maintenance';

  if (section === 'warmup') {
    return {
      mode: 'time',
      durationSec: ageGroup === 'senior' ? 35 : 30,
      reps: null,
      restSec: 10,
      sectionLabel: 'Calentamiento',
    };
  }
  if (section === 'cooldown') {
    return {
      mode: 'time',
      durationSec: 35,
      reps: null,
      restSec: 8,
      sectionLabel: 'Vuelta a la calma',
    };
  }

  // Main workout block dosing
  const levelBonus = level === 'advanced' ? 2 : level === 'intermediate' ? 1 : 0;
  const ageRest = AGE_GROUPS[ageGroup]?.defaultRestSec || 25;
  const restSec = Math.max(15, ageRest - (goal === 'fat_loss' ? 5 : 0) + (goal === 'muscle_gain' ? 5 : 0));

  if (ex.mode === 'time') {
    let baseSec = ageGroup === 'senior' ? 25 : ageGroup === 'mature' ? 30 : 35;
    if (goal === 'fat_loss') baseSec += 5;
    baseSec += levelBonus * 5 + weekIndex * 3;
    const durationSec = Math.min(60, Math.max(20, baseSec));
    return {
      mode: 'time',
      durationSec,
      reps: null,
      restSec,
      sectionLabel: 'Bloque Principal',
    };
  } else {
    let baseReps = ageGroup === 'senior' ? 8 : ageGroup === 'mature' ? 10 : 12;
    if (goal === 'muscle_gain') baseReps += 2;
    baseReps += levelBonus * 2 + weekIndex;
    const reps = Math.min(20, Math.max(6, baseReps));
    // Exact duration calculated from reps * tempoSec so video player paces each rep!
    const tempo = ex.tempoSec || 3.4;
    const speedFactor = ageGroup === 'senior' ? 1.15 : 1.0;
    const durationSec = Math.round(reps * tempo * speedFactor);
    return {
      mode: 'reps',
      durationSec,
      reps,
      restSec,
      sectionLabel: 'Bloque Principal',
    };
  }
}

export function buildSessionSteps(template, profile, weekIndex = 0, roundsOverride = null) {
  const ageGroup = profile.ageGroup || 'adult';
  const level = profile.level || 'beginner';

  let rounds = roundsOverride;
  if (!rounds) {
    if (ageGroup === 'senior') {
      rounds = level === 'beginner' && weekIndex < 2 ? 1 : 2;
    } else if (level === 'advanced' || (level === 'intermediate' && weekIndex >= 2)) {
      rounds = 3;
    } else {
      rounds = 2;
    }
  }

  const items = [];
  const weightKg = Number(profile.currentWeight) || 72;

  // Warmup
  template.warmup.forEach((id) => {
    const ex = EXERCISE_MAP[id];
    if (!ex) return;
    const dose = computeDose(ex, profile, weekIndex, 'warmup');
    items.push({ exercise: ex, round: 1, totalRounds: 1, ...dose });
  });

  // Main block (repeated by rounds)
  for (let r = 1; r <= rounds; r++) {
    template.main.forEach((id) => {
      const ex = EXERCISE_MAP[id];
      if (!ex) return;
      const dose = computeDose(ex, profile, weekIndex, 'main');
      items.push({ exercise: ex, round: r, totalRounds: rounds, ...dose });
    });
  }

  // Cooldown
  template.cooldown.forEach((id) => {
    const ex = EXERCISE_MAP[id];
    if (!ex) return;
    const dose = computeDose(ex, profile, weekIndex, 'cooldown');
    items.push({ exercise: ex, round: 1, totalRounds: 1, ...dose });
  });

  // Compute totals
  let totalSec = 0;
  let totalCals = 0;
  items.forEach((item, idx) => {
    totalSec += item.durationSec + (idx < items.length - 1 ? item.restSec : 0);
    // Calories = MET * weight(kg) * hours
    const hours = item.durationSec / 3600;
    totalCals += (item.exercise.met || 4.0) * weightKg * hours;
  });

  // Collect household items needed for this workout
  const equipmentNeeded = Array.from(
    new Set(
      items
        .filter((it) => it.exercise.needsWeight || it.exercise.prop === 'chair' || it.exercise.prop === 'towel')
        .map((it) => it.exercise.householdShort)
    )
  );

  return {
    items,
    rounds,
    estimatedMinutes: Math.max(5, Math.round(totalSec / 60)),
    estimatedSeconds: totalSec,
    estimatedCalories: Math.max(25, Math.round(totalCals)),
    equipmentNeeded: equipmentNeeded.length > 0 ? equipmentNeeded : ['Sin material (solo tu cuerpo)'],
  };
}

export function generate28DayPlan(profile) {
  const ageGroup = profile.ageGroup || 'adult';
  const goal = profile.goal || 'maintenance';
  const daysPerWeek = Math.min(6, Math.max(3, Number(profile.daysPerWeek) || 4));
  const pool = TEMPLATES[ageGroup]?.[goal] || TEMPLATES.adult.maintenance;

  // Map active training slots within a 7-day week
  const activeOffsetsByFreq = {
    3: [0, 2, 4],             // Lun, Mié, Vie
    4: [0, 1, 3, 5],          // Lun, Mar, Jue, Sáb
    5: [0, 1, 2, 4, 5],       // 5 días
    6: [0, 1, 2, 3, 4, 5],    // 6 días
  };
  const activeOffsets = activeOffsetsByFreq[daysPerWeek] || activeOffsetsByFreq[4];

  const days = [];
  let workoutCounter = 0;

  for (let dayNum = 1; dayNum <= 28; dayNum++) {
    const weekIndex = Math.floor((dayNum - 1) / 7);
    const dayOfWeek = (dayNum - 1) % 7;
    const isTrainingDay = activeOffsets.includes(dayOfWeek);

    if (isTrainingDay) {
      const tpl = pool[workoutCounter % pool.length];
      workoutCounter++;
      const built = buildSessionSteps(tpl, profile, weekIndex);
      days.push({
        dayNumber: dayNum,
        weekNumber: weekIndex + 1,
        weekTitle: WEEK_THEMES[weekIndex].name,
        isRestDay: false,
        title: tpl.focus,
        subtitle: `${built.rounds} ${built.rounds === 1 ? 'serie' : 'series'} · ${AGE_GROUPS[ageGroup].label} · ${GOALS[goal].shortLabel}`,
        ...built,
      });
    } else {
      // Active recovery / gentle mobility day
      const recoveryTpl = {
        focus: 'Descanso Activo y Movilidad',
        warmup: ['shoulder_mobility'],
        main: ageGroup === 'senior'
          ? ['march_in_place', 'seated_core_twist', 'tandem_balance']
          : ['cat_cow', 'bird_dog', 'towel_row_standing'],
        cooldown: ['hamstring_stretch', 'chest_breathing_cooldown'],
      };
      const built = buildSessionSteps(recoveryTpl, profile, 0, 1);
      days.push({
        dayNumber: dayNum,
        weekNumber: weekIndex + 1,
        weekTitle: WEEK_THEMES[weekIndex].name,
        isRestDay: true,
        title: 'Recuperación Activa (Opcional)',
        subtitle: 'Estiramiento suave, paseo de 15 min o movilidad articular',
        ...built,
      });
    }
  }

  return {
    ageGroup,
    goal,
    weeks: WEEK_THEMES,
    days,
  };
}

export function buildExpressWorkout(profile) {
  const ageGroup = profile.ageGroup || 'adult';
  const goal = profile.goal || 'maintenance';
  const pool = TEMPLATES[ageGroup]?.[goal] || TEMPLATES.adult.maintenance;
  const baseTpl = pool[0];
  const expressTpl = {
    focus: 'Sesión Express 8–10 min',
    warmup: [baseTpl.warmup[0]],
    main: baseTpl.main.slice(0, 4),
    cooldown: ['chest_breathing_cooldown'],
  };
  const built = buildSessionSteps(expressTpl, profile, 0, 1);
  return {
    dayNumber: null,
    isRestDay: false,
    title: 'Sesión Express VitalFit',
    subtitle: `Rápida y efectiva · ${AGE_GROUPS[ageGroup].label}`,
    ...built,
  };
}
