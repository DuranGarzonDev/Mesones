export function animateArticleCover(source, cover) {
  if (!source || !cover || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const target = cover.getBoundingClientRect();
  if (!source.width || !source.height || !target.width || !target.height) return;
  cover.animate([
    { transformOrigin: 'top left', transform: `translate(${source.left - target.left}px, ${source.top - target.top}px) scale(${source.width / target.width}, ${source.height / target.height})` },
    { transformOrigin: 'top left', transform: 'none' },
  ], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

export function bindHeroDepth(hero, intensity = 1) {
  const motion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const reset = () => {
    hero.style.removeProperty('--depth-x');
    hero.style.removeProperty('--depth-y');
    hero.style.removeProperty('--light-x');
    hero.style.removeProperty('--light-y');
    hero.style.removeProperty('--tilt-x');
    hero.style.removeProperty('--tilt-y');
  };
  hero.addEventListener('pointermove', (event) => {
    if (!motion.matches || event.pointerType !== 'mouse') return;
    const { left, top, width, height } = hero.getBoundingClientRect();
    const x = (event.clientX - left) / width;
    const y = (event.clientY - top) / height;
    hero.style.setProperty('--depth-x', `${(x - .5) * 16 * intensity}px`);
    hero.style.setProperty('--depth-y', `${(y - .5) * 12 * intensity}px`);
    hero.style.setProperty('--light-x', `${x * 100}%`);
    hero.style.setProperty('--light-y', `${y * 100}%`);
    hero.style.setProperty('--tilt-x', `${(.5 - y) * 6 * intensity}deg`);
    hero.style.setProperty('--tilt-y', `${(x - .5) * 10 * intensity}deg`);
  }, { passive: true });
  hero.addEventListener('pointerleave', reset);
  motion.addEventListener('change', reset);
  return () => motion.removeEventListener('change', reset);
}

export function bindAutomaticAdvance(section, step, isEnabled) {
  const control = section.querySelector('[data-motion-toggle]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let inView = false;
  let paused = false;
  let lastInteraction = -Infinity;
  const markInteraction = () => { lastInteraction = performance.now(); };
  for (const event of ['pointerdown', 'pointerup', 'keydown']) {
    section.addEventListener(event, markInteraction);
  }
  const sync = () => {
    control.hidden = !isEnabled() || reduced.matches;
    control.textContent = paused ? 'Reanudar avance automático' : 'Pausar avance automático';
  };
  control.addEventListener('click', () => {
    paused = !paused;
    sync();
  });
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }).observe(section.querySelector('[data-motion-stage]'));
  reduced.addEventListener('change', sync);
  window.setInterval(() => {
    if (!isEnabled() || paused || reduced.matches || document.hidden || !inView) return;
    if (section.matches(':hover') && matchMedia('(hover: hover)').matches) return;
    if (section.contains(document.activeElement) && document.activeElement !== control) return;
    if (document.querySelector('dialog[open]') || performance.now() - lastInteraction < 1000) return;
    step(1);
  }, 1000);
  sync();
  return sync;
}

export function bindHorizontalSwipe(surface, onStep, startsOn = () => true) {
  let start;
  let ignoreClickUntil = 0;
  surface.addEventListener('touchstart', (event) => {
    ignoreClickUntil = 0;
    const touch = event.touches[0];
    start = event.touches.length === 1 && startsOn(event.target)
      ? { id: touch.identifier, x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  surface.addEventListener('touchcancel', () => { start = null; }, { passive: true });
  surface.addEventListener('touchend', (event) => {
    const from = start;
    start = null;
    if (!from || event.touches.length) return;
    const touch = [...event.changedTouches].find(({ identifier }) => identifier === from.id);
    if (!touch) return;
    const dx = touch.clientX - from.x;
    const dy = touch.clientY - from.y;
    if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
    ignoreClickUntil = performance.now() + 400;
    onStep(dx < 0 ? 1 : -1);
  }, { passive: true });
  surface.addEventListener('click', (event) => {
    if (!event.detail || performance.now() >= ignoreClickUntil) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}
