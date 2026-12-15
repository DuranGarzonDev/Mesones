import { supabase } from './lib/supabase.js';
import { optimizeImage } from './services/news.js';
import { applySiteAppearance } from './site-appearance.js';
import { agendaSlots, applySchoolAgenda } from './school-agenda.js';

const publicImage = (value) => {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password
      && url.origin === new URL(import.meta.env.VITE_SUPABASE_URL).origin
      && url.pathname.startsWith('/storage/v1/object/public/site-images/');
  } catch { return false; }
};

// Keys are stable and independent of the visible wording.
const fields = [];
const add = (group, key, label, selector, kind = 'text') => fields.push({ group, key, label, selector, kind });
add('Marca y navegación', 'logo', 'Escudo (encabezado y pie)', '.brand-mark img, .footer-brand img', 'image');
add('Marca y navegación', 'brand', 'Nombre corto', '.brand strong');
add('Marca y navegación', 'brandTag', 'Subtítulo de marca', '.brand small');
for (const [id, label] of [['noticias','Noticias'], ['galeria','Galería'], ['institucion','Nuestro colegio'], ['agenda','Agenda'], ['servicios','Servicios']]) {
  add('Marca y navegación', 'nav.' + id, label, `#navLinks a[href="#${id}"]`);
}
add('Portada', 'hero.image', 'Foto principal', '.hero-photo img', 'image');
add('Portada', 'hero.alt', 'Descripción accesible de la foto', '.hero-photo img', 'alt');
add('Portada', 'hero.title', 'Título de portada', '.hero h1', 'plain');
add('Portada', 'hero.place', 'Lugar', '.hero figcaption p');
['Noticias','Fotos','Familias'].forEach((label, i) => {
  add('Portada', `hero.link.${i}`, `Acceso: ${label}`, `.hero-paths a:nth-child(${i + 1}) strong`);
  add('Portada', `hero.linkDescription.${i}`, `Descripción: ${label}`, `.hero-paths a:nth-child(${i + 1}) small`);
});
add('Noticias', 'feature.title', 'Título del carrusel', '#featureTitle');
add('Noticias', 'search.placeholder', 'Texto del buscador', '#newsSearch', 'placeholder');
add('Noticias', 'search.label', 'Etiqueta del buscador', '.news-search');
add('Noticias', 'filter.all', 'Filtro Todas', '[data-category="todas"]');
for (const [key, label] of [['institucional','Institucional'], ['academico','Académico'], ['eventos','Eventos'], ['logros','Logros'], ['comunidad','Comunidad'], ['estudiantil','Estudiantil']]) {
  add('Noticias', 'filter.' + key, 'Filtro: ' + label, `[data-category="${key}"]`);
}
add('Noticias', 'contribute.title', 'Título de participación', '.news-contribute h3');
add('Noticias', 'contribute.text', 'Texto de participación', '.news-contribute p');
add('Noticias', 'contribute.action', 'Botón de participación', '.news-contribute a');
for (const [id, group] of [['noticias','Noticias'], ['galeria','Galería'], ['institucion','Nuestro colegio'], ['agenda','Agenda escolar'], ['rincon-estudiantil','Rincón estudiantil'], ['servicios','Servicios']]) {
  add(group, id + '.visible', 'Mostrar sección', '#' + id, 'visibility');
  add(group, id + '.title', 'Título de sección', '#' + id + ' .section-heading h2', 'plain');
  if (['galeria','institucion','agenda','rincon-estudiantil'].includes(id)) add(group, id + '.description', 'Introducción', '#' + id + ' .section-heading p');
}
for (let i = 0; i < 3; i++) {
  add('Nuestro colegio', `topic.${i}.label`, `Tema ${i + 1}: botón`, `[data-topic="${i}"]`);
  for (const [part, label] of [['title','título'],['description','texto'],['action','enlace']]) {
    add('Nuestro colegio', `topic.${i}.${part}`, `Tema ${i + 1}: ${label}`, `[data-topic-field="topic.${i}.${part}"]`);
  }
}
for (let i = 0; i < agendaSlots; i++) {
  add('Agenda escolar', `agenda.${i}.title`, `Actividad ${i + 1}: título`, null, 'config');
  add('Agenda escolar', `agenda.${i}.date`, `Actividad ${i + 1}: fecha`, null, 'date');
  add('Agenda escolar', `agenda.${i}.details`, `Actividad ${i + 1}: lugar y detalles`, null, 'config');
}
add('Aviso urgente', 'notice.enabled', 'Mostrar aviso urgente', null, 'flag');
add('Aviso urgente', 'notice.message', 'Mensaje del aviso', null, 'config');
add('Aviso urgente', 'notice.until', 'Mostrar hasta esta fecha inclusive (opcional)', null, 'date');
add('Rincón estudiantil', 'student.empty', 'Texto cuando no hay publicaciones', '.student-empty');
add('Rincón estudiantil', 'student.action', 'Texto del enlace para proponer', '.student-submit');
add('Servicios', 'service.eyebrow', 'Etiqueta de servicios', '#servicios .eyebrow');
['Matrículas','Certificados','PQRS','Calendario'].forEach((name, i) => {
  const card = `.service-card:nth-child(${i + 1})`;
  add('Servicios', `service.${i}.title`, `${name}: título`, card + ' h3');
  add('Servicios', `service.${i}.text`, `${name}: descripción`, card + ' p');
  add('Servicios', `service.${i}.action`, `${name}: enlace`, card + ' a');
});
for (const [key, label, selector] of [
  ['platform.label','Etiqueta WebColegios','.webcolegios-card .eyebrow'],
  ['platform.title','Título WebColegios','.webcolegios-card h3'],
  ['platform.text','Descripción WebColegios','.webcolegios-card p:not(.eyebrow)'],
  ['platform.action','Botón WebColegios','.webcolegios-card .button'],
]) add('Servicios', key, label, selector);
add('Servicios', 'platform.url', 'Enlace HTTPS de WebColegios', '.webcolegios-card .button', 'link');
add('Galería', 'gallery.more', 'Texto del botón para ver más', '#galleryMore');
for (const [key, label, selector] of [
  ['contact.label','Etiqueta','.contact-banner .eyebrow'],
  ['contact.title','Título','.contact-banner h2'],
  ['contact.action','Botón','.contact-banner a'],
  ['footer.name','Nombre institucional','.footer-brand strong'],
  ['footer.text','Descripción','.footer-brand p'],
  ['footer.contact','Título de contacto','.footer-grid > div:nth-child(2) h3'],
  ['footer.address','Dirección','.footer-grid > div:nth-child(2) span'],
  ['footer.nav','Título de navegación','.footer-grid > div:nth-child(3) h3'],
  ['footer.news','Enlace a noticias','.footer-grid a[href="#noticias"]'],
  ['footer.school','Enlace a institución','.footer-grid a[href="#institucion"]'],
  ['footer.services','Enlace a servicios','.footer-grid a[href="#servicios"]'],
]) add('Contacto y pie', key, label, selector);
add('Contacto y pie', 'contact.email', 'Correo institucional', '.utility-inner a[href^="mailto:"]', 'email');
add('Contacto y pie', 'contact.phone', 'Teléfono con indicativo', '.footer a[href^="tel:"]', 'tel');
add('Contacto y pie', 'contact.location', 'Ubicación', '.utility-inner span');
add('Contacto y pie', 'footer.location', 'Ubicación al final del pie', '.footer-meta span:first-child');
add('Contacto y pie', 'footer.copyright', 'Texto de derechos', '.footer-bottom > span');
add('Contacto y pie', 'contact.visible', 'Mostrar bloque de contacto', '.contact-banner', 'visibility');

