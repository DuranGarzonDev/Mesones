import './site-appearance.css';
import { applyHolidayBanner } from './christmas.js';
import { applyHolidaySound } from './holiday-sound.js';

export const colorAreas = {
  general: { label: 'Paleta general', target: '#app', colors: {
    '--paper': ['Fondo de la página', '#fbfbf8'],
    '--ink': ['Texto principal', '#181d33'],
    '--forest-900': ['Títulos', '#171f46'],
    '--forest-700': ['Botones y enlaces', '#263fc5'],
    '--gold': ['Acentos', '#ddfa6a'],
  } },
  header: { label: 'Encabezado', target: '.site-header', colors: {
    '--paper': ['Fondo de navegación', '#fbfbf8'], '--ink': ['Texto de navegación', '#181d33'],
    '--forest-900': ['Nombre del colegio', '#171f46'], '--forest-950': ['Barra superior', '#101736'],
  } },
  hero: { label: 'Portada', target: '.hero', colors: {
    '--forest-950': ['Fondo', '#101736'], '--hero-glow': ['Brillo de fondo', '#3049bd'],
    '--paper': ['Tarjetas de acceso', '#fbfbf8'], '--gold': ['Tarjeta principal', '#ddfa6a'],
  } },
  highlights: { label: 'Historias para descubrir', target: '#featureCarousel', colors: {
    '--section-surface': ['Fondo', '#fbfbf8'], '--forest-900': ['Títulos', '#171f46'], '--feature-surface': ['Tarjetas', '#ffffff'],
  } },
  news: { label: 'Noticias', target: '#noticias', colors: {
    '--section-surface': ['Fondo', '#fbfbf8'], '--ink': ['Texto', '#181d33'],
    '--forest-900': ['Títulos', '#171f46'], '--forest-700': ['Filtros y enlaces', '#263fc5'], '--white': ['Tarjetas', '#ffffff'],
  } },
  gallery: { label: 'El colegio en fotos', target: '#galeria', colors: {
    '--forest-950': ['Fondo', '#101736'], '--white': ['Títulos y texto', '#ffffff'], '--gold': ['Bordes al pasar el cursor', '#ddfa6a'],
  } },
  school: { label: 'Acerca de nosotros', target: '#institucion', colors: {
    '--paper': ['Fondo', '#fbfbf8'], '--ink': ['Texto', '#181d33'], '--forest-900': ['Títulos', '#171f46'],
    '--school-panel': ['Tarjeta de temas', '#171f46'], '--gold': ['Acentos', '#ddfa6a'],
  } },
  agenda: { label: 'Agenda escolar', target: '#agenda', colors: {
    '--section-surface': ['Fondo', '#edf3f1'], '--agenda-heading': ['Título de la sección', '#171f46'],
    '--agenda-copy': ['Introducción y mensaje de agenda vacía', '#181d33'],
    '--forest-900': ['Títulos de las tarjetas', '#171f46'], '--forest-700': ['Fechas', '#263fc5'],
  } },
  student: { label: 'Rincón estudiantil', target: '#rincon-estudiantil', colors: {
    '--section-surface': ['Fondo', '#f8f2e6'], '--forest-900': ['Títulos', '#171f46'],
  } },
  services: { label: 'Información y servicios', target: '#servicios', colors: {
    '--section-surface': ['Fondo', '#fbfbf8'], '--forest-900': ['Títulos', '#171f46'],
    '--cream': ['Tarjetas', '#f1f2ef'], '--forest-700': ['Enlaces', '#263fc5'],
  } },
  contact: { label: 'Contacto', target: '.contact-banner', colors: {
    '--forest-700': ['Fondo', '#263fc5'], '--white': ['Título y botón', '#ffffff'],
  } },
  footer: { label: 'Pie de página', target: '.footer', colors: {
    '--forest-950': ['Fondo', '#101736'], '--white': ['Títulos', '#ffffff'], '--footer-copy': ['Texto y enlaces', '#d9e5df'],
  } },
};

