import './christmas.css';

export const bannerDefaults = {
  christmas: { title: 'Felices fiestas, Los Mesones', message: 'Que esta Navidad nos encuentre compartiendo con quienes más queremos.', image: 'banner-navidad.webp', label: 'Saludo navideño' },
  newyear: { title: 'Feliz Año Nuevo, Los Mesones', message: 'Que el nuevo año nos encuentre aprendiendo y creciendo en comunidad.', image: 'banner-ano-nuevo.webp', label: 'Saludo de Año Nuevo' },
};

export const bannerKey = (event, field) => `appearance.${event}.${field}`;

function makeBanner() {
  const banner = document.createElement('section');
  banner.className = 'christmas-banner';
  banner.innerHTML = `
    <img class="christmas-art" alt="">
    <div class="container christmas-inner"><h2></h2><p></p></div>
  `;
  document.querySelector('.hero').before(banner);
  return banner;
}

export function applyHolidayBanner(event, values, isAllowedImage) {
  const defaults = Object.hasOwn(bannerDefaults, event) ? bannerDefaults[event] : undefined;
  const existing = document.querySelector('.christmas-banner');
  if (!defaults) {
    existing?.remove();
    return;
  }
  const banner = existing || makeBanner();
  banner.setAttribute('aria-label', defaults.label);
  const image = banner.querySelector('.christmas-art');
  const custom = values[bannerKey(event, 'banner')];
  const source = isAllowedImage(custom) ? custom : `${import.meta.env.BASE_URL}assets/eventos/${defaults.image}`;
  if (image.getAttribute('src') !== source) image.src = source;
  for (const [field, selector] of [['title', 'h2'], ['message', 'p']]) {
    const text = values[bannerKey(event, field)];
    banner.querySelector(selector).textContent = typeof text === 'string' ? text.slice(0, field === 'title' ? 90 : 180) : defaults[field];
  }
}
