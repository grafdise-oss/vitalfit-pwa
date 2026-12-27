// VitalFit Zero-Dependency Canvas Charts (Weekly Activity + Weight Goal Trend)

function getThemeColors() {
  const dark = document.documentElement.dataset.theme === 'dark';
  return {
    text: dark ? '#cbd5e1' : '#475569',
    textStrong: dark ? '#f8fafc' : '#0f172a',
    grid: dark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)',
    barEmpty: dark ? 'rgba(148, 163, 184, 0.16)' : '#e2e8f0',
    primary: '#10b981',
    accent: '#f97316',
    targetLine: dark ? '#38bdf8' : '#0284c7',
  };
}

function setupCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(240, Math.round(rect.width || 320));
  const h = Math.max(140, Math.round(rect.height || 170));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

export function drawWeeklyChart(canvas, days) {
  if (!canvas || !days?.length) return;
  const { ctx, w, h } = setupCanvas(canvas);
  const c = getThemeColors();

  ctx.clearRect(0, 0, w, h);

  const padL = 16;
  const padR = 16;
  const padT = 24;
  const padB = 30;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;
  const maxVal = Math.max(25, ...days.map((d) => d.minutes));

  // Subtle horizontal grid lines
  ctx.strokeStyle = c.grid;
  ctx.lineWidth = 1;
  [0, 0.5, 1].forEach((ratio) => {
    const y = padT + chartH * (1 - ratio);
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
  });

  const colW = chartW / days.length;
  const barW = Math.min(28, colW * 0.52);

  days.forEach((d, idx) => {
    const cx = padL + colW * idx + colW / 2;
    const bx = cx - barW / 2;
    const ratio = d.minutes / maxVal;
    const barH = d.minutes > 0 ? Math.max(8, ratio * chartH) : 6;
    const by = padT + chartH - barH;

    // Bar
    ctx.fillStyle = d.minutes > 0 ? (d.isToday ? c.accent : c.primary) : c.barEmpty;
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, barH, [6, 6, 3, 3]);
    ctx.fill();

    // Minutes label above active bars
    if (d.minutes > 0) {
      ctx.fillStyle = c.textStrong;
      ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${d.minutes}m`, cx, by - 6);
    }

    // Day label below
    ctx.fillStyle = d.isToday ? c.textStrong : c.text;
    ctx.font = d.isToday ? '700 11px "Plus Jakarta Sans", system-ui, sans-serif' : '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.label, cx, h - 10);
  });
}

export function drawWeightChart(canvas, weightLog, targetWeight) {
  if (!canvas) return;
  const { ctx, w, h } = setupCanvas(canvas);
  const c = getThemeColors();
  ctx.clearRect(0, 0, w, h);

  const entries = (weightLog || []).slice(-12);
  if (entries.length === 0) {
    ctx.fillStyle = c.text;
    ctx.font = '500 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Registra tu peso para ver tu evolución', w / 2, h / 2);
    return;
  }

  const padL = 42;
  const padR = 18;
  const padT = 20;
  const padB = 28;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;

  const values = entries.map((e) => e.weight);
  if (targetWeight) values.push(targetWeight);
  const minVal = Math.floor(Math.min(...values) - 2);
  const maxVal = Math.ceil(Math.max(...values) + 2);
  const span = Math.max(2, maxVal - minVal);

  const yOf = (val) => padT + chartH - ((val - minVal) / span) * chartH;
  const xOf = (i) => entries.length === 1 ? padL + chartW / 2 : padL + (i / (entries.length - 1)) * chartW;

  // Grid & Y-axis labels
  ctx.strokeStyle = c.grid;
  ctx.lineWidth = 1;
  ctx.fillStyle = c.text;
  ctx.font = '500 10px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'right';

  [minVal, (minVal + maxVal) / 2, maxVal].forEach((val) => {
    const y = yOf(val);
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillText(`${val.toFixed(0)} kg`, padL - 6, y + 3);
  });

  // Target weight dashed line
  if (targetWeight) {
    const ty = yOf(targetWeight);
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = c.targetLine;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(padL, ty);
    ctx.lineTo(w - padR, ty);
    ctx.stroke();
    ctx.fillStyle = c.targetLine;
    ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Meta ${targetWeight} kg`, w - padR, ty - 5);
    ctx.restore();
  }

  // Area fill under line
  if (entries.length > 1) {
    const areaGrad = ctx.createLinearGradient(0, padT, 0, padT + chartH);
    areaGrad.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
    areaGrad.addColorStop(1, 'rgba(16, 185, 129, 0.0)');
    ctx.fillStyle = areaGrad;
    ctx.beginPath();
    entries.forEach((e, i) => {
      const x = xOf(i);
      const y = yOf(e.weight);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(xOf(entries.length - 1), padT + chartH);
    ctx.lineTo(xOf(0), padT + chartH);
    ctx.closePath();
    ctx.fill();

    // Smooth line
    ctx.strokeStyle = c.primary;
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    entries.forEach((e, i) => {
      const x = xOf(i);
      const y = yOf(e.weight);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  // Data points & date labels
  entries.forEach((e, i) => {
    const x = xOf(i);
    const y = yOf(e.weight);
    ctx.fillStyle = c.primary;
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (i === 0 || i === entries.length - 1 || entries.length <= 5) {
      ctx.fillStyle = c.text;
      ctx.font = '500 10px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(e.dateISO.slice(5), x, h - 8);
    }
  });
}
