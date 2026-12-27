// VitalFit 60fps Biomechanical Exercise Video-Coach Engine (HTML5 Canvas)
// Smooth articulated anatomical figure + glowing muscle highlights + household props (water bottles, jug, bags, chair, wall, towel, mat)

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// Smooth symmetric wave 0 -> 1 -> 0 over cycle p in [0, 1)
function repWave(p, holdTop = 0.12) {
  const half = (1 - holdTop) / 2;
  if (p < half) return easeInOut(p / half);
  if (p < half + holdTop) return 1;
  return easeInOut(1 - (p - half - holdTop) / half);
}

// Two-point inverse kinematics helper for natural elbow/knee bending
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

    this._handleResize = this.resize.bind(this);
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

      const cycleSec = (this.exercise?.tempoSec || 3.2);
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

  // Computes normalized skeleton pose in virtual 400x260 studio coords (floor at y = 222)
  computePose(type, p) {
    const floor = 222;
    const w = repWave(p, 0.14);
    const s = Math.sin(p * Math.PI * 2);
    const sHalf = Math.sin(p * Math.PI);
    const alt = p < 0.5 ? repWave(p * 2, 0.1) : -repWave((p - 0.5) * 2, 0.1);

    // Default neutral standing front/3-4 pose
    const pose = {
      view: 'front',
      phaseText: 'SIGUE EL RITMO',
      head: { x: 200, y: 74 },
      neck: { x: 200, y: 92 },
      lShoulder: { x: 180, y: 98 },
      rShoulder: { x: 220, y: 98 },
      lElbow: { x: 170, y: 132 },
      rElbow: { x: 230, y: 132 },
      lHand: { x: 168, y: 164 },
      rHand: { x: 232, y: 164 },
      pelvis: { x: 200, y: 146 },
      lHip: { x: 187, y: 148 },
      rHip: { x: 213, y: 148 },
      lKnee: { x: 184, y: 184 },
      rKnee: { x: 216, y: 184 },
      lFoot: { x: 182, y: floor },
      rFoot: { x: 218, y: floor },
      prop: this.exercise?.prop || 'none',
      propPose: null,
      motionArrows: [],
    };

    switch (type) {
      case 'squat':
      case 'goblet_squat': {
        pose.view = 'side';
        const depth = w * 46;
        const hipX = 196 - w * 24;
        const hipY = 144 + depth;
        const torsoLean = w * 18;
        const shX = hipX + 6 + torsoLean;
        const shY = hipY - 50 + w * 4;
        const footX = 206;
        const knee = solve2BoneIK(hipX, hipY, footX, floor, 40, 40, -1);

        pose.head = { x: shX + 6, y: shY - 19 };
        pose.neck = { x: shX + 2, y: shY - 4 };
        pose.lShoulder = { x: shX - 4, y: shY };
        pose.rShoulder = { x: shX + 4, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 3, y: hipY };
        pose.rHip = { x: hipX + 3, y: hipY };
        pose.lKnee = { x: knee.x - 4, y: knee.y };
        pose.rKnee = { x: knee.x + 3, y: knee.y };
        pose.lFoot = { x: footX - 5, y: floor };
        pose.rFoot = { x: footX + 4, y: floor };

        if (type === 'goblet_squat') {
          const handX = shX + 24;
          const handY = shY + 18;
          pose.lElbow = { x: shX + 6, y: shY + 26 };
          pose.rElbow = { x: shX + 12, y: shY + 28 };
          pose.lHand = { x: handX - 2, y: handY };
          pose.rHand = { x: handX + 2, y: handY };
          pose.prop = 'jug';
          pose.propPose = { x: handX + 6, y: handY + 2 };
        } else {
          // Arms counterbalance forward as you squat
          const armLift = w;
          pose.lElbow = { x: shX + 12 + armLift * 14, y: shY + 24 - armLift * 16 };
          pose.rElbow = { x: shX + 16 + armLift * 16, y: shY + 24 - armLift * 16 };
          pose.lHand = { x: shX + 18 + armLift * 36, y: shY + 46 - armLift * 38 };
          pose.rHand = { x: shX + 22 + armLift * 38, y: shY + 46 - armLift * 38 };
        }
        pose.phaseText = p < 0.43 ? 'BAJA CON CONTROL' : p < 0.57 ? 'MANTÉN ABAJO' : 'SUBE EMPUJANDO TALONES';
        pose.motionArrows = [{ x: 144, y1: 128, y2: 174, dir: p < 0.5 ? 1 : -1 }];
        break;
      }

      case 'chair_squat': {
        pose.view = 'side';
        const depth = w * 38;
        const hipX = 198 - w * 26;
        const hipY = 144 + depth;
        const shX = hipX + 6 + w * 14;
        const shY = hipY - 50 + w * 3;
        const footX = 212;
        const knee = solve2BoneIK(hipX, hipY, footX, floor, 40, 40, -1);

        pose.head = { x: shX + 5, y: shY - 19 };
        pose.neck = { x: shX + 2, y: shY - 4 };
        pose.lShoulder = { x: shX - 3, y: shY };
        pose.rShoulder = { x: shX + 3, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };
        pose.lKnee = { x: knee.x - 3, y: knee.y };
        pose.rKnee = { x: knee.x + 3, y: knee.y };
        pose.lFoot = { x: footX - 4, y: floor };
        pose.rFoot = { x: footX + 4, y: floor };
        pose.lElbow = { x: shX + 14 + w * 12, y: shY + 20 - w * 12 };
        pose.rElbow = { x: shX + 18 + w * 12, y: shY + 20 - w * 12 };
        pose.lHand = { x: shX + 22 + w * 28, y: shY + 34 - w * 24 };
        pose.rHand = { x: shX + 26 + w * 28, y: shY + 34 - w * 24 };
        pose.prop = 'chair_left';
        pose.propPose = { x: 152, y: floor };
        pose.phaseText = p < 0.43 ? 'SIÉNTATE DESPACIO' : p < 0.57 ? 'ROZA LA SILLA' : 'PONTE DE PIE';
        break;
      }

      case 'seated_knee_ext': {
        pose.view = 'side';
        const ext = w;
        const hipX = 174;
        const hipY = 176;
        const shX = 172;
        const shY = 124;
        const rKneeX = 212;
        const rKneeY = 178;
        const footAngle = lerp(Math.PI * 0.5, 0.04, ext);
        const rFootX = rKneeX + Math.cos(footAngle) * 42;
        const rFootY = rKneeY + Math.sin(footAngle) * 42;

        pose.head = { x: shX + 4, y: shY - 19 };
        pose.neck = { x: shX + 1, y: shY - 4 };
        pose.lShoulder = { x: shX - 3, y: shY };
        pose.rShoulder = { x: shX + 3, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };
        pose.lKnee = { x: 208, y: 180 };
        pose.lFoot = { x: 208, y: floor };
        pose.rKnee = { x: rKneeX, y: rKneeY };
        pose.rFoot = { x: rFootX, y: rFootY };
        pose.lElbow = { x: shX + 6, y: shY + 26 };
        pose.rElbow = { x: shX + 10, y: shY + 26 };
        pose.lHand = { x: hipX + 12, y: hipY + 4 };
        pose.rHand = { x: hipX + 14, y: hipY + 4 };
        pose.prop = 'chair_left';
        pose.propPose = { x: 156, y: floor };
        pose.phaseText = p < 0.43 ? 'ESTIRA LA PIERNA' : p < 0.57 ? 'APRIETA EL MUSLO' : 'BAJA SUAVE';
        break;
      }

      case 'lunge': {
        pose.view = 'side';
        const depth = Math.abs(alt) * 34;
        const side = alt >= 0 ? 1 : -1;
        const hipX = 200;
        const hipY = 144 + depth;
        const shX = hipX + 4;
        const shY = hipY - 50;

        const frontFootX = 232;
        const backFootX = 160;
        const fKnee = solve2BoneIK(hipX, hipY, frontFootX, floor, 42, 40, -1);
        const bKnee = solve2BoneIK(hipX, hipY, backFootX, floor - 4, 42, 40, -1);

        pose.head = { x: shX + 4, y: shY - 19 };
        pose.neck = { x: shX + 1, y: shY - 4 };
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
        const shY = floor - 10;
        const hipX = 192;
        const hipY = floor - 12 - lift;
        const kneeX = 232;
        const kneeY = floor - 36 - lift * 0.25;
        const footX = 256;

        pose.head = { x: 114, y: floor - 12 };
        pose.neck = { x: 126, y: floor - 10 };
        pose.lShoulder = { x: shX, y: shY - 2 };
        pose.rShoulder = { x: shX, y: shY + 2 };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX, y: hipY - 2 };
        pose.rHip = { x: hipX, y: hipY + 2 };
        pose.lKnee = { x: kneeX - 3, y: kneeY };
        pose.rKnee = { x: kneeX + 3, y: kneeY };
        pose.lFoot = { x: footX - 4, y: floor };
        pose.rFoot = { x: footX + 4, y: floor };
        pose.lElbow = { x: 164, y: floor - 6 };
        pose.rElbow = { x: 166, y: floor - 4 };
        pose.lHand = { x: 196, y: floor - 4 };
        pose.rHand = { x: 198, y: floor - 3 };
        pose.prop = 'mat';
        pose.phaseText = p < 0.43 ? 'ELEVA LA CADERA' : p < 0.57 ? 'APRIETA GLÚTEOS' : 'BAJA DESPACIO';
        break;
      }

      case 'deadlift_hinge': {
        pose.view = 'side';
        const hinge = w;
        const hipX = 196 - hinge * 28;
        const hipY = 144 + hinge * 8;
        const torsoAngle = lerp(-Math.PI / 2, -0.35, hinge);
        const shX = hipX + Math.cos(torsoAngle) * 52;
        const shY = hipY + Math.sin(torsoAngle) * 52;
        const footX = 204;
        const knee = solve2BoneIK(hipX, hipY, footX, floor, 41, 41, -1);

        pose.head = { x: shX + Math.cos(torsoAngle) * 18, y: shY + Math.sin(torsoAngle) * 18 };
        pose.neck = { x: shX + Math.cos(torsoAngle) * 5, y: shY + Math.sin(torsoAngle) * 5 };
        pose.lShoulder = { x: shX - 3, y: shY };
        pose.rShoulder = { x: shX + 3, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };
        pose.lKnee = { x: knee.x - 3, y: knee.y };
        pose.rKnee = { x: knee.x + 3, y: knee.y };
        pose.lFoot = { x: footX - 4, y: floor };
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
        const baseX = 206;
        pose.head = { x: baseX + 2, y: 74 - lift };
        pose.neck = { x: baseX, y: 92 - lift };
        pose.lShoulder = { x: baseX - 3, y: 98 - lift };
        pose.rShoulder = { x: baseX + 3, y: 98 - lift };
        pose.pelvis = { x: baseX, y: 146 - lift };
        pose.lHip = { x: baseX - 2, y: 146 - lift };
        pose.rHip = { x: baseX + 2, y: 146 - lift };
        pose.lKnee = { x: baseX + 2, y: 184 - lift };
        pose.rKnee = { x: baseX + 5, y: 184 - lift };
        pose.lFoot = { x: baseX + 2, y: floor - lift * 0.45 };
        pose.rFoot = { x: baseX + 6, y: floor - lift * 0.45 };
        pose.lElbow = { x: baseX - 18, y: 124 - lift };
        pose.rElbow = { x: baseX - 14, y: 124 - lift };
        pose.lHand = { x: 168, y: 140 - lift * 0.3 };
        pose.rHand = { x: 170, y: 140 - lift * 0.3 };
        pose.prop = 'chair_left';
        pose.propPose = { x: 144, y: floor };
        pose.phaseText = p < 0.45 ? 'SUBE DE PUNTILLAS' : 'BAJA SUAVEMENTE';
        break;
      }

      case 'wall_pushup': {
        pose.view = 'side';
        const push = w;
        const footX = 166;
        const bodyAngle = lerp(-1.26, -0.96, push);
        const hipX = footX + Math.cos(bodyAngle) * 76;
        const hipY = floor + Math.sin(bodyAngle) * 76;
        const shX = footX + Math.cos(bodyAngle) * 128;
        const shY = floor + Math.sin(bodyAngle) * 128;
        const handX = 278;
        const handY = 114;
        const elbow = solve2BoneIK(shX, shY, handX, handY, 30, 30, 1);

        pose.head = { x: shX + Math.cos(bodyAngle) * 18, y: shY + Math.sin(bodyAngle) * 18 };
        pose.neck = { x: shX + Math.cos(bodyAngle) * 4, y: shY + Math.sin(bodyAngle) * 4 };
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
        pose.propPose = { x: 282, y: floor };
        pose.phaseText = p < 0.45 ? 'ACERCA EL PECHO A LA PARED' : 'EMPUJA ATRÁS';
        break;
      }

      case 'incline_pushup': {
        pose.view = 'side';
        const push = w;
        const footX = 118;
        const angle = lerp(-0.62, -0.36, push);
        const hipX = footX + Math.cos(angle) * 76;
        const hipY = floor + Math.sin(angle) * 76;
        const shX = footX + Math.cos(angle) * 126;
        const shY = floor + Math.sin(angle) * 126;
        const handX = 258;
        const handY = 176;
        const elbow = solve2BoneIK(shX, shY, handX, handY, 28, 28, 1);

        pose.head = { x: shX + Math.cos(angle) * 18, y: shY + Math.sin(angle) * 18 };
        pose.neck = { x: shX + Math.cos(angle) * 4, y: shY + Math.sin(angle) * 4 };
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
        pose.propPose = { x: 266, y: floor };
        pose.phaseText = p < 0.45 ? 'BAJA PECHO HACIA LA SILLA' : 'EMPUJA ARRIBA';
        break;
      }

      case 'pushup': {
        pose.view = 'side';
        const push = w;
        const footX = 114;
        const angle = lerp(-0.34, -0.09, push);
        const hipX = footX + Math.cos(angle) * 76;
        const hipY = floor + Math.sin(angle) * 76;
        const shX = footX + Math.cos(angle) * 128;
        const shY = floor + Math.sin(angle) * 128;
        const handX = 248;
        const handY = floor - 2;
        const elbow = solve2BoneIK(shX, shY, handX, handY, 28, 28, 1);

        pose.head = { x: shX + Math.cos(angle) * 18, y: shY + Math.sin(angle) * 18 };
        pose.neck = { x: shX + Math.cos(angle) * 4, y: shY + Math.sin(angle) * 4 };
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
        const hipX = 178;
        const hipY = 148;
        const shX = 216;
        const shY = 114;
        const footX = 194;
        const knee = solve2BoneIK(hipX, hipY, footX, floor, 40, 40, -1);

        const handX = lerp(224, 200, pull);
        const handY = lerp(170, 138, pull);
        const elbow = solve2BoneIK(shX, shY, handX, handY, 30, 30, -1);

        pose.head = { x: shX + 14, y: shY - 12 };
        pose.neck = { x: shX + 4, y: shY - 3 };
        pose.lShoulder = { x: shX - 3, y: shY };
        pose.rShoulder = { x: shX + 3, y: shY };
        pose.lElbow = { x: elbow.x - 3, y: elbow.y };
        pose.rElbow = { x: elbow.x + 3, y: elbow.y };
        pose.lHand = { x: handX - 3, y: handY };
        pose.rHand = { x: handX + 3, y: handY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };
        pose.lKnee = { x: knee.x - 3, y: knee.y };
        pose.rKnee = { x: knee.x + 3, y: knee.y };
        pose.lFoot = { x: footX - 4, y: floor };
        pose.rFoot = { x: footX + 4, y: floor };
        pose.prop = 'bags';
        pose.phaseText = p < 0.45 ? 'TIRA CODOS ATRÁS' : 'BAJA DESPACIO';
        break;
      }

      case 'towel_pull': {
        pose.view = 'front';
        const pull = w;
        const handY = lerp(110, 114, pull);
        const spread = lerp(34, 48, pull);
        pose.lElbow = { x: 180 - spread * 0.7, y: 118 + pull * 10 };
        pose.rElbow = { x: 220 + spread * 0.7, y: 118 + pull * 10 };
        pose.lHand = { x: 200 - spread, y: handY };
        pose.rHand = { x: 200 + spread, y: handY };
        pose.prop = 'towel';
        pose.phaseText = p < 0.45 ? 'JUNTA OMÓPLATOS · TENSA TOALLA' : 'EXTIENDE AL FRENTE';
        break;
      }

      case 'shoulder_press': {
        pose.view = 'front';
        const press = w;
        pose.lElbow = { x: lerp(154, 174, press), y: lerp(112, 74, press) };
        pose.rElbow = { x: lerp(246, 226, press), y: lerp(112, 74, press) };
        pose.lHand = { x: lerp(152, 180, press), y: lerp(86, 42, press) };
        pose.rHand = { x: lerp(248, 220, press), y: lerp(86, 42, press) };
        pose.prop = 'bottles';
        pose.phaseText = p < 0.45 ? 'EMPUJA AL TECHO' : 'BAJA A LAS OREJAS';
        break;
      }

      case 'lateral_raise': {
        pose.view = 'front';
        const lift = w;
        const angL = lerp(Math.PI * 0.56, Math.PI * 0.98, lift);
        const angR = lerp(Math.PI * 0.44, Math.PI * 0.02, lift);
        pose.lElbow = { x: 180 + Math.cos(angL) * 32, y: 98 + Math.sin(angL) * 32 };
        pose.rElbow = { x: 220 + Math.cos(angR) * 32, y: 98 + Math.sin(angR) * 32 };
        pose.lHand = { x: 180 + Math.cos(angL) * 60, y: 98 + Math.sin(angL) * 60 };
        pose.rHand = { x: 220 + Math.cos(angR) * 60, y: 98 + Math.sin(angR) * 60 };
        pose.prop = 'bottles';
        pose.phaseText = p < 0.45 ? 'ELEVA EN FORMA DE T' : 'BAJA RESISTIENDO';
        break;
      }

      case 'bicep_curl': {
        pose.view = 'front';
        const curl = w;
        pose.lElbow = { x: 174, y: 132 };
        pose.rElbow = { x: 226, y: 132 };
        pose.lHand = { x: lerp(170, 178, curl), y: lerp(164, 102, curl) };
        pose.rHand = { x: lerp(230, 222, curl), y: lerp(164, 102, curl) };
        pose.prop = 'bottles';
        pose.phaseText = p < 0.45 ? 'SUBE APRETANDO BÍCEPS' : 'BAJA CONTROLADO';
        break;
      }

      case 'tricep_ext': {
        pose.view = 'front';
        const ext = w;
        pose.lElbow = { x: 184, y: 68 };
        pose.rElbow = { x: 216, y: 68 };
        const handY = lerp(88, 36, ext);
        pose.lHand = { x: 194, y: handY };
        pose.rHand = { x: 206, y: handY };
        pose.prop = 'jug';
        pose.propPose = { x: 200, y: handY - 6 };
        pose.phaseText = p < 0.45 ? 'EXTIENDE HACIA EL TECHO' : 'BAJA DETRÁS DE LA CABEZA';
        break;
      }

      case 'plank': {
        pose.view = 'side';
        const breath = Math.sin(p * Math.PI * 2) * 1.8;
        pose.head = { x: 264, y: 178 + breath };
        pose.neck = { x: 250, y: 181 + breath };
        pose.lShoulder = { x: 242, y: 182 + breath };
        pose.rShoulder = { x: 246, y: 184 + breath };
        pose.lElbow = { x: 242, y: floor - 4 };
        pose.rElbow = { x: 246, y: floor - 3 };
        pose.lHand = { x: 268, y: floor - 4 };
        pose.rHand = { x: 270, y: floor - 3 };
        pose.pelvis = { x: 184, y: 186 + breath };
        pose.lHip = { x: 184, y: 184 + breath };
        pose.rHip = { x: 184, y: 188 + breath };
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
        const shY = 164;
        const hipX = 168;
        const hipY = 166;

        pose.head = { x: 248, y: 158 };
        pose.neck = { x: 236, y: 162 };
        pose.lShoulder = { x: shX - 2, y: shY };
        pose.rShoulder = { x: shX + 2, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };

        const extArmElbow = { x: lerp(shX, shX + 28, ext), y: lerp(192, shY - 2, ext) };
        const extArmHand = { x: lerp(shX, shX + 56, ext), y: lerp(floor, shY - 4, ext) };
        const restArmElbow = { x: shX, y: 192 };
        const restArmHand = { x: shX, y: floor };

        const extLegKnee = { x: lerp(hipX, hipX - 34, ext), y: lerp(floor - 4, hipY - 2, ext) };
        const extLegFoot = { x: lerp(hipX - 26, hipX - 68, ext), y: lerp(floor, hipY - 4, ext) };
        const restLegKnee = { x: hipX, y: floor - 4 };
        const restLegFoot = { x: hipX - 26, y: floor };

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
        const shY = floor - 10;
        const hipX = 204;
        const hipY = floor - 10;

        pose.head = { x: 124, y: floor - 12 };
        pose.neck = { x: 138, y: floor - 10 };
        pose.lShoulder = { x: shX, y: shY - 2 };
        pose.rShoulder = { x: shX, y: shY + 2 };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX, y: hipY - 2 };
        pose.rHip = { x: hipX, y: hipY + 2 };

        const upElbow = { x: shX + 4, y: shY - 28 };
        const upHand = { x: shX + 6, y: shY - 56 };
        const backElbow = { x: lerp(shX + 4, shX - 24, ext), y: lerp(shY - 28, shY - 8, ext) };
        const backHand = { x: lerp(shX + 6, shX - 48, ext), y: lerp(shY - 56, shY - 4, ext) };

        const bentKnee = { x: hipX + 6, y: hipY - 38 };
        const bentFoot = { x: hipX + 42, y: hipY - 38 };
        const extKnee = { x: lerp(hipX + 6, hipX + 38, ext), y: lerp(hipY - 38, hipY - 12, ext) };
        const extFoot = { x: lerp(hipX + 42, hipX + 74, ext), y: lerp(hipY - 38, hipY - 8, ext) };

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
        const arch = s; // +1 cat (rounded up), -1 cow (arched down)
        const shX = 228;
        const shY = 162 - arch * 6;
        const hipX = 166;
        const hipY = 164 - arch * 4;
        pose.head = { x: 248, y: 158 + arch * 12 };
        pose.neck = { x: 236, y: 160 + arch * 4 };
        pose.lShoulder = { x: shX, y: shY };
        pose.rShoulder = { x: shX + 2, y: shY + 2 };
        pose.lElbow = { x: shX, y: 192 };
        pose.rElbow = { x: shX + 2, y: 192 };
        pose.lHand = { x: shX, y: floor };
        pose.rHand = { x: shX + 2, y: floor };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX, y: hipY };
        pose.rHip = { x: hipX, y: hipY };
        pose.lKnee = { x: hipX, y: floor - 4 };
        pose.rKnee = { x: hipX + 2, y: floor - 4 };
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
        pose.lHand = { x: 154, y: 144 };
        pose.lElbow = { x: 164, y: 128 };
        pose.rHand = { x: 238, y: 136 - lift * 12 };
        pose.rElbow = { x: 232, y: 126 };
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
        pose.head = { x: 200 + shift * 0.4, y: 94 };
        pose.neck = { x: 200 + shift * 0.2, y: 112 };
        pose.lShoulder = { x: 180 + shift * 0.6, y: 118 };
        pose.rShoulder = { x: 220 + shift * 0.6, y: 118 };
        pose.lElbow = { x: 176 + shift * 1.1, y: 142 };
        pose.rElbow = { x: 224 + shift * 1.1, y: 142 };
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
        pose.lElbow = { x: 180 + Math.cos(armAngL) * 30, y: pose.lShoulder.y + Math.sin(armAngL) * 30 };
        pose.rElbow = { x: 220 + Math.cos(armAngR) * 30, y: pose.rShoulder.y + Math.sin(armAngR) * 30 };
        pose.lHand = { x: 180 + Math.cos(armAngL) * 58, y: pose.lShoulder.y + Math.sin(armAngL) * 58 };
        pose.rHand = { x: 220 + Math.cos(armAngR) * 58, y: pose.rShoulder.y + Math.sin(armAngR) * 58 };
        const legSpread = open * 26;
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
        pose.lElbow = { x: 180 + Math.cos(armAngL) * 30, y: 98 + Math.sin(armAngL) * 30 };
        pose.rElbow = { x: 220 + Math.cos(armAngR) * 30, y: 98 + Math.sin(armAngR) * 30 };
        pose.lHand = { x: 180 + Math.cos(armAngL) * 56, y: 98 + Math.sin(armAngL) * 56 };
        pose.rHand = { x: 220 + Math.cos(armAngR) * 56, y: 98 + Math.sin(armAngR) * 56 };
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

        // Opposite arm drive
        pose.lElbow = { x: 170, y: 128 - rLift * 14 - bounce };
        pose.lHand = { x: 174, y: 146 - rLift * 34 - bounce };
        pose.rElbow = { x: 230, y: 128 - lLift * 14 - bounce };
        pose.rHand = { x: 226, y: 146 - lLift * 34 - bounce };
        pose.phaseText = isHigh ? 'RODILLAS ARRIBA · BRACEO' : 'MARCHA ACTIVA Y FLUIDA';
        break;
      }

      case 'mountain_climber': {
        pose.view = 'side';
        const shX = 244;
        const shY = 166;
        const hipX = 182;
        const hipY = 176;
        const lDrive = Math.max(0, s);
        const rDrive = Math.max(0, -s);

        pose.head = { x: 262, y: 158 };
        pose.neck = { x: 252, y: 164 };
        pose.lShoulder = { x: shX - 2, y: shY };
        pose.rShoulder = { x: shX + 2, y: shY };
        pose.lElbow = { x: shX, y: 194 };
        pose.rElbow = { x: shX + 3, y: 194 };
        pose.lHand = { x: shX + 2, y: floor };
        pose.rHand = { x: shX + 5, y: floor };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX, y: hipY - 2 };
        pose.rHip = { x: hipX, y: hipY + 2 };

        pose.lKnee = { x: lerp(146, 212, lDrive), y: lerp(200, 186, lDrive) };
        pose.lFoot = { x: lerp(112, 186, lDrive), y: lerp(floor, floor - 10, lDrive) };
        pose.rKnee = { x: lerp(146, 212, rDrive), y: lerp(200, 186, rDrive) };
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
        pose.head = { x: 200 + s * 4, y: 76 + bob };
        pose.lShoulder = { x: 180 + s * 6, y: 100 + bob };
        pose.rShoulder = { x: 220 + s * 6, y: 100 + bob };
        pose.lElbow = { x: 174 - lPunch * 18, y: 122 - lPunch * 14 + bob };
        pose.lHand = { x: 186 - lPunch * 44, y: 102 - lPunch * 8 + bob };
        pose.rElbow = { x: 226 + rPunch * 18, y: 122 - rPunch * 14 + bob };
        pose.rHand = { x: 214 + rPunch * 44, y: 102 - rPunch * 8 + bob };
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
        pose.lShoulder = { x: 180 - rx * 0.6, y: 98 + ry };
        pose.rShoulder = { x: 220 + rx * 0.6, y: 98 + ry };
        pose.lElbow = { x: 168 - rx, y: 132 + ry * 0.8 };
        pose.rElbow = { x: 232 + rx, y: 132 + ry * 0.8 };
        pose.lHand = { x: 166 - rx, y: 164 + ry * 0.6 };
        pose.rHand = { x: 234 + rx, y: 164 + ry * 0.6 };
        pose.phaseText = 'CÍRCULOS AMPLIOS HACIA ATRÁS';
        break;
      }

      case 'hamstring_stretch': {
        pose.view = 'side';
        const hold = 0.6 + sHalf * 0.4;
        const hipX = 180;
        const hipY = 148;
        const shX = hipX + 26 * hold;
        const shY = hipY - 36;
        pose.head = { x: shX + 12, y: shY - 12 };
        pose.neck = { x: shX + 3, y: shY - 3 };
        pose.lShoulder = { x: shX - 2, y: shY };
        pose.rShoulder = { x: shX + 2, y: shY };
        pose.pelvis = { x: hipX, y: hipY };
        pose.lHip = { x: hipX - 2, y: hipY };
        pose.rHip = { x: hipX + 2, y: hipY };
        pose.lKnee = { x: 188, y: 186 };
        pose.lFoot = { x: 182, y: floor };
        pose.rKnee = { x: 212, y: 186 };
        pose.rFoot = { x: 242, y: floor };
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
        pose.lElbow = { x: 180 + Math.cos(angL) * 30, y: 98 + Math.sin(angL) * 30 };
        pose.rElbow = { x: 220 + Math.cos(angR) * 30, y: 98 + Math.sin(angR) * 30 };
        pose.lHand = { x: 180 + Math.cos(angL) * 58, y: 98 + Math.sin(angL) * 58 };
        pose.rHand = { x: 220 + Math.cos(angR) * 58, y: 98 + Math.sin(angR) * 58 };
        pose.phaseText = p < 0.5 ? 'INHALA PROFUNDO' : 'EXHALA Y RELAJA';
        break;
      }

      default:
        break;
    }

    return pose;
  }

  drawStudioBackground(ctx, w, h) {
    // Sleek athletic dark studio gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0d1b2a');
    bg.addColorStop(0.74, '#13273b');
    bg.addColorStop(1, '#0b1520');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft top spotlight halo
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.36, 10, w * 0.5, h * 0.36, w * 0.52);
    glow.addColorStop(0, 'rgba(16, 185, 129, 0.16)');
    glow.addColorStop(0.6, 'rgba(14, 165, 233, 0.05)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Subtle studio floor line & perspective glow
    const floorY = (222 / 260) * h;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.08, floorY);
    ctx.lineTo(w * 0.92, floorY);
    ctx.stroke();

    // Soft floor reflection
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
    floorGrad.addColorStop(0, 'rgba(16, 185, 129, 0.08)');
    floorGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, w, h - floorY);
  }

  drawPropBack(ctx, pose, sx, sy) {
    const p = pose.prop;
    if (p === 'mat') {
      ctx.save();
      ctx.fillStyle = '#0d9488';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.roundRect(sx(96), sy(219), sx(206) - sx(96), 7, 4);
      ctx.fill();
      ctx.restore();
    } else if (p === 'wall') {
      const wx = sx(pose.propPose?.x || 282);
      ctx.save();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.fillRect(wx, sy(28), sx(400) - wx, sy(222) - sy(28));
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(wx, sy(28));
      ctx.lineTo(wx, sy(222));
      ctx.stroke();
      ctx.restore();
    } else if (p === 'chair_left' || p === 'chair_right' || p === 'chair_center') {
      const cx = pose.propPose?.x || 152;
      const flip = p === 'chair_right' ? -1 : 1;
      ctx.save();
      ctx.strokeStyle = '#94a3b8';
      ctx.fillStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      if (p === 'chair_center') {
        // Front-facing sturdy chair
        ctx.fillRect(sx(172), sy(168), sx(56) - sx(0), sy(10) - sy(0));
        ctx.strokeRect(sx(176), sy(112), sx(48) - sx(0), sy(56) - sy(0));
        ctx.beginPath();
        ctx.moveTo(sx(176), sy(178)); ctx.lineTo(sx(176), sy(222));
        ctx.moveTo(sx(224), sy(178)); ctx.lineTo(sx(224), sy(222));
        ctx.stroke();
      } else {
        // Side-view sturdy home chair
        const seatStart = cx - 18 * flip;
        const seatEnd = cx + 22 * flip;
        const backX = seatStart;
        // Backrest
        ctx.beginPath();
        ctx.moveTo(sx(backX), sy(124));
        ctx.lineTo(sx(backX), sy(222));
        // Front leg
        ctx.moveTo(sx(seatEnd - 4 * flip), sy(178));
        ctx.lineTo(sx(seatEnd - 4 * flip), sy(222));
        ctx.stroke();
        // Seat cushion
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.roundRect(
          sx(Math.min(seatStart, seatEnd)),
          sy(174),
          Math.abs(sx(seatEnd) - sx(seatStart)),
          7,
          3
        );
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawPropFront(ctx, pose, sx, sy) {
    const p = pose.prop;
    if (p === 'bottles') {
      // Crystal blue 1.5L water bottles in both hands!
      [pose.lHand, pose.rHand].forEach((hand) => {
        ctx.save();
        const hx = sx(hand.x);
        const hy = sy(hand.y);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(hx - 6, hy - 11, 12, 22, 4);
        ctx.fill();
        ctx.stroke();
        // Bottle cap
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(hx - 3, hy - 15, 6, 4);
        ctx.restore();
      });
    } else if (p === 'jug') {
      // 5L Water Jug or Potato Sack
      const pt = pose.propPose || { x: (pose.lHand.x + pose.rHand.x) / 2, y: (pose.lHand.y + pose.rHand.y) / 2 };
      ctx.save();
      const jx = sx(pt.x);
      const jy = sy(pt.y);
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(jx - 13, jy - 15, 26, 30, 7);
      ctx.fill();
      ctx.stroke();
      // Label stripe
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(jx - 11, jy - 3, 22, 7);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(jx - 4, jy - 20, 8, 5);
      ctx.restore();
    } else if (p === 'bags') {
      // Weighted shopping bags / backpack with pasta packs
      [pose.lHand, pose.rHand].forEach((hand) => {
        ctx.save();
        const hx = sx(hand.x);
        const hy = sy(hand.y);
        // Handle loop
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(hx, hy + 4, 6, Math.PI, 0);
        ctx.stroke();
        // Bag body
        ctx.fillStyle = '#f97316';
        ctx.strokeStyle = '#fed7aa';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(hx - 10, hy + 6, 20, 22, 5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    } else if (p === 'towel') {
      ctx.save();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx(pose.lHand.x), sy(pose.lHand.y));
      ctx.lineTo(sx(pose.rHand.x), sy(pose.rHand.y));
      ctx.stroke();
      ctx.strokeStyle = '#ffedd5';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  drawLimb(ctx, a, b, width, color, sx, sy, glowColor = null) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (glowColor) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 12;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(sx(a.x), sy(a.y));
    ctx.lineTo(sx(b.x), sy(b.y));
    ctx.stroke();
    ctx.restore();
  }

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

    // Scale virtual 400x260 coordinates proportionally into canvas keeping centered aspect
    const scale = Math.min(w / 400, h / 260);
    const ox = (w - 400 * scale) / 2;
    const oy = (h - 260 * scale) / 2;
    const sx = (x) => ox + x * scale;
    const sy = (y) => oy + y * scale;
    const sw = (v) => v * scale;

    // Ground contact shadow beneath character
    const centerFootX = (pose.lFoot.x + pose.rFoot.x) / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(sx(centerFootX), sy(223), sw(34), sw(6), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Background props (mat, chair, wall)
    this.drawPropBack(ctx, pose, sx, sy);

    const targets = new Set(ex.targetMuscles || []);
    const pulse = 0.55 + 0.45 * Math.sin(this.elapsed * 5.2);
    const hiGlow = `rgba(52, 211, 153, ${0.45 + pulse * 0.45})`;

    const legColor = (targets.has('quads') || targets.has('glutes') || targets.has('hamstrings'))
      ? '#10b981' : '#38bdf8';
    const calfColor = targets.has('calves') ? '#34d399' : '#64748b';
    const torsoColor = (targets.has('core') || targets.has('chest') || targets.has('upper_back'))
      ? '#10b981' : '#0ea5e9';
    const armColor = (targets.has('arms') || targets.has('shoulders'))
      ? '#34d399' : '#cbd5e1';

    const backTint = 'rgba(148, 163, 184, 0.72)';

    // Draw back limbs first for 3D depth in side view
    this.drawLimb(ctx, pose.lHip, pose.lKnee, sw(11), pose.view === 'side' ? backTint : legColor, sx, sy, targets.has('quads') ? hiGlow : null);
    this.drawLimb(ctx, pose.lKnee, pose.lFoot, sw(9), pose.view === 'side' ? backTint : calfColor, sx, sy, targets.has('calves') ? hiGlow : null);
    this.drawLimb(ctx, pose.lShoulder, pose.lElbow, sw(8.5), pose.view === 'side' ? backTint : armColor, sx, sy, targets.has('shoulders') ? hiGlow : null);
    this.drawLimb(ctx, pose.lElbow, pose.lHand, sw(7.5), pose.view === 'side' ? '#94a3b8' : '#e2e8f0', sx, sy);

    // Draw anatomical torso
    ctx.save();
    if (targets.has('core') || targets.has('chest') || targets.has('upper_back')) {
      ctx.shadowColor = hiGlow;
      ctx.shadowBlur = 14;
    }
    if (pose.view === 'front') {
      ctx.fillStyle = torsoColor;
      ctx.beginPath();
      ctx.moveTo(sx(pose.lShoulder.x), sy(pose.lShoulder.y));
      ctx.lineTo(sx(pose.rShoulder.x), sy(pose.rShoulder.y));
      ctx.lineTo(sx(pose.rHip.x), sy(pose.rHip.y));
      ctx.lineTo(sx(pose.lHip.x), sy(pose.lHip.y));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = sw(2);
      ctx.stroke();
    } else {
      const shMid = { x: (pose.lShoulder.x + pose.rShoulder.x) / 2, y: (pose.lShoulder.y + pose.rShoulder.y) / 2 };
      ctx.strokeStyle = torsoColor;
      ctx.lineWidth = sw(17);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx(shMid.x), sy(shMid.y));
      if (pose.spineCurve) {
        const midX = (shMid.x + pose.pelvis.x) / 2;
        const midY = (shMid.y + pose.pelvis.y) / 2 - pose.spineCurve;
        ctx.quadraticCurveTo(sx(midX), sy(midY), sx(pose.pelvis.x), sy(pose.pelvis.y));
      } else {
        ctx.lineTo(sx(pose.pelvis.x), sy(pose.pelvis.y));
      }
      ctx.stroke();
    }
    ctx.restore();

    // Front leg
    this.drawLimb(ctx, pose.rHip, pose.rKnee, sw(11.5), legColor, sx, sy, (targets.has('quads') || targets.has('glutes')) ? hiGlow : null);
    this.drawLimb(ctx, pose.rKnee, pose.rFoot, sw(9.5), calfColor, sx, sy, targets.has('calves') ? hiGlow : null);

    // Shoes (crisp athletic sneakers)
    [pose.lFoot, pose.rFoot].forEach((f) => {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(sx(f.x + (pose.view === 'side' ? 5 : 0)), sy(f.y - 2), sw(7.5), sw(4), 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Head & athletic headband accent
    ctx.save();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(sx(pose.head.x), sy(pose.head.y), sw(13.5), 0, Math.PI * 2);
    ctx.fill();
    // Hair / athletic cap accent
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(sx(pose.head.x), sy(pose.head.y - 2), sw(13.5), Math.PI * 1.05, Math.PI * 1.98);
    ctx.fill();
    // Emerald athletic headband
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = sw(3);
    ctx.beginPath();
    ctx.moveTo(sx(pose.head.x - 12), sy(pose.head.y - 4));
    ctx.lineTo(sx(pose.head.x + 12), sy(pose.head.y - 4));
    ctx.stroke();
    ctx.restore();

    // Front arm
    this.drawLimb(ctx, pose.rShoulder, pose.rElbow, sw(9), armColor, sx, sy, (targets.has('shoulders') || targets.has('arms')) ? hiGlow : null);
    this.drawLimb(ctx, pose.rElbow, pose.rHand, sw(8), '#f1f5f9', sx, sy, targets.has('arms') ? hiGlow : null);

    // Hand joints
    [pose.lHand, pose.rHand].forEach((hand) => {
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(sx(hand.x), sy(hand.y), sw(4.2), 0, Math.PI * 2);
      ctx.fill();
    });

    // Foreground household props (water bottles, jug, bags, towel)
    this.drawPropFront(ctx, pose, sx, sy);

    // Phase cue pill inside canvas (top-left) unless compact preview
    if (!this.compact) {
      ctx.save();
      const label = pose.phaseText;
      ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
      const tw = ctx.measureText(label).width;
      const pillW = tw + 22;
      const pillH = 24;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(12, 12, pillW, pillH, 12);
      ctx.fill();
      ctx.stroke();

      // Live pulsing dot
      ctx.fillStyle = this.playing ? '#34d399' : '#fb923c';
      ctx.beginPath();
      ctx.arc(23, 24, 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, 32, 28);

      // Muscle target tag (top-right)
      const mLabel = ex.muscleGroup.toUpperCase();
      const mw = ctx.measureText(mLabel).width + 18;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
      ctx.beginPath();
      ctx.roundRect(w - mw - 12, 12, mw, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText(mLabel, w - mw - 3, 28);
      ctx.restore();
    }
  }
}
