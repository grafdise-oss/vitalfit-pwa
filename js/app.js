// VitalFit Main Application Controller
// Handles Onboarding, Hoy, 28-Day Plan, Exercise Library + Live Video Preview, Progress Charts, Profile & PWA Install Modal

import {
  AGE_GROUPS,
  BADGE_DEFINITIONS,
  GOALS,
  completeOnboarding,
  exportBackupJSON,
  getAgeGroup,
  getWeeklyStats,
  importBackupJSON,
  loadState,
  logWeightEntry,
  recordWorkoutCompletion,
  resetAllData,
  saveState,
} from './storage.js';
import { EXERCISES } from './exercises.js';
import { buildExpressWorkout, generate28DayPlan } from './programs.js';
import { ExerciseAnimator } from './animator.js';
import { WorkoutPlayer } from './player.js';
import { drawWeeklyChart, drawWeightChart } from './charts.js';
import { pwaManager } from './pwa.js';

let state = loadState();
let currentTab = 'hoy'; // 'hoy' | 'plan' | 'ejercicios' | 'progreso' | 'perfil'
let onboardingStep = 1;
let onboardingDraft = {
  name: state.profile.name || '',
  age: state.profile.age || 35,
  goal: state.profile.goal || 'fat_loss',
  level: state.profile.level || 'beginner',
  equipment: state.profile.equipment || 'household',
  currentWeight: state.profile.currentWeight || 75,
  targetWeight: state.profile.targetWeight || 70,
  daysPerWeek: state.profile.daysPerWeek || 4,
};

let exFilterMuscle = 'Todos';
let exFilterSearch = '';
let exFilterSeniorOnly = false;
let activeModalAnimator = null;
let activePlayer = null;
let installBannerDismissed = false;

const appRoot = document.getElementById('app');
const playerRoot = document.getElementById('player-root');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg) {
  toastRoot.innerHTML = `<div class="toast-pill">${escapeHtml(msg)}</div>`;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    toastRoot.innerHTML = '';
  }, 3000);
}

function applyThemeAndAccessibility() {
  document.documentElement.dataset.theme = state.preferences.theme || 'light';
  document.documentElement.dataset.textSize = state.preferences.textSize || 'normal';
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', state.preferences.theme === 'dark' ? '#081019' : '#059669');
  }
}

function closeModal() {
  if (activeModalAnimator) {
    activeModalAnimator.destroy();
    activeModalAnimator = null;
  }
  modalRoot.innerHTML = '';
}

function openWorkoutSession(session) {
  closeModal();
  activePlayer = new WorkoutPlayer(playerRoot, {
    session,
    state,
    onPreferenceChange: (patch) => {
      state.preferences = { ...state.preferences, ...patch };
      saveState(state);
    },
    onComplete: (summary) => {
      state = recordWorkoutCompletion(state, summary);
      activePlayer = null;
      showToast('¡Entrenamiento guardado en tu móvil!');
      render();
    },
    onClose: () => {
      activePlayer = null;
    },
  });
}

