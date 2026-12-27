// VitalFit Studio-Grade Volumetric 2.5D Anatomical Exercise Animator (60fps HTML5 Canvas)
// Sculpted Bezier muscle contours, directional 3D cylindrical shading, rim lighting,
// realistic athletic apparel, face/hair profiles, animated muscle-activation glow,
// sunlit home-studio backdrop, and detailed household props (water bottles, 5L jug, bags, chair, towel, mat).

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function repWave(p, holdTop = 0.14) {
  const half = (1 - holdTop) / 2;
  if (p < half) return easeInOut(p / half);
  if (p < half + holdTop) return 1;
  return easeInOut(1 - (p - half - holdTop) / half);
}

function solve2BoneIK(ax, ay, bx, by, L1, L2, bendDir = 1) {
  const dx = bx - ax;
  const dy = by - ay;
  let dist = Math.hypot(dx, dy);
  const maxD = L1 + L2 - 0.001;
  const minD = Math.abs(L1 - L2) + 0.001;
  dist = Math.max(minD, Math.min(maxD, dist));

  const baseAngle = Math.atan2(dy, dx);
  const cosAngle = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist);
  const angle = Math.acos(Math.max(-1, Math.min(1, cosAngle)));
  const jointAngle = baseAngle + bendDir * angle;

  return {
    x: ax + Math.cos(jointAngle) * L1,
    y: ay + Math.sin(jointAngle) * L1,
  };
}

// Color palettes for sculpted front vs. back limbs (adds strong 3D depth separation)
const PALETTE = {
  skinFront: { hi: '#fbd3a8', mid: '#eab07d', sh: '#b87a4b', rim: '#ffecd4' },
  skinBack:  { hi: '#d69c6d', mid: '#b97e52', sh: '#875432', rim: '#eab07d' },
  shirtFront:{ hi: '#2dd4bf', mid: '#0d9488', sh: '#0f5c57', rim: '#99f6e4' },
  shirtBack: { hi: '#14b8a6', mid: '#0f766e', sh: '#0a4442', rim: '#5eead4' },
  pantsFront:{ hi: '#64748b', mid: '#3b4d63', sh: '#1e293b', rim: '#cbd5e1' },
  pantsBack: { hi: '#475569', mid: '#29374a', sh: '#152030', rim: '#94a3b8' },
  muscleGlow:{ hi: '#fb923c', mid: '#f97316', sh: '#ea580c' },
};

export class ExerciseAnimator {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.exercise = options.exercise || null;
    this.playing = false;
    this.speed = options.speed || 1.0;
    this.elapsed = 0;
    this.lastTs = null;
    this.rafId = null;
    this.lastCycleIndex = 0;
    this.onRepComplete = options.onRepComplete || null;
    this.onPhaseChange = options.onPhaseChange || null;
    this.currentPhase = '';
    this.compact = Boolean(options.compact);