export const eventThemes = {
  none: { label: 'Sin decoración' },
  halloween: { label: 'Halloween', images: ['calabaza', 'fantasma-noto'], palette: ['#fff8ef', '#352439', '#2d173b', '#853a15', '#ffad51'] },
  christmas: { label: 'Navidad', images: ['arbol', 'regalo'], palette: ['#f8fbf7', '#18372c', '#173728', '#8a2439', '#f5cb68'] },
  newyear: { label: 'Año Nuevo', images: ['fuegos', 'celebracion-noto'], palette: ['#fffbee', '#24263d', '#211c47', '#514398', '#ffd369'] },
};

const randomBetween = (low, high) => low + Math.random() * (high - low);

export const isHexColor = (value) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
export const colorKey = (area, property) => `appearance.color.${area}.${property.slice(2)}`;
export const eventImageKey = (event, index) => `appearance.event.${event}.image.${index}`;
export const stockEventImage = (name) => `${import.meta.env.BASE_URL}assets/eventos/${name}.png`;
export const currentEvent = (value) => typeof value === 'string' && Object.hasOwn(eventThemes, value) ? value : 'none';

function luminance(hex) {
  const rgb = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function readableOn(background, foreground) {
  const surface = luminance(background) + 0.05;
  const text = luminance(foreground) + 0.05;
  if (Math.max(surface, text) / Math.min(surface, text) >= 4.5) return foreground;
  return 1.05 / surface >= surface / 0.05 ? '#ffffff' : '#000000';
}

export function applySiteAppearance(values, isAllowedImage, preview) {
  for (const [area, { target, colors }] of Object.entries(colorAreas)) {
    const section = document.querySelector(target);
    if (!section) continue;
    for (const property of Object.keys(colors)) {
      const value = values[colorKey(area, property)];
      if (isHexColor(value)) section.style.setProperty(property, value);
      else section.style.removeProperty(property);
    }
    if (area === 'agenda') {
      const background = values[colorKey(area, '--section-surface')] ?? colors['--section-surface'][1];
      for (const [property, inherited] of [['--agenda-heading', '--forest-900'], ['--agenda-copy', '--ink']]) {
        const requested = values[colorKey(area, property)] ?? values[colorKey(area, inherited)] ?? values[colorKey('general', inherited)];
        const foreground = isHexColor(requested) ? requested : colors[property][1];
        if (isHexColor(background)) section.style.setProperty(property, readableOn(background, foreground));
      }
    }
  }

  const event = currentEvent(values['appearance.event']);
  const images = eventThemes[event].images?.map((name, index) => {
    const custom = values[eventImageKey(event, index)];
    return isAllowedImage(custom) ? custom : stockEventImage(name);
  });
  const app = document.querySelector('#app');
  if (event === 'none') delete app.dataset.holiday;
  else app.dataset.holiday = event;
  applyHolidayBanner(event, values, isAllowedImage);
  applyHolidaySound(event, values['appearance.event.sound'] !== false, preview);
  const existing = document.querySelector('.event-decoration');
  if (!images) {
    existing?.remove();
    return;
  }
  const signature = JSON.stringify(images);
  if (existing?.dataset.images === signature) return;
  const layer = document.createElement('div');
  layer.className = 'event-decoration';
  layer.setAttribute('aria-hidden', 'true');
  layer.dataset.images = signature;
  for (let index = 0; index < 20; index++) {
    const image = document.createElement('img');
    image.src = images[index % images.length];
    image.alt = '';
    image.style.setProperty('--decoration-top', `${index * 5 + randomBetween(0, 3.5)}%`);
    image.style.setProperty('--decoration-left', `${index % 2 ? randomBetween(92, 100) : randomBetween(0, 8)}%`);
    image.style.setProperty('--decoration-size', `${randomBetween(28, 68)}px`);
    image.style.setProperty('--decoration-delay', `${randomBetween(-9, 0)}s`);
    layer.append(image);
  }
  if (existing) existing.replaceWith(layer);
  else app.append(layer);
}
