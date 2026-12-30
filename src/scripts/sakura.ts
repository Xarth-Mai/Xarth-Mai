interface Petal {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  baseVy: number;
  size: number;
  yaw: number;
  pitch: number;
  roll: number;
  vyaw: number;
  vpitch: number;
  vroll: number;
  alpha: number;
  delay: number;
  aspect: number;
}

function initSakura(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#sakura-layer');
  if (!canvas || typeof Path2D === 'undefined') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(pointer: fine)');
  const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
  const readPalette = () => {
    const style = getComputedStyle(document.documentElement);
    return {
      front: style.getPropertyValue('--petal-front').trim(),
      back: style.getPropertyValue('--petal-back').trim(),
      frontStroke: style.getPropertyValue('--petal-front-stroke').trim(),
      backStroke: style.getPropertyValue('--petal-back-stroke').trim(),
      opacity: Number(style.getPropertyValue('--petal-opacity')) || 1,
    };
  };
  let palette = readPalette();
  colorScheme.addEventListener('change', () => { palette = readPalette(); });
  const petalPath = new Path2D('M0 0 C-4.2 -3.8 -5.4 -9.5 -2.1 -12.6 L0 -10.2 L2.1 -12.6 C5.4 -9.5 4.2 -3.8 0 0 Z');
  const rand = (min: number, max: number) => min + Math.random() * (max - min);
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

  let width = 0;
  let height = 0;
  let rafId = 0;
  let lastTime = 0;
  let elapsed = 0;
  let activeCount = 0;
  let pointerX = -9999;
  let pointerY = -9999;
  let pointerVx = 0;
  let pointerVy = 0;
  let hasPointer = false;
  let lastScrollY = window.scrollY;
  let pendingScrollDelta = 0;

  const DESKTOP_COUNT = 10;
  const MOBILE_COUNT = 6;
  const targetCount = () => width < 768 ? MOBILE_COUNT : DESKTOP_COUNT;
  const petals: Petal[] = [];

  // Randomized strata keep each round of incoming petals spread across the
  // viewport, while preserving the subtle 65% edge preference.
  const spawnSlots = Array<number>(DESKTOP_COUNT).fill(0);
  let slotCount = 0;
  let slotCursor = 0;
  let lastSlot = -1;
  let nextSpawnAt = 0;

  const sampleSpawnX = () => {
    const count = targetCount();
    if (slotCount !== count || slotCursor >= count) {
      slotCount = count;
      slotCursor = 0;
      for (let i = 0; i < count; i++) spawnSlots[i] = i;
      for (let i = count - 1; i > 0; i--) {
        const j = Math.floor(rand(0, i + 1));
        const temp = spawnSlots[i];
        spawnSlots[i] = spawnSlots[j];
        spawnSlots[j] = temp;
      }
      if (spawnSlots[0] === lastSlot) {
        const j = Math.floor(rand(1, count));
        const temp = spawnSlots[0];
        spawnSlots[0] = spawnSlots[j];
        spawnSlots[j] = temp;
      }
    }
    lastSlot = spawnSlots[slotCursor++];
    const r = (lastSlot + rand(0.12, 0.88)) / count;
    if (r < 0.325) return (0.02 + 0.26 * r / 0.325) * width;
    if (r < 0.675) return (0.28 + 0.44 * (r - 0.325) / 0.35) * width;
    return (0.72 + 0.26 * (r - 0.675) / 0.325) * width;
  };

  // One jittered emission timeline, shared by initial entry and recycling.
  // Multiple petals leaving on the same frame no longer respawn together.
  const spawnDelay = (minimumDelay: number) => {
    const at = Math.max(elapsed + minimumDelay, nextSpawnAt);
    nextSpawnAt = at + rand(0.55, 1.15);
    return at - elapsed;
  };

  const resetPetal = (p: Petal, delay = 0) => {
    const z = rand(0.62, 1.15);
    p.z = z;
    p.x = sampleSpawnX();
    p.y = rand(-48, -14);
    p.baseVy = rand(24, 40) * z;
    p.vy = p.baseVy;
    p.vx = rand(-8, 10);
    p.size = rand(0.78, 1.18) * z;
    p.yaw = rand(0, Math.PI * 2);
    p.pitch = rand(0, Math.PI * 2);
    p.roll = rand(0, Math.PI * 2);
    p.vyaw = rand(-0.7, 0.7);
    p.vpitch = rand(0.9, 1.8) * (Math.random() < 0.5 ? 1 : -1);
    p.vroll = rand(-0.9, 0.9);
    p.alpha = rand(0.55, 0.82) * Math.min(1, z + 0.12);
    p.delay = spawnDelay(delay);
    p.aspect = rand(0.9, 1.12);
  };

  const resize = () => {
    const previousWidth = width;
    width = window.innerWidth;
    height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Allocate the small pool once, then reuse its objects across frames and resizes.
    if (petals.length === 0) {
      for (let i = 0; i < DESKTOP_COUNT; i++) {
        const p: Petal = {
          x: 0, y: 0, z: 1, vx: 0, vy: 0, baseVy: 30, size: 1,
          yaw: 0, pitch: 0, roll: 0, vyaw: 0, vpitch: 1, vroll: 0,
          alpha: 0.7, delay: 0, aspect: 1,
        };
        if (i < targetCount()) resetPetal(p, 0.05);
        petals.push(p);
      }
    } else {
      const next = targetCount();
      if (next < activeCount) {
        nextSpawnAt = elapsed;
        for (let i = 0; i < next; i++) {
          if (petals[i].delay > 0) nextSpawnAt = Math.max(nextSpawnAt, elapsed + petals[i].delay + rand(0.55, 1.15));
        }
      }
      for (let i = 0; i < next; i++) {
        if (i >= activeCount) resetPetal(petals[i], rand(0.25, 0.65));
        else if (previousWidth > 0) petals[i].x *= width / previousWidth;
      }
    }
    activeCount = targetCount();
  };

  const step = (now: number) => {
    const dt = clamp((now - lastTime) / 1000, 0, 0.05);
    lastTime = now;
    elapsed += dt;
    ctx.clearRect(0, 0, width, height);

    const scrollImpulse = pendingScrollDelta;
    pendingScrollDelta = 0;
    pointerVx *= Math.exp(-6 * dt);
    pointerVy *= Math.exp(-6 * dt);

    for (let i = 0; i < activeCount; i++) {
      const p = petals[i];
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }

      const wind = 14 * Math.sin(0.35 * elapsed + 0.004 * p.y)
        + 7 * Math.sin(0.83 * elapsed - 0.002 * p.y + 1.7);
      const cosPitch = Math.cos(p.pitch);
      const dragY = 0.65 + 0.55 * Math.abs(cosPitch);
      const targetVy = p.baseVy / dragY;
      p.vy += (targetVy - p.vy) * Math.min(1, 3.2 * dt);
      p.vx += (wind - p.vx) * Math.min(1, 2.2 * dt) + Math.sin(p.pitch) * 16 * dt;

      if (finePointer.matches && (Math.abs(pointerVx) > 2 || Math.abs(pointerVy) > 2)) {
        const dx = p.x - pointerX;
        const dy = p.y - pointerY;
        const distSq = dx * dx + dy * dy;
        const radius = 110;
        if (distSq < radius * radius) {
          const factor = 1 - Math.sqrt(distSq) / radius;
          const falloff = factor * factor;
          p.vx += pointerVx * falloff * 2.2 * dt;
          p.vy += pointerVy * falloff * 1.4 * dt;
          p.vpitch += (pointerVx >= 0 ? 1 : -1) * falloff * 6 * dt;
        }
      }

      p.vpitch *= Math.exp(-0.35 * dt);
      if (Math.abs(p.vpitch) < 0.75) p.vpitch = p.vpitch >= 0 ? 0.75 : -0.75;

      p.x += p.vx * dt;
      p.y += p.vy * dt - scrollImpulse * 0.14 * p.z;
      p.yaw += p.vyaw * dt;
      p.pitch += p.vpitch * dt;
      p.roll += p.vroll * dt;

      if (p.y > height + 36 || p.x < -72 || p.x > width + 72) {
        resetPetal(p, rand(0.3, 0.8));
        continue;
      }

      let opacity = p.alpha * palette.opacity;
      if (p.y < 52) opacity *= Math.max(0, (p.y + 12) / 64);
      else if (p.y > height - 72) opacity *= Math.max(0, (height - p.y) / 72);
      if (opacity <= 0.01) continue;

      const scaleX = (0.22 + 0.78 * Math.abs(cosPitch)) * p.size * p.aspect;
      const scaleY = (0.58 + 0.42 * Math.abs(Math.cos(p.roll))) * p.size;
      const isFront = cosPitch >= 0;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.yaw);
      ctx.scale(scaleX, scaleY);
      ctx.fillStyle = isFront ? palette.front : palette.back;
      ctx.strokeStyle = isFront ? palette.frontStroke : palette.backStroke;
      ctx.lineWidth = 0.7;
      ctx.fill(petalPath);
      ctx.stroke(petalPath);
      ctx.restore();
    }

    rafId = window.requestAnimationFrame(step);
  };

  const stop = () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
    pointerVx = pointerVy = pendingScrollDelta = 0;
    hasPointer = false;
  };

  const start = () => {
    if (rafId || document.hidden || motion.matches) return;
    if (width !== window.innerWidth || height !== window.innerHeight || !petals.length) resize();
    palette = readPalette();
    lastTime = performance.now();
    lastScrollY = window.scrollY;
    rafId = window.requestAnimationFrame(step);
  };

  window.addEventListener('pointermove', e => {
    if (!rafId || !finePointer.matches || e.pointerType === 'touch') return;
    if (hasPointer) {
      pointerVx = clamp((e.clientX - pointerX) * 14, -240, 240);
      pointerVy = clamp((e.clientY - pointerY) * 14, -240, 240);
    }
    pointerX = e.clientX;
    pointerY = e.clientY;
    hasPointer = true;
  }, { passive: true });

  window.addEventListener('scroll', () => {
    if (!rafId) return;
    const nowY = window.scrollY;
    pendingScrollDelta = clamp(pendingScrollDelta + nowY - lastScrollY, -60, 60);
    lastScrollY = nowY;
  }, { passive: true });

  window.addEventListener('resize', () => {
    if (rafId) resize();
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else start();
  });

  motion.addEventListener('change', () => {
    if (motion.matches) {
      stop();
      ctx.clearRect(0, 0, width, height);
    } else start();
  });

  // BFCache restoration must not create a second loop or accumulate hidden time.
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', start);
  start();
}

initSakura();