    this.resize();
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(240, Math.round(rect.width || 360));
    const h = Math.max(180, Math.round(rect.height || 240));
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = w;
    this.height = h;
    this.renderFrame();
  }

  setExercise(exercise, resetTime = true) {
    this.exercise = exercise;
    if (resetTime) {
      this.elapsed = 0;
      this.lastCycleIndex = 0;
    }
    this.renderFrame();
  }

  setSpeed(speed) {
    this.speed = speed || 1.0;
  }

  play() {
    if (this.playing) return;
    this.playing = true;
    this.lastTs = performance.now();
    const tick = (ts) => {
      if (!this.playing) return;
      const dt = Math.min(0.08, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.elapsed += dt * this.speed;

      const cycleSec = this.exercise?.tempoSec || 3.2;
      const cycleIndex = Math.floor(this.elapsed / cycleSec);
      if (cycleIndex > this.lastCycleIndex) {
        this.lastCycleIndex = cycleIndex;
        if (this.onRepComplete) this.onRepComplete(cycleIndex);
      }

      this.renderFrame();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  pause() {
    this.playing = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.renderFrame();
  }

  destroy() {
    this.pause();
  }

  // ========================================================================
  // BIOMECHANICAL POSE SOLVER (Virtual 400x260 studio coordinates, floor=224)
  // ========================================================================
  computePose(type, p) {
    const floor = 224;
    const w = repWave(p, 0.14);
    const s = Math.sin(p * Math.PI * 2);
    const sHalf = Math.sin(p * Math.PI);
    const alt = p < 0.5 ? repWave(p * 2, 0.1) : -repWave((p - 0.5) * 2, 0.1);
    const breath = Math.sin(this.elapsed * 2.2) * 1.1;

    const pose = {
      view: 'front',
      facing: 1, // +1 looking right, -1 looking left (for side view)
      phaseText: 'SIGUE EL RITMO',
      cycleP: p,
      head: { x: 200, y: 66 + breath * 0.4 },
      neck: { x: 200, y: 86 + breath * 0.3 },
      lShoulder: { x: 178, y: 94 + breath * 0.4 },
      rShoulder: { x: 222, y: 94 + breath * 0.4 },
      lElbow: { x: 169, y: 129 },
      rElbow: { x: 231, y: 129 },
      lHand: { x: 167, y: 161 },
      rHand: { x: 233, y: 161 },
      pelvis: { x: 200, y: 144 },
      lHip: { x: 187, y: 146 },
      rHip: { x: 213, y: 146 },
      lKnee: { x: 185, y: 184 },
      rKnee: { x: 215, y: 184 },
      lFoot: { x: 183, y: floor },
      rFoot: { x: 217, y: floor },
      prop: this.exercise?.prop || 'none',
      propPose: null,
      spineCurve: 0,
      footFlat: true,
      sway: s * 0.15,
    };

    switch (type) {
      case 'squat':
      case 'goblet_squat': {
        pose.view = 'side';
        const depth = w * 46;
        const hipX = 192 - w * 26;
        const hipY = 142 + depth;
        const torsoLean = w * 20;
        const shX = hipX + 6 + torsoLean;
        const shY = hipY - 52 + w * 4;
        const footX = 208;
        const knee = solve2BoneIK(hipX, hipY, footX, floor - 4, 42, 42, -1);

        pose.head = { x: shX + 6, y: shY - 21 };
        pose.neck = { x: shX + 2, y: shY - 5 };
        pose.lShoulder = { x: shX - 4, y: shY };
        pose.rShoulder = { x: shX + 4, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 3, y: hipY };
        pose.rHip = { x: hipX + 3, y: hipY };
        pose.lKnee = { x: knee.x - 5, y: knee.y };
        pose.rKnee = { x: knee.x + 3, y: knee.y };
        pose.lFoot = { x: footX - 6, y: floor };
        pose.rFoot = { x: footX + 4, y: floor };

        if (type === 'goblet_squat') {
          const handX = shX + 24;
          const handY = shY + 17;
          pose.lElbow = { x: shX + 7, y: shY + 26 };
          pose.rElbow = { x: shX + 12, y: shY + 28 };
          pose.lHand = { x: handX - 2, y: handY };
          pose.rHand = { x: handX + 2, y: handY };
          pose.prop = 'jug';
          pose.propPose = { x: handX + 8, y: handY + 2 };
        } else {
          const armLift = w;
          pose.lElbow = { x: shX + 11 + armLift * 15, y: shY + 24 - armLift * 16 };
          pose.rElbow = { x: shX + 15 + armLift * 17, y: shY + 24 - armLift * 16 };
          pose.lHand = { x: shX + 17 + armLift * 36, y: shY + 46 - armLift * 37 };
          pose.rHand = { x: shX + 21 + armLift * 38, y: shY + 46 - armLift * 37 };
        }
        pose.phaseText = p < 0.43 ? 'BAJA CON CONTROL' : p < 0.57 ? 'MANTÉN ABAJO' : 'SUBE EMPUJANDO TALONES';
        break;
      }

      case 'chair_squat': {
        pose.view = 'side';
        const depth = w * 38;
        const hipX = 196 - w * 26;
        const hipY = 142 + depth;
        const shX = hipX + 6 + w * 14;
        const shY = hipY - 52 + w * 3;
        const footX = 214;
        const knee = solve2BoneIK(hipX, hipY, footX, floor - 4, 42, 42, -1);

        pose.head = { x: shX + 5, y: shY - 21 };
        pose.neck = { x: shX + 2, y: shY - 5 };
        pose.lShoulder = { x: shX - 3, y: shY };
        pose.rShoulder = { x: shX + 3, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };
        pose.lKnee = { x: knee.x - 4, y: knee.y };
        pose.rKnee = { x: knee.x + 3, y: knee.y };
        pose.lFoot = { x: footX - 5, y: floor };
        pose.rFoot = { x: footX + 4, y: floor };
        pose.lElbow = { x: shX + 14 + w * 12, y: shY + 20 - w * 12 };
        pose.rElbow = { x: shX + 18 + w * 12, y: shY + 20 - w * 12 };
        pose.lHand = { x: shX + 22 + w * 28, y: shY + 33 - w * 23 };
        pose.rHand = { x: shX + 26 + w * 28, y: shY + 33 - w * 23 };
        pose.prop = 'chair_left';
        pose.propPose = { x: 152, y: floor };
        pose.phaseText = p < 0.43 ? 'SIÉNTATE DESPACIO' : p < 0.57 ? 'ROZA EL ASIENTO' : 'PONTE DE PIE';
        break;
      }

      case 'seated_knee_ext': {
        pose.view = 'side';
        const ext = w;
        const hipX = 172;
        const hipY = 174;
        const shX = 170;
        const shY = 120;
        const rKneeX = 212;
        const rKneeY = 176;
        const footAngle = lerp(Math.PI * 0.5, 0.04, ext);
        const rFootX = rKneeX + Math.cos(footAngle) * 44;
        const rFootY = rKneeY + Math.sin(footAngle) * 44;

        pose.head = { x: shX + 4, y: shY - 21 };
        pose.neck = { x: shX + 1, y: shY - 5 };
        pose.lShoulder = { x: shX - 3, y: shY };
        pose.rShoulder = { x: shX + 3, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };
        pose.lKnee = { x: 208, y: 178 };
        pose.lFoot = { x: 208, y: floor };
        pose.rKnee = { x: rKneeX, y: rKneeY };
        pose.rFoot = { x: rFootX, y: rFootY };
        pose.lElbow = { x: shX + 6, y: shY + 26 };
        pose.rElbow = { x: shX + 10, y: shY + 26 };
        pose.lHand = { x: hipX + 12, y: hipY + 4 };
        pose.rHand = { x: hipX + 14, y: hipY + 4 };
        pose.prop = 'chair_left';
        pose.propPose = { x: 154, y: floor };
        pose.phaseText = p < 0.43 ? 'ESTIRA LA PIERNA' : p < 0.57 ? 'APRIETA EL MUSLO' : 'BAJA SUAVE';
        break;
      }

      case 'lunge': {
        pose.view = 'side';
        const depth = Math.abs(alt) * 34;
        const side = alt >= 0 ? 1 : -1;
        const hipX = 200;
        const hipY = 142 + depth;
        const shX = hipX + 4;
        const shY = hipY - 52;

        const frontFootX = 236;
        const backFootX = 158;
        const fKnee = solve2BoneIK(hipX, hipY, frontFootX, floor - 4, 43, 42, -1);
        const bKnee = solve2BoneIK(hipX, hipY, backFootX, floor - 6, 43, 42, -1);

        pose.head = { x: shX + 4, y: shY - 21 };
        pose.neck = { x: shX + 1, y: shY - 5 };
        pose.lShoulder = { x: shX - 4, y: shY };
        pose.rShoulder = { x: shX + 4, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 3, y: hipY };
        pose.rHip = { x: hipX + 3, y: hipY };

        if (side > 0) {
          pose.rKnee = fKnee; pose.rFoot = { x: frontFootX, y: floor };
          pose.lKnee = bKnee; pose.lFoot = { x: backFootX, y: floor - 4 };
        } else {
          pose.lKnee = fKnee; pose.lFoot = { x: frontFootX, y: floor };
          pose.rKnee = bKnee; pose.rFoot = { x: backFootX, y: floor - 4 };
        }
        pose.lElbow = { x: shX - 6, y: shY + 28 };
        pose.rElbow = { x: shX + 6, y: shY + 28 };
        pose.lHand = { x: shX - 6, y: shY + 56 };
        pose.rHand = { x: shX + 6, y: shY + 56 };
        pose.prop = 'bottles';
        pose.phaseText = side > 0 ? 'ZANCADA DERECHA' : 'ZANCADA IZQUIERDA';
        break;
      }

      case 'glute_bridge': {
        pose.view = 'side';
        const lift = w * 34;
        const shX = 136;
        const shY = floor - 12;
        const hipX = 192;
        const hipY = floor - 14 - lift;
        const kneeX = 232;
        const kneeY = floor - 38 - lift * 0.25;
        const footX = 258;

        pose.head = { x: 112, y: floor - 14 };
        pose.neck = { x: 126, y: floor - 12 };
        pose.lShoulder = { x: shX, y: shY - 2 };
        pose.rShoulder = { x: shX, y: shY + 2 };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX, y: hipY - 2 };
        pose.rHip = { x: hipX, y: hipY + 2 };
        pose.lKnee = { x: kneeX - 3, y: kneeY };
        pose.rKnee = { x: kneeX + 3, y: kneeY };
        pose.lFoot = { x: footX - 4, y: floor };
        pose.rFoot = { x: footX + 4, y: floor };
        pose.lElbow = { x: 164, y: floor - 7 };
        pose.rElbow = { x: 166, y: floor - 5 };
        pose.lHand = { x: 196, y: floor - 6 };
        pose.rHand = { x: 198, y: floor - 5 };
        pose.prop = 'mat';
        pose.phaseText = p < 0.43 ? 'ELEVA LA CADERA' : p < 0.57 ? 'APRIETA GLÚTEOS' : 'BAJA DESPACIO';
        break;
      }

      case 'deadlift_hinge': {
        pose.view = 'side';
        const hinge = w;
        const hipX = 194 - hinge * 28;
        const hipY = 142 + hinge * 8;
        const torsoAngle = lerp(-Math.PI / 2, -0.34, hinge);
        const shX = hipX + Math.cos(torsoAngle) * 54;
        const shY = hipY + Math.sin(torsoAngle) * 54;
        const footX = 204;
        const knee = solve2BoneIK(hipX, hipY, footX, floor - 4, 42, 42, -1);

        pose.head = { x: shX + Math.cos(torsoAngle) * 20, y: shY + Math.sin(torsoAngle) * 20 };
        pose.neck = { x: shX + Math.cos(torsoAngle) * 6, y: shY + Math.sin(torsoAngle) * 6 };
        pose.lShoulder = { x: shX - 3, y: shY };
        pose.rShoulder = { x: shX + 3, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };
        pose.lKnee = { x: knee.x - 4, y: knee.y };
        pose.rKnee = { x: knee.x + 3, y: knee.y };
        pose.lFoot = { x: footX - 5, y: floor };
        pose.rFoot = { x: footX + 4, y: floor };
        pose.lElbow = { x: shX - 2, y: shY + 28 };
        pose.rElbow = { x: shX + 4, y: shY + 28 };
        pose.lHand = { x: shX - 2, y: shY + 56 };
        pose.rHand = { x: shX + 4, y: shY + 56 };
        pose.prop = 'bags';
        pose.phaseText = p < 0.45 ? 'CADERA ATRÁS · ESPALDA RECTA' : 'SUBE APRETANDO GLÚTEOS';
        break;
      }

      case 'calf_raise': {
        pose.view = 'side';
        const lift = w * 14;
        const baseX = 208;
        pose.head = { x: baseX + 2, y: 70 - lift };
        pose.neck = { x: baseX, y: 88 - lift };
        pose.lShoulder = { x: baseX - 3, y: 94 - lift };
        pose.rShoulder = { x: baseX + 3, y: 94 - lift };
        pose.pelvis = { x: baseX, y: 144 - lift };
        pose.lHip = { x: baseX - 2, y: 144 - lift };
        pose.rHip = { x: baseX + 2, y: 144 - lift };
        pose.lKnee = { x: baseX + 2, y: 184 - lift };
        pose.rKnee = { x: baseX + 5, y: 184 - lift };
        pose.lFoot = { x: baseX + 2, y: floor - lift * 0.48 };
        pose.rFoot = { x: baseX + 6, y: floor - lift * 0.48 };
        pose.lElbow = { x: baseX - 18, y: 122 - lift };
        pose.rElbow = { x: baseX - 14, y: 122 - lift };
        pose.lHand = { x: 168, y: 136 - lift * 0.25 };
        pose.rHand = { x: 170, y: 136 - lift * 0.25 };
        pose.prop = 'chair_left';
        pose.propPose = { x: 146, y: floor };
        pose.phaseText = p < 0.45 ? 'SUBE DE PUNTILLAS' : 'BAJA SUAVEMENTE';
        break;
      }

      case 'wall_pushup': {
        pose.view = 'side';
        const push = w;
        const footX = 164;
        const bodyAngle = lerp(-1.26, -0.96, push);
        const hipX = footX + Math.cos(bodyAngle) * 78;
        const hipY = floor + Math.sin(bodyAngle) * 78;
        const shX = footX + Math.cos(bodyAngle) * 130;
        const shY = floor + Math.sin(bodyAngle) * 130;
        const handX = 278;
        const handY = 112;
        const elbow = solve2BoneIK(shX, shY, handX, handY, 31, 30, 1);

        pose.head = { x: shX + Math.cos(bodyAngle) * 20, y: shY + Math.sin(bodyAngle) * 20 };
        pose.neck = { x: shX + Math.cos(bodyAngle) * 5, y: shY + Math.sin(bodyAngle) * 5 };
        pose.lShoulder = { x: shX - 2, y: shY };
        pose.rShoulder = { x: shX + 2, y: shY };
        pose.lElbow = { x: elbow.x - 2, y: elbow.y };
        pose.rElbow = { x: elbow.x + 2, y: elbow.y };
        pose.lHand = { x: handX, y: handY - 3 };
        pose.rHand = { x: handX, y: handY + 3 };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };
        pose.lKnee = { x: lerp(footX, hipX, 0.5) - 2, y: lerp(floor, hipY, 0.5) };
        pose.rKnee = { x: lerp(footX, hipX, 0.5) + 2, y: lerp(floor, hipY, 0.5) };
        pose.lFoot = { x: footX - 3, y: floor };
        pose.rFoot = { x: footX + 3, y: floor };
        pose.prop = 'wall';
        pose.propPose = { x: 284, y: floor };
        pose.phaseText = p < 0.45 ? 'ACERCA EL PECHO A LA PARED' : 'EMPUJA ATRÁS';
        break;
      }

      case 'incline_pushup': {
        pose.view = 'side';
        const push = w;
        const footX = 116;
        const angle = lerp(-0.62, -0.36, push);
        const hipX = footX + Math.cos(angle) * 78;
        const hipY = floor + Math.sin(angle) * 78;
        const shX = footX + Math.cos(angle) * 128;
        const shY = floor + Math.sin(angle) * 128;
        const handX = 258;
        const handY = 174;
        const elbow = solve2BoneIK(shX, shY, handX, handY, 29, 29, 1);

        pose.head = { x: shX + Math.cos(angle) * 20, y: shY + Math.sin(angle) * 20 };
        pose.neck = { x: shX + Math.cos(angle) * 5, y: shY + Math.sin(angle) * 5 };
        pose.lShoulder = { x: shX - 2, y: shY };
        pose.rShoulder = { x: shX + 2, y: shY };
        pose.lElbow = elbow;
        pose.rElbow = { x: elbow.x + 3, y: elbow.y + 2 };
        pose.lHand = { x: handX - 2, y: handY };
        pose.rHand = { x: handX + 2, y: handY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX, y: hipY - 2 };
        pose.rHip = { x: hipX, y: hipY + 2 };
        pose.lKnee = { x: lerp(footX, hipX, 0.5), y: lerp(floor, hipY, 0.5) };
        pose.rKnee = { x: lerp(footX, hipX, 0.5) + 2, y: lerp(floor, hipY, 0.5) + 2 };
        pose.lFoot = { x: footX - 2, y: floor };
        pose.rFoot = { x: footX + 2, y: floor };
        pose.prop = 'chair_right';
        pose.propPose = { x: 268, y: floor };
        pose.phaseText = p < 0.45 ? 'BAJA PECHO HACIA LA SILLA' : 'EMPUJA ARRIBA';
        break;
      }

      case 'pushup': {
        pose.view = 'side';
        const push = w;
        const footX = 112;
        const angle = lerp(-0.37, -0.15, push);
        const hipX = footX + Math.cos(angle) * 78;
        const hipY = floor + Math.sin(angle) * 78;
        const shX = footX + Math.cos(angle) * 130;
        const shY = floor + Math.sin(angle) * 130;
        const handX = 250;
        const handY = floor - 4;
        const elbow = solve2BoneIK(shX, shY, handX, handY, 29, 29, 1);

        pose.head = { x: shX + Math.cos(angle) * 20, y: shY + Math.sin(angle) * 20 };
        pose.neck = { x: shX + Math.cos(angle) * 5, y: shY + Math.sin(angle) * 5 };
        pose.lShoulder = { x: shX - 2, y: shY };
        pose.rShoulder = { x: shX + 2, y: shY };
        pose.lElbow = elbow;
        pose.rElbow = { x: elbow.x + 3, y: elbow.y + 2 };
        pose.lHand = { x: handX - 2, y: handY };
        pose.rHand = { x: handX + 2, y: handY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX, y: hipY - 2 };
        pose.rHip = { x: hipX, y: hipY + 2 };
        pose.lKnee = { x: lerp(footX, hipX, 0.5), y: lerp(floor, hipY, 0.5) };
        pose.rKnee = { x: lerp(footX, hipX, 0.5) + 2, y: lerp(floor, hipY, 0.5) + 2 };
        pose.lFoot = { x: footX - 2, y: floor };
        pose.rFoot = { x: footX + 2, y: floor };
        pose.prop = 'mat';
        pose.phaseText = p < 0.45 ? 'BAJA CONTROLADO' : 'EMPUJA CON FUERZA';
        break;
      }

      case 'bent_row': {
        pose.view = 'side';
        const pull = w;
        const hipX = 176;
        const hipY = 146;
        const shX = 216;
        const shY = 110;
        const footX = 194;
        const knee = solve2BoneIK(hipX, hipY, footX, floor - 4, 42, 42, -1);

        const handX = lerp(224, 199, pull);
        const handY = lerp(168, 134, pull);
        const elbow = solve2BoneIK(shX, shY, handX, handY, 31, 31, -1);

        pose.head = { x: shX + 16, y: shY - 12 };
        pose.neck = { x: shX + 5, y: shY - 3 };
        pose.lShoulder = { x: shX - 3, y: shY };
        pose.rShoulder = { x: shX + 3, y: shY };
        pose.lElbow = { x: elbow.x - 3, y: elbow.y };
        pose.rElbow = { x: elbow.x + 3, y: elbow.y };
        pose.lHand = { x: handX - 3, y: handY };
        pose.rHand = { x: handX + 3, y: handY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };
        pose.lKnee = { x: knee.x - 4, y: knee.y };
        pose.rKnee = { x: knee.x + 3, y: knee.y };
        pose.lFoot = { x: footX - 5, y: floor };
        pose.rFoot = { x: footX + 4, y: floor };
        pose.prop = 'bags';
        pose.phaseText = p < 0.45 ? 'TIRA CODOS ATRÁS' : 'BAJA DESPACIO';
        break;
      }

      case 'towel_pull': {
        pose.view = 'front';
        const pull = w;
        const handY = lerp(108, 114, pull);
        const spread = lerp(34, 48, pull);
        pose.lElbow = { x: 178 - spread * 0.7, y: 118 + pull * 10 };
        pose.rElbow = { x: 222 + spread * 0.7, y: 118 + pull * 10 };
        pose.lHand = { x: 200 - spread, y: handY };
        pose.rHand = { x: 200 + spread, y: handY };
        pose.prop = 'towel';
        pose.phaseText = p < 0.45 ? 'JUNTA OMÓPLATOS · TENSA TOALLA' : 'EXTIENDE AL FRENTE';
        break;
      }

      case 'shoulder_press': {
        pose.view = 'front';
        const press = w;
        pose.lElbow = { x: lerp(152, 174, press), y: lerp(109, 72, press) };
        pose.rElbow = { x: lerp(248, 226, press), y: lerp(109, 72, press) };
        pose.lHand = { x: lerp(150, 180, press), y: lerp(80, 38, press) };
        pose.rHand = { x: lerp(250, 220, press), y: lerp(80, 38, press) };
        pose.prop = 'bottles';
        pose.phaseText = p < 0.45 ? 'EMPUJA AL TECHO' : 'BAJA A LAS OREJAS';
        break;
      }

      case 'lateral_raise': {
        pose.view = 'front';
        const lift = w;
        const angL = lerp(Math.PI * 0.56, Math.PI * 0.98, lift);
        const angR = lerp(Math.PI * 0.44, Math.PI * 0.02, lift);
        pose.lElbow = { x: 178 + Math.cos(angL) * 32, y: 94 + Math.sin(angL) * 32 };
        pose.rElbow = { x: 222 + Math.cos(angR) * 32, y: 94 + Math.sin(angR) * 32 };
        pose.lHand = { x: 178 + Math.cos(angL) * 61, y: 94 + Math.sin(angL) * 61 };
        pose.rHand = { x: 222 + Math.cos(angR) * 61, y: 94 + Math.sin(angR) * 61 };
        pose.prop = 'bottles';
        pose.phaseText = p < 0.45 ? 'ELEVA EN FORMA DE T' : 'BAJA RESISTIENDO';
        break;
      }

      case 'bicep_curl': {
        pose.view = 'front';
        const curl = w;
        pose.lElbow = { x: 172, y: 129 };
        pose.rElbow = { x: 228, y: 129 };
        pose.lHand = { x: lerp(168, 177, curl), y: lerp(162, 98, curl) };
        pose.rHand = { x: lerp(232, 223, curl), y: lerp(162, 98, curl) };
        pose.prop = 'bottles';
        pose.phaseText = p < 0.45 ? 'SUBE APRETANDO BÍCEPS' : 'BAJA CONTROLADO';
        break;
      }

      case 'tricep_ext': {
        pose.view = 'front';
        const ext = w;
        pose.lElbow = { x: 184, y: 64 };
        pose.rElbow = { x: 216, y: 64 };
        const handY = lerp(86, 34, ext);
        pose.lHand = { x: 194, y: handY };
        pose.rHand = { x: 206, y: handY };
        pose.prop = 'jug';
        pose.propPose = { x: 200, y: handY - 7 };
        pose.phaseText = p < 0.45 ? 'EXTIENDE HACIA EL TECHO' : 'BAJA DETRÁS DE LA CABEZA';
        break;
      }

      case 'plank': {
        pose.view = 'side';
        const pb = Math.sin(p * Math.PI * 2) * 1.8;
        pose.head = { x: 266, y: 176 + pb };
        pose.neck = { x: 252, y: 180 + pb };
        pose.lShoulder = { x: 242, y: 181 + pb };
        pose.rShoulder = { x: 246, y: 183 + pb };
        pose.lElbow = { x: 242, y: floor - 5 };
        pose.rElbow = { x: 246, y: floor - 4 };
        pose.lHand = { x: 269, y: floor - 5 };
        pose.rHand = { x: 271, y: floor - 4 };
        pose.pelvis = { x: 184, y: 185 + pb };
        pose.lHip = { x: 184, y: 183 + pb };
        pose.rHip = { x: 184, y: 187 + pb };
        pose.lKnee = { x: 146, y: 202 };
        pose.rKnee = { x: 148, y: 204 };
        pose.lFoot = { x: 112, y: floor };
        pose.rFoot = { x: 115, y: floor };
        pose.prop = 'mat';
        pose.phaseText = 'ABDOMEN FIRME · RESPIRA';
        break;
      }

      case 'bird_dog': {
        pose.view = 'side';
        const ext = Math.abs(alt);
        const side = alt >= 0;
        const shX = 228;
        const shY = 162;
        const hipX = 166;
        const hipY = 164;

        pose.head = { x: 250, y: 155 };
        pose.neck = { x: 237, y: 160 };
        pose.lShoulder = { x: shX - 2, y: shY };
        pose.rShoulder = { x: shX + 2, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };

        const extArmElbow = { x: lerp(shX, shX + 29, ext), y: lerp(192, shY - 2, ext) };
        const extArmHand = { x: lerp(shX, shX + 58, ext), y: lerp(floor - 2, shY - 4, ext) };
        const restArmElbow = { x: shX, y: 192 };
        const restArmHand = { x: shX, y: floor - 2 };

        const extLegKnee = { x: lerp(hipX, hipX - 35, ext), y: lerp(floor - 5, hipY - 2, ext) };
        const extLegFoot = { x: lerp(hipX - 28, hipX - 70, ext), y: lerp(floor, hipY - 4, ext) };
        const restLegKnee = { x: hipX, y: floor - 5 };
        const restLegFoot = { x: hipX - 28, y: floor };

        if (side) {
          pose.rElbow = extArmElbow; pose.rHand = extArmHand;
          pose.lElbow = restArmElbow; pose.lHand = restArmHand;
          pose.lKnee = extLegKnee; pose.lFoot = extLegFoot;
          pose.rKnee = restLegKnee; pose.rFoot = restLegFoot;
        } else {
          pose.lElbow = extArmElbow; pose.lHand = extArmHand;
          pose.rElbow = restArmElbow; pose.rHand = restArmHand;
          pose.rKnee = extLegKnee; pose.rFoot = extLegFoot;
          pose.lKnee = restLegKnee; pose.lFoot = restLegFoot;
        }
        pose.prop = 'mat';
        pose.phaseText = side ? 'BRAZO DER. + PIERNA IZQ.' : 'BRAZO IZQ. + PIERNA DER.';
        break;
      }

      case 'dead_bug': {
        pose.view = 'side';
        const ext = Math.abs(alt);
        const side = alt >= 0;
        const shX = 148;
        const shY = floor - 12;
        const hipX = 204;
        const hipY = floor - 12;

        pose.head = { x: 122, y: floor - 14 };
        pose.neck = { x: 137, y: floor - 12 };
        pose.lShoulder = { x: shX, y: shY - 2 };
        pose.rShoulder = { x: shX, y: shY + 2 };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX, y: hipY - 2 };
        pose.rHip = { x: hipX, y: hipY + 2 };

        const upElbow = { x: shX + 4, y: shY - 29 };
        const upHand = { x: shX + 6, y: shY - 58 };
        const backElbow = { x: lerp(shX + 4, shX - 24, ext), y: lerp(shY - 29, shY - 9, ext) };
        const backHand = { x: lerp(shX + 6, shX - 48, ext), y: lerp(shY - 58, shY - 5, ext) };

        const bentKnee = { x: hipX + 6, y: hipY - 38 };
        const bentFoot = { x: hipX + 44, y: hipY - 38 };
        const extKnee = { x: lerp(hipX + 6, hipX + 38, ext), y: lerp(hipY - 38, hipY - 12, ext) };
        const extFoot = { x: lerp(hipX + 44, hipX + 76, ext), y: lerp(hipY - 38, hipY - 8, ext) };

        if (side) {
          pose.rElbow = backElbow; pose.rHand = backHand;
          pose.lElbow = upElbow; pose.lHand = upHand;
          pose.lKnee = extKnee; pose.lFoot = extFoot;
          pose.rKnee = bentKnee; pose.rFoot = bentFoot;
        } else {
          pose.lElbow = backElbow; pose.lHand = backHand;
          pose.rElbow = upElbow; pose.rHand = upHand;
          pose.rKnee = extKnee; pose.rFoot = extFoot;
          pose.lKnee = bentKnee; pose.lFoot = bentFoot;
        }
        pose.prop = 'mat';
        pose.phaseText = 'LUMBAR PEGADA AL SUELO';
        break;
      }

      case 'cat_cow': {
        pose.view = 'side';
        const arch = s;
        const shX = 228;
        const shY = 160 - arch * 6;
        const hipX = 164;
        const hipY = 162 - arch * 4;
        pose.head = { x: 250, y: 155 + arch * 12 };
        pose.neck = { x: 237, y: 158 + arch * 4 };
        pose.lShoulder = { x: shX, y: shY };
        pose.rShoulder = { x: shX + 2, y: shY + 2 };
        pose.lElbow = { x: shX, y: 192 };
        pose.rElbow = { x: shX + 2, y: 192 };
        pose.lHand = { x: shX, y: floor - 2 };
        pose.rHand = { x: shX + 2, y: floor - 2 };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX, y: hipY };
        pose.rHip = { x: hipX, y: hipY };
        pose.lKnee = { x: hipX, y: floor - 5 };
        pose.rKnee = { x: hipX + 2, y: floor - 5 };
        pose.lFoot = { x: hipX - 28, y: floor };
        pose.rFoot = { x: hipX - 24, y: floor };
        pose.spineCurve = arch * 16;
        pose.prop = 'mat';
        pose.phaseText = arch > 0 ? 'REDONDEA ESPALDA (EXHALA)' : 'ABRE EL PECHO (INHALA)';
        break;
      }

      case 'tandem_balance': {
        pose.view = 'front';
        const lift = Math.abs(alt);
        const side = alt >= 0;
        const sway = Math.sin(p * Math.PI * 4) * 2;
        pose.head.x += sway;
        pose.lHand = { x: 154, y: 140 };
        pose.lElbow = { x: 164, y: 124 };
        pose.rHand = { x: 240, y: 132 - lift * 12 };
        pose.rElbow = { x: 234, y: 124 };
        if (side) {
          pose.rKnee = { x: 220, y: 184 - lift * 22 };
          pose.rFoot = { x: 218, y: floor - lift * 26 };
        } else {
          pose.lKnee = { x: 182, y: 184 - lift * 22 };
          pose.lFoot = { x: 184, y: floor - lift * 26 };
        }
        pose.prop = 'chair_left';
        pose.propPose = { x: 134, y: floor };
        pose.phaseText = 'MIRADA FIJA · EQUILIBRIO';
        break;
      }

      case 'seated_twist': {
        pose.view = 'front';
        const twist = s;
        const shift = twist * 16;
        pose.pelvis = { x: 200, y: 168 };
        pose.lHip = { x: 184, y: 168 };
        pose.rHip = { x: 216, y: 168 };
        pose.lKnee = { x: 178, y: 194 };
        pose.rKnee = { x: 222, y: 194 };
        pose.lFoot = { x: 178, y: floor };
        pose.rFoot = { x: 222, y: floor };
        pose.head = { x: 200 + shift * 0.4, y: 90 };
        pose.neck = { x: 200 + shift * 0.2, y: 108 };
        pose.lShoulder = { x: 178 + shift * 0.6, y: 116 };
        pose.rShoulder = { x: 222 + shift * 0.6, y: 116 };
        pose.lElbow = { x: 174 + shift * 1.1, y: 142 };
        pose.rElbow = { x: 226 + shift * 1.1, y: 142 };
        pose.lHand = { x: 194 + shift * 1.4, y: 138 };
        pose.rHand = { x: 206 + shift * 1.4, y: 138 };
        pose.prop = 'chair_center';
        pose.propPose = { x: 200, y: floor };
        pose.phaseText = twist > 0 ? 'GIRA SUAVE A DERECHA' : 'GIRA SUAVE A IZQUIERDA';
        break;
      }

      case 'jumping_jack': {
        pose.view = 'front';
        const open = w;
        const jumpY = Math.sin(open * Math.PI) * 14;
        const armAngL = lerp(Math.PI * 0.56, Math.PI * 1.38, open);
        const armAngR = lerp(Math.PI * 0.44, -Math.PI * 0.38, open);
        pose.head.y -= jumpY;
        pose.neck.y -= jumpY;
        pose.lShoulder.y -= jumpY;
        pose.rShoulder.y -= jumpY;
        pose.pelvis.y -= jumpY;
        pose.lHip.y -= jumpY;
        pose.rHip.y -= jumpY;
        pose.lElbow = { x: 178 + Math.cos(armAngL) * 31, y: pose.lShoulder.y + Math.sin(armAngL) * 31 };
        pose.rElbow = { x: 222 + Math.cos(armAngR) * 31, y: pose.rShoulder.y + Math.sin(armAngR) * 31 };
        pose.lHand = { x: 178 + Math.cos(armAngL) * 59, y: pose.lShoulder.y + Math.sin(armAngL) * 59 };
        pose.rHand = { x: 222 + Math.cos(armAngR) * 59, y: pose.rShoulder.y + Math.sin(armAngR) * 59 };
        const legSpread = open * 28;
        pose.lKnee = { x: 186 - legSpread * 0.5, y: 184 - jumpY };
        pose.rKnee = { x: 214 + legSpread * 0.5, y: 184 - jumpY };
        pose.lFoot = { x: 186 - legSpread, y: floor - jumpY };
        pose.rFoot = { x: 214 + legSpread, y: floor - jumpY };
        pose.phaseText = open > 0.5 ? 'ABRE ARRIBA' : 'CIERRA SUAVE';
        break;
      }

      case 'step_jack': {
        pose.view = 'front';
        const open = Math.abs(alt);
        const rightStep = alt >= 0;
        const armAngL = lerp(Math.PI * 0.56, Math.PI * 1.34, open);
        const armAngR = lerp(Math.PI * 0.44, -Math.PI * 0.34, open);
        pose.lElbow = { x: 178 + Math.cos(armAngL) * 31, y: 94 + Math.sin(armAngL) * 31 };
        pose.rElbow = { x: 222 + Math.cos(armAngR) * 31, y: 94 + Math.sin(armAngR) * 31 };
        pose.lHand = { x: 178 + Math.cos(armAngL) * 58, y: 94 + Math.sin(armAngL) * 58 };
        pose.rHand = { x: 222 + Math.cos(armAngR) * 58, y: 94 + Math.sin(armAngR) * 58 };
        if (rightStep) {
          pose.rFoot = { x: 216 + open * 30, y: floor };
          pose.rKnee = { x: 215 + open * 15, y: 184 };
        } else {
          pose.lFoot = { x: 184 - open * 30, y: floor };
          pose.lKnee = { x: 185 - open * 15, y: 184 };
        }
        pose.phaseText = rightStep ? 'PASO DERECHO SIN SALTO' : 'PASO IZQUIERDO SIN SALTO';
        break;
      }

      case 'march_in_place':
      case 'high_knees': {
        pose.view = 'front';
        const isHigh = type === 'high_knees';
        const liftScale = isHigh ? 36 : 22;
        const bounce = isHigh ? Math.abs(Math.sin(p * Math.PI * 2)) * 8 : Math.abs(Math.sin(p * Math.PI * 2)) * 2;
        const lLift = Math.max(0, s);
        const rLift = Math.max(0, -s);

        pose.head.y -= bounce;
        pose.neck.y -= bounce;
        pose.lShoulder.y -= bounce;
        pose.rShoulder.y -= bounce;
        pose.pelvis.y -= bounce;
        pose.lHip.y -= bounce;
        pose.rHip.y -= bounce;

        pose.lKnee = { x: 185, y: 184 - lLift * liftScale - bounce };
        pose.lFoot = { x: 184, y: floor - lLift * (liftScale + 4) - bounce };
        pose.rKnee = { x: 215, y: 184 - rLift * liftScale - bounce };
        pose.rFoot = { x: 216, y: floor - rLift * (liftScale + 4) - bounce };

        pose.lElbow = { x: 168, y: 126 - rLift * 14 - bounce };
        pose.lHand = { x: 173, y: 146 - rLift * 35 - bounce };
        pose.rElbow = { x: 232, y: 126 - lLift * 14 - bounce };
        pose.rHand = { x: 227, y: 146 - lLift * 35 - bounce };
        pose.phaseText = isHigh ? 'RODILLAS ARRIBA · BRACEO' : 'MARCHA ACTIVA Y FLUIDA';
        break;
      }

      case 'mountain_climber': {
        pose.view = 'side';
        const shX = 244;
        const shY = 164;
        const hipX = 180;
        const hipY = 174;
        const lDrive = Math.max(0, s);
        const rDrive = Math.max(0, -s);

        pose.head = { x: 264, y: 155 };
        pose.neck = { x: 253, y: 162 };
        pose.lShoulder = { x: shX - 2, y: shY };
        pose.rShoulder = { x: shX + 2, y: shY };
        pose.lElbow = { x: shX, y: 193 };
        pose.rElbow = { x: shX + 3, y: 193 };
        pose.lHand = { x: shX + 2, y: floor - 2 };
        pose.rHand = { x: shX + 5, y: floor - 2 };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX, y: hipY - 2 };
        pose.rHip = { x: hipX, y: hipY + 2 };

        pose.lKnee = { x: lerp(146, 212, lDrive), y: lerp(200, 185, lDrive) };
        pose.lFoot = { x: lerp(112, 186, lDrive), y: lerp(floor, floor - 10, lDrive) };
        pose.rKnee = { x: lerp(146, 212, rDrive), y: lerp(200, 185, rDrive) };
        pose.rFoot = { x: lerp(112, 186, rDrive), y: lerp(floor, floor - 10, rDrive) };
        pose.prop = 'mat';
        pose.phaseText = 'RODILLA AL PECHO · RITMO';
        break;
      }

      case 'shadow_boxing': {
        pose.view = 'front';
        const lPunch = Math.max(0, s);
        const rPunch = Math.max(0, -s);
        const bob = Math.abs(s) * 4;
        pose.head = { x: 200 + s * 4, y: 69 + bob };
        pose.lShoulder = { x: 178 + s * 6, y: 96 + bob };
        pose.rShoulder = { x: 222 + s * 6, y: 96 + bob };
        pose.lElbow = { x: 172 - lPunch * 18, y: 120 - lPunch * 14 + bob };
        pose.lHand = { x: 185 - lPunch * 44, y: 98 - lPunch * 8 + bob };
        pose.rElbow = { x: 228 + rPunch * 18, y: 120 - rPunch * 14 + bob };
        pose.rHand = { x: 215 + rPunch * 44, y: 98 - rPunch * 8 + bob };
        pose.lKnee = { x: 182, y: 186 + bob * 0.5 };
        pose.rKnee = { x: 218, y: 186 + bob * 0.5 };
        pose.lFoot = { x: 176, y: floor };
        pose.rFoot = { x: 224, y: floor };
        pose.phaseText = s > 0 ? 'GOLPE IZQUIERDO' : 'GOLPE DERECHO';
        break;
      }

      case 'shoulder_rolls': {
        pose.view = 'front';
        const ang = p * Math.PI * 2;
        const rx = Math.cos(ang) * 7;
        const ry = Math.sin(ang) * 9;
        pose.lShoulder = { x: 178 - rx * 0.6, y: 94 + ry };
        pose.rShoulder = { x: 222 + rx * 0.6, y: 94 + ry };
        pose.lElbow = { x: 168 - rx, y: 129 + ry * 0.8 };
        pose.rElbow = { x: 232 + rx, y: 129 + ry * 0.8 };
        pose.lHand = { x: 166 - rx, y: 161 + ry * 0.6 };
        pose.rHand = { x: 234 + rx, y: 161 + ry * 0.6 };
        pose.phaseText = 'CÍRCULOS AMPLIOS HACIA ATRÁS';
        break;
      }

      case 'hamstring_stretch': {
        pose.view = 'side';
        const hold = 0.6 + sHalf * 0.4;
        const hipX = 178;
        const hipY = 146;
        const shX = hipX + 27 * hold;
        const shY = hipY - 37;
        pose.head = { x: shX + 14, y: shY - 14 };
        pose.neck = { x: shX + 4, y: shY - 4 };
        pose.lShoulder = { x: shX - 2, y: shY };
        pose.rShoulder = { x: shX + 2, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };
        pose.lKnee = { x: 186, y: 186 };
        pose.lFoot = { x: 180, y: floor };
        pose.rKnee = { x: 212, y: 186 };
        pose.rFoot = { x: 244, y: floor };
        pose.lElbow = { x: shX + 6, y: shY + 26 };
        pose.rElbow = { x: shX + 8, y: shY + 26 };
        pose.lHand = { x: 216, y: 182 };
        pose.rHand = { x: 218, y: 182 };
        pose.phaseText = 'ESTIRA SUAVE · RESPIRA';
        break;
      }

      case 'cooldown_breath': {
        pose.view = 'front';
        const inhale = w;
        const angL = lerp(Math.PI * 0.56, Math.PI * 1.32, inhale);
        const angR = lerp(Math.PI * 0.44, -Math.PI * 0.32, inhale);
        pose.lElbow = { x: 178 + Math.cos(angL) * 31, y: 94 + Math.sin(angL) * 31 };
        pose.rElbow = { x: 222 + Math.cos(angR) * 31, y: 94 + Math.sin(angR) * 31 };
        pose.lHand = { x: 178 + Math.cos(angL) * 59, y: 94 + Math.sin(angL) * 59 };
        pose.rHand = { x: 222 + Math.cos(angR) * 59, y: 94 + Math.sin(angR) * 59 };
        pose.phaseText = p < 0.5 ? 'INHALA PROFUNDO' : 'EXHALA Y RELAJA';
        break;
      }

      default:
        break;
    }

    return pose;
  }

  // ========================================================================
  // MODERN ARCHITECTURAL HOME-FITNESS STUDIO BACKDROP
  // ========================================================================
  drawStudioBackground(ctx, w, h) {
    const floorY = (224 / 260) * h;

    // Warm deep studio wall
    const wallGrad = ctx.createLinearGradient(0, 0, w, floorY);
    wallGrad.addColorStop(0, '#132234');
    wallGrad.addColorStop(0.55, '#192d42');
    wallGrad.addColorStop(1, '#0f1c2b');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, floorY);

    // Architectural studio wall panels (depth & elegance)
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 1;
    const panelCount = 6;
    for (let i = 1; i < panelCount; i++) {
      const px = (w / panelCount) * i;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, floorY);
      ctx.stroke();
    }

    // Soft window skylight beam from upper-left
    const beam = ctx.createRadialGradient(w * 0.28, h * 0.12, 8, w * 0.42, h * 0.4, w * 0.65);
    beam.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
    beam.addColorStop(0.45, 'rgba(16, 185, 129, 0.09)');
    beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, w, floorY);

    // Baseboard trim between wall and floor
    ctx.fillStyle = '#0c1622';
    ctx.fillRect(0, floorY - 5, w, 6);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.fillRect(0, floorY - 5, w, 1);

    // Studio floor with subtle perspective plank lines
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
    floorGrad.addColorStop(0, '#1c2b3c');
    floorGrad.addColorStop(0.45, '#152231');
    floorGrad.addColorStop(1, '#0c1520');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, w, h - floorY);

    // Subtle perspective grid lines on floor
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 1;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i * (w * 0.13), floorY);
      ctx.lineTo(w * 0.5 + i * (w * 0.23), h);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, floorY + (h - floorY) * 0.45);
    ctx.lineTo(w, floorY + (h - floorY) * 0.45);
    ctx.stroke();

    // Soft studio rim spotlight behind trainer
    const backHalo = ctx.createRadialGradient(w * 0.5, h * 0.52, 6, w * 0.5, h * 0.52, w * 0.34);
    backHalo.addColorStop(0, 'rgba(45, 212, 191, 0.17)');
    backHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = backHalo;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // ========================================================================
  // SCULPTED ANATOMICAL LIMB ENGINE (Bezier Muscle Silhouette + 3D Gradient)
  // ========================================================================
  drawSculptedLimb(ctx, ax, ay, bx, by, spec, palette, glowStrength = 0) {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;

    const ux = dx / len;
    const uy = dy / len;
    // Perpendicular unit normal
    const nx = -uy;
    const ny = ux;

    const r1 = spec.r1;
    const r2 = spec.r2;
    const bulgeA = spec.bulgeA ?? Math.max(r1, r2) * 1.15; // side +n
    const bulgeB = spec.bulgeB ?? Math.max(r1, r2) * 1.05; // side -n
    const peakT = spec.peakT ?? 0.36; // muscle belly position along limb

    const p1A = { x: ax + nx * r1, y: ay + ny * r1 };
    const p1B = { x: ax - nx * r1, y: ay - ny * r1 };
    const p2A = { x: bx + nx * r2, y: by + ny * r2 };
    const p2B = { x: bx - nx * r2, y: by - ny * r2 };

    const c1A = { x: ax + ux * (len * peakT) + nx * bulgeA, y: ay + uy * (len * peakT) + ny * bulgeA };
    const c2A = { x: ax + ux * (len * (peakT + 0.36)) + nx * (r2 * 1.06), y: ay + uy * (len * (peakT + 0.36)) + ny * (r2 * 1.06) };

    const c2B = { x: ax + ux * (len * (peakT + 0.36)) - nx * (r2 * 1.04), y: ay + uy * (len * (peakT + 0.36)) - ny * (r2 * 1.04) };
    const c1B = { x: ax + ux * (len * peakT) - nx * bulgeB, y: ay + uy * (len * peakT) - ny * bulgeB };

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p1A.x, p1A.y);
    ctx.bezierCurveTo(c1A.x, c1A.y, c2A.x, c2A.y, p2A.x, p2A.y);
    // Smooth rounded distal joint cap
    const endAng = Math.atan2(ny, nx);
    ctx.arc(bx, by, r2, endAng, endAng + Math.PI, true);
    ctx.bezierCurveTo(c2B.x, c2B.y, c1B.x, c1B.y, p1B.x, p1B.y);
    // Smooth rounded proximal joint cap
    ctx.arc(ax, ay, r1, endAng + Math.PI, endAng, true);
    ctx.closePath();

    // Cylindrical 3D cross-limb gradient (key light + shadow + subtle rim light)
    const maxR = Math.max(r1, r2, bulgeA, bulgeB);
    const midX = (ax + bx) * 0.5;
    const midY = (ay + by) * 0.5;
    const grad = ctx.createLinearGradient(
      midX - nx * maxR, midY - ny * maxR,
      midX + nx * maxR, midY + ny * maxR
    );
    grad.addColorStop(0.0, palette.rim);
    grad.addColorStop(0.18, palette.hi);
    grad.addColorStop(0.58, palette.mid);
    grad.addColorStop(1.0, palette.sh);

    ctx.fillStyle = grad;
    ctx.fill();

    // Crisp subtle contour edge
    ctx.strokeStyle = 'rgba(8, 15, 26, 0.42)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Active target muscle heatmap glow inside the sculpted limb!
    if (glowStrength > 0.05) {
      ctx.save();
      ctx.clip();
      const gx = ax + ux * (len * peakT);
      const gy = ay + uy * (len * peakT);
      const mGrad = ctx.createRadialGradient(gx, gy, 1, gx, gy, len * 0.52);
      mGrad.addColorStop(0, `rgba(251, 146, 60, ${0.78 * glowStrength})`);
      mGrad.addColorStop(0.55, `rgba(249, 115, 22, ${0.34 * glowStrength})`);
      mGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = mGrad;
      ctx.fillRect(Math.min(ax, bx) - maxR * 2, Math.min(ay, by) - maxR * 2, Math.abs(dx) + maxR * 4, Math.abs(dy) + maxR * 4);

      // Subtle anatomical muscle fiber striations
      ctx.strokeStyle = `rgba(255, 237, 213, ${0.28 * glowStrength})`;
      ctx.lineWidth = 0.9;
      for (let f = -1; f <= 1; f++) {
        ctx.beginPath();
        ctx.moveTo(ax + ux * (len * 0.16) + nx * (f * r1 * 0.34), ay + uy * (len * 0.16) + ny * (f * r1 * 0.34));
        ctx.lineTo(ax + ux * (len * 0.72) + nx * (f * r2 * 0.34), ay + uy * (len * 0.72) + ny * (f * r2 * 0.34));
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  // ========================================================================
  // SCULPTED ATHLETIC TORSO (Front V-Taper & Side Anatomical Profile)
  // ========================================================================
  drawSculptedTorso(ctx, pose, sx, sy, sw, targets, pulse) {
    const chestActive = targets.has('chest') || targets.has('upper_back') || targets.has('core');
    const gluteActive = targets.has('glutes');
    const glow = chestActive ? 0.55 + 0.45 * pulse : 0;

    ctx.save();
    if (pose.view === 'front') {
      const ls = { x: sx(pose.lShoulder.x), y: sy(pose.lShoulder.y) };
      const rs = { x: sx(pose.rShoulder.x), y: sy(pose.rShoulder.y) };
      const lh = { x: sx(pose.lHip.x), y: sy(pose.lHip.y) };
      const rh = { x: sx(pose.rHip.x), y: sy(pose.rHip.y) };
      const midTop = { x: (ls.x + rs.x) * 0.5, y: (ls.y + rs.y) * 0.5 };
      const midBot = { x: (lh.x + rh.x) * 0.5, y: (lh.y + rh.y) * 0.5 };

      // Tapered athletic torso silhouette (shoulders -> lats -> waist -> hips)
      const waistL = { x: lerp(ls.x, lh.x, 0.68) + sw(4), y: lerp(ls.y, lh.y, 0.68) };
      const waistR = { x: lerp(rs.x, rh.x, 0.68) - sw(4), y: lerp(rs.y, rh.y, 0.68) };
      const hipOutL = { x: lh.x - sw(7), y: lh.y + sw(6) };
      const hipOutR = { x: rh.x + sw(7), y: rh.y + sw(6) };

      // Athletic shorts / pelvis base first
      ctx.beginPath();
      ctx.moveTo(waistL.x - sw(2), waistL.y + sw(6));
      ctx.lineTo(waistR.x + sw(2), waistR.y + sw(6));
      ctx.quadraticCurveTo(hipOutR.x + sw(3), hipOutR.y, rh.x + sw(5), rh.y + sw(10));
      ctx.lineTo(midBot.x, midBot.y + sw(9));
      ctx.lineTo(lh.x - sw(5), lh.y + sw(10));
      ctx.quadraticCurveTo(hipOutL.x - sw(3), hipOutL.y, waistL.x - sw(2), waistL.y + sw(6));
      ctx.closePath();
      const shortGrad = ctx.createLinearGradient(lh.x - sw(14), midBot.y, rh.x + sw(14), midBot.y);
      shortGrad.addColorStop(0, PALETTE.pantsFront.hi);
      shortGrad.addColorStop(0.5, PALETTE.pantsFront.mid);
      shortGrad.addColorStop(1, PALETTE.pantsFront.sh);
      ctx.fillStyle = shortGrad;
      ctx.fill();

      // Athletic fitted performance tee/tank
      ctx.beginPath();
      ctx.moveTo(ls.x - sw(4), ls.y + sw(2));
      ctx.quadraticCurveTo(midTop.x, midTop.y - sw(10), rs.x + sw(4), rs.y + sw(2));
      ctx.bezierCurveTo(rs.x + sw(2), rs.y + sw(20), waistR.x + sw(3), waistR.y - sw(6), waistR.x + sw(3), waistR.y + sw(10));
      ctx.quadraticCurveTo(midBot.x, midBot.y + sw(3), waistL.x - sw(3), waistL.y + sw(10));
      ctx.bezierCurveTo(waistL.x - sw(3), waistL.y - sw(6), ls.x - sw(2), ls.y + sw(20), ls.x - sw(4), ls.y + sw(2));
      ctx.closePath();

      const shirtGrad = ctx.createLinearGradient(ls.x - sw(8), midTop.y, rs.x + sw(8), midBot.y);
      shirtGrad.addColorStop(0, PALETTE.shirtFront.rim);
      shirtGrad.addColorStop(0.22, PALETTE.shirtFront.hi);
      shirtGrad.addColorStop(0.62, PALETTE.shirtFront.mid);
      shirtGrad.addColorStop(1, PALETTE.shirtFront.sh);
      ctx.fillStyle = shirtGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(8, 15, 26, 0.38)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Crew neck collar cutout (skin triangle at neck base)
      ctx.fillStyle = PALETTE.skinFront.mid;
      ctx.beginPath();
      ctx.ellipse(midTop.x, midTop.y - sw(1), sw(8), sw(5), 0, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#0f5c57';
      ctx.lineWidth = sw(1.8);
      ctx.stroke();

      // Subtle athletic center seam & pectoral definition
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = sw(1.2);
      ctx.beginPath();
      ctx.moveTo(midTop.x - sw(11), midTop.y + sw(14));
      ctx.quadraticCurveTo(midTop.x - sw(5), midTop.y + sw(19), midTop.x - sw(1), midTop.y + sw(16));
      ctx.moveTo(midTop.x + sw(11), midTop.y + sw(14));
      ctx.quadraticCurveTo(midTop.x + sw(5), midTop.y + sw(19), midTop.x + sw(1), midTop.y + sw(16));
      ctx.stroke();

      // Target core / chest heatmap overlay
      if (glow > 0.05) {
        const cy = targets.has('core') ? lerp(midTop.y, midBot.y, 0.66) : lerp(midTop.y, midBot.y, 0.32);
        const cg = ctx.createRadialGradient(midTop.x, cy, 2, midTop.x, cy, sw(18));
        cg.addColorStop(0, `rgba(251, 146, 60, ${0.75 * glow})`);
        cg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(midTop.x, cy, sw(15), sw(13), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // SIDE VIEW: Anatomically contoured ribcage, chest, spine, waist & glute
      const sh = {
        x: sx((pose.lShoulder.x + pose.rShoulder.x) * 0.5),
        y: sy((pose.lShoulder.y + pose.rShoulder.y) * 0.5),
      };
      const hip = { x: sx(pose.pelvis.x), y: sy(pose.pelvis.y) };
      const dx = hip.x - sh.x;
      const dy = hip.y - sh.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      // Forward chest normal (assuming facing right)
      const fnx = uy;
      const fny = -ux;
      const curveOffset = sw(pose.spineCurve || 0);

      // Build sculpted torso side polygon
      const topBack = { x: sh.x - fnx * sw(8), y: sh.y - fny * sw(8) };
      const topFront = { x: sh.x + fnx * sw(9), y: sh.y + fny * sw(9) };
      const chestFront = {
        x: sh.x + ux * (len * 0.32) + fnx * sw(12.5),
        y: sh.y + uy * (len * 0.32) + fny * sw(12.5) - curveOffset * 0.5,
      };
      const bellyFront = {
        x: sh.x + ux * (len * 0.72) + fnx * sw(8.5),
        y: sh.y + uy * (len * 0.72) + fny * sw(8.5) - curveOffset * 0.6,
      };
      const hipFront = { x: hip.x + fnx * sw(9), y: hip.y + fny * sw(9) };
      const gluteBack = { x: hip.x - fnx * sw(12.5), y: hip.y - fny * sw(12.5) };
      const lumbarBack = {
        x: sh.x + ux * (len * 0.68) - fnx * sw(6.5),
        y: sh.y + uy * (len * 0.68) - fny * sw(6.5) - curveOffset,
      };
      const upperBack = {
        x: sh.x + ux * (len * 0.25) - fnx * sw(10.5),
        y: sh.y + uy * (len * 0.25) - fny * sw(10.5) - curveOffset * 0.8,
      };

      // Sculpted glute/hip shorts cap
      ctx.beginPath();
      ctx.ellipse(hip.x - fnx * sw(2), hip.y - fny * sw(2), sw(12.5), sw(10.5), Math.atan2(dy, dx), 0, Math.PI * 2);
      const gluteGrad = ctx.createLinearGradient(hipFront.x, hipFront.y, gluteBack.x, gluteBack.y);
      gluteGrad.addColorStop(0, PALETTE.pantsFront.hi);
      gluteGrad.addColorStop(0.55, PALETTE.pantsFront.mid);
      gluteGrad.addColorStop(1, PALETTE.pantsFront.sh);
      ctx.fillStyle = gluteGrad;
      ctx.fill();

      if (gluteActive) {
        const gg = ctx.createRadialGradient(gluteBack.x + fnx * sw(4), gluteBack.y + fny * sw(4), 2, gluteBack.x + fnx * sw(4), gluteBack.y + fny * sw(4), sw(12));
        gg.addColorStop(0, `rgba(251, 146, 60, ${0.75 * (0.55 + 0.45 * pulse)})`);
        gg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = gg;
        ctx.fill();
      }

      // Sculpted shirt torso
      ctx.beginPath();
      ctx.moveTo(topBack.x, topBack.y);
      ctx.quadraticCurveTo(sh.x - ux * sw(5), sh.y - uy * sw(5), topFront.x, topFront.y);
      ctx.bezierCurveTo(chestFront.x, chestFront.y, bellyFront.x, bellyFront.y, hipFront.x - ux * sw(3), hipFront.y - uy * sw(3));
      ctx.lineTo(gluteBack.x - ux * sw(4), gluteBack.y - uy * sw(4));
      ctx.bezierCurveTo(lumbarBack.x, lumbarBack.y, upperBack.x, upperBack.y, topBack.x, topBack.y);
      ctx.closePath();

      const tGrad = ctx.createLinearGradient(chestFront.x, chestFront.y, upperBack.x, upperBack.y);
      tGrad.addColorStop(0, PALETTE.shirtFront.rim);
      tGrad.addColorStop(0.25, PALETTE.shirtFront.hi);
      tGrad.addColorStop(0.65, PALETTE.shirtFront.mid);
      tGrad.addColorStop(1, PALETTE.shirtFront.sh);
      ctx.fillStyle = tGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(8, 15, 26, 0.42)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Waistband accent
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = sw(2.2);
      ctx.beginPath();
      ctx.moveTo(hipFront.x - ux * sw(3), hipFront.y - uy * sw(3));
      ctx.lineTo(gluteBack.x - ux * sw(4), gluteBack.y - uy * sw(4));
      ctx.stroke();

      if (glow > 0.05) {
        const focusPt = targets.has('chest')
          ? chestFront
          : targets.has('upper_back')
            ? upperBack
            : bellyFront;
        const mg = ctx.createRadialGradient(focusPt.x, focusPt.y, 1, focusPt.x, focusPt.y, sw(14));
        mg.addColorStop(0, `rgba(251, 146, 60, ${0.78 * glow})`);
        mg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(focusPt.x, focusPt.y, sw(14), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ========================================================================
  // SCULPTED HEAD, NECK, FACE PROFILE & ATHLETIC HAIR
  // ========================================================================
  drawSculptedHead(ctx, pose, sx, sy, sw) {
    const hx = sx(pose.head.x);
    const hy = sy(pose.head.y);
    const nx = sx(pose.neck.x);
    const ny = sy(pose.neck.y);

    // Tapered neck connecting head to shoulders
    this.drawSculptedLimb(ctx, hx, hy + sw(5), nx, ny + sw(4), {
      r1: sw(5.2), r2: sw(6.4), bulgeA: sw(5.6), bulgeB: sw(5.8), peakT: 0.5,
    }, PALETTE.skinFront, 0);

    ctx.save();
    const headAngle = Math.atan2(hy - ny, hx - nx) + Math.PI / 2;
    ctx.translate(hx, hy);
    ctx.rotate(pose.view === 'side' ? Math.max(-0.9, Math.min(0.9, headAngle * 0.45)) : 0);

    if (pose.view === 'side') {
      // Sculpted profile cranium + jaw + nose
      ctx.beginPath();
      ctx.moveTo(sw(-2), sw(-14));
      ctx.bezierCurveTo(sw(11), sw(-14), sw(13), sw(-4), sw(12.5), sw(1));
      // Subtle nose bridge & tip
      ctx.lineTo(sw(15), sw(3.2));
      ctx.lineTo(sw(12.5), sw(5));
      // Lips & chin
      ctx.quadraticCurveTo(sw(12.5), sw(11), sw(7), sw(13));
      // Jawline back to ear/neck
      ctx.quadraticCurveTo(sw(-2), sw(14), sw(-9), sw(8));
      ctx.bezierCurveTo(sw(-14), sw(1), sw(-13), sw(-14), sw(-2), sw(-14));
      ctx.closePath();

      const faceGrad = ctx.createRadialGradient(sw(5), sw(-3), sw(2), sw(0), sw(0), sw(16));
      faceGrad.addColorStop(0, PALETTE.skinFront.hi);
      faceGrad.addColorStop(0.65, PALETTE.skinFront.mid);
      faceGrad.addColorStop(1, PALETTE.skinFront.sh);
      ctx.fillStyle = faceGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Focused eye & eyebrow
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(sw(8.8), sw(-1.5), sw(1.4), sw(1.6), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = sw(1.2);
      ctx.beginPath();
      ctx.moveTo(sw(6.5), sw(-4.2));
      ctx.lineTo(sw(10.8), sw(-3.8));
      ctx.stroke();

      // Styled athletic hair with back volume & specular highlight
      ctx.beginPath();
      ctx.moveTo(sw(11), sw(-6.5));
      ctx.bezierCurveTo(sw(9), sw(-17), sw(-11), sw(-17), sw(-13.5), sw(-4));
      ctx.bezierCurveTo(sw(-14.5), sw(3), sw(-10), sw(8), sw(-7), sw(7));
      ctx.quadraticCurveTo(sw(-4), sw(1), sw(-2), sw(-4));
      ctx.quadraticCurveTo(sw(4), sw(-7), sw(11), sw(-6.5));
      ctx.closePath();
      const hairGrad = ctx.createLinearGradient(sw(-12), sw(-15), sw(8), sw(4));
      hairGrad.addColorStop(0, '#334155');
      hairGrad.addColorStop(0.5, '#1e293b');
      hairGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = hairGrad;
      ctx.fill();

      // Ear detail
      ctx.fillStyle = PALETTE.skinFront.mid;
      ctx.beginPath();
      ctx.ellipse(sw(-3.5), sw(2), sw(2.1), sw(3.2), -0.15, 0, Math.PI * 2);
      ctx.fill();

      // Athletic teal headband stripe
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = sw(2.6);
      ctx.beginPath();
      ctx.moveTo(sw(-11.5), sw(-4));
      ctx.quadraticCurveTo(sw(0), sw(-8.5), sw(11.5), sw(-5.2));
      ctx.stroke();
    } else {
      // FRONT VIEW: Sculpted oval head, ears, athletic hair, friendly eyes
      // Ears
      ctx.fillStyle = PALETTE.skinFront.sh;
      ctx.beginPath();
      ctx.ellipse(sw(-11.8), sw(1), sw(2.2), sw(3.6), 0, 0, Math.PI * 2);
      ctx.ellipse(sw(11.8), sw(1), sw(2.2), sw(3.6), 0, 0, Math.PI * 2);
      ctx.fill();

      // Face oval with tapered jawline
      ctx.beginPath();
      ctx.moveTo(0, sw(-14));
      ctx.bezierCurveTo(sw(12), sw(-14), sw(12.5), sw(2), sw(8.5), sw(9.5));
      ctx.quadraticCurveTo(0, sw(15.5), sw(-8.5), sw(9.5));
      ctx.bezierCurveTo(sw(-12.5), sw(2), sw(-12), sw(-14), 0, sw(-14));
      ctx.closePath();

      const fGrad = ctx.createRadialGradient(sw(-3), sw(-3), sw(2), 0, 0, sw(15));
      fGrad.addColorStop(0, PALETTE.skinFront.hi);
      fGrad.addColorStop(0.68, PALETTE.skinFront.mid);
      fGrad.addColorStop(1, PALETTE.skinFront.sh);
      ctx.fillStyle = fGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Eyes & confident slight smile
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(sw(-4.2), sw(-0.5), sw(1.4), 0, Math.PI * 2);
      ctx.arc(sw(4.2), sw(-0.5), sw(1.4), 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#9a5b35';
      ctx.lineWidth = sw(1.2);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, sw(4.2), sw(3.4), 0.2, Math.PI - 0.2);
      ctx.stroke();

      // Styled hair top
      ctx.beginPath();
      ctx.moveTo(sw(-11.8), sw(-3.5));
      ctx.bezierCurveTo(sw(-13), sw(-16.5), sw(13), sw(-16.5), sw(11.8), sw(-3.5));
      ctx.quadraticCurveTo(sw(4), sw(-9), sw(-11.8), sw(-3.5));
      ctx.closePath();
      const hGrad = ctx.createLinearGradient(sw(-10), sw(-16), sw(10), sw(-4));
      hGrad.addColorStop(0, '#334155');
      hGrad.addColorStop(0.55, '#1e293b');
      hGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = hGrad;
      ctx.fill();

      // Headband
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = sw(2.8);
      ctx.beginPath();
      ctx.moveTo(sw(-11.2), sw(-5.2));
      ctx.quadraticCurveTo(0, sw(-8), sw(11.2), sw(-5.2));
      ctx.stroke();
    }
    ctx.restore();
  }

  // ========================================================================
  // SCULPTED ATHLETIC SNEAKER
  // ========================================================================
  drawSneaker(ctx, fx, fy, isSide, isBack, sw) {
    ctx.save();
    ctx.translate(fx, fy);
    const upperCol = isBack ? '#334155' : '#0f766e';
    const soleCol = isBack ? '#cbd5e1' : '#f8fafc';

    if (isSide) {
      // Sculpted running shoe profile
      ctx.beginPath();
      ctx.moveTo(sw(-6), sw(-5));
      ctx.lineTo(sw(3), sw(-6));
      ctx.quadraticCurveTo(sw(13), sw(-4), sw(14.5), sw(0));
      ctx.lineTo(sw(-6.5), sw(0));
      ctx.closePath();
      ctx.fillStyle = upperCol;
      ctx.fill();

      // White sculpted EVA midsole
      ctx.fillStyle = soleCol;
      ctx.beginPath();
      ctx.roundRect(sw(-7), sw(-2), sw(22), sw(3.6), sw(1.8));
      ctx.fill();

      // Sport accent swoosh
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = sw(1.4);
      ctx.beginPath();
      ctx.moveTo(sw(-2), sw(-3.2));
      ctx.lineTo(sw(7), sw(-2.5));
      ctx.stroke();
    } else {
      // Front-facing sneaker
      ctx.fillStyle = upperCol;
      ctx.beginPath();
      ctx.ellipse(0, sw(-3), sw(7.2), sw(4.4), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = soleCol;
      ctx.beginPath();
      ctx.roundRect(sw(-7.4), sw(-1.5), sw(14.8), sw(3.2), sw(1.6));
      ctx.fill();
    }
    ctx.restore();
  }

  // ========================================================================
  // DETAILED HOUSEHOLD PROPS (Chair, Wall, Mat, Water Bottles, 5L Jug, Bags, Towel)
  // ========================================================================
  drawPropBack(ctx, pose, sx, sy, sw) {
    const p = pose.prop;
    if (p === 'mat') {
      ctx.save();
      const x1 = sx(92);
      const x2 = sx(292);
      const y = sy(221);
      // Perspective yoga mat with subtle sheen
      const matGrad = ctx.createLinearGradient(x1, y, x2, y + sw(8));
      matGrad.addColorStop(0, '#0f766e');
      matGrad.addColorStop(0.5, '#14b8a6');
      matGrad.addColorStop(1, '#0d9488');
      ctx.fillStyle = matGrad;
      ctx.beginPath();
      ctx.roundRect(x1, y, x2 - x1, sw(7), sw(3.5));
      ctx.fill();
      ctx.strokeStyle = 'rgba(204, 251, 241, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    } else if (p === 'wall') {
      const wx = sx(pose.propPose?.x || 284);
      ctx.save();
      const wg = ctx.createLinearGradient(wx, 0, sx(400), 0);
      wg.addColorStop(0, '#334155');
      wg.addColorStop(0.15, '#1e293b');
      wg.addColorStop(1, '#0f172a');
      ctx.fillStyle = wg;
      ctx.fillRect(wx, sy(22), sx(400) - wx, sy(224) - sy(22));
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(wx, sy(22));
      ctx.lineTo(wx, sy(224));
      ctx.stroke();
      ctx.restore();
    } else if (p === 'chair_left' || p === 'chair_right' || p === 'chair_center') {
      const cx = pose.propPose?.x || 152;
      const flip = p === 'chair_right' ? -1 : 1;
      ctx.save();
      if (p === 'chair_center') {
        // Front view Scandinavian wooden & cushioned chair
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(sx(172), sy(114), sx(56) - sx(0), sy(52) - sy(0), sw(6));
        ctx.fill();
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.roundRect(sx(168), sy(166), sx(64) - sx(0), sw(10), sw(4));
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = sw(4.2);
        ctx.beginPath();
        ctx.moveTo(sx(174), sy(176)); ctx.lineTo(sx(172), sy(224));
        ctx.moveTo(sx(226), sy(176)); ctx.lineTo(sx(228), sy(224));
        ctx.stroke();
      } else {
        // 3D-shaded side-view sturdy wooden home chair
        const seatStart = cx - 20 * flip;
        const seatEnd = cx + 22 * flip;
        const woodGrad = ctx.createLinearGradient(sx(seatStart), sy(120), sx(seatEnd), sy(224));
        woodGrad.addColorStop(0, '#d9a066');
        woodGrad.addColorStop(0.5, '#b07843');
        woodGrad.addColorStop(1, '#7c5029');

        ctx.strokeStyle = woodGrad;
        ctx.lineWidth = sw(5);
        ctx.lineCap = 'round';
        // Back leg + backrest
        ctx.beginPath();
        ctx.moveTo(sx(seatStart - 2 * flip), sy(120));
        ctx.lineTo(sx(seatStart), sy(224));
        // Front leg
        ctx.moveTo(sx(seatEnd - 4 * flip), sy(178));
        ctx.lineTo(sx(seatEnd - 2 * flip), sy(224));
        // Crossbar support
        ctx.lineWidth = sw(3);
        ctx.moveTo(sx(seatStart), sy(204));
        ctx.lineTo(sx(seatEnd - 3 * flip), sy(204));
        ctx.stroke();

        // Cushioned seat pad
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(
          sx(Math.min(seatStart, seatEnd)),
          sy(171),
          Math.abs(sx(seatEnd) - sx(seatStart)),
          sw(9),
          sw(4)
        );
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawPropFront(ctx, pose, sx, sy, sw) {
    const p = pose.prop;
    if (p === 'bottles') {
      // Realistic translucent 1.5L water bottles with water level & specular sheen
      [pose.lHand, pose.rHand].forEach((hand) => {
        ctx.save();
        const hx = sx(hand.x);
        const hy = sy(hand.y);
        ctx.translate(hx, hy);
        ctx.rotate(pose.sway * 0.35);

        // Bottle silhouette
        const bGrad = ctx.createLinearGradient(-sw(7), 0, sw(7), 0);
        bGrad.addColorStop(0, '#bae6fd');
        bGrad.addColorStop(0.3, '#38bdf8');
        bGrad.addColorStop(0.75, '#0284c7');
        bGrad.addColorStop(1, '#0369a1');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.roundRect(-sw(6.5), -sw(11), sw(13), sw(24), sw(4.5));
        ctx.fill();

        // White label band
        ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
        ctx.fillRect(-sw(6.2), -sw(2.5), sw(12.4), sw(6.5));
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(-sw(4.5), -sw(0.5), sw(9), sw(2));

        // Neck & cap
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-sw(2.8), -sw(14), sw(5.6), sw(3.5));
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(-sw(3.4), -sw(16.5), sw(6.8), sw(3), sw(1));
        ctx.fill();

        // Glassy highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(-sw(4.2), -sw(9), sw(1.8), sw(19));
        ctx.restore();
      });
    } else if (p === 'jug') {
      // Realistic 5L Water Jug (garrafa) with ergonomic side handle!
      const pt = pose.propPose || { x: (pose.lHand.x + pose.rHand.x) / 2, y: (pose.lHand.y + pose.rHand.y) / 2 };
      ctx.save();
      ctx.translate(sx(pt.x), sy(pt.y));

      const jGrad = ctx.createLinearGradient(-sw(14), 0, sw(14), 0);
      jGrad.addColorStop(0, '#bae6fd');
      jGrad.addColorStop(0.3, '#38bdf8');
      jGrad.addColorStop(0.78, '#0284c7');
      jGrad.addColorStop(1, '#075985');
      ctx.fillStyle = jGrad;
      ctx.beginPath();
      ctx.roundRect(-sw(13), -sw(15), sw(26), sw(31), sw(7));
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Label stripe ("5L")
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillRect(-sw(12), -sw(3), sw(24), sw(8));
      ctx.fillStyle = '#0369a1';
      ctx.font = `800 ${Math.max(8, Math.round(sw(7)))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('5L', 0, sw(3.5));

      // Cap
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(-sw(4.5), -sw(20), sw(9), sw(5.5), sw(2));
      ctx.fill();
      // Specular reflection
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.fillRect(-sw(9.5), -sw(12), sw(3), sw(24));
      ctx.restore();
    } else if (p === 'bags') {
      // Realistic weighted tote bags filled with pasta/rice packs
      [pose.lHand, pose.rHand].forEach((hand) => {
        ctx.save();
        ctx.translate(sx(hand.x), sy(hand.y));
        ctx.rotate(pose.sway * 0.45);
        // Straps
        ctx.strokeStyle = '#fed7aa';
        ctx.lineWidth = sw(2.3);
        ctx.beginPath();
        ctx.arc(0, sw(5), sw(6.5), Math.PI, 0);
        ctx.stroke();

        // Bag body with 3D fold gradient
        const bagGrad = ctx.createLinearGradient(-sw(11), 0, sw(11), 0);
        bagGrad.addColorStop(0, '#fb923c');
        bagGrad.addColorStop(0.55, '#ea580c');
        bagGrad.addColorStop(1, '#9a3412');
        ctx.fillStyle = bagGrad;
        ctx.beginPath();
        ctx.roundRect(-sw(10.5), sw(5.5), sw(21), sw(23), sw(5));
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 237, 213, 0.5)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Weight badge on bag
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.font = `800 ${Math.max(7, Math.round(sw(6.2)))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('KG', 0, sw(19.5));
        ctx.restore();
      });
    } else if (p === 'towel') {
      ctx.save();
      const lx = sx(pose.lHand.x);
      const ly = sy(pose.lHand.y);
      const rx = sx(pose.rHand.x);
      const ry = sy(pose.rHand.y);
      const tGrad = ctx.createLinearGradient(lx, ly - sw(5), lx, ly + sw(5));
      tGrad.addColorStop(0, '#fdba74');
      tGrad.addColorStop(0.5, '#f97316');
      tGrad.addColorStop(1, '#c2410c');
      ctx.strokeStyle = tGrad;
      ctx.lineWidth = sw(9);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(rx, ry);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 247, 237, 0.55)';
      ctx.lineWidth = sw(1.6);
      ctx.beginPath();
      ctx.moveTo(lx + sw(4), ly - sw(1.5));
      ctx.lineTo(rx - sw(4), ry - sw(1.5));
      ctx.stroke();
      ctx.restore();
    }
  }

  // ========================================================================
  // MAIN 60FPS FRAME RENDERER
  // ========================================================================
  renderFrame() {
    if (!this.ctx || !this.width || !this.height) return;
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    this.drawStudioBackground(ctx, w, h);

    const ex = this.exercise;
    if (!ex) return;

    const cycleSec = ex.tempoSec || 3.2;
    const p = (this.elapsed % cycleSec) / cycleSec;
    const pose = this.computePose(ex.animationType, p);

    if (pose.phaseText !== this.currentPhase) {
      this.currentPhase = pose.phaseText;
      if (this.onPhaseChange) this.onPhaseChange(pose.phaseText);
    }

    const scale = Math.min(w / 400, h / 260);
    const ox = (w - 400 * scale) / 2;
    const oy = (h - 260 * scale) / 2;
    const sx = (x) => ox + x * scale;
    const sy = (y) => oy + y * scale;
    const sw = (v) => v * scale;

    const targets = new Set(ex.targetMuscles || []);
    const pulse = 0.55 + 0.45 * Math.sin(this.elapsed * 5.0);
    const qGlow = (targets.has('quads') || targets.has('hamstrings')) ? pulse : 0;
    const cGlow = targets.has('calves') ? pulse : 0;
    const aGlow = (targets.has('arms') || targets.has('shoulders')) ? pulse : 0;

    // Grounded soft multi-layer studio contact shadow
    const centerFootX = (pose.lFoot.x + pose.rFoot.x) * 0.5;
    const shadowSpread = Math.max(36, Math.abs(pose.lFoot.x - pose.rFoot.x) * 0.72 + 28);
    ctx.save();
    const shGrad = ctx.createRadialGradient(sx(centerFootX), sy(225), sw(4), sx(centerFootX), sy(225), sw(shadowSpread));
    shGrad.addColorStop(0, 'rgba(2, 6, 23, 0.62)');
    shGrad.addColorStop(0.65, 'rgba(2, 6, 23, 0.24)');
    shGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(sx(centerFootX), sy(225), sw(shadowSpread), sw(9), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Background scene props (mat, chair, wall)
    this.drawPropBack(ctx, pose, sx, sy, sw);

    const isSide = pose.view === 'side';
    const backPants = isSide ? PALETTE.pantsBack : PALETTE.pantsFront;
    const backSkin = isSide ? PALETTE.skinBack : PALETTE.skinFront;

    // ---- 1. BACK LEG (Thigh + Calf + Sneaker) ----
    this.drawSculptedLimb(ctx, sx(pose.lHip.x), sy(pose.lHip.y), sx(pose.lKnee.x), sy(pose.lKnee.y), {
      r1: sw(9.4), r2: sw(6.4), bulgeA: sw(10.6), bulgeB: sw(8.8), peakT: 0.36,
    }, backPants, isSide ? qGlow * 0.45 : qGlow);

    this.drawSculptedLimb(ctx, sx(pose.lKnee.x), sy(pose.lKnee.y), sx(pose.lFoot.x), sy(pose.lFoot.y - 3), {
      r1: sw(6.0), r2: sw(4.0), bulgeA: sw(5.8), bulgeB: sw(7.4), peakT: 0.32,
    }, backSkin, isSide ? cGlow * 0.45 : cGlow);

    this.drawSneaker(ctx, sx(pose.lFoot.x), sy(pose.lFoot.y), isSide, isSide, sw);

    // ---- 2. BACK ARM (Upper Arm + Forearm + Hand) ----
    this.drawSculptedLimb(ctx, sx(pose.lShoulder.x), sy(pose.lShoulder.y), sx(pose.lElbow.x), sy(pose.lElbow.y), {
      r1: sw(6.8), r2: sw(5.0), bulgeA: sw(7.2), bulgeB: sw(6.8), peakT: 0.38,
    }, isSide ? PALETTE.shirtBack : PALETTE.skinFront, isSide ? aGlow * 0.4 : aGlow);

    this.drawSculptedLimb(ctx, sx(pose.lElbow.x), sy(pose.lElbow.y), sx(pose.lHand.x), sy(pose.lHand.y), {
      r1: sw(4.9), r2: sw(3.3), bulgeA: sw(5.4), bulgeB: sw(4.6), peakT: 0.28,
    }, backSkin, 0);

    // Back hand
    ctx.fillStyle = backSkin.mid;
    ctx.beginPath();
    ctx.arc(sx(pose.lHand.x), sy(pose.lHand.y), sw(4.2), 0, Math.PI * 2);
    ctx.fill();

    // ---- 3. SCULPTED TORSO & SHORTS ----
    this.drawSculptedTorso(ctx, pose, sx, sy, sw, targets, pulse);

    // ---- 4. FRONT LEG (Sculpted Quad/Hamstring + Gastrocnemius Calf + Sneaker) ----
    this.drawSculptedLimb(ctx, sx(pose.rHip.x), sy(pose.rHip.y), sx(pose.rKnee.x), sy(pose.rKnee.y), {
      r1: sw(9.8), r2: sw(6.6), bulgeA: sw(11.0), bulgeB: sw(9.2), peakT: 0.36,
    }, PALETTE.pantsFront, qGlow);

    this.drawSculptedLimb(ctx, sx(pose.rKnee.x), sy(pose.rKnee.y), sx(pose.rFoot.x), sy(pose.rFoot.y - 3), {
      r1: sw(6.2), r2: sw(4.1), bulgeA: sw(6.0), bulgeB: sw(7.8), peakT: 0.32,
    }, PALETTE.skinFront, cGlow);

    this.drawSneaker(ctx, sx(pose.rFoot.x), sy(pose.rFoot.y), isSide, false, sw);

    // ---- 5. SCULPTED HEAD, PROFILE & HAIR ----
    this.drawSculptedHead(ctx, pose, sx, sy, sw);

    // ---- 6. FRONT ARM (Deltoid/Sleeve Cap + Sculpted Bicep/Tricep + Forearm + Hand) ----
    // Upper arm
    this.drawSculptedLimb(ctx, sx(pose.rShoulder.x), sy(pose.rShoulder.y), sx(pose.rElbow.x), sy(pose.rElbow.y), {
      r1: sw(7.2), r2: sw(5.2), bulgeA: sw(7.8), bulgeB: sw(7.0), peakT: 0.38,
    }, PALETTE.skinFront, aGlow);

    // Short athletic sleeve cap at shoulder
    const sMidX = lerp(pose.rShoulder.x, pose.rElbow.x, 0.38);
    const sMidY = lerp(pose.rShoulder.y, pose.rElbow.y, 0.38);
    this.drawSculptedLimb(ctx, sx(pose.rShoulder.x), sy(pose.rShoulder.y), sx(sMidX), sy(sMidY), {
      r1: sw(7.8), r2: sw(6.9), bulgeA: sw(8.0), bulgeB: sw(7.6), peakT: 0.35,
    }, PALETTE.shirtFront, targets.has('shoulders') ? pulse * 0.7 : 0);

    // Forearm
    this.drawSculptedLimb(ctx, sx(pose.rElbow.x), sy(pose.rElbow.y), sx(pose.rHand.x), sy(pose.rHand.y), {
      r1: sw(5.1), r2: sw(3.4), bulgeA: sw(5.6), bulgeB: sw(4.8), peakT: 0.28,
    }, PALETTE.skinFront, 0);

    // Front sculpted hand
    ctx.fillStyle = PALETTE.skinFront.hi;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.3)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(sx(pose.rHand.x), sy(pose.rHand.y), sw(4.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // ---- 7. FOREGROUND HOUSEHOLD PROPS ----
    this.drawPropFront(ctx, pose, sx, sy, sw);

    // ---- 8. STUDIO BROADCAST HUD OVERLAYS ----
    if (!this.compact) {
      ctx.save();
      const label = pose.phaseText;
      ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
      const tw = ctx.measureText(label).width;
      const pillW = tw + 24;
      const pillH = 25;
      ctx.fillStyle = 'rgba(9, 17, 29, 0.78)';
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(12, 12, pillW, pillH, 12.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = this.playing ? '#34d399' : '#fb923c';
      ctx.beginPath();
      ctx.arc(23, 24.5, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, 33, 28.5);

      // Muscle target tag (top-right)
      const mLabel = `● ${ex.muscleGroup.toUpperCase()}`;
      const mw = ctx.measureText(mLabel).width + 18;
      ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.5)';
      ctx.beginPath();
      ctx.roundRect(w - mw - 12, 12, mw, 25, 12.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fed7aa';
      ctx.fillText(mLabel, w - mw - 3, 28.5);

      // Smooth tempo cycle bar along very bottom of studio video
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fillRect(0, h - 3.5, w, 3.5);
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(0, h - 3.5, w * p, 3.5);
      ctx.restore();
    }
  }
}
