export const visualExperiment = `
  <section class="section visual-territory" id="territorio" aria-labelledby="territoryTitle">
    <div class="container territory-layout">
      <div class="section-heading">
        <h2 id="territoryTitle">Explora Los Mesones</h2>
        <p>Elige un punto de la maqueta para recorrer el periódico.</p>
        <nav class="territory-shortcuts" aria-label="Destinos de la maqueta">
          <a href="#noticias">Noticias</a><a href="#galeria">Galería</a><a href="#institucion">Nuestro colegio</a>
        </nav>
      </div>
      <div class="territory-scene">
        <div class="territory-world" aria-hidden="true">
          <div class="terrain-base"></div><div class="terrain-road"></div>
          <div class="terrain-ridge ridge-back"></div><div class="terrain-ridge ridge-front"></div>
          <div class="terrain-school"><span></span></div>
        </div>
        <a class="terrain-pin pin-news" href="#noticias" aria-label="Ir a noticias">Noticias</a>
        <a class="terrain-pin pin-gallery" href="#galeria" aria-label="Ir a la galería">Fotos</a>
        <a class="terrain-pin pin-school" href="#institucion" aria-label="Ir a nuestro colegio">Colegio</a>
        <small>Maqueta ilustrativa · Teorama</small>
      </div>
    </div>
  </section>`;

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