export const siteFields = fields;
let defaults;
let current = {};
const plainText = (el) => [...el.childNodes].filter((node) => node.nodeType === 3).map((node) => node.textContent).join('').trim();

export function captureSiteDefaults() {
  defaults = Object.fromEntries(fields.map(({ key, selector, kind }) => {
    const el = selector ? document.querySelector(selector) : null;
    return [key, kind === 'flag' ? false : kind === 'visibility' ? true
      : kind === 'image' ? el?.getAttribute('src') ?? ''
      : kind === 'alt' ? el?.alt ?? ''
      : kind === 'placeholder' ? el?.placeholder ?? ''
      : kind === 'link' ? el?.getAttribute('href') ?? ''
      : kind === 'plain' ? el?.innerText ?? ''
      : el ? plainText(el) : ''];
  }));
  return defaults;
}

export function setSiteContent(values, preview = false) {
  if (!defaults) captureSiteDefaults();
  current = values ?? {};
  applySchoolAgenda(current);
  applySiteAppearance(current, (url) => publicImage(url) || (preview && typeof url === 'string' && url.startsWith('blob:')), preview);
  for (const { key, selector, kind } of fields) {
    if (!selector) continue;
    const value = current[key];
    if (kind === 'visibility') {
      const hidden = value === false;
      document.querySelector(selector).hidden = hidden;
      if (selector.startsWith('#')) document.querySelectorAll(`a[href="${selector}"]`).forEach((link) => { link.hidden = hidden; });
      if (key === 'noticias.visible') document.body.classList.toggle('site-news-hidden', hidden);
      continue;
    }
    if (typeof value !== 'string' || value.length > 2000) continue;
    if (key === 'contact.email' && /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(value)) {
      document.querySelectorAll('a[href^="mailto:"]').forEach((link) => {
        const [, query] = link.getAttribute('href').split('?');
        link.href = 'mailto:' + value + (query ? '?' + query : '');
      });
      for (const el of document.querySelectorAll('.utility-inner a, .footer a[href^="mailto:"]')) replaceText(el, value);
    } else if (key === 'contact.phone' && /^\+?[\d ()-]{7,25}$/.test(value)) {
      const el = document.querySelector(selector);
      el.href = 'tel:' + value.replace(/[^+\d]/g, '');
      el.textContent = value;
    } else if (kind === 'link') {
      if (!value.trim()) {
        const old = document.querySelector(selector);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = old.className;
        button.disabled = true;
        button.textContent = current['platform.action'] || 'Enlace próximamente';
        old.replaceWith(button);
        continue;
      }
      let url;
      try { url = new URL(value); } catch { continue; }
      if (url.protocol !== 'https:' || url.username || url.password) continue;
      const old = document.querySelector(selector);
      const link = document.createElement('a');
      link.className = old.className;
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = current['platform.action'] || 'Abrir WebColegios';
      old.replaceWith(link);
    } else if (!['email','tel'].includes(kind)) {
      document.querySelectorAll(selector).forEach((el) => {
        if (kind === 'image') {
          if (publicImage(value) || (preview && value.startsWith('blob:'))) el.src = value;
        } else if (kind === 'alt') el.alt = value;
        else if (kind === 'placeholder') el.placeholder = value;
        else if (kind === 'plain') { el.textContent = value; el.style.whiteSpace = 'pre-line'; }
        else replaceText(el, value);
      });
    }
  }
}