// ==========================================================================
// PWA INSTALL MODAL (ANDROID + IPHONE/IPAD GUIDE)
// ==========================================================================
function openInstallModal() {
  const canNative = pwaManager.canPromptNative();
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="vf-modal-bg">
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Instalar VitalFit en tu móvil">
        <div class="modal-header">
          <h3>📲 Instalar VitalFit en tu móvil</h3>
          <button class="icon-btn" id="vf-modal-close" aria-label="Cerrar">✕</button>
        </div>
        <p style="color:var(--text-muted); font-size:0.9rem;">
          Añade VitalFit como acceso directo en tu pantalla de inicio. Funciona a pantalla completa y <strong>sin internet</strong>, guardando todos tus entrenamientos en tu dispositivo.
        </p>

        ${canNative ? `
          <button class="btn-primary-lg" id="vf-trigger-native-install" type="button">
            ⬇️ Instalar App ahora (1 toque)
          </button>
        ` : ''}

        <div class="card" style="padding:14px;">
          <h4 style="margin-bottom:10px;">🍎 En iPhone / iPad (Safari)</h4>
          <div class="install-step-box">
            <div class="install-step"><span class="install-step-num">1</span><span>Abre esta página en <strong>Safari</strong> y pulsa el botón <strong>Compartir</strong> (cuadrado con flecha hacia arriba) abajo en el centro.</span></div>
            <div class="install-step"><span class="install-step-num">2</span><span>Desliza hacia abajo y pulsa <strong>«Añadir a pantalla de inicio»</strong>.</span></div>
            <div class="install-step"><span class="install-step-num">3</span><span>Pulsa <strong>«Añadir»</strong> arriba a la derecha. ¡Listo!</span></div>
          </div>
        </div>

        <div class="card" style="padding:14px;">
          <h4 style="margin-bottom:10px;">🤖 En Android (Chrome / Edge / Samsung)</h4>
          <div class="install-step-box">
            <div class="install-step"><span class="install-step-num">1</span><span>Pulsa el menú <strong>⋮ (tres puntos)</strong> arriba a la derecha del navegador.</span></div>
            <div class="install-step"><span class="install-step-num">2</span><span>Selecciona <strong>«Instalar aplicación»</strong> o <strong>«Añadir a pantalla de inicio»</strong>.</span></div>
            <div class="install-step"><span class="install-step-num">3</span><span>Confirma y tendrás el icono de <strong>VitalFit</strong> junto a tus apps.</span></div>
          </div>
        </div>
      </div>
    </div>
  `;

  modalRoot.querySelector('#vf-modal-close').addEventListener('click', closeModal);
  modalRoot.querySelector('#vf-modal-bg').addEventListener('click', (e) => {
    if (e.target.id === 'vf-modal-bg') closeModal();
  });
  const nativeBtn = modalRoot.querySelector('#vf-trigger-native-install');
  if (nativeBtn) {
    nativeBtn.addEventListener('click', async () => {
      const res = await pwaManager.promptInstall();
      if (res.outcome === 'accepted') {
        showToast('¡VitalFit instalada en tu dispositivo!');
        closeModal();
        render();
      }
    });
  }
}

// ==========================================================================
// EXERCISE LIVE ANIMATED PREVIEW MODAL
// ==========================================================================
function openExercisePreviewModal(ex) {
  closeModal();
  const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(ex.youtubeQuery)}`;
  const agesText = ex.ageGroups.map((g) => AGE_GROUPS[g]?.shortRange || g).join(' · ');

  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="vf-modal-bg">
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(ex.name)}">
        <div class="modal-header">
          <div>
            <h3>${escapeHtml(ex.name)}</h3>
            <span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(ex.muscleGroup)} · Impacto ${escapeHtml(ex.impact)}</span>
          </div>
          <button class="icon-btn" id="vf-modal-close" aria-label="Cerrar">✕</button>
        </div>

        <div class="player-canvas-wrap" style="border-radius:16px; overflow:hidden;">
          <canvas id="vf-preview-canvas" class="player-canvas"></canvas>
        </div>

        <div style="display:flex; gap:8px;">
          <button class="btn-primary-sm" id="vf-preview-toggle" type="button" style="flex:1;">⏸ Pausar vídeo</button>
          <button class="btn-outline" id="vf-preview-try" type="button">▶ Hacer 1 serie</button>
        </div>

        <div class="player-home-tip">
          <span class="tip-badge">🏠 En casa</span>
          <span><strong>${escapeHtml(ex.householdShort)}:</strong> ${escapeHtml(ex.householdTip)}</span>
        </div>

        <div class="info-drawer-card" style="padding:14px;">
          <h4>Paso a paso</h4>
          <ol class="step-list">${ex.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
          <div class="cue-pill"><strong>🌬️ Respiración:</strong> ${escapeHtml(ex.breathing)}</div>
          <div class="cue-pill"><strong>🛡️ Seguridad:</strong> ${escapeHtml(ex.safetyTip)}</div>
          <div class="cue-pill"><strong>👥 Edades recomendadas:</strong> ${escapeHtml(agesText)}</div>
          <a class="yt-ref-link" href="${ytUrl}" target="_blank" rel="noopener noreferrer">
            ▶ Ver vídeo tutorial extra en YouTube ↗
          </a>
        </div>
      </div>
    </div>
  `;

  const canvas = modalRoot.querySelector('#vf-preview-canvas');
  activeModalAnimator = new ExerciseAnimator(canvas, {
    exercise: ex,
    speed: state.preferences.tempoMultiplier || 1.0,
  });
  activeModalAnimator.play();

  const toggleBtn = modalRoot.querySelector('#vf-preview-toggle');
  toggleBtn.addEventListener('click', () => {
    if (activeModalAnimator.playing) {
      activeModalAnimator.pause();
      toggleBtn.textContent = '▶ Reproducir vídeo';
    } else {
      activeModalAnimator.play();
      toggleBtn.textContent = '⏸ Pausar vídeo';
    }
  });

  modalRoot.querySelector('#vf-preview-try').addEventListener('click', () => {
    const quickSession = {
      dayNumber: null,
      title: `Práctica: ${ex.name}`,
      estimatedSeconds: ex.mode === 'reps' ? Math.round(10 * (ex.tempoSec || 3.4)) : 35,
      estimatedCalories: 18,
      items: [{
        exercise: ex,
        round: 1,
        totalRounds: 1,
        mode: ex.mode,
        reps: ex.mode === 'reps' ? 10 : null,
        durationSec: ex.mode === 'reps' ? Math.round(10 * (ex.tempoSec || 3.4)) : 35,
        restSec: 15,
        sectionLabel: 'Práctica Libre',
      }],
    };
    openWorkoutSession(quickSession);
  });

  modalRoot.querySelector('#vf-modal-close').addEventListener('click', closeModal);
  modalRoot.querySelector('#vf-modal-bg').addEventListener('click', (e) => {
    if (e.target.id === 'vf-modal-bg') closeModal();
  });
}

// ==========================================================================
// DAY SESSION PREVIEW MODAL
// ==========================================================================
function openSessionPreviewModal(dayObj) {
  closeModal();
  // Deduplicate main exercises display for readability while noting rounds
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="vf-modal-bg">
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Vista previa de sesión">
        <div class="modal-header">
          <div>
            <span class="badge primary">Día ${dayObj.dayNumber} · Semana ${dayObj.weekNumber}</span>
            <h3 style="margin-top:6px;">${escapeHtml(dayObj.title)}</h3>
          </div>
          <button class="icon-btn" id="vf-modal-close" aria-label="Cerrar">✕</button>
        </div>

        <div class="hero-metrics-row" style="color:var(--text-muted);">
          <span>⏱ ${dayObj.estimatedMinutes} min</span>
          <span>🔥 ~${dayObj.estimatedCalories} kcal</span>
          <span>🔁 ${dayObj.rounds} ${dayObj.rounds === 1 ? 'vuelta' : 'vueltas'}</span>
        </div>

        <div class="player-home-tip">
          <span class="tip-badge">🏠 Material</span>
          <span>${escapeHtml(dayObj.equipmentNeeded.join(' · '))}</span>
        </div>

        <div class="mini-exercise-list">
          ${dayObj.items.map((it, idx) => `
            <div class="mini-ex-row" data-ex-id="${it.exercise.id}">
              <div>
                <strong>${idx + 1}. ${escapeHtml(it.exercise.name)}</strong>
                <small>${escapeHtml(it.sectionLabel)} · ${it.mode === 'reps' ? `${it.reps} reps (~${it.durationSec}s)` : `${it.durationSec}s`} · ${escapeHtml(it.exercise.householdShort)}</small>
              </div>
              <span class="badge">▶ Ver</span>
            </div>
          `).join('')}
        </div>

        <button class="btn-primary-lg" id="vf-modal-start-session" type="button">
          ▶ Empezar Día ${dayObj.dayNumber} ahora
        </button>
      </div>
    </div>
  `;

  modalRoot.querySelector('#vf-modal-close').addEventListener('click', closeModal);
  modalRoot.querySelector('#vf-modal-bg').addEventListener('click', (e) => {
    if (e.target.id === 'vf-modal-bg') closeModal();
  });
  modalRoot.querySelector('#vf-modal-start-session').addEventListener('click', () => {
    openWorkoutSession(dayObj);
  });
  modalRoot.querySelectorAll('.mini-ex-row').forEach((row) => {
    row.addEventListener('click', () => {
      const ex = EXERCISES.find((x) => x.id === row.dataset.exId);
      if (ex) openExercisePreviewModal(ex);
    });
  });
}

