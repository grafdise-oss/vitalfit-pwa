// VitalFit Interactive Guided Workout Video Player
// Synchronizes Play/Pause timer, 60fps biomechanical video canvas, rep counter, rest intervals, Spanish voice cues, Wake Lock, and celebration summary.

import { ExerciseAnimator } from './animator.js';
import { audioCoach } from './audio.js';

function formatMMSS(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export class WorkoutPlayer {
  constructor(mountEl, { session, state, onComplete, onClose, onPreferenceChange }) {
    this.mountEl = mountEl;
    this.session = session;
    this.state = state;
    this.onComplete = onComplete;
    this.onClose = onClose;
    this.onPreferenceChange = onPreferenceChange;

    this.stepIndex = 0;
    this.phase = 'ready'; // 'ready' | 'prep' | 'work' | 'rest' | 'done'
    this.isPlaying = false;
    this.remainingSec = 0;
    this.totalStepSec = 0;
    this.repsDone = 0;
    this.totalElapsedSec = 0;
    this.halfwayAnnounced = false;
    this.lastBeepSecond = null;
    this.speed = state.preferences.tempoMultiplier || 1.0;
    this.selectedRating = 'perfecto';

    this.timerInterval = null;
    this.lastTickMs = null;
    this.animator = null;
    this.wakeLock = null;
    this.showInfoDrawer = false;

    audioCoach.configure({
      soundFx: state.preferences.soundFx,
      voiceCoach: state.preferences.voiceCoach,
    });

    this.initStep(0, 'ready');
    this.renderShell();
    this.mountAnimator();
    this.updateUI();
    this.requestWakeLock();
  }

  async requestWakeLock() {
    try {
      if ('wakeLock' in navigator) {
        this.wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch (e) {
      // Optional enhancement
    }
  }

  releaseWakeLock() {
    if (this.wakeLock) {
      try { this.wakeLock.release(); } catch (e) {}
      this.wakeLock = null;
    }
  }

  get currentStep() {
    return this.session.items[this.stepIndex];
  }

  initStep(index, phase = 'ready') {
    this.stepIndex = Math.max(0, Math.min(this.session.items.length - 1, index));
    const step = this.currentStep;
    this.phase = phase;
    this.repsDone = 0;
    this.halfwayAnnounced = false;
    this.lastBeepSecond = null;

    if (phase === 'prep') {
      this.totalStepSec = 3;
      this.remainingSec = 3;
    } else if (phase === 'rest') {
      this.totalStepSec = step.restSec || 25;
      this.remainingSec = this.totalStepSec;
    } else {
      this.totalStepSec = step.durationSec || 30;
      this.remainingSec = this.totalStepSec;
    }

    if (this.animator && step) {
      this.animator.setExercise(step.exercise, true);
      this.animator.setSpeed(this.speed);
    }
  }

  renderShell() {
    this.mountEl.innerHTML = `
      <div class="player-overlay" role="dialog" aria-modal="true" aria-label="Reproductor de entrenamiento guiado">
        <header class="player-topbar">
          <button class="icon-btn" id="vf-player-close" aria-label="Salir del entrenamiento">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
          <div class="player-topbar-meta">
            <span class="player-section-pill" id="vf-player-section"></span>
            <span class="player-progress-label" id="vf-player-counter"></span>
          </div>
          <div class="player-topbar-actions">
            <button class="icon-btn" id="vf-player-voice" aria-label="Activar o desactivar voz guía" title="Voz guía"></button>
            <button class="icon-btn" id="vf-player-sound" aria-label="Activar o desactivar sonidos" title="Sonidos"></button>
          </div>
        </header>

        <div class="player-overall-track">
          <div class="player-overall-fill" id="vf-player-overall-fill"></div>
        </div>

        <main class="player-body" id="vf-player-main">
          <!-- VIDEO / ANIMATED COACH STAGE -->
          <section class="player-stage-card">
            <div class="player-canvas-wrap">
              <canvas id="vf-player-canvas" class="player-canvas"></canvas>
              <div class="player-prep-overlay hidden" id="vf-player-prep">
                <span class="prep-label">PREPÁRATE</span>
                <span class="prep-number" id="vf-prep-num">3</span>
              </div>
              <div class="player-paused-pill hidden" id="vf-player-paused-pill">EN PAUSA · PULSA PLAY</div>
            </div>

            <div class="player-stage-footer">
              <div>
                <h2 class="player-ex-title" id="vf-player-title"></h2>
                <p class="player-ex-sub" id="vf-player-sub"></p>
              </div>
              <button class="chip-btn" id="vf-player-info-toggle" type="button">
                <span>Técnica</span>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
              </button>
            </div>
          </section>

          <!-- HOUSEHOLD ALTERNATIVE BANNER -->
          <section class="player-home-tip" id="vf-player-home-tip"></section>

          <!-- LIVE TIMER & REPS HUD -->
          <section class="player-hud">
            <div class="player-ring-wrap">
              <svg class="player-ring" viewBox="0 0 120 120">
                <circle class="ring-bg" cx="60" cy="60" r="52"></circle>
                <circle class="ring-fg" id="vf-player-ring-fg" cx="60" cy="60" r="52"></circle>
              </svg>
              <div class="player-ring-center">
                <span class="player-time-val" id="vf-player-time">00:30</span>
                <span class="player-time-sub" id="vf-player-time-label">TIEMPO</span>
              </div>
            </div>

            <div class="player-hud-stats">
              <div class="hud-stat-box">
                <span class="hud-stat-label">REPETICIONES</span>
                <strong class="hud-stat-value" id="vf-player-reps">—</strong>
              </div>
              <div class="hud-stat-box">
                <span class="hud-stat-label">RITMO VÍDEO</span>
                <div class="speed-pills" id="vf-speed-pills">
                  <button type="button" data-speed="0.75" class="speed-pill">0.75x</button>
                  <button type="button" data-speed="1" class="speed-pill">1x</button>
                  <button type="button" data-speed="1.25" class="speed-pill">1.25x</button>
                </div>
              </div>
            </div>
          </section>

          <!-- PRIMARY PLAYBACK CONTROLS -->
          <section class="player-controls">
            <button class="ctrl-btn secondary" id="vf-btn-prev" aria-label="Ejercicio anterior">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>
            </button>

            <button class="ctrl-btn primary-play" id="vf-btn-play" aria-label="Play o Pausa">
              <span id="vf-btn-play-icon"></span>
              <span id="vf-btn-play-label">PLAY</span>
            </button>

            <button class="ctrl-btn secondary" id="vf-btn-next" aria-label="Siguiente ejercicio">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg>
            </button>
          </section>

          <!-- REST EXTRA CONTROLS -->
          <section class="player-rest-actions hidden" id="vf-rest-actions">
            <button class="btn-outline" id="vf-rest-plus15" type="button">+15 seg descanso</button>
            <button class="btn-primary-sm" id="vf-rest-skip" type="button">Saltar descanso →</button>
          </section>

          <!-- COLLAPSIBLE TECHNIQUE & YOUTUBE REFERENCE DRAWER -->
          <section class="player-info-drawer hidden" id="vf-player-info-drawer"></section>
        </main>
      </div>
    `;

    this.bindEvents();
  }

  mountAnimator() {
    const canvas = this.mountEl.querySelector('#vf-player-canvas');
    if (!canvas) return;
    this.animator = new ExerciseAnimator(canvas, {
      exercise: this.currentStep.exercise,
      speed: this.speed,
      onRepComplete: () => {
        if (this.phase === 'work' && this.isPlaying) {
          this.repsDone += 1;
          audioCoach.beepRep();
          this.updateHUDOnly();
        }
      },
    });
    this._onResize = () => this.animator?.resize();
    window.addEventListener('resize', this._onResize);
  }

  bindEvents() {
    const q = (sel) => this.mountEl.querySelector(sel);

    q('#vf-player-close').addEventListener('click', () => {
      if (this.totalElapsedSec > 15 && this.phase !== 'done') {
        if (!window.confirm('¿Seguro que quieres salir del entrenamiento actual?')) return;
      }
      this.destroy();
      if (this.onClose) this.onClose();
    });

    q('#vf-btn-play').addEventListener('click', () => this.togglePlay());
    q('#vf-btn-prev').addEventListener('click', () => this.goPrev());
    q('#vf-btn-next').addEventListener('click', () => this.goNext());

    q('#vf-rest-plus15').addEventListener('click', () => {
      this.remainingSec += 15;
      this.totalStepSec += 15;
      this.updateHUDOnly();
    });
    q('#vf-rest-skip').addEventListener('click', () => {
      this.advanceAfterRest();
    });

    q('#vf-player-info-toggle').addEventListener('click', () => {
      this.showInfoDrawer = !this.showInfoDrawer;
      q('#vf-player-info-drawer').classList.toggle('hidden', !this.showInfoDrawer);
    });

    q('#vf-player-voice').addEventListener('click', () => {
      const nextVal = !audioCoach.voiceEnabled;
      audioCoach.configure({ voiceCoach: nextVal });
      if (!nextVal) audioCoach.stopSpeech();
      if (this.onPreferenceChange) this.onPreferenceChange({ voiceCoach: nextVal });
      this.updateTopIcons();
    });

    q('#vf-player-sound').addEventListener('click', () => {
      const nextVal = !audioCoach.soundEnabled;
      audioCoach.configure({ soundFx: nextVal });
      if (this.onPreferenceChange) this.onPreferenceChange({ soundFx: nextVal });
      this.updateTopIcons();
    });

    q('#vf-speed-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('.speed-pill');
      if (!btn) return;
      this.speed = Number(btn.dataset.speed) || 1;
      this.animator?.setSpeed(this.speed);
      if (this.onPreferenceChange) this.onPreferenceChange({ tempoMultiplier: this.speed });
      this.updateSpeedPills();
    });
  }

  togglePlay() {
    audioCoach.unlock();
    if (this.phase === 'done') return;

    if (!this.isPlaying) {
      this.isPlaying = true;
      if (this.phase === 'ready') {
        // Start with quick 3-2-1 prep countdown!
        this.initStep(this.stepIndex, 'prep');
        const ex = this.currentStep.exercise;
        const tip = ex.needsWeight ? ` Prepara: ${ex.householdShort}.` : '';
        audioCoach.speak(`Prepárate para ${ex.name}.${tip}`);
      }
      if (this.phase === 'work') {
        this.animator?.play();
      }
      this.startTimerLoop();
    } else {
      this.isPlaying = false;
      this.stopTimerLoop();
      this.animator?.pause();
      audioCoach.stopSpeech();
    }
    this.updateUI();
  }

  startTimerLoop() {
    this.stopTimerLoop();
    this.lastTickMs = performance.now();
    this.timerInterval = setInterval(() => {
      if (!this.isPlaying) return;
      const now = performance.now();
      const dt = (now - this.lastTickMs) / 1000;
      this.lastTickMs = now;

      this.remainingSec -= dt;
      if (this.phase === 'work') {
        this.totalElapsedSec += dt;
      }

      const ceilSec = Math.ceil(this.remainingSec);

      // Countdown beeps on 3, 2, 1
      if (ceilSec <= 3 && ceilSec >= 1 && ceilSec !== this.lastBeepSecond) {
        this.lastBeepSecond = ceilSec;
        audioCoach.beepCountdown();
        if (this.phase === 'prep') {
          const prepNum = this.mountEl.querySelector('#vf-prep-num');
          if (prepNum) prepNum.textContent = String(ceilSec);
        }
      }

      // Halfway encouragement on work phases >= 20s
      if (
        this.phase === 'work' &&
        !this.halfwayAnnounced &&
        this.totalStepSec >= 20 &&
        this.remainingSec <= this.totalStepSec / 2
      ) {
        this.halfwayAnnounced = true;
        audioCoach.speak('¡Mitad del tiempo, muy bien!', false);
      }

      if (this.remainingSec <= 0) {
        this.handlePhaseEnd();
      } else {
        this.updateHUDOnly();
      }
    }, 100);
  }

  stopTimerLoop() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  handlePhaseEnd() {
    if (this.phase === 'prep') {
      this.phase = 'work';
      this.totalStepSec = this.currentStep.durationSec;
      this.remainingSec = this.totalStepSec;
      this.repsDone = 0;
      this.lastBeepSecond = null;
      audioCoach.beepGo();
      audioCoach.speak('¡Empezamos!', true);
      this.animator?.setExercise(this.currentStep.exercise, true);
      this.animator?.play();
      this.updateUI();
    } else if (this.phase === 'work') {
      if (this.stepIndex >= this.session.items.length - 1) {
        this.finishWorkout();
      } else {
        this.phase = 'rest';
        this.totalStepSec = this.currentStep.restSec || 25;
        this.remainingSec = this.totalStepSec;
        this.lastBeepSecond = null;
        this.animator?.pause();
        // Preview NEXT exercise silently while resting!
        const nextStep = this.session.items[this.stepIndex + 1];
        if (nextStep) {
          this.animator?.setExercise(nextStep.exercise, true);
          this.animator?.play();
          audioCoach.beepRest();
          audioCoach.speak(`Descansa ${this.totalStepSec} segundos. Siguiente: ${nextStep.exercise.name}.`, true);
        }
        this.updateUI();
      }
    } else if (this.phase === 'rest') {
      this.advanceAfterRest();
    }
  }

  advanceAfterRest() {
    if (this.stepIndex < this.session.items.length - 1) {
      this.stepIndex += 1;
      this.phase = 'work';
      this.totalStepSec = this.currentStep.durationSec;
      this.remainingSec = this.totalStepSec;
      this.repsDone = 0;
      this.halfwayAnnounced = false;
      this.lastBeepSecond = null;
      audioCoach.beepGo();
      audioCoach.speak(`¡Vamos! ${this.currentStep.exercise.name}`, true);
      this.animator?.setExercise(this.currentStep.exercise, true);
      if (this.isPlaying) this.animator?.play();
      this.updateUI();
    } else {
      this.finishWorkout();
    }
  }

  goPrev() {
    audioCoach.unlock();
    const prevIdx = Math.max(0, this.stepIndex - 1);
    this.initStep(prevIdx, this.isPlaying ? 'work' : 'ready');
    if (this.isPlaying) this.animator?.play();
    this.updateUI();
  }

  goNext() {
    audioCoach.unlock();
    if (this.stepIndex >= this.session.items.length - 1) {
      this.finishWorkout();
      return;
    }
    this.initStep(this.stepIndex + 1, this.isPlaying ? 'work' : 'ready');
    if (this.isPlaying) this.animator?.play();
    this.updateUI();
  }

  updateTopIcons() {
    const vBtn = this.mountEl.querySelector('#vf-player-voice');
    const sBtn = this.mountEl.querySelector('#vf-player-sound');
    if (vBtn) {
      vBtn.classList.toggle('active-toggle', audioCoach.voiceEnabled);
      vBtn.innerHTML = audioCoach.voiceEnabled
        ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/></svg>'
        : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" y1="2" x2="22" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2M5 10v2a7 7 0 0 0 12 5M15 9.34V5a3 3 0 0 0-5.68-1.33"/></svg>';
    }
    if (sBtn) {
      sBtn.classList.toggle('active-toggle', audioCoach.soundEnabled);
      sBtn.innerHTML = audioCoach.soundEnabled
        ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>'
        : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
    }
  }

  updateSpeedPills() {
    this.mountEl.querySelectorAll('.speed-pill').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.speed) === Number(this.speed));
    });
  }

  updateHUDOnly() {
    const step = this.phase === 'rest'
      ? (this.session.items[this.stepIndex + 1] || this.currentStep)
      : this.currentStep;

    const timeEl = this.mountEl.querySelector('#vf-player-time');
    const timeLabel = this.mountEl.querySelector('#vf-player-time-label');
    const ringEl = this.mountEl.querySelector('#vf-player-ring-fg');
    const repsEl = this.mountEl.querySelector('#vf-player-reps');

    if (timeEl) timeEl.textContent = formatMMSS(this.remainingSec);
    if (timeLabel) {
      timeLabel.textContent = this.phase === 'rest' ? 'DESCANSO' : this.phase === 'prep' ? 'PREPÁRATE' : 'RESTANTE';
    }

    if (ringEl) {
      const circ = 2 * Math.PI * 52;
      const ratio = this.totalStepSec > 0 ? Math.max(0, Math.min(1, this.remainingSec / this.totalStepSec)) : 1;
      ringEl.style.strokeDasharray = `${circ}`;
      ringEl.style.strokeDashoffset = `${circ * (1 - ratio)}`;
      ringEl.classList.toggle('rest-mode', this.phase === 'rest');
    }

    if (repsEl && step) {
      if (this.phase === 'rest') {
        repsEl.textContent = 'Respira';
      } else if (step.mode === 'reps' && step.reps) {
        repsEl.textContent = `${Math.min(this.repsDone, step.reps)} / ${step.reps}`;
      } else {
        repsEl.textContent = 'Por tiempo';
      }
    }
  }

  updateUI() {
    if (this.phase === 'done') return;
    const isRest = this.phase === 'rest';
    const displayStep = isRest
      ? (this.session.items[this.stepIndex + 1] || this.currentStep)
      : this.currentStep;
    const ex = displayStep.exercise;

    const q = (sel) => this.mountEl.querySelector(sel);

    q('#vf-player-section').textContent = isRest
      ? 'DESCANSO · SIGUIENTE'
      : `${displayStep.sectionLabel}${displayStep.totalRounds > 1 ? ` · Serie ${displayStep.round}/${displayStep.totalRounds}` : ''}`;

    q('#vf-player-counter').textContent = `${this.stepIndex + 1} / ${this.session.items.length}`;

    const overallPct = ((this.stepIndex + (isRest ? 0.8 : 0.2)) / this.session.items.length) * 100;
    q('#vf-player-overall-fill').style.width = `${Math.min(100, overallPct)}%`;

    q('#vf-player-title').textContent = isRest ? `Siguiente: ${ex.name}` : ex.name;
    q('#vf-player-sub').textContent = displayStep.mode === 'reps'
      ? `Objetivo: ${displayStep.reps} repeticiones (~${displayStep.durationSec}s) · Impacto ${ex.impact}`
      : `Duración: ${displayStep.durationSec} segundos · Impacto ${ex.impact}`;

    // Household tip banner
    const tipBox = q('#vf-player-home-tip');
    tipBox.innerHTML = `
      <span class="tip-badge">${ex.needsWeight ? '🏠 Peso casero' : '🏠 En casa'}</span>
      <span class="tip-text"><strong>${ex.householdShort}:</strong> ${ex.householdTip}</span>
    `;

    // Technique drawer content
    const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(ex.youtubeQuery)}`;
    q('#vf-player-info-drawer').innerHTML = `
      <div class="info-drawer-card">
        <h4>Cómo realizarlo paso a paso</h4>
        <ol class="step-list">${ex.steps.map((s) => `<li>${s}</li>`).join('')}</ol>
        <div class="info-cues-grid">
          <div class="cue-pill"><strong>🌬️ Respiración:</strong> ${ex.breathing}</div>
          <div class="cue-pill"><strong>🛡️ Seguridad:</strong> ${ex.safetyTip}</div>
        </div>
        <a class="yt-ref-link" href="${ytUrl}" target="_blank" rel="noopener noreferrer">
          ▶ Ver vídeo tutorial extra en YouTube ↗
        </a>
      </div>
    `;

    // Overlays
    q('#vf-player-prep').classList.toggle('hidden', this.phase !== 'prep');
    q('#vf-player-paused-pill').classList.toggle('hidden', this.isPlaying || this.phase === 'prep');
    q('#vf-rest-actions').classList.toggle('hidden', !isRest);

    // Play/Pause button
    const playIcon = q('#vf-btn-play-icon');
    const playLabel = q('#vf-btn-play-label');
    if (this.isPlaying) {
      playIcon.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
      playLabel.textContent = 'PAUSA';
    } else {
      playIcon.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
      playLabel.textContent = this.phase === 'ready' ? 'EMPEZAR' : 'SEGUIR';
    }

    this.updateTopIcons();
    this.updateSpeedPills();
    this.updateHUDOnly();
  }

  finishWorkout() {
    this.phase = 'done';
    this.isPlaying = false;
    this.stopTimerLoop();
    this.animator?.destroy();
    this.animator = null;
    audioCoach.beepFinish();
    audioCoach.speak(`¡Enhorabuena ${this.state.profile.name}! Has completado tu entrenamiento de hoy.`, true);

    const realDuration = Math.max(60, Math.round(this.totalElapsedSec || this.session.estimatedSeconds));
    const ratio = Math.min(1.4, Math.max(0.4, realDuration / (this.session.estimatedSeconds || 600)));
    const earnedCals = Math.max(20, Math.round((this.session.estimatedCalories || 90) * ratio));

    const main = this.mountEl.querySelector('#vf-player-main');
    this.mountEl.querySelector('#vf-player-overall-fill').style.width = '100%';
    this.mountEl.querySelector('#vf-player-section').textContent = '¡SESIÓN COMPLETADA!';

    main.innerHTML = `
      <section class="finish-card">
        <div class="finish-confetti-wrap">
          <div class="finish-trophy">🏆</div>
          <h2>¡Bravo, ${this.state.profile.name}!</h2>
          <p class="finish-sub">${this.session.title} completada y lista para guardar en tu móvil.</p>
        </div>

        <div class="finish-stats-grid">
          <div class="finish-stat">
            <span class="finish-stat-val">${Math.max(1, Math.round(realDuration / 60))} min</span>
            <span class="finish-stat-lbl">Tiempo activo</span>
          </div>
          <div class="finish-stat">
            <span class="finish-stat-val">~${earnedCals} kcal</span>
            <span class="finish-stat-lbl">Energía quemada</span>
          </div>
          <div class="finish-stat">
            <span class="finish-stat-val">${this.session.items.length}</span>
            <span class="finish-stat-lbl">Bloques hechos</span>
          </div>
        </div>

        <div class="finish-rating">
          <p>¿Cómo te has sentido hoy?</p>
          <div class="rating-row" id="vf-rating-row">
            <button type="button" class="rating-chip" data-rating="suave">😊 Suave</button>
            <button type="button" class="rating-chip active" data-rating="perfecto">💪 Perfecto</button>
            <button type="button" class="rating-chip" data-rating="intenso">🔥 Intenso</button>
          </div>
        </div>

        <button class="btn-primary-lg" id="vf-save-finish" type="button">
          Guardar progreso en mi móvil ✓
        </button>
      </section>
    `;

    main.querySelector('#vf-rating-row').addEventListener('click', (e) => {
      const btn = e.target.closest('.rating-chip');
      if (!btn) return;
      this.selectedRating = btn.dataset.rating;
      main.querySelectorAll('.rating-chip').forEach((b) => b.classList.toggle('active', b === btn));
    });

    main.querySelector('#vf-save-finish').addEventListener('click', () => {
      const summary = {
        dayNumber: this.session.dayNumber || null,
        title: this.session.title,
        durationSec: realDuration,
        calories: earnedCals,
        exercisesCount: this.session.items.length,
        rating: this.selectedRating,
      };
      this.destroy();
      if (this.onComplete) this.onComplete(summary);
    });
  }

  destroy() {
    this.stopTimerLoop();
    this.animator?.destroy();
    this.animator = null;
    audioCoach.stopSpeech();
    this.releaseWakeLock();
    if (this._onResize) window.removeEventListener('resize', this._onResize);
    this.mountEl.innerHTML = '';
  }
}
