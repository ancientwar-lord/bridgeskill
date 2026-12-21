// ============================================================
// Pure Canvas Ocean Storm Simulation Engine
// (3D Layered Rain, Branching Lightning, Deep Ocean Waves, Lighthouse)
// ============================================================

interface WaveLayer {
  amplitude: number;
  frequency: number;
  speed: number;
  yOffset: number;
  color: string;
  alpha: number;
}

const BASE_WAVES: WaveLayer[] = [
  { amplitude: 18, frequency: 0.008, speed: 0.015, yOffset: 0, color: '10, 25, 50', alpha: 0.9 },
  { amplitude: 14, frequency: 0.012, speed: -0.02, yOffset: 12, color: '15, 35, 65', alpha: 0.7 },
  { amplitude: 10, frequency: 0.018, speed: 0.025, yOffset: 22, color: '20, 48, 82', alpha: 0.5 },
  { amplitude: 6, frequency: 0.025, speed: -0.018, yOffset: 30, color: '30, 60, 100', alpha: 0.35 },
];

export interface RainDrop {
  x: number;
  y: number;
  speed: number;
  length: number;
  opacity: number;
  layer: 0 | 1 | 2;
  thickness: number;
  splashLife: number;
  splashX: number;
  splashY: number;
}

interface LightningBoltPoint {
  x: number;
  y: number;
  branches?: { x: number; y: number }[];
}

export interface OceanSimulationState {
  time: number;
  rain: RainDrop[];
  lightning: {
    active: boolean;
    opacity: number;
    timer: number;
    cooldown: number;
    points: LightningBoltPoint[];
  };
  lighthouseTimer: number;
  lighthouseTriggered: boolean;
}

export function createOceanState(): OceanSimulationState {
  return {
    time: 0,
    rain: [],
    lightning: {
      active: true,
      opacity: 0.95,
      timer: 0,
      cooldown: 80,
      points: [],
    },
    lighthouseTimer: 0,
    lighthouseTriggered: false,
  };
}

function generateLightningPoints(width: number): LightningBoltPoint[] {
  const points: LightningBoltPoint[] = [];
  let currentX = width * (0.2 + Math.random() * 0.6);
  let currentY = 0;

  points.push({ x: currentX, y: currentY });

  for (let i = 0; i < 14; i++) {
    currentY += 25 + Math.random() * 30;
    currentX += (Math.random() - 0.5) * 55;

    const branches: { x: number; y: number }[] = [];
    if (Math.random() > 0.6 && i > 2 && i < 12) {
      let bx = currentX;
      let by = currentY;
      for (let b = 0; b < 3; b++) {
        bx += (Math.random() - 0.5) * 45;
        by += 15 + Math.random() * 20;
        branches.push({ x: bx, y: by });
      }
    }

    points.push({
      x: currentX,
      y: currentY,
      branches: branches.length > 0 ? branches : undefined,
    });
  }

  return points;
}

export function initOceanParticles(state: OceanSimulationState, width: number, height: number) {
  const drops: RainDrop[] = [];
  for (let i = 0; i < 320; i++) {
    const rand = Math.random();
    const layer: 0 | 1 | 2 = rand < 0.4 ? 0 : rand < 0.75 ? 1 : 2;
    const speedMultiplier = layer === 0 ? 0.7 : layer === 1 ? 1.0 : 1.45;
    const lengthMultiplier = layer === 0 ? 0.65 : layer === 1 ? 1.0 : 1.55;
    const thickness = layer === 0 ? 0.7 : layer === 1 ? 1.15 : 1.85;
    const opacityBase = layer === 0 ? 0.22 : layer === 1 ? 0.42 : 0.68;

    drops.push({
      x: Math.random() * (width + 250),
      y: Math.random() * height,
      speed: (6 + Math.random() * 8) * speedMultiplier,
      length: (20 + Math.random() * 24) * lengthMultiplier,
      opacity: opacityBase + Math.random() * 0.18,
      layer,
      thickness,
      splashLife: 0,
      splashX: 0,
      splashY: 0,
    });
  }

  state.rain = drops;
  state.lightning.points = generateLightningPoints(width);
}