// ==========================================================================
// ONBOARDING VIEW (3 CLEAN STEPS)
// ==========================================================================
function renderOnboarding() {
  const cohortKey = getAgeGroup(onboardingDraft.age);
  const cohort = AGE_GROUPS[cohortKey];

  let stepHTML = '';
  if (onboardingStep === 1) {
    stepHTML = `
      <div class="ob-header">
        <div class="brand-lockup" style="margin-bottom:6px;">
          <img src="./icons/icon.svg" alt="VitalFit" class="brand-logo" />
          <span class="brand-name">VitalFit</span>
        </div>
        <h1>Entrena a tu ritmo y según tu edad</h1>
        <p>Adaptamos cada vídeo, tiempo y ejercicio a tu cuerpo. Sin gimnasio y con cosas que ya tienes en casa.</p>
      </div>

      <div class="field-group">
        <label class="field-label" for="ob-name">¿Cómo te llamas?</label>
        <input id="ob-name" class="text-input" type="text" placeholder="Ej. Carlos, María, Antonio..." value="${escapeHtml(onboardingDraft.name)}" autocomplete="given-name" />
      </div>

      <div class="field-group">
        <label class="field-label" for="ob-age">¿Cuántos años tienes?</label>
        <div class="age-slider-box">
          <div class="age-readout">
            <span>Edad actual</span>
            <span class="age-number"><span id="ob-age-val">${onboardingDraft.age}</span> años</span>
          </div>
          <input id="ob-age" class="age-range-input" type="range" min="15" max="90" value="${onboardingDraft.age}" />
          <div class="age-cohort-preview" id="ob-cohort-preview">
            <strong>Plan ${cohort.label} (${cohort.range}) · ${cohort.badge}</strong>
            ${cohort.description}
          </div>
        </div>
      </div>

      <div class="ob-actions">
        <button class="btn-primary-lg" id="ob-next-1" type="button">Siguiente →</button>
      </div>
    `;
  } else if (onboardingStep === 2) {
    stepHTML = `
      <div class="ob-header">
        <h1>¿Cuál es tu objetivo, ${escapeHtml(onboardingDraft.name || 'Atleta')}?</h1>
        <p>Diseñaremos tu plan diario de 28 días y tu panel de metas para lograrlo.</p>
      </div>

      <div class="choice-grid" id="ob-goal-grid">
        <button type="button" class="choice-card ${onboardingDraft.goal === 'fat_loss' ? 'selected' : ''}" data-goal="fat_loss">
          <span class="choice-emoji">🔥</span>
          <div>
            <strong>Pérdida de grasa</strong>
            <span>Circuitos metabólicos adaptados a tus ${onboardingDraft.age} años para quemar calorías cuidando articulaciones.</span>
          </div>
        </button>

        <button type="button" class="choice-card ${onboardingDraft.goal === 'muscle_gain' ? 'selected' : ''}" data-goal="muscle_gain">
          <span class="choice-emoji">💪</span>
          <div>
            <strong>Ganancia muscular</strong>
            <span>Fuerza progresiva usando botellas de agua, mochila con libros, bolsas de pasta o mancuernas.</span>
          </div>
        </button>

        <button type="button" class="choice-card ${onboardingDraft.goal === 'maintenance' ? 'selected' : ''}" data-goal="maintenance">
          <span class="choice-emoji">🌿</span>
          <div>
            <strong>Mantenimiento y Vitalidad</strong>
            <span>Mantente fuerte, ágil y con energía diaria sin sobrecargarte.</span>
          </div>
        </button>
      </div>

      <div class="ob-actions">
        <button class="btn-outline" id="ob-back-2" type="button">← Atrás</button>
        <button class="btn-primary-lg" id="ob-next-2" type="button">Siguiente →</button>
      </div>
    `;
  } else {
    stepHTML = `
      <div class="ob-header">
        <h1>Últimos ajustes en casa</h1>
        <p>Todos los datos se guardan en local en tu móvil para tu privacidad.</p>
      </div>

      <div class="field-group">
        <label class="field-label">¿Qué nivel tienes ahora mismo?</label>
        <div class="freq-pills" style="grid-template-columns:repeat(3,1fr);" id="ob-level-pills">
          <button type="button" class="freq-pill ${onboardingDraft.level === 'beginner' ? 'selected' : ''}" data-level="beginner">Inicio</button>
          <button type="button" class="freq-pill ${onboardingDraft.level === 'intermediate' ? 'selected' : ''}" data-level="intermediate">Medio</button>
          <button type="button" class="freq-pill ${onboardingDraft.level === 'advanced' ? 'selected' : ''}" data-level="advanced">Avanzado</button>
        </div>
      </div>

      <div class="field-group">
        <label class="field-label">¿Con qué vas a entrenar?</label>
        <div class="choice-grid" id="ob-equip-grid">
          <button type="button" class="choice-card ${onboardingDraft.equipment === 'household' ? 'selected' : ''}" data-equip="household">
            <span class="choice-emoji">🏠</span>
            <div>
              <strong>Cosas de casa (Recomendado)</strong>
              <span>Botellas de agua, garrafas, bolsas con pasta/arroz, saco de patatas, mochila o silla.</span>
            </div>
          </button>
          <button type="button" class="choice-card ${onboardingDraft.equipment === 'bodyweight' ? 'selected' : ''}" data-equip="bodyweight">
            <span class="choice-emoji">🧘</span>
            <div>
              <strong>Solo mi cuerpo y silla/pared</strong>
              <span>Cero pesas necesarias; movimientos seguros en cualquier habitación.</span>
            </div>
          </button>
          <button type="button" class="choice-card ${onboardingDraft.equipment === 'dumbbells' ? 'selected' : ''}" data-equip="dumbbells">
            <span class="choice-emoji">🏋️</span>
            <div>
              <strong>Tengo mancuernas en casa</strong>
              <span>Aprovecha tus mancuernas con la misma guía de vídeo y tiempo.</span>
            </div>
          </button>
        </div>
      </div>

      <div class="two-col-inputs">
        <div class="field-group">
          <label class="field-label" for="ob-weight">Peso actual (kg)</label>
          <input id="ob-weight" class="text-input" type="number" step="0.5" min="30" max="220" value="${onboardingDraft.currentWeight}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="ob-target-weight">Peso meta (kg)</label>
          <input id="ob-target-weight" class="text-input" type="number" step="0.5" min="30" max="220" value="${onboardingDraft.targetWeight}" />
        </div>
      </div>

      <div class="field-group">
        <label class="field-label">Días de entrenamiento por semana</label>
        <div class="freq-pills" id="ob-days-pills">
          ${[3, 4, 5, 6].map((d) => `
            <button type="button" class="freq-pill ${Number(onboardingDraft.daysPerWeek) === d ? 'selected' : ''}" data-days="${d}">${d} días</button>
          `).join('')}
        </div>
      </div>

      <div class="ob-actions">
        <button class="btn-outline" id="ob-back-3" type="button">← Atrás</button>
        <button class="btn-primary-lg" id="ob-finish" type="button">Crear mi Plan de 28 Días ✓</button>
      </div>
    `;
  }

  appRoot.innerHTML = `
    <div class="onboarding-wrap">
      <div class="onboarding-card">
        <div class="ob-progress">
          <div class="ob-step-bar ${onboardingStep >= 1 ? 'active' : ''}"></div>
          <div class="ob-step-bar ${onboardingStep >= 2 ? 'active' : ''}"></div>
          <div class="ob-step-bar ${onboardingStep >= 3 ? 'active' : ''}"></div>
        </div>
        ${stepHTML}
      </div>
    </div>
  `;

  // Bind step events
  if (onboardingStep === 1) {
    const nameIn = appRoot.querySelector('#ob-name');
    const ageIn = appRoot.querySelector('#ob-age');
    const ageVal = appRoot.querySelector('#ob-age-val');
    const preview = appRoot.querySelector('#ob-cohort-preview');

    nameIn.addEventListener('input', () => {
      onboardingDraft.name = nameIn.value;
    });
    ageIn.addEventListener('input', () => {
      onboardingDraft.age = Number(ageIn.value);
      ageVal.textContent = String(onboardingDraft.age);
      const c = AGE_GROUPS[getAgeGroup(onboardingDraft.age)];
      preview.innerHTML = `<strong>Plan ${c.label} (${c.range}) · ${c.badge}</strong>${c.description}`;
      if (getAgeGroup(onboardingDraft.age) === 'senior') {
        onboardingDraft.daysPerWeek = 3;
      }
    });
    appRoot.querySelector('#ob-next-1').addEventListener('click', () => {
      if (!onboardingDraft.name.trim()) {
        onboardingDraft.name = 'Atleta';
      }
      onboardingStep = 2;
      renderOnboarding();
    });
  } else if (onboardingStep === 2) {
    appRoot.querySelector('#ob-goal-grid').addEventListener('click', (e) => {
      const card = e.target.closest('.choice-card');
      if (!card) return;
      onboardingDraft.goal = card.dataset.goal;
      // Suggest sensible target weight automatically
      const cw = Number(onboardingDraft.currentWeight) || 75;
      if (onboardingDraft.goal === 'fat_loss') onboardingDraft.targetWeight = Math.max(45, cw - 5);
      else if (onboardingDraft.goal === 'muscle_gain') onboardingDraft.targetWeight = cw + 3;
      else onboardingDraft.targetWeight = cw;
      renderOnboarding();
    });
    appRoot.querySelector('#ob-back-2').addEventListener('click', () => {
      onboardingStep = 1;
      renderOnboarding();
    });
    appRoot.querySelector('#ob-next-2').addEventListener('click', () => {
      onboardingStep = 3;
      renderOnboarding();
    });
  } else {
    appRoot.querySelector('#ob-level-pills').addEventListener('click', (e) => {
      const b = e.target.closest('.freq-pill');
      if (!b) return;
      onboardingDraft.level = b.dataset.level;
      renderOnboarding();
    });
    appRoot.querySelector('#ob-equip-grid').addEventListener('click', (e) => {
      const card = e.target.closest('.choice-card');
      if (!card) return;
      onboardingDraft.equipment = card.dataset.equip;
      renderOnboarding();
    });
    appRoot.querySelector('#ob-days-pills').addEventListener('click', (e) => {
      const b = e.target.closest('.freq-pill');
      if (!b) return;
      onboardingDraft.daysPerWeek = Number(b.dataset.days);
      renderOnboarding();
    });
    appRoot.querySelector('#ob-weight').addEventListener('input', (e) => {
      onboardingDraft.currentWeight = Number(e.target.value) || 75;
    });
    appRoot.querySelector('#ob-target-weight').addEventListener('input', (e) => {
      onboardingDraft.targetWeight = Number(e.target.value) || 70;
    });
    appRoot.querySelector('#ob-back-3').addEventListener('click', () => {
      onboardingStep = 2;
      renderOnboarding();
    });
    appRoot.querySelector('#ob-finish').addEventListener('click', () => {
      state = completeOnboarding(state, onboardingDraft);
      applyThemeAndAccessibility();
      currentTab = 'hoy';
      showToast(`¡Bienvenido/a, ${state.profile.name}! Tu plan está listo.`);
      render();
    });
  }
}