function replaceText(el, value) {
  const nodes = [...el.childNodes].filter((node) => node.nodeType === 3);
  const replacement = document.createTextNode(value);
  if (nodes.length) {
    nodes[0].replaceWith(replacement);
    for (const node of nodes.slice(1)) node.remove();
  } else el.append(replacement);
}

export function applyTopicContent() {
  for (const el of document.querySelectorAll('[data-topic-field]')) {
    const value = current[el.dataset.topicField];
    if (typeof value === 'string' && value.length <= 2000) replaceText(el, value);
  }
}

export async function loadSiteContent() {
  if (!supabase) return null;
  const { data, error } = await supabase.from('site_content').select('content,updated_at').eq('id', 1).single();
  if (error) throw error;
  return data;
}

export async function publishSiteContent(values, version, files, editor) {
  const content = { ...values };
  for (const [key, file] of files) {
    const image = await optimizeImage(file);
    const path = `${editor.user.id}/${crypto.randomUUID()}.webp`;
    const storage = supabase.storage.from('site-images');
    const { error } = await storage.upload(path, image, { contentType: 'image/webp' });
    if (error) throw error;
    content[key] = storage.getPublicUrl(path).data.publicUrl;
  }
  const { data, error } = await supabase.from('site_content').update({ content }).eq('id', 1)
    .eq('updated_at', version).select('content,updated_at').single();
  if (error) throw error;
  return data;
}
