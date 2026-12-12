export function animateArticleCover(source, cover) {
  if (!source || !cover || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const target = cover.getBoundingClientRect();
  if (!source.width || !source.height || !target.width || !target.height) return;
  cover.animate([
    { transformOrigin: 'top left', transform: `translate(${source.left - target.left}px, ${source.top - target.top}px) scale(${source.width / target.width}, ${source.height / target.height})` },
    { transformOrigin: 'top left', transform: 'none' },
  ], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

export function bindHeroDepth(hero) {
  const motion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const reset = () => {
    hero.style.removeProperty('--depth-x');
    hero.style.removeProperty('--depth-y');
  };
  hero.addEventListener('pointermove', (event) => {
    if (!motion.matches || event.pointerType !== 'mouse') return;
    const { left, top, width, height } = hero.getBoundingClientRect();
    hero.style.setProperty('--depth-x', `${((event.clientX - left) / width - .5) * 16}px`);
    hero.style.setProperty('--depth-y', `${((event.clientY - top) / height - .5) * 12}px`);
  }, { passive: true });
  hero.addEventListener('pointerleave', reset);
  motion.addEventListener('change', reset);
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