// ==========================================================================
// MAIN TAB VIEWS
// ==========================================================================
function renderHoyTab(plan) {
  const { profile, program, streak } = state;
  const cohort = AGE_GROUPS[profile.ageGroup] || AGE_GROUPS.adult;
  const goalObj = GOALS[profile.goal] || GOALS.maintenance;
  const weekly = getWeeklyStats(state);
  const todayDay = plan.days.find((d) => d.dayNumber === program.currentDay) || plan.days[0];
  const planPct = Math.round((program.completedDays.length / 28) * 100);

  const showInstallBanner = !pwaManager.isStandalone && !installBannerDismissed;

  // Weight goal summary text
  let goalDeltaText = `${program.completedDays.length} de 28 días completados (${planPct}%)`;
  if (profile.goal === 'fat_loss' && profile.currentWeight > profile.targetWeight) {
    const diff = (profile.currentWeight - profile.targetWeight).toFixed(1);
    goalDeltaText = `Meta pérdida de grasa: te faltan ${diff} kg para llegar a ${profile.targetWeight} kg · ${weekly.sessionsThisWeek}/${profile.daysPerWeek} sesiones esta semana`;
  } else if (profile.goal === 'muscle_gain' && profile.targetWeight > profile.currentWeight) {
    const diff = (profile.targetWeight - profile.currentWeight).toFixed(1);
    goalDeltaText = `Meta ganancia muscular: +${diff} kg hacia ${profile.targetWeight} kg · ${weekly.sessionsThisWeek}/${profile.daysPerWeek} sesiones esta semana`;
  } else {
    goalDeltaText = `Mantenimiento activo: ${weekly.sessionsThisWeek}/${profile.daysPerWeek} sesiones esta semana · ${weekly.totalMinutes} min activos`;
  }

  return `
    ${showInstallBanner ? `
      <section class="install-banner">
        <div class="install-banner-text">
          <strong>📲 Instala VitalFit en tu ${pwaManager.isIOS ? 'iPhone' : 'móvil'}</strong>
          <span>Acceso directo en pantalla de inicio y uso offline</span>
        </div>
        <button class="install-banner-btn" id="vf-open-install" type="button">Instalar</button>
      </section>
    ` : ''}

    <section class="hero-workout-card">
      <div class="hero-top-tags">
        <span class="hero-tag">Día ${todayDay.dayNumber} de 28 · ${cohort.label} (${profile.age} años)</span>
        <span class="hero-tag accent">${goalObj.label}</span>
      </div>
      <h2>${escapeHtml(todayDay.title)}</h2>
      <p class="hero-subtitle">${escapeHtml(todayDay.subtitle)}</p>

      <div class="hero-metrics-row">
        <span>⏱ ${todayDay.estimatedMinutes} min</span>
        <span>🔥 ~${todayDay.estimatedCalories} kcal</span>
        <span>🎬 ${todayDay.items.length} bloques con vídeo</span>
      </div>

      <div class="hero-equip-box">
        <strong>🏠 En casa necesitas:</strong> ${escapeHtml(todayDay.equipmentNeeded.join(' · '))}
      </div>

      <div class="hero-cta-row">
        <button class="btn-primary-lg" id="vf-start-today" type="button">
          ▶ Empezar entrenamiento de hoy
        </button>
        <button class="hero-preview-btn" id="vf-preview-today" type="button">
          Ver ejercicios
        </button>
      </div>
    </section>

    <section class="kpi-strip">
      <div class="kpi-card">
        <span class="kpi-val">🔥 ${streak.current}</span>
        <span class="kpi-lbl">Racha actual</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-val">${weekly.sessionsThisWeek}/${profile.daysPerWeek}</span>
        <span class="kpi-lbl">Esta semana</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-val">${weekly.totalCalories}</span>
        <span class="kpi-lbl">Kcal (7 días)</span>
      </div>
    </section>

    <section class="card">
      <div class="card-title-row">
        <h3>🎯 Tu objetivo: ${goalObj.label}</h3>
        <span class="badge primary">${planPct}% del plan</span>
      </div>
      <p style="font-size:0.86rem; color:var(--text-muted);">${escapeHtml(goalDeltaText)}</p>
      <div class="goal-progress-bar">
        <div class="goal-progress-fill" style="width:${Math.max(4, planPct)}%"></div>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:0.78rem; color:var(--text-soft); font-weight:600;">
        <span>Inicio: Día 1</span>
        <span>${program.completedDays.length} / 28 días hechos</span>
      </div>
    </section>

    <section class="quick-actions-grid">
      <button class="quick-action-card" id="vf-express-workout" type="button">
        <span class="badge accent" style="width:fit-content;">⚡ Express</span>
        <strong>Sesión rápida 8–10 min</strong>
        <span>¿Poco tiempo hoy? Activa tu cuerpo ya.</span>
      </button>
      <button class="quick-action-card" id="vf-go-plan" type="button">
        <span class="badge info" style="width:fit-content;">📅 Calendario</span>
        <strong>Ver mis 28 días</strong>
        <span>Explora tu semana y próximos retos.</span>
      </button>
    </section>

    <section class="card">
      <div class="card-title-row">
        <h3>🎬 Vista previa de hoy</h3>
        <span class="badge">Pulsa para ver vídeo</span>
      </div>
      <div class="mini-exercise-list">
        ${todayDay.items.slice(0, 6).map((it, idx) => `
          <div class="mini-ex-row" data-preview-ex="${it.exercise.id}">
            <div>
              <strong>${idx + 1}. ${escapeHtml(it.exercise.name)}</strong>
              <small>${it.mode === 'reps' ? `${it.reps} reps` : `${it.durationSec} seg`} · 🏠 ${escapeHtml(it.exercise.householdShort)}</small>
            </div>
            <span class="badge primary">▶ Ver</span>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

function renderPlanTab(plan) {
  const { profile, program } = state;
  const cohort = AGE_GROUPS[profile.ageGroup] || AGE_GROUPS.adult;
  const goalObj = GOALS[profile.goal] || GOALS.maintenance;

  const weeksHTML = plan.weeks.map((wk) => {
    const weekDays = plan.days.filter((d) => d.weekNumber === wk.week);
    const doneInWeek = weekDays.filter((d) => program.completedDays.includes(d.dayNumber)).length;
    return `
      <section class="week-block">
        <div class="week-header">
          <h3>${escapeHtml(wk.name)}</h3>
          <span class="badge primary">${doneInWeek}/7 días</span>
        </div>
        <div class="day-list">
          ${weekDays.map((d) => {
            const isDone = program.completedDays.includes(d.dayNumber);
            const isCurrent = d.dayNumber === program.currentDay;
            return `
              <div class="day-card ${isCurrent ? 'current' : ''} ${isDone ? 'completed' : ''} ${d.isRestDay ? 'rest' : ''}" data-day-num="${d.dayNumber}">
                <div class="day-num-badge">
                  ${isDone ? '✓' : `D${d.dayNumber}`}
                </div>
                <div class="day-meta">
                  <strong>${escapeHtml(d.title)}</strong>
                  <span>${d.isRestDay ? 'Movilidad suave · ' : ''}${d.estimatedMinutes} min · ~${d.estimatedCalories} kcal</span>
                </div>
                <span class="badge ${isCurrent ? 'primary' : ''}">
                  ${isDone ? 'Hecho' : isCurrent ? 'Hoy ▶' : 'Abrir'}
                </span>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `;
  }).join('');

  return `
    <section class="card">
      <div class="card-title-row">
        <div>
          <h2>Programa 28 Días</h2>
          <p style="font-size:0.86rem; color:var(--text-muted); margin-top:4px;">
            Adaptado a <strong>${cohort.label} (${profile.age} años)</strong> · <strong>${goalObj.label}</strong> · ${profile.daysPerWeek} días/semana.
          </p>
        </div>
      </div>
    </section>
    ${weeksHTML}
  `;
}

function renderExercisesTab() {
  const muscles = ['Todos', 'Piernas', 'Pecho', 'Espalda', 'Hombros', 'Brazos', 'Core', 'Cardio', 'Movilidad', 'Equilibrio', 'Estiramiento'];

  const filtered = EXERCISES.filter((ex) => {
    if (exFilterMuscle !== 'Todos' && ex.muscleGroup !== exFilterMuscle) return false;
    if (exFilterSeniorOnly && !ex.ageGroups.includes('senior')) return false;
    if (exFilterSearch.trim()) {
      const q = exFilterSearch.trim().toLowerCase();
      const hay = `${ex.name} ${ex.muscleGroup} ${ex.householdShort} ${ex.householdTip}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return `
    <section class="card" style="display:flex; flex-direction:column; gap:12px;">
      <div>
        <h2>Biblioteca de Ejercicios (${filtered.length})</h2>
        <p style="font-size:0.86rem; color:var(--text-muted); margin-top:3px;">
          Toca cualquier ejercicio para ver su <strong>vídeo animado guiado</strong> y sus trucos con objetos de casa.
        </p>
      </div>

      <input id="vf-ex-search" class="text-input" type="search" placeholder="Buscar: sentadilla, botellas, silla, espalda..." value="${escapeHtml(exFilterSearch)}" />

      <div class="filter-scroll" id="vf-muscle-filters">
        ${muscles.map((m) => `
          <button type="button" class="filter-chip ${exFilterMuscle === m ? 'active' : ''}" data-muscle="${m}">${m}</button>
        `).join('')}
      </div>

      <label style="display:inline-flex; align-items:center; gap:10px; font-size:0.86rem; font-weight:700; cursor:pointer;">
        <input type="checkbox" id="vf-senior-filter" ${exFilterSeniorOnly ? 'checked' : ''} style="width:18px; height:18px; accent-color:var(--primary);" />
        Mostrar solo ejercicios de cero impacto aptos para mayores (+60 años)
      </label>
    </section>

    <section class="exercise-grid">
      ${filtered.map((ex) => `
        <article class="ex-card" data-open-ex="${ex.id}">
          <div class="ex-card-top">
            <div>
              <h4>${escapeHtml(ex.name)}</h4>
              <div class="ex-tags-row">
                <span class="badge primary">${escapeHtml(ex.muscleGroup)}</span>
                <span class="badge">Impacto ${escapeHtml(ex.impact)}</span>
                ${ex.ageGroups.includes('senior') ? '<span class="badge info">Apto +60</span>' : ''}
              </div>
            </div>
            <span class="badge accent">▶ Vídeo</span>
          </div>
          <div class="ex-home-pill">
            <strong>🏠 En casa:</strong> ${escapeHtml(ex.householdShort)}
          </div>
        </article>
      `).join('')}
    </section>
  `;
}

function renderProgresoTab() {
  const { profile, history, streak, badges, weightLog } = state;
  const weekly = getWeeklyStats(state);
  const totalSessions = history.length;
  const totalMinutes = Math.round(history.reduce((s, h) => s + (h.durationSec || 0), 0) / 60);
  const totalCalories = history.reduce((s, h) => s + (h.calories || 0), 0);
  const goalObj = GOALS[profile.goal] || GOALS.maintenance;

  return `
    <section class="kpi-strip">
      <div class="kpi-card">
        <span class="kpi-val">${totalSessions}</span>
        <span class="kpi-lbl">Sesiones totales</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-val">${totalMinutes}m</span>
        <span class="kpi-lbl">Tiempo activo</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-val">${totalCalories}</span>
        <span class="kpi-lbl">Kcal totales</span>
      </div>
    </section>

    <section class="card">
      <div class="card-title-row">
        <h3>📊 Actividad últimos 7 días</h3>
        <span class="badge primary">${weekly.totalMinutes} min · 🔥 Mejor racha: ${streak.best}</span>
      </div>
      <canvas id="vf-weekly-chart" class="chart-canvas"></canvas>
    </section>

    <section class="card">
      <div class="card-title-row">
        <h3>⚖️ Evolución hacia tu meta (${goalObj.shortLabel})</h3>
        <span class="badge info">Meta: ${profile.targetWeight} kg</span>
      </div>
      <canvas id="vf-weight-chart" class="chart-canvas"></canvas>
      <form class="weight-log-form" id="vf-weight-form">
        <input id="vf-weight-input" class="text-input" type="number" step="0.1" min="30" max="220" placeholder="Tu peso hoy (kg)" value="${profile.currentWeight}" />
        <button class="btn-primary-sm" type="submit">Guardar peso</button>
      </form>
      <p style="font-size:0.78rem; color:var(--text-soft); margin-top:8px;">
        Actual: <strong>${profile.currentWeight} kg</strong> · 1 registro diario guardado localmente (${weightLog.length} ${weightLog.length === 1 ? 'día' : 'días'}).
      </p>
    </section>

    <section class="card">
      <div class="card-title-row">
        <h3>🏅 Logros desbloqueados</h3>
        <span class="badge primary">${badges.length} / ${BADGE_DEFINITIONS.length}</span>
      </div>
      <div class="badges-grid">
        ${BADGE_DEFINITIONS.map((b) => {
          const ok = badges.includes(b.id);
          return `
            <div class="badge-tile ${ok ? 'unlocked' : ''}">
              <span class="badge-tile-icon">${b.icon}</span>
              <div>
                <strong>${escapeHtml(b.name)}</strong>
                <span>${escapeHtml(b.desc)}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>

    <section class="card">
      <div class="card-title-row">
        <h3>🕒 Historial reciente</h3>
        <span class="badge">${history.length} guardados</span>
      </div>
      ${history.length === 0 ? `
        <p style="font-size:0.88rem; color:var(--text-muted);">
          Todavía no has completado ninguna sesión. ¡Empieza tu Día 1 en la pestaña Hoy y verás aquí todo tu historial local!
        </p>
      ` : `
        <div class="history-list">
          ${history.slice(0, 12).map((h) => `
            <div class="history-row">
              <div>
                <strong>${escapeHtml(h.title)}</strong>
                <small>${escapeHtml(h.dateISO)} · ${Math.max(1, Math.round(h.durationSec / 60))} min · ~${h.calories} kcal</small>
              </div>
              <span class="badge primary">${escapeHtml(h.rating || 'Hecho')}</span>
            </div>
          `).join('')}
        </div>
      `}
    </section>
  `;
}

function renderPerfilTab() {
  const { profile, preferences } = state;
  const cohort = AGE_GROUPS[profile.ageGroup] || AGE_GROUPS.adult;

  return `
    <section class="card" style="display:flex; flex-direction:column; gap:14px;">
      <div class="card-title-row" style="margin-bottom:0;">
        <div>
          <h2>Perfil de ${escapeHtml(profile.name)}</h2>
          <p style="font-size:0.84rem; color:var(--text-muted); margin-top:3px;">
            Grupo activo: <strong>${cohort.label} (${cohort.range})</strong> · ${cohort.badge}
          </p>
        </div>
      </div>

      <form id="vf-profile-form" style="display:flex; flex-direction:column; gap:12px;">
        <div class="two-col-inputs">
          <div class="field-group">
            <label class="field-label" for="pf-name">Nombre</label>
            <input id="pf-name" class="text-input" type="text" value="${escapeHtml(profile.name)}" />
          </div>
          <div class="field-group">
            <label class="field-label" for="pf-age">Edad (años)</label>
            <input id="pf-age" class="text-input" type="number" min="15" max="95" value="${profile.age}" />
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="pf-goal">Objetivo principal</label>
          <select id="pf-goal" class="text-input">
            <option value="fat_loss" ${profile.goal === 'fat_loss' ? 'selected' : ''}>🔥 Pérdida de grasa</option>
            <option value="muscle_gain" ${profile.goal === 'muscle_gain' ? 'selected' : ''}>💪 Ganancia muscular</option>
            <option value="maintenance" ${profile.goal === 'maintenance' ? 'selected' : ''}>🌿 Mantenimiento y Salud</option>
          </select>
        </div>

        <div class="two-col-inputs">
          <div class="field-group">
            <label class="field-label" for="pf-level">Nivel</label>
            <select id="pf-level" class="text-input">
              <option value="beginner" ${profile.level === 'beginner' ? 'selected' : ''}>Principiante</option>
              <option value="intermediate" ${profile.level === 'intermediate' ? 'selected' : ''}>Intermedio</option>
              <option value="advanced" ${profile.level === 'advanced' ? 'selected' : ''}>Avanzado</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="pf-days">Días / semana</label>
            <select id="pf-days" class="text-input">
              ${[3, 4, 5, 6].map((d) => `<option value="${d}" ${Number(profile.daysPerWeek) === d ? 'selected' : ''}>${d} días</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="two-col-inputs">
          <div class="field-group">
            <label class="field-label" for="pf-weight">Peso actual (kg)</label>
            <input id="pf-weight" class="text-input" type="number" step="0.5" value="${profile.currentWeight}" />
          </div>
          <div class="field-group">
            <label class="field-label" for="pf-target">Peso meta (kg)</label>
            <input id="pf-target" class="text-input" type="number" step="0.5" value="${profile.targetWeight}" />
          </div>
        </div>

        <button class="btn-primary-sm" type="submit">Guardar cambios y recalcular plan ✓</button>
      </form>
    </section>

    <section class="card">
      <div class="card-title-row">
        <h3>⚙️ Accesibilidad y Preferencias</h3>
      </div>
      <div class="settings-list">
        <div class="setting-row">
          <div>
            <strong>🔎 Modo Texto Grande (ideal +60 años)</strong>
            <small>Aumenta el tamaño de letras y botones para lectura cómoda</small>
          </div>
          <button type="button" role="switch" aria-checked="${preferences.textSize === 'large' ? 'true' : 'false'}" class="switch-btn ${preferences.textSize === 'large' ? 'on' : ''}" id="pf-toggle-text" aria-label="Cambiar tamaño de texto"></button>
        </div>

        <div class="setting-row">
          <div>
            <strong>🌙 Modo Oscuro</strong>
            <small>Reduce brillo en habitaciones con poca luz</small>
          </div>
          <button type="button" role="switch" aria-checked="${preferences.theme === 'dark' ? 'true' : 'false'}" class="switch-btn ${preferences.theme === 'dark' ? 'on' : ''}" id="pf-toggle-theme" aria-label="Cambiar tema oscuro"></button>
        </div>

        <div class="setting-row">
          <div>
            <strong>🗣️ Entrenador por voz en español</strong>
            <small>Avisa de ejercicios, objetos caseros y mitad de tiempo</small>
          </div>
          <button type="button" role="switch" aria-checked="${preferences.voiceCoach ? 'true' : 'false'}" class="switch-btn ${preferences.voiceCoach ? 'on' : ''}" id="pf-toggle-voice" aria-label="Activar o desactivar voz"></button>
        </div>

        <div class="setting-row">
          <div>
            <strong>🔔 Sonidos de temporizador</strong>
            <small>Pitidos 3-2-1 al empezar, cambiar ejercicio y descansar</small>
          </div>
          <button type="button" role="switch" aria-checked="${preferences.soundFx ? 'true' : 'false'}" class="switch-btn ${preferences.soundFx ? 'on' : ''}" id="pf-toggle-sound" aria-label="Activar o desactivar sonidos"></button>
        </div>
      </div>
    </section>

    <section class="card" style="display:flex; flex-direction:column; gap:10px;">
      <div class="card-title-row" style="margin-bottom:0;">
        <h3>📱 App en tu móvil y Copia Local</h3>
      </div>
      <button class="btn-primary-sm" id="pf-install-guide" type="button">
        📲 Cómo instalar acceso directo en Android / iPhone
      </button>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <button class="btn-outline" id="pf-export-btn" type="button">⬇ Exportar datos</button>
        <label class="btn-outline" style="cursor:pointer;">
          ⬆ Importar copia
          <input type="file" id="pf-import-input" accept="application/json" class="hidden" />
        </label>
      </div>
      <button class="btn-danger-outline" id="pf-reset-btn" type="button">
        Reiniciar app y borrar datos locales
      </button>
    </section>
  `;
}

// ==========================================================================
// MAIN RENDER & EVENT BINDING
// ==========================================================================
function render() {
  applyThemeAndAccessibility();

  if (!state.onboarded) {
    renderOnboarding();
    return;
  }

  const plan = generate28DayPlan(state.profile);
  const cohort = AGE_GROUPS[state.profile.ageGroup] || AGE_GROUPS.adult;

  let tabContent = '';
  if (currentTab === 'hoy') tabContent = renderHoyTab(plan);
  else if (currentTab === 'plan') tabContent = renderPlanTab(plan);
  else if (currentTab === 'ejercicios') tabContent = renderExercisesTab();
  else if (currentTab === 'progreso') tabContent = renderProgresoTab();
  else if (currentTab === 'perfil') tabContent = renderPerfilTab();

  appRoot.innerHTML = `
    <div class="app-shell">
      <header class="app-header">
        <div class="app-header-inner">
          <div class="brand-lockup">
            <img src="./icons/icon.svg" alt="VitalFit" class="brand-logo" />
            <div>
              <span class="brand-name">VitalFit</span>
              <span class="brand-sub">Hola, ${escapeHtml(state.profile.name)} · ${cohort.shortRange}</span>
            </div>
          </div>
          <div class="header-actions">
            ${!pwaManager.isStandalone ? `
              <button class="header-pill" id="vf-hdr-install" type="button">📲 Instalar</button>
            ` : ''}
            <button class="icon-btn" id="vf-hdr-theme" aria-label="Cambiar modo claro u oscuro" title="Cambiar tema">
              ${state.preferences.theme === 'dark' ? '☀️' : '🌙'}
            </button>
          </div>
        </div>
      </header>

      <main class="app-main">
        ${tabContent}
      </main>

      <nav class="bottom-nav" aria-label="Navegación principal">
        <div class="bottom-nav-inner">
          <button class="nav-item ${currentTab === 'hoy' ? 'active' : ''}" data-tab="hoy" type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><polygon points="6 4 20 12 6 20 6 4"/></svg>
            <span>Hoy</span>
          </button>
          <button class="nav-item ${currentTab === 'plan' ? 'active' : ''}" data-tab="plan" type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            <span>Plan</span>
          </button>
          <button class="nav-item ${currentTab === 'ejercicios' ? 'active' : ''}" data-tab="ejercicios" type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M6.5 6.5h11M6.5 17.5h11M4 10v4M20 10v4M7 8v8M17 8v8"/></svg>
            <span>Ejercicios</span>
          </button>
          <button class="nav-item ${currentTab === 'progreso' ? 'active' : ''}" data-tab="progreso" type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
            <span>Progreso</span>
          </button>
          <button class="nav-item ${currentTab === 'perfil' ? 'active' : ''}" data-tab="perfil" type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/></svg>
            <span>Perfil</span>
          </button>
        </div>
      </nav>
    </div>
  `;

  bindAppEvents(plan);
}

function bindAppEvents(plan) {
  // Bottom nav
  appRoot.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentTab = btn.dataset.tab;
      window.scrollTo({ top: 0, behavior: 'instant' });
      render();
    });
  });

  // Header buttons
  const hdrInstall = appRoot.querySelector('#vf-hdr-install');
  if (hdrInstall) hdrInstall.addEventListener('click', openInstallModal);

  const hdrTheme = appRoot.querySelector('#vf-hdr-theme');
  if (hdrTheme) {
    hdrTheme.addEventListener('click', () => {
      state.preferences.theme = state.preferences.theme === 'dark' ? 'light' : 'dark';
      saveState(state);
      render();
    });
  }

  // HOY tab
  if (currentTab === 'hoy') {
    const todayDay = plan.days.find((d) => d.dayNumber === state.program.currentDay) || plan.days[0];
    const openInstall = appRoot.querySelector('#vf-open-install');
    if (openInstall) openInstall.addEventListener('click', openInstallModal);

    appRoot.querySelector('#vf-start-today')?.addEventListener('click', () => openWorkoutSession(todayDay));
    appRoot.querySelector('#vf-preview-today')?.addEventListener('click', () => openSessionPreviewModal(todayDay));
    appRoot.querySelector('#vf-express-workout')?.addEventListener('click', () => {
      openWorkoutSession(buildExpressWorkout(state.profile));
    });
    appRoot.querySelector('#vf-go-plan')?.addEventListener('click', () => {
      currentTab = 'plan';
      render();
    });
    appRoot.querySelectorAll('[data-preview-ex]').forEach((row) => {
      row.addEventListener('click', () => {
        const ex = EXERCISES.find((e) => e.id === row.dataset.previewEx);
        if (ex) openExercisePreviewModal(ex);
      });
    });
  }

  // PLAN tab
  if (currentTab === 'plan') {
    appRoot.querySelectorAll('.day-card').forEach((card) => {
      card.addEventListener('click', () => {
        const num = Number(card.dataset.dayNum);
        const dayObj = plan.days.find((d) => d.dayNumber === num);
        if (dayObj) openSessionPreviewModal(dayObj);
      });
    });
  }

  // EJERCICIOS tab
  if (currentTab === 'ejercicios') {
    const searchIn = appRoot.querySelector('#vf-ex-search');
    searchIn?.addEventListener('input', () => {
      exFilterSearch = searchIn.value;
      const caret = searchIn.selectionStart;
      render();
      const nextIn = appRoot.querySelector('#vf-ex-search');
      if (nextIn) {
        nextIn.focus();
        nextIn.setSelectionRange(caret, caret);
      }
    });

    appRoot.querySelector('#vf-muscle-filters')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-chip');
      if (!btn) return;
      exFilterMuscle = btn.dataset.muscle;
      render();
    });

    appRoot.querySelector('#vf-senior-filter')?.addEventListener('change', (e) => {
      exFilterSeniorOnly = e.target.checked;
      render();
    });

    appRoot.querySelectorAll('[data-open-ex]').forEach((card) => {
      card.addEventListener('click', () => {
        const ex = EXERCISES.find((e) => e.id === card.dataset.openEx);
        if (ex) openExercisePreviewModal(ex);
      });
    });
  }

  // PROGRESO tab
  if (currentTab === 'progreso') {
    const weekly = getWeeklyStats(state);
    requestAnimationFrame(() => {
      drawWeeklyChart(appRoot.querySelector('#vf-weekly-chart'), weekly.days);
      drawWeightChart(appRoot.querySelector('#vf-weight-chart'), state.weightLog, state.profile.targetWeight);
    });

    appRoot.querySelector('#vf-weight-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = Number(appRoot.querySelector('#vf-weight-input').value);
      if (!val || val < 25 || val > 250) {
        showToast('Introduce un peso válido en kg.');
        return;
      }
      state = logWeightEntry(state, val);
      showToast(`Peso guardado: ${val} kg`);
      render();
    });
  }

  // PERFIL tab
  if (currentTab === 'perfil') {
    appRoot.querySelector('#vf-profile-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const age = Math.max(15, Math.min(95, Number(appRoot.querySelector('#pf-age').value) || 35));
      state.profile = {
        ...state.profile,
        name: appRoot.querySelector('#pf-name').value.trim() || 'Atleta',
        age,
        ageGroup: getAgeGroup(age),
        goal: appRoot.querySelector('#pf-goal').value,
        level: appRoot.querySelector('#pf-level').value,
        daysPerWeek: Number(appRoot.querySelector('#pf-days').value) || 4,
        currentWeight: Number(appRoot.querySelector('#pf-weight').value) || state.profile.currentWeight,
        targetWeight: Number(appRoot.querySelector('#pf-target').value) || state.profile.targetWeight,
      };
      saveState(state);
      showToast('Perfil actualizado y plan adaptado a tu edad.');
      render();
    });

    appRoot.querySelector('#pf-toggle-text')?.addEventListener('click', () => {
      state.preferences.textSize = state.preferences.textSize === 'large' ? 'normal' : 'large';
      saveState(state);
      render();
    });

    appRoot.querySelector('#pf-toggle-theme')?.addEventListener('click', () => {
      state.preferences.theme = state.preferences.theme === 'dark' ? 'light' : 'dark';
      saveState(state);
      render();
    });

    appRoot.querySelector('#pf-toggle-voice')?.addEventListener('click', () => {
      state.preferences.voiceCoach = !state.preferences.voiceCoach;
      saveState(state);
      render();
    });

    appRoot.querySelector('#pf-toggle-sound')?.addEventListener('click', () => {
      state.preferences.soundFx = !state.preferences.soundFx;
      saveState(state);
      render();
    });

    appRoot.querySelector('#pf-install-guide')?.addEventListener('click', openInstallModal);

    appRoot.querySelector('#pf-export-btn')?.addEventListener('click', () => {
      const data = exportBackupJSON(state);
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vitalfit-copia-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Copia de seguridad descargada.');
    });

    appRoot.querySelector('#pf-import-input')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          state = importBackupJSON(String(reader.result));
          showToast('Datos restaurados correctamente.');
          render();
        } catch (err) {
          showToast('Error al leer el archivo de copia.');
        }
      };
      reader.readAsText(file);
    });

    appRoot.querySelector('#pf-reset-btn')?.addEventListener('click', () => {
      if (!window.confirm('¿Seguro que deseas borrar todo tu historial y volver a empezar desde cero?')) return;
      state = resetAllData();
      onboardingStep = 1;
      showToast('Datos reiniciados.');
      render();
    });
  }
}

// ==========================================================================
// BOOTSTRAP
// ==========================================================================
pwaManager.init();
pwaManager.subscribe(() => {
  if (state.onboarded && !activePlayer) render();
});

// Support PWA home-screen shortcuts (#hoy, #progreso)
if (window.location.hash === '#progreso') currentTab = 'progreso';
if (window.location.hash === '#plan') currentTab = 'plan';

render();