export function renderOceanFrame(
  ctx: CanvasRenderingContext2D,
  state: OceanSimulationState,
  width: number,
  height: number,
  options: { scroll: number; disableRain: boolean; isStatic: boolean },
) {
  const { scroll, disableRain, isStatic } = options;
  const { time, lightning, rain } = state;

  const stormIntensity =
    scroll < 0.3
      ? 0.25 + (scroll / 0.3) * 0.75
      : scroll < 0.65
        ? 1
        : scroll < 0.85
          ? 1 - ((scroll - 0.65) / 0.2) * 0.7
          : 0.3 - ((scroll - 0.85) / 0.15) * 0.2;
  const clampedStorm = Math.max(0.12, Math.min(1, stormIntensity));

  // Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.78);
  skyGrad.addColorStop(0, '#040a1a');
  skyGrad.addColorStop(0.45, `rgba(7, 15, 29, ${0.96 - clampedStorm * 0.08})`);
  skyGrad.addColorStop(0.75, 'rgba(13, 27, 44, 0.92)');
  skyGrad.addColorStop(1, 'rgba(22, 41, 58, 0.88)');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Branching Lightning
  if (!disableRain && !isStatic && clampedStorm > 0.15) {
    lightning.timer++;
    if (lightning.timer >= lightning.cooldown && !lightning.active) {
      lightning.active = true;
      lightning.opacity = 0.95;
      lightning.timer = 0;
      lightning.cooldown = 75 + Math.random() * 115 * (1 / clampedStorm);
      lightning.points = generateLightningPoints(width);
    }

    if (lightning.active && lightning.points.length > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(235, 246, 255, ${Math.min(1, lightning.opacity * 1.55)})`;
      ctx.lineWidth = 3.4;
      ctx.shadowColor = 'rgba(170, 215, 255, 1)';
      ctx.shadowBlur = 24;

      ctx.beginPath();
      ctx.moveTo(lightning.points[0].x, lightning.points[0].y);
      for (let i = 1; i < lightning.points.length; i++) {
        ctx.lineTo(lightning.points[i].x, lightning.points[i].y);
      }
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, lightning.opacity * 2)})`;
      ctx.lineWidth = 1.6;
      ctx.shadowBlur = 0;
      ctx.stroke();

      for (let i = 1; i < lightning.points.length; i++) {
        const pt = lightning.points[i];
        if (pt.branches) {
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          for (const b of pt.branches) ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(205, 230, 255, ${lightning.opacity * 0.92})`;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
      ctx.restore();

      lightning.opacity -= 0.017;
      if (lightning.opacity <= 0) {
        lightning.active = false;
        lightning.opacity = 0;
      }
    }
  }

  const rainVisibility = 0.68;
  const windAngle = 0.28;
  const waterLine = height * 0.84;

  const drawRainLayer = (targetLayer: number) => {
    if (disableRain) return;
    for (const drop of rain) {
      if (drop.layer !== targetLayer) continue;

      const dropAlpha = drop.opacity * rainVisibility;
      ctx.strokeStyle =
        drop.layer === 2
          ? `rgba(184, 210, 224, ${dropAlpha})`
          : drop.layer === 1
            ? `rgba(148, 182, 201, ${dropAlpha})`
            : `rgba(111, 148, 171, ${dropAlpha * 0.8})`;
      ctx.lineWidth = drop.thickness;

      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(
        drop.x - Math.sin(windAngle) * drop.length,
        drop.y + Math.cos(windAngle) * drop.length,
      );
      ctx.stroke();

      if (!isStatic) {
        drop.y += drop.speed;
        drop.x -= Math.sin(windAngle) * drop.speed * 0.45;

        if (drop.y >= waterLine && drop.splashLife === 0 && Math.random() > 0.45) {
          drop.splashLife = 1;
          drop.splashX = drop.x;
          drop.splashY = Math.min(height - 10, drop.y + (Math.random() * 18 - 9));
        }

        if (drop.splashLife > 0) {
          ctx.save();
          const splashAlpha = (1 - drop.splashLife / 10) * 0.55;
          ctx.strokeStyle = `rgba(184, 210, 224, ${splashAlpha})`;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.ellipse(
            drop.splashX,
            drop.splashY,
            drop.splashLife * 2.2,
            drop.splashLife * 0.75,
            0,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
          ctx.restore();

          drop.splashLife += 0.8;
          if (drop.splashLife > 10) drop.splashLife = 0;
        }

        if (drop.y > height + 20 || drop.x < -100) {
          drop.y = -drop.length - Math.random() * 100;
          drop.x = Math.random() * (width + 250);
          drop.splashLife = 0;
        }
      }
    }
  };

  drawRainLayer(0);

  // Deep Stormy Ocean Waves
  for (let w = BASE_WAVES.length - 1; w >= 0; w--) {
    const wave = BASE_WAVES[w];
    const amp = wave.amplitude * (0.75 + clampedStorm * 1.25);
    const phase = time * wave.speed * 1.25;

    ctx.beginPath();
    ctx.moveTo(0, height);

    for (let x = 0; x <= width; x += 4) {
      const y =
        waterLine +
        wave.yOffset +
        Math.sin(x * wave.frequency + phase) * amp +
        Math.sin(x * wave.frequency * 1.8 + phase * 1.3) * (amp * 0.28) +
        Math.sin(x * wave.frequency * 0.4 + phase * 0.7) * (amp * 0.45);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }

    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();

    const waveGrad = ctx.createLinearGradient(0, waterLine - amp, 0, height);
    waveGrad.addColorStop(0, `rgba(${wave.color}, ${wave.alpha * 0.65})`);
    waveGrad.addColorStop(0.35, `rgba(${wave.color}, ${wave.alpha * 0.82})`);
    waveGrad.addColorStop(1, `rgba(${wave.color}, ${wave.alpha})`);
    ctx.fillStyle = waveGrad;
    ctx.fill();

    if (w === 0) {
      ctx.strokeStyle = 'rgba(42, 90, 140, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  drawRainLayer(1);
  drawRainLayer(2);

  // Lighthouse Beacon arrival light-up -> fade-off sequence
  if (scroll > 0.72) {
    if (!state.lighthouseTriggered) {
      state.lighthouseTriggered = true;
      state.lighthouseTimer = 0;
    }
    if (!isStatic) state.lighthouseTimer += 1;

    const beaconX = width * 0.985;
    const beaconBaseY = waterLine - 52;
    const t = state.lighthouseTimer;
    const towerOpacity = Math.min(1, (scroll - 0.72) / 0.18);

    ctx.fillStyle = `rgba(184, 210, 224, ${towerOpacity * 0.55})`;
    ctx.fillRect(beaconX - 4, beaconBaseY, 8, 52);

    const lightIntensity =
      t < 30 ? t / 30 : t < 135 ? 1 : t < 195 ? 1 - (t - 135) / 60 : 0;

    ctx.fillStyle =
      lightIntensity > 0.02
        ? `rgba(251, 191, 36, ${0.25 + lightIntensity * 0.75})`
        : `rgba(148, 163, 184, ${towerOpacity * 0.45})`;
    ctx.beginPath();
    ctx.arc(beaconX, beaconBaseY - 4, 6, 0, Math.PI * 2);
    ctx.fill();

    if (lightIntensity > 0.02) {
      const beamAngle = Math.sin(time * 0.015) * 0.32;
      ctx.save();
      ctx.translate(beaconX, beaconBaseY - 4);
      ctx.rotate(beamAngle);
      const beamGrad = ctx.createLinearGradient(0, 0, -340, -210);
      beamGrad.addColorStop(0, `rgba(251, 191, 36, ${lightIntensity * 0.38})`);
      beamGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-320, -190);
      ctx.lineTo(-285, -215);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    state.lighthouseTriggered = false;
    state.lighthouseTimer = 0;
  }

  // Water Mist Overlay
  const mistGrad = ctx.createLinearGradient(0, waterLine - 70, 0, waterLine + 35);
  mistGrad.addColorStop(0, 'rgba(10, 22, 40, 0)');
  mistGrad.addColorStop(0.5, `rgba(15, 35, 65, ${0.14 + clampedStorm * 0.16})`);
  mistGrad.addColorStop(1, 'rgba(10, 22, 40, 0)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, waterLine - 70, width, 105);

  if (!isStatic) {
    state.time += 1;
  }
}
