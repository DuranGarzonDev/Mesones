import './christmas.css';

export const christmasDefaults = {
  title: 'Felices fiestas, Los Mesones',
  message: 'Que esta Navidad nos encuentre compartiendo con quienes más queremos.',
};

function makeBanner() {
  const banner = document.createElement('section');
  banner.className = 'christmas-banner';
  banner.setAttribute('aria-label', 'Saludo navideño');
  banner.innerHTML = `
    <img class="christmas-art" alt="">
    <div class="container christmas-inner"><h2></h2><p></p></div>
  `;
  document.querySelector('.hero').before(banner);
  return banner;
}

export function applyChristmas(active, values, isAllowedImage) {
  document.querySelector('#app').classList.toggle('christmas-edition', active);
  const existing = document.querySelector('.christmas-banner');
  if (!active) {
    existing?.remove();
    return;
  }
  const banner = existing || makeBanner();
  const image = banner.querySelector('.christmas-art');
  const custom = values['appearance.christmas.banner'];
  const source = isAllowedImage(custom) ? custom : `${import.meta.env.BASE_URL}assets/eventos/banner-navidad.webp`;
  if (image.getAttribute('src') !== source) image.src = source;
  for (const [field, selector] of [['title', 'h2'], ['message', 'p']]) {
    const text = values[`appearance.christmas.${field}`];
    banner.querySelector(selector).textContent = typeof text === 'string' ? text.slice(0, field === 'title' ? 90 : 180) : christmasDefaults[field];
  }
}
