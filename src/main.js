import './styles.css';
import packageInfo from '../package.json';
import { createIcons, ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, CircleUserRound, FileText, GraduationCap, HeartHandshake, Image, Landmark, LogIn, LogOut, Mail, MapPin, Menu, Newspaper, Phone, Quote, Send, ShieldCheck, Sparkles, Sprout, Upload, Users, X } from 'lucide';
import { categories, school } from './config.js';
import { createArticleProposal, decideArticle, getCurrentEditor, listOwnArticles, listPublishedNews, listReviewQueue, requestPasswordReset, signIn, signOut, updateArticle, updatePassword } from './services/news.js';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';
import { editGalleryPhoto, listEventPhotos, uploadEventPhotos } from './services/gallery.js';
import { schoolTopics } from './school-life.js';
import { launchCredits } from './launch-edition.js';
import { animateArticleCover, bindAutomaticAdvance, bindHeroDepth, bindHorizontalSwipe } from './visual-experiment.js';
import { applyTopicContent, captureSiteDefaults, loadSiteContent, setSiteContent } from './site-content.js';
import { openSiteEditor } from './site-editor.js';

const icons = { ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, CircleUserRound, FileText, GraduationCap, HeartHandshake, Image, Landmark, LogIn, LogOut, Mail, MapPin, Menu, Newspaper, Phone, Quote, Send, ShieldCheck, Sparkles, Sprout, Upload, Users, X };
let articles = [];
let activeCategory = 'todas';
let newsSearch = '';
let newsUnavailable = false;
let newsLoading = true;
let currentEditor = null;
let ownedArticles = [];
let reviewQueue = [];
let editorView = 'create';
let editingArticleId = null;
let lockedScrollY = null;
let manageLoading = false;
let manageError = false;
let galleryPhotos = [];
let galleryOffset = 0;
let galleryBusy = false;
let galleryHighlight = 0;
let activePhoto = 0;
let activeAlbum = [];
let featureIndex = 0;
const previewMode = window.parent !== window && new URLSearchParams(location.search).has('vista-edicion');
const initialAuthType = new URLSearchParams(window.location.hash.slice(1)).get('type')
  || new URLSearchParams(window.location.search).get('type');
let passwordSetupRequired = initialAuthType === 'invite' || initialAuthType === 'recovery';

const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' })[char]);
const webColegiosLink = (() => {
  try {
    const url = new URL(school.webColegiosUrl);
    return url.protocol === 'https:' ? url.href : '';
  } catch { return ''; }
})();
const formatDate = (value) => new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(new Date(value));
const scheduled = (article) => article?.status === 'published' && Date.parse(article.published_at) > Date.now();
const colombianDateTime = (value) => new Date(Date.parse(value) - 5 * 3600000).toISOString().slice(0, 16);
const icon = (name, size = 20) => `<i data-lucide="${name}" width="${size}" height="${size}" aria-hidden="true"></i>`;

document.querySelector('#app').innerHTML = `
  <header class="site-header">
    <div class="utility-bar">
      <div class="container utility-inner">
        <span>${icon('map-pin', 15)} ${school.location}</span>
        <a href="mailto:${school.email}">${icon('mail', 15)} ${school.email}</a>
      </div>
    </div>
    <nav class="nav container" aria-label="Navegación principal">
      <a class="brand" href="#inicio" aria-label="Inicio — ${school.name}">
        <span class="brand-mark"><img src="./assets/logo.png" alt="Escudo de la Institución Educativa Rural Los Mesones" /></span>
        <span><strong>Los Mesones<span class="brand-dot" aria-hidden="true">.</span></strong><small>Periódico escolar</small></span>
      </a>
      <button class="icon-button mobile-menu-button" id="menuButton" aria-label="Abrir menú" aria-expanded="false">${icon('menu')}</button>
      <div class="nav-links" id="navLinks">
        <a href="#noticias">Noticias</a><a href="#galeria">Galería</a><a href="#institucion">Nuestro colegio</a><a href="#agenda">Agenda</a><a href="#servicios">Servicios</a>
        <div class="editor-nav">
          <button class="button button-small button-outline" id="editorButton">${icon('log-in', 17)} Acceso editorial</button>
          <div class="profile-controls" id="profileControls" hidden>
            <button class="button button-small button-outline" id="createNewsButton">${icon('newspaper', 17)} Crear noticia</button>
            <div class="profile-menu-wrap">
              <button class="profile-trigger" id="profileButton" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Opciones del perfil editorial">
                <span class="profile-avatar">${icon('circle-user-round', 22)}</span>${icon('chevron-down', 17)}
              </button>
              <div class="profile-menu" id="profileMenu" role="menu" hidden>
                <p id="profileName"></p>
                <button role="menuitem" data-editor-view="create">${icon('newspaper', 16)} Crear noticia</button>
                <button role="menuitem" data-editor-view="manage">${icon('file-text', 16)} Mis propuestas</button>
                <button role="menuitem" data-editor-view="review" id="reviewMenuItem" hidden>${icon('check', 16)} Revisar propuestas</button>
                <button role="menuitem" data-editor-view="gallery">${icon('upload', 16)} Subir fotos</button>
                <button role="menuitem" id="logoutButton">${icon('log-out', 16)} Cerrar sesión</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </nav>
  </header>

  <main id="contenido">
    <aside id="aviso-urgente" class="urgent-notice" aria-label="Aviso urgente" hidden><div class="container"><strong>Aviso urgente</strong><span></span></div></aside>
    <section class="hero">
      <div class="container hero-layout">
        <figure class="hero-photo">
          <img src="./assets/foto-estudiantes.jpg" alt="Estudiantes de la Institución Educativa Rural Los Mesones" fetchpriority="high" />
          <figcaption><p>Teorama, Norte de Santander</p><h1>Así se vive<br />Los Mesones</h1></figcaption>
        </figure>
        <div class="hero-paths" aria-label="Explorar el periódico">
          <a href="#noticias">${icon('newspaper', 24)}<span><strong>Lee las noticias</strong><small>Historias y novedades del colegio</small></span>${icon('arrow-right', 18)}</a>
          <a href="#galeria">${icon('image', 24)}<span><strong>Mira las fotos</strong><small>Momentos de nuestros eventos</small></span>${icon('arrow-right', 18)}</a>
          <a href="#servicios">${icon('users', 24)}<span><strong>Para las familias</strong><small>Matrículas, certificados y contacto</small></span>${icon('arrow-right', 18)}</a>
        </div>
      </div>
    </section>

    <section class="container visual-carousel" id="featureCarousel" aria-labelledby="featureTitle" hidden>
      <div class="feature-heading"><h2 id="featureTitle">Historias para descubrir</h2></div>
      <div class="feature-stage" id="featureStage" role="group" aria-label="Historias destacadas. Usa las flechas para navegar." tabindex="0"></div>
      <div class="feature-float-controls"><button type="button" data-feature-step="-1" aria-label="Historia anterior">‹</button><button type="button" data-feature-step="1" aria-label="Historia siguiente">›</button><button type="button" data-feature-pause aria-pressed="false" aria-label="Pausar historias">Ⅱ</button></div>
    </section>

    <section class="section news-section" id="noticias">
      <div class="container">
        <div class="section-heading"><h2>Noticias escolares</h2></div>
        <div class="news-toolbar">
          <label class="news-search">Buscar noticias<input id="newsSearch" type="search" placeholder="Título, tema o autor" /></label>
          <div class="filters" role="group" aria-label="Categorías de noticias">
            <button class="filter active" data-category="todas" aria-pressed="true">Todas</button>
            ${categories.map((category) => `<button class="filter" data-category="${category.value}" aria-pressed="false">${category.label}</button>`).join('')}
          </div>
        </div>
        <p class="news-count" id="newsCount" role="status"></p>
        <div class="news-grid" id="newsGrid"><div class="loading">Cargando noticias…</div></div>
        <div class="news-contribute">
          <div><h3>¿Tienes una historia para el periódico?</h3><p>Estudiantes, familias y docentes pueden proponer una noticia, entrevista o crónica al equipo editorial.</p></div>
          <a class="button button-small button-outline" href="mailto:${school.email}?subject=Propuesta%20para%20el%20peri%C3%B3dico%20escolar">${icon('mail', 17)} Proponer una historia</a>
        </div>
      </div>
    </section>

    <section class="section gallery-section" id="galeria">
      <div class="container">
        <div class="gallery-heading"><div class="section-heading"><h2>El colegio en fotos</h2><p>Archivo escolar, imágenes de nuestro territorio y fotos de eventos.</p></div><button type="button" class="button button-outline" data-editor-view="gallery" id="galleryUpload" hidden>${icon('upload', 18)} Subir fotos</button></div>
        <div class="gallery-mosaic">
          <button class="gallery-highlight" type="button" hidden></button>
          <div class="gallery-grid" id="galleryGrid" aria-busy="true"></div>
        </div>
        <p id="galleryStatus" role="status">Cargando fotografías…</p>
        <button type="button" class="button button-outline" id="galleryMore" hidden>Ver más fotos</button>
      </div>
    </section>

    <section class="section institution-section" id="institucion">
      <div class="container">
        <div class="section-heading"><h2>Conoce nuestro colegio</h2><p>Explora cómo aprendemos y convivimos en Los Mesones.</p></div>
        <div class="school-explorer">
          <div class="school-options" role="group" aria-label="Temas del colegio">${schoolTopics.map(([label, glyph], index) => `<button type="button" aria-controls="schoolTopic" aria-pressed="${index === 0}" data-topic="${index}">${icon(glyph, 23)} ${label}</button>`).join('')}</div>
          <article class="school-topic" id="schoolTopic" aria-live="polite"></article>
        </div>
      </div>
    </section>

    <section class="section agenda-section" id="agenda">
      <div class="container">
        <div class="section-heading"><h2>Agenda escolar</h2><p>Próximas reuniones, actividades y fechas importantes para las familias.</p></div>
        <ul class="agenda-list"></ul>
        <p class="agenda-empty">Por ahora no hay próximas actividades publicadas.</p>
      </div>
    </section>

    <section class="section student-section" id="rincon-estudiantil">
      <div class="container">
        <div class="section-heading"><h2>Rincón estudiantil</h2><p>Crónicas, dibujos y proyectos contados por estudiantes de Los Mesones.</p></div>
        <div class="student-grid"></div>
        <p class="student-empty">Aquí aparecerán los trabajos estudiantiles que publique el equipo editorial.</p>
        <a class="button button-outline student-submit" href="mailto:${school.email}?subject=Propuesta%20para%20el%20Rinc%C3%B3n%20estudiantil">${icon('mail', 17)} Proponer un trabajo</a>
      </div>
    </section>

    <section class="section services-section" id="servicios">
      <div class="container">
        <div class="section-heading"><p class="eyebrow">${icon('file-text', 18)} Atención a la comunidad</p><h2>Información y <em>servicios</em></h2></div>
        <div class="services-grid">
          <article class="service-card"><span>${icon('graduation-cap', 26)}</span><h3>Matrículas</h3><p>Consulta directamente con la institución los requisitos, fechas y disponibilidad de cupos.</p><a href="mailto:${school.email}?subject=Consulta%20sobre%20matr%C3%ADculas">Solicitar información ${icon('arrow-right', 16)}</a></article>
          <article class="service-card"><span>${icon('file-text', 26)}</span><h3>Certificados</h3><p>Solicita certificados de estudio, constancias de matrícula y documentos académicos.</p><a href="mailto:${school.email}?subject=Solicitud%20de%20certificado">Iniciar solicitud ${icon('arrow-right', 16)}</a></article>
          <article class="service-card"><span>${icon('mail', 26)}</span><h3>PQRS</h3><p>Envía peticiones, quejas, reclamos, sugerencias o felicitaciones al correo institucional.</p><a href="mailto:${school.email}?subject=PQRS">Enviar PQRS ${icon('arrow-right', 16)}</a></article>
          <article class="service-card"><span>${icon('calendar-days', 26)}</span><h3>Calendario escolar</h3><p>Consulta las próximas fechas y actividades académicas.</p><a href="#agenda">Ver agenda ${icon('arrow-right', 16)}</a></article>
        </div>
        <div class="webcolegios-card">
          <span class="webcolegios-icon">${icon('graduation-cap', 28)}</span>
          <div><p class="eyebrow">Plataforma académica</p><h3>Acceso a WebColegios</h3><p>Consulta la información académica de la institución en WebColegios. El enlace oficial estará disponible próximamente.</p></div>
          ${webColegiosLink ? `<a class="button button-outline" href="${escapeHtml(webColegiosLink)}" target="_blank" rel="noopener noreferrer">Ir a WebColegios ${icon('arrow-right', 17)}</a>` : '<button class="button button-outline" type="button" disabled>Enlace próximamente</button>'}
        </div>
      </div>
    </section>

    <section class="contact-banner">
      <div class="container contact-inner"><div><p class="eyebrow light">Estamos para orientarte</p><h2>¿Necesitas comunicarte con la institución?</h2></div><a class="button button-light" href="mailto:${school.email}">${icon('send', 18)} Escribir al colegio</a></div>
    </section>
  </main>

  <footer class="footer">
    <div class="container footer-grid">
      <div class="footer-brand"><img src="./assets/logo.png" alt="Escudo de ${school.shortName}" /><div><strong>${school.name}</strong><p>Periódico escolar de Teorama, Norte de Santander</p></div></div>
      <div><h3>Contacto</h3><a href="mailto:${school.email}">${school.email}</a><a href="tel:+573176184560">+57 ${school.phone}</a><span>${school.address}</span></div>
      <div><h3>Navegación</h3><a href="#noticias">Noticias</a><a href="#institucion">Institución</a><a href="#agenda">Agenda escolar</a><a href="#rincon-estudiantil">Rincón estudiantil</a><a href="#servicios">Servicios</a></div>
    </div>
    <div class="container footer-bottom"><span>© ${new Date().getFullYear()} ${school.shortName}</span><div class="footer-meta"><span>${school.location}, Colombia</span><span>Versión ${packageInfo.version}</span></div></div>
  </footer>

  <dialog class="modal article-modal" id="articleModal" aria-labelledby="articleTitle"><button class="modal-close" data-close="articleModal" aria-label="Cerrar">${icon('x')}</button><div id="articleDetail"></div></dialog>
  <dialog class="modal editor-modal" id="editorModal"><button class="modal-close" data-close="editorModal" aria-label="Cerrar">${icon('x')}</button><div id="editorContent"></div></dialog>
  <dialog class="modal photo-modal" id="photoModal" aria-labelledby="photoTitle"><button class="modal-close" data-close="photoModal" aria-label="Cerrar foto">${icon('x')}</button><div id="photoDetail"></div><p id="photoPosition" role="status"></p></dialog>
  <button class="icon-button site-edit-pencil" id="siteEditButton" type="button" aria-label="Editar sitio" title="Editar sitio" hidden><span aria-hidden="true">✎</span></button>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
`;

const filmstrip = document.createElement('div');
filmstrip.className = 'photo-filmstrip';
filmstrip.setAttribute('role', 'group');
filmstrip.setAttribute('aria-label', 'Fotos del álbum');
filmstrip.hidden = true;
document.querySelector('#photoModal').append(filmstrip);
renderSchoolTopic(0);
const siteDefaults = captureSiteDefaults();
schoolTopics.forEach(([, , title, description, , action], index) => {
  Object.assign(siteDefaults, { [`topic.${index}.title`]: title, [`topic.${index}.description`]: description, [`topic.${index}.action`]: action });
});
if (previewMode) {
  document.querySelector('.editor-nav').hidden = true;
  window.addEventListener('message', (event) => {
    if (event.origin !== location.origin || event.source !== window.parent || event.data?.type !== 'mesones:preview') return;
    const { values, section, topic, refreshPhotos, refreshNews } = event.data;
    setSiteContent(values, true);
    if (refreshPhotos) void refreshGallery();
    if (refreshNews) void refreshPublishedFeed();
    if (Number.isInteger(topic) && schoolTopics[topic]) {
      document.querySelectorAll('[data-topic]').forEach((button) => button.setAttribute('aria-pressed', String(Number(button.dataset.topic) === topic)));
      renderSchoolTopic(topic);
    }
    if (section) document.querySelector(section)?.scrollIntoView({ behavior: 'instant' });
  });
  window.parent.postMessage({ type: 'mesones:preview-ready' }, location.origin);
} else {
  void loadSiteContent().then((data) => { if (data) setSiteContent(data.content); }).catch(() => {});
}
createIcons({ icons });
bindHeroDepth(document.querySelector('.hero-photo'));

function toast(message, type = 'info') {
  const element = document.querySelector('#toast');
  element.textContent = message;
  element.className = `toast show ${type}`;
  window.setTimeout(() => { element.className = 'toast'; }, 4200);
}

function openDialog(dialog) {
  if (dialog.open) return;
  if (lockedScrollY === null) {
    lockedScrollY = window.scrollY;
    document.body.style.position = 'fixed';
    document.body.style.top = `-${lockedScrollY}px`;
    document.body.style.width = '100%';
  }
  dialog.showModal();
}

function unlockPage() {
  if (document.querySelector('dialog[open]') || lockedScrollY === null) return;
  const previousScrollY = lockedScrollY;
  lockedScrollY = null;
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.width = '';
  window.scrollTo({ top: previousScrollY, behavior: 'instant' });
}

function closeProfileMenu() {
  document.querySelector('#profileMenu').hidden = true;
  document.querySelector('#profileButton').setAttribute('aria-expanded', 'false');
}

function renderAuthNavigation() {
  const authenticated = Boolean(currentEditor && !passwordSetupRequired);
  document.querySelector('#siteEditButton').hidden = previewMode || !authenticated || currentEditor.profile.role !== 'admin';
  document.querySelector('#editorButton').hidden = authenticated;
  document.querySelector('#profileControls').hidden = !authenticated;
  document.querySelector('#reviewMenuItem').hidden = !authenticated || currentEditor.profile.role !== 'admin';
  document.querySelector('#createNewsButton').textContent = authenticated && currentEditor.profile.role === 'admin' ? 'Revisar propuestas' : 'Proponer noticia';
  document.querySelector('#galleryUpload').hidden = !authenticated;
  document.querySelector('#profileName').textContent = authenticated
    ? currentEditor.profile.display_name : '';
  if (!authenticated) closeProfileMenu();
}

function closeMobileMenu() {
  document.querySelector('#navLinks').classList.remove('open');
  const button = document.querySelector('#menuButton');
  button.setAttribute('aria-expanded', 'false');
  button.innerHTML = icon('menu');
  createIcons({ icons });
}

async function openEditor(view = 'create') {
  closeProfileMenu();
  closeMobileMenu();
  currentEditor = await getCurrentEditor();
  renderAuthNavigation();
  if (view === 'home') view = currentEditor?.profile.role === 'admin' ? 'review' : 'create';
  editorView = view === 'gallery' || view === 'manage' || (view === 'review' && currentEditor?.profile.role === 'admin') ? view : 'create';
  editingArticleId = null;
  manageLoading = ['manage', 'review'].includes(editorView);
  manageError = false;
  renderEditor();
  openDialog(document.querySelector('#editorModal'));
  if (manageLoading) {
    try {
      if (editorView === 'review') reviewQueue = await listReviewQueue(currentEditor);
      else if (currentEditor) ownedArticles = await listOwnArticles(currentEditor);
    }
    catch { manageError = true; ownedArticles = []; }
    finally { manageLoading = false; renderEditor(); }
  }
}

function categoryLabel(value) {
  return categories.find((category) => category.value === value)?.label || 'Institucional';
}

const searchText = (value) => value.toLocaleLowerCase('es-CO').normalize('NFD').replace(/\p{M}/gu, '');

function renderNews() {
  const grid = document.querySelector('#newsGrid');
  const count = document.querySelector('#newsCount');
  if (newsLoading) return;
  const studentItems = newsUnavailable ? [] : articles.filter(({ category }) => category === 'estudiantil');
  document.querySelector('.student-empty').hidden = studentItems.length > 0;
  document.querySelector('.student-grid').innerHTML = studentItems.map(({ id, title, excerpt, image_url }) => `
    <article class="student-card">${image_url ? `<img src="${escapeHtml(image_url)}" alt="" loading="lazy">` : ''}<div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(excerpt)}</p><button type="button" class="button button-small button-outline" data-article="${escapeHtml(id)}" aria-label="Leer ${escapeHtml(title)}">Leer trabajo</button></div></article>`).join('');
  renderFeatureCarousel();
  if (newsUnavailable) {
    count.textContent = '';
    grid.innerHTML = '<div class="empty-state">El listado de noticias no está disponible en este momento.</div>';
    return;
  }

  const terms = searchText(newsSearch).split(/\s+/).filter(Boolean);
  const filtered = articles.filter((article) => {
    if (activeCategory !== 'todas' && article.category !== activeCategory) return false;
    const text = searchText([article.title, article.excerpt, article.author_name, categoryLabel(article.category)].join(' '));
    return terms.every((term) => text.includes(term));
  });
  count.textContent = `${filtered.length} ${filtered.length === 1 ? 'noticia' : 'noticias'}`;
  if (!filtered.length) {
    const message = terms.length || activeCategory !== 'todas'
      ? 'No hay noticias que coincidan con los filtros.'
      : 'Todavía no hay noticias publicadas.';
    grid.innerHTML = `<div class="empty-state">${message}</div>`;
    return;
  }
  const leadId = terms.length || activeCategory !== 'todas' ? null : filtered[0].id;
  grid.innerHTML = filtered.map((article) => `
    <article class="news-card ${article.id === leadId ? 'news-card-featured' : ''}">
      <button class="news-card-click" data-article="${escapeHtml(article.id)}" aria-label="Leer ${escapeHtml(article.title)}"></button>
      <div class="news-image">${article.image_url ? `<img src="${escapeHtml(article.image_url)}" alt="" loading="lazy" />` : `<div class="image-placeholder">${icon('image', 32)}</div>`}<span>${escapeHtml(categoryLabel(article.category))}</span></div>
      <div class="news-body"><div class="news-byline"><time datetime="${escapeHtml(article.published_at)}">${formatDate(article.published_at)}</time><span>${escapeHtml(article.author_name)}</span></div><h3>${escapeHtml(article.title)}</h3><p>${escapeHtml(article.excerpt)}</p><b>Leer noticia ${icon('arrow-right', 16)}</b></div>
    </article>
  `).join('');
  createIcons({ icons });
}

async function refreshPublishedFeed() {
  try {
    articles = await listPublishedNews();
    newsUnavailable = false;
  } catch {
    newsUnavailable = true;
  }
  renderNews();
}

function renderFeatureCarousel() {
  const carousel = document.querySelector('#featureCarousel');
  const items = newsUnavailable ? [] : articles.filter((article) => article.image_url).slice(0, 5);
  carousel.hidden = items.length === 0;
  if (carousel.hidden) return;
  featureIndex = (featureIndex + items.length) % items.length;
  const stage = document.querySelector('#featureStage');
  carousel.querySelector('.feature-float-controls').hidden = items.length < 2;
  if (stage.dataset.items !== JSON.stringify(items.map(({ id, title, image_url }) => [id, title, image_url]))) {
    stage.dataset.items = JSON.stringify(items.map(({ id, title, image_url }) => [id, title, image_url]));
    stage.innerHTML = items.map((article) => `<button class="feature-card" type="button"><img src="${escapeHtml(article.image_url)}" alt="" loading="lazy" /><strong>${escapeHtml(article.title)}</strong></button>`).join('');
  }
  [...stage.children].forEach((card, index) => {
    const article = items[index];
    const offset = (index - featureIndex + items.length) % items.length;
    const position = offset === 0 ? 'center' : offset === 1 ? 'right' : offset === items.length - 1 ? 'left' : 'off';
    card.dataset.position = position;
    card.dataset.article = article.id;
    card.inert = position !== 'center';
  });
}

function stepFeature(direction) {
  featureIndex += direction;
  renderFeatureCarousel();
}

const featureStage = document.querySelector('#featureStage');
const featureControls = document.querySelector('.feature-float-controls');
featureControls.style.setProperty('--control-left', `${32 + Math.floor(Math.random() * 20)}%`);
featureControls.style.setProperty('--control-right', `${32 + Math.floor(Math.random() * 20)}%`);
const featurePause = featureControls.querySelector('[data-feature-pause]');
bindAutomaticAdvance(featureStage, stepFeature, () => featureStage.children.length > 1 && featurePause.getAttribute('aria-pressed') === 'false');
featureControls.addEventListener('click', (event) => {
  const step = event.target.closest('[data-feature-step]');
  if (step) stepFeature(Number(step.dataset.featureStep));
  if (event.target === featurePause) {
    const paused = featurePause.getAttribute('aria-pressed') !== 'true';
    featurePause.setAttribute('aria-pressed', String(paused));
    featurePause.setAttribute('aria-label', paused ? 'Reanudar historias' : 'Pausar historias');
    featurePause.textContent = paused ? '▶' : 'Ⅱ';
  }
});
bindHorizontalSwipe(featureStage, stepFeature);
bindHorizontalSwipe(document.querySelector('#photoDetail'), (direction) => showGalleryPhoto(activePhoto + direction),
  (target) => target.matches('img'));
featureStage.addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  featureStage.focus({ preventScroll: true });
  stepFeature(event.key === 'ArrowRight' ? 1 : -1);
});

let releaseArticleDepth;
function openArticle(id, trigger) {
  const article = articles.find((item) => String(item.id) === String(id));
  if (!article) return;
  const source = trigger?.closest('.news-card, .feature-card')?.querySelector('img')?.getBoundingClientRect();
  const credit = launchCredits[article.id];
  const articleUrl = new URL(window.location.pathname, window.location.origin);
  articleUrl.searchParams.set('noticia', article.id);
  document.querySelector('#articleDetail').innerHTML = `
    ${article.image_url ? `<figure class="article-visual"><div class="article-depth"><div class="article-lens"><img class="article-cover" src="${escapeHtml(article.image_url)}" alt="" /></div></div>${credit?.image && !article.image_path ? `<figcaption class="article-image-credit">${escapeHtml(credit.image)}</figcaption>` : ''}</figure>` : ''}
    <div class="article-content" tabindex="0"><span class="article-category">${escapeHtml(categoryLabel(article.category))}</span><h2 id="articleTitle">${escapeHtml(article.title)}</h2><div class="article-meta">${formatDate(article.published_at)} · ${escapeHtml(article.author_name)}</div><p class="article-lead">${escapeHtml(article.excerpt)}</p><div class="article-text">${escapeHtml(article.content).replace(/\n/g, '<br />')}</div><button type="button" class="button button-small button-outline article-share" data-copy-link="${escapeHtml(articleUrl.href)}">Copiar enlace de la noticia</button></div>`;
  if (credit?.url) {
    const source = document.createElement('a');
    source.className = 'article-source';
    source.href = credit.url;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    source.textContent = `Consultar fuente · ${credit.source}`;
    document.querySelector('#articleDetail .article-share').before(source);
  }
  const dialog = document.querySelector('#articleModal');
  dialog.scrollTop = 0;
  openDialog(dialog);
  const depth = dialog.querySelector('.article-depth');
  releaseArticleDepth?.();
  if (depth) releaseArticleDepth = bindHeroDepth(depth, 3.4);
  animateArticleCover(source, dialog.querySelector('.article-lens'));
}

function renderSchoolTopic(index) {
  const [, , title, description, destination, action] = schoolTopics[index];
  document.querySelector('#schoolTopic').innerHTML = `
    <h3 data-topic-field="topic.${index}.title">${title}</h3><p data-topic-field="topic.${index}.description">${description}</p><a href="${destination}" data-topic-field="topic.${index}.action">${action} →</a>`;
  applyTopicContent();
}

function renderArticleForm(article = null) {
  const title = article ? 'Editar propuesta' : 'Proponer noticia';
  return `<div class="editor-head"><div><p class="eyebrow">Panel editorial</p><h2>${title}</h2><p>Sesión de ${escapeHtml(currentEditor.profile.display_name)}</p></div>${article ? `<button class="button button-small button-outline" type="button" id="backToArticles">${icon('arrow-right', 17)} Volver al listado</button>` : ''}</div>
    <form id="articleForm" class="form">
      <div class="form-row"><label>Título<input name="title" maxlength="120" minlength="8" value="${escapeHtml(article?.title || '')}" required /></label><label>Categoría<select name="category" required>${categories.map((category) => `<option value="${category.value}" ${article?.category === category.value ? 'selected' : ''}>${category.label}</option>`).join('')}</select></label></div>
      <label>Resumen<textarea name="excerpt" rows="2" minlength="20" maxlength="240" required>${escapeHtml(article?.excerpt || '')}</textarea></label>
      <label>Contenido<textarea name="content" rows="8" minlength="30" maxlength="30000" required>${escapeHtml(article?.content || '')}</textarea></label>
      ${article?.image_url ? `<div class="current-image"><img src="${escapeHtml(article.image_url)}" alt="Portada actual" /><span>Portada actual · elige otra imagen solo si deseas reemplazarla.</span></div>` : ''}
      <label class="upload-field">${icon('upload')}<span><strong>${article ? 'Reemplazar portada (opcional)' : 'Imagen de portada'}</strong><small>JPG, PNG o WebP · máximo 8 MB</small></span><input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></label>
      <div class="form-actions"><button class="button button-outline" type="submit" value="draft">Guardar borrador</button><button class="button button-primary" type="submit" value="pending">${icon('send', 18)} Enviar a revisión</button></div>
      <p class="form-error" id="articleError"></p>
    </form>`;
}

function renderArticleManager() {
  const entries = manageLoading ? '<div class="editor-empty">Cargando tus noticias…</div>'
    : manageError ? '<div class="editor-empty">No fue posible cargar tus noticias. Intenta nuevamente.</div>'
      : ownedArticles.length ? ownedArticles.map((article) => {
        const isScheduled = scheduled(article);
        const status = isScheduled ? 'Programada' : ({ draft: 'Borrador', pending: 'En revisión', rejected: 'Rechazada', published: 'Publicada' })[article.status];
        const when = isScheduled
          ? `Publicación: ${formatDate(article.published_at)}, ${colombianDateTime(article.published_at).slice(-5)} (Colombia)`
          : `Actualizada: ${formatDate(article.updated_at)}`;
        return `<article class="managed-article"><div><span class="article-status ${isScheduled ? 'scheduled' : article.status}">${status}</span><h3>${escapeHtml(article.title)}</h3><p>${when}</p>${article.review_note ? `<p>Motivo: ${escapeHtml(article.review_note)}</p>` : ''}</div>${['draft', 'rejected'].includes(article.status) ? `<button class="button button-small button-outline" type="button" data-edit-article="${escapeHtml(article.id)}">Editar ${icon('arrow-right', 16)}</button>` : ''}</article>`;
      }).join('')
        : '<div class="editor-empty">Aún no tienes noticias ni borradores guardados.</div>';
  return `<div class="editor-head"><div><p class="eyebrow">Panel editorial</p><h2>Mis propuestas</h2><p>Consulta qué enviaste y el estado de cada noticia.</p></div><button class="button button-small button-outline" type="button" id="newArticleFromManager">${icon('newspaper', 17)} Proponer noticia</button></div><div class="managed-list">${entries}</div>`;
}

function renderReviews() {
  const article = reviewQueue.find((item) => item.id === editingArticleId);
  if (article) return `<div class="editor-head"><div><h2>${escapeHtml(article.title)}</h2><p>Enviada por ${escapeHtml(article.author_name)}</p></div><button type="button" class="button button-outline" data-editor-view="review">Volver a revisión</button></div>
    <form id="reviewForm" class="form">
      ${article.image_url ? `<img class="article-cover" src="${escapeHtml(article.image_url)}" alt="" />` : ''}
      <p><strong>${escapeHtml(categoryLabel(article.category))}</strong> · ${escapeHtml(article.excerpt)}</p><div class="article-text">${escapeHtml(article.content).replace(/\n/g, '<br />')}</div>
      <label>Programar la publicación (opcional, hora de Colombia)<input type="datetime-local" name="publishAt" /></label>
      <label>Motivo del rechazo (obligatorio al rechazar)<textarea name="note" maxlength="500" rows="3"></textarea></label>
      <p class="form-error" id="reviewError" role="alert"></p>
      <div class="form-actions"><button type="submit" value="reject" class="button button-outline">Rechazar</button><button type="submit" value="approve" class="button button-primary">Aprobar noticia</button></div>
    </form>`;
  const entries = reviewQueue.map((item) => `<article class="managed-article"><div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.author_name)}</p></div><button type="button" class="button button-outline" data-review-id="${escapeHtml(item.id)}">Leer propuesta</button></article>`).join('');
  return `<div class="editor-head"><div><h2>Revisar propuestas</h2><p>Las propuestas aparecen en la web después de aprobarlas.</p></div></div><div class="managed-list">${manageLoading ? 'Cargando propuestas…' : manageError ? 'No se pudieron cargar las propuestas.' : entries || 'No hay propuestas pendientes.'}</div>`;
}

function renderEditor() {
  const container = document.querySelector('#editorContent');
  if (!isSupabaseConfigured) {
    container.innerHTML = `<div class="modal-header"><span class="modal-icon">${icon('shield-check')}</span><p class="eyebrow">Configuración pendiente</p><h2>Activa el módulo editorial</h2><p>El portal está listo. Configura las variables públicas de Supabase y ejecuta la migración incluida para habilitar el acceso seguro.</p></div><div class="setup-note"><code>VITE_SUPABASE_URL</code><code>VITE_SUPABASE_PUBLISHABLE_KEY</code></div>`;
  } else if (passwordSetupRequired && currentEditor) {
    container.innerHTML = `<div class="modal-header"><span class="modal-icon">${icon('shield-check')}</span><p class="eyebrow">Activación segura</p><h2>Define tu contraseña</h2><p>Crea la contraseña que usarás para ingresar al panel editorial.</p></div><form id="passwordForm" class="form"><label>Nueva contraseña<input name="password" type="password" autocomplete="new-password" minlength="10" required /></label><label>Confirmar contraseña<input name="confirmation" type="password" autocomplete="new-password" minlength="10" required /></label><p class="form-help">Usa al menos 10 caracteres y evita contraseñas reutilizadas.</p><p class="form-error" id="passwordError"></p><button class="button button-primary" type="submit">Guardar contraseña ${icon('arrow-right', 18)}</button></form>`;
  } else if (!currentEditor) {
    container.innerHTML = `<div class="modal-header"><span class="modal-icon">${icon('log-in')}</span><p class="eyebrow">Área restringida</p><h2>Acceso editorial</h2><p>Ingresa con una cuenta autorizada por la institución.</p></div><form id="loginForm" class="form"><label>Correo institucional<input name="email" type="email" autocomplete="username" required /></label><label>Contraseña<input name="password" type="password" autocomplete="current-password" minlength="8" required /></label><p class="form-error" id="loginError"></p><button class="button button-primary" type="submit">Ingresar ${icon('arrow-right', 18)}</button><button class="text-button" id="resetPasswordButton" type="button">¿Olvidaste tu contraseña?</button></form>`;
  } else if (editorView === 'gallery') {
    container.innerHTML = `<div class="modal-header"><h2>Subir fotos a la galería</h2><p>Las fotos serán públicas y aparecerán con el nombre y la fecha del evento.</p></div>
      <form class="form" id="galleryForm">
        <div class="form-row"><label>Nombre del evento<input name="eventName" required minlength="2" maxlength="90" /></label><label>Fecha del evento<input name="eventDate" type="date" required /></label></div>
        <label>Descripción del lote (opcional)<input name="caption" maxlength="180" /></label>
        <label>Fotos (hasta 6, máximo 8 MB por foto)<input name="photos" type="file" multiple required accept="image/jpeg,image/png,image/webp" /></label>
        <label class="gallery-consent"><input type="checkbox" required /> Confirmo que el colegio tiene autorización para publicar estas imágenes.</label>
        <p id="galleryError" class="form-error" role="alert"></p>
        <button class="button button-primary" type="submit">${icon('upload', 18)} Publicar fotos</button>
      </form>`;
  } else {
    container.innerHTML = editorView === 'review' ? renderReviews() : editorView === 'manage' ? renderArticleManager()
      : renderArticleForm(editingArticleId ? ownedArticles.find((article) => article.id === editingArticleId) : null);
  }
  createIcons({ icons });
}

const galleryDate = (date) => formatDate(`${date}T12:00:00-05:00`);
const photoLabel = (photo) => photo.label || (photo.event_date ? galleryDate(photo.event_date) : 'Sin fecha registrada');
const highlight = document.querySelector('.gallery-highlight');
bindAutomaticAdvance(document.querySelector('.gallery-mosaic'), stepGalleryHighlight, () => galleryPhotos.length > 1);

function stepGalleryHighlight(direction) {
  if (!galleryPhotos.length) return;
  galleryHighlight = (galleryHighlight + direction + galleryPhotos.length) % galleryPhotos.length;
  for (const [index, tile] of [...highlight.children].entries()) {
    tile.classList.toggle('is-current', index === galleryHighlight);
  }
  highlight.dataset.photo = galleryHighlight;
  highlight.setAttribute('aria-label', `Ampliar foto: ${galleryPhotos[galleryHighlight].caption || galleryPhotos[galleryHighlight].event_name}`);
}

bindHorizontalSwipe(highlight, stepGalleryHighlight);

async function refreshGallery(append = false) {
  if (galleryBusy) return;
  const grid = document.querySelector('#galleryGrid');
  const status = document.querySelector('#galleryStatus');
  const more = document.querySelector('#galleryMore');
  galleryBusy = true;
  grid.setAttribute('aria-busy', 'true');
  more.disabled = true;
  try {
    const result = await listEventPhotos(append ? galleryOffset : 0);
    galleryOffset = (append ? galleryOffset : 0) + result.photos.length;
    galleryPhotos = append
      ? [...galleryPhotos, ...result.photos]
      : result.photos;
    highlight.innerHTML = galleryPhotos.map((photo) => `<img src="${escapeHtml(photo.url)}" alt="" loading="lazy" />`).join('');
    highlight.hidden = !galleryPhotos.length;
    galleryHighlight = append ? galleryHighlight : 0;
    stepGalleryHighlight(0);
    grid.innerHTML = galleryPhotos.map((photo, index) => `<button type="button" class="gallery-tile" data-photo="${index}" aria-label="Ampliar foto: ${escapeHtml(photo.caption || photo.event_name)}"><img src="${escapeHtml(photo.url)}" alt="" loading="lazy" /></button>`).join('');
    grid.hidden = galleryPhotos.length < 2;
    status.textContent = galleryPhotos.length ? '' : 'Todavía no hay fotos publicadas.';
    more.hidden = !result.more;
  } catch {
    status.textContent = 'No se pudieron cargar las fotos. Intenta más tarde.';
  } finally {
    galleryBusy = false;
    grid.setAttribute('aria-busy', 'false');
    more.disabled = false;
  }
}

function showGalleryPhoto(index) {
  const photo = activeAlbum[index];
  if (!photo) return;
  activePhoto = index;
  document.querySelector('#photoDetail').innerHTML = `<img src="${escapeHtml(photo.url)}" alt="${escapeHtml(photo.caption || photo.event_name)}" />
    <div><h2 id="photoTitle">${escapeHtml(photo.event_name)}</h2><p>${escapeHtml(photoLabel(photo))}${photo.caption ? ` · ${escapeHtml(photo.caption)}` : ''}</p></div>`;
  if (photo.creditUrl) {
    const credit = document.createElement('a');
    credit.href = photo.creditUrl;
    credit.target = '_blank';
    credit.rel = 'noopener noreferrer';
    credit.textContent = 'Ver fotografía y licencia';
    document.querySelector('#photoDetail div').append(credit);
  }
  if (photo.updated_at && currentEditor?.profile.role === 'admin' && !passwordSetupRequired) {
    document.querySelector('#photoDetail').insertAdjacentHTML('beforeend', `
      <details class="photo-admin">
        <summary>Editar foto</summary>
        <form id="photoEditForm" class="form">
          <label>Título o nombre del evento<input name="eventName" required minlength="2" maxlength="90" value="${escapeHtml(photo.event_name)}" /></label>
          <label>Fecha del evento<input type="date" name="eventDate" value="${escapeHtml(photo.event_date ?? '')}" /></label>
          <label>Descripción<textarea name="caption" maxlength="180">${escapeHtml(photo.caption)}</textarea></label>
          <label>Reemplazar imagen (opcional)<input type="file" name="replacement" accept="image/jpeg,image/png,image/webp" /></label>
          <label class="gallery-consent"><input name="consent" type="checkbox" /> El colegio tiene autorización para publicar la imagen nueva.</label>
          <p class="form-error" role="alert"></p>
          <button class="button button-primary" type="submit">Guardar cambios</button>
        </form>
      </details>`);
  }
  document.querySelector('#photoPosition').textContent = `${index + 1} / ${activeAlbum.length}`;
  document.querySelector('#photoPosition').hidden = activeAlbum.length < 2;
  [...filmstrip.children].forEach((button, position) => {
    button.setAttribute('aria-pressed', String(position === index));
  });
  openDialog(document.querySelector('#photoModal'));
}

document.addEventListener('click', async (event) => {
  const target = event.target;
  if (target.closest('#siteEditButton') && !previewMode && !passwordSetupRequired) {
    openSiteEditor(currentEditor, siteDefaults, {
      onGallerySaved: () => void refreshGallery(),
      onEditorial: (view) => void openEditor(view),
      onContentSaved: setSiteContent,
      onNewsSaved: () => void refreshPublishedFeed(),
    });
  }
  const topic = target.closest('[data-topic]');
  if (topic) {
    document.querySelectorAll('[data-topic]').forEach((button) => button.setAttribute('aria-pressed', String(button === topic)));
    renderSchoolTopic(Number(topic.dataset.topic));
  }
  const photo = target.closest('[data-photo]');
  if (photo) {
    const cover = galleryPhotos[Number(photo.dataset.photo)];
    if (!cover) return;
    activeAlbum = cover.event_date
      ? galleryPhotos.filter((item) => item.event_name === cover.event_name && item.event_date === cover.event_date)
      : [cover];
    filmstrip.hidden = activeAlbum.length < 2;
    filmstrip.innerHTML = filmstrip.hidden ? '' : activeAlbum.map((item, index) => `<button type="button" data-photo-index="${index}" aria-label="Ver foto ${index + 1}"><img src="${escapeHtml(item.url)}" alt="" loading="lazy" /></button>`).join('');
    filmstrip.scrollLeft = 0;
    showGalleryPhoto(activeAlbum.indexOf(cover));
  }
  const thumbnail = target.closest('[data-photo-index]');
  if (thumbnail) showGalleryPhoto(Number(thumbnail.dataset.photoIndex));
  if (target.closest('#galleryMore')) await refreshGallery(true);
  const articleButton = target.closest('[data-article]');
  if (articleButton) openArticle(articleButton.dataset.article, articleButton);

  const copyLink = target.closest('[data-copy-link]');
  if (copyLink) {
    try {
      await navigator.clipboard.writeText(copyLink.dataset.copyLink);
      copyLink.textContent = 'Enlace copiado';
    } catch {
      window.prompt('Copia el enlace de la noticia', copyLink.dataset.copyLink);
    }
  }

  const filter = target.closest('[data-category]');
  if (filter) {
    activeCategory = filter.dataset.category;
    document.querySelectorAll('.filter').forEach((item) => {
      item.classList.toggle('active', item === filter);
      item.setAttribute('aria-pressed', String(item === filter));
    });
    renderNews();
  }

  const closeButton = target.closest('[data-close]');
  if (closeButton) document.querySelector(`#${closeButton.dataset.close}`).close();

  if (target.closest('#editorButton') || target.closest('#createNewsButton')) {
    await openEditor('home');
  }

  if (target.closest('#profileButton')) {
    const profileMenu = document.querySelector('#profileMenu');
    profileMenu.hidden = !profileMenu.hidden;
    document.querySelector('#profileButton').setAttribute('aria-expanded', String(!profileMenu.hidden));
  } else if (!target.closest('#profileMenu')) {
    closeProfileMenu();
  }

  const viewButton = target.closest('[data-editor-view]');
  if (viewButton) await openEditor(viewButton.dataset.editorView);

  const reviewButton = target.closest('[data-review-id]');
  if (reviewButton && currentEditor?.profile.role === 'admin') {
    editingArticleId = reviewButton.dataset.reviewId;
    renderEditor();
    document.querySelector('#editorModal').scrollTop = 0;
  }

  const editButton = target.closest('[data-edit-article]');
  if (editButton) {
    const article = ownedArticles.find((item) => item.id === editButton.dataset.editArticle);
    if (!article) return;
    editingArticleId = article.id;
    editorView = 'edit';
    renderEditor();
    document.querySelector('#editorModal').scrollTop = 0;
  }

  if (target.closest('#backToArticles')) {
    editingArticleId = null;
    editorView = 'manage';
    renderEditor();
  }

  if (target.closest('#newArticleFromManager')) {
    editingArticleId = null;
    editorView = 'create';
    renderEditor();
  }

  if (target.closest('#logoutButton')) {
    closeProfileMenu();
    await signOut(); currentEditor = null; ownedArticles = []; editingArticleId = null;
    renderAuthNavigation();
    if (document.querySelector('#editorModal').open) renderEditor();
    toast('Sesión cerrada correctamente.');
  }

  if (target.closest('#resetPasswordButton')) {
    const form = document.querySelector('#loginForm');
    const email = form?.elements.email.value.trim();
    const error = form?.querySelector('#loginError');
    if (!email) {
      error.textContent = 'Escribe primero el correo de tu cuenta.';
      form?.elements.email.focus();
      return;
    }
    const button = target.closest('#resetPasswordButton');
    button.disabled = true;
    error.textContent = '';
    try {
      await requestPasswordReset(email);
      toast('Revisa tu correo para restablecer la contraseña.', 'success');
    } catch {
      error.textContent = 'No se pudo enviar el enlace. Verifica el correo e intenta nuevamente.';
    } finally {
      button.disabled = false;
    }
  }
});

document.addEventListener('submit', async (event) => {
  if (event.target.id === 'photoEditForm') {
    event.preventDefault();
    const form = event.target;
    const photo = activeAlbum[activePhoto];
    const values = new FormData(form);
    const button = event.submitter;
    const message = form.querySelector('[role="alert"]');
    const upload = values.get('replacement');
    const file = upload?.size ? upload : null;
    if (file && !values.get('consent')) {
      message.textContent = 'Confirma la autorización para publicar la imagen nueva.';
      return;
    }
    if (file && photo.creditUrl && values.get('caption').trim() === photo.caption) {
      message.textContent = 'Actualiza o borra el crédito de la foto anterior antes de reemplazarla.';
      return;
    }
    message.textContent = '';
    button.disabled = true;
    try {
      await editGalleryPhoto(photo, { eventName: values.get('eventName').trim(), eventDate: values.get('eventDate'), caption: values.get('caption').trim(), file }, currentEditor);
      document.querySelector('#photoModal').close();
      await refreshGallery();
      toast('Foto actualizada.', 'success');
    } catch {
      message.textContent = 'No se guardó el cambio. Comprueba los datos o vuelve a abrir la foto si alguien la editó.';
    } finally {
      button.disabled = false;
    }
    return;
  }
  if (event.target.id === 'reviewForm') {
    event.preventDefault();
    const form = event.target;
    const error = form.querySelector('#reviewError');
    const approved = event.submitter?.value === 'approve';
    const values = new FormData(form);
    const note = String(values.get('note')).trim();
    const date = values.get('publishAt');
    const instant = approved && date ? Date.parse(`${date}:00-05:00`) : null;
    error.textContent = '';
    if (!approved && !note) { error.textContent = 'Indica el motivo del rechazo.'; return; }
    if (instant !== null && (!Number.isFinite(instant) || instant <= Date.now())) {
      error.textContent = 'Selecciona una fecha futura en el horario de Colombia.';
      return;
    }
    const buttons = [...form.querySelectorAll('button[type="submit"]')];
    buttons.forEach((button) => { button.disabled = true; });
    try {
      await decideArticle(editingArticleId, approved, note || null, instant === null ? null : new Date(instant).toISOString());
    } catch {
      error.textContent = 'No se pudo registrar la decisión. Es posible que otra persona ya haya revisado la propuesta.';
      buttons.forEach((button) => { button.disabled = false; });
      return;
    }
    await openEditor('review');
    try { articles = await listPublishedNews(); newsUnavailable = false; renderNews(); } catch { /* El siguiente acceso recarga el listado. */ }
    toast(approved ? 'Noticia aprobada.' : 'Propuesta rechazada.', 'success');
    return;
  }
  if (event.target.id === 'galleryForm') {
    event.preventDefault();
    const form = event.target;
    const submit = form.querySelector('button[type="submit"]');
    const error = form.querySelector('#galleryError');
    const { eventName, eventDate, caption, photos } = form.elements;
    submit.disabled = true;
    submit.textContent = 'Publicando…';
    error.textContent = '';
    try {
      await uploadEventPhotos({ files: [...photos.files], eventName: eventName.value.trim(), eventDate: eventDate.value, caption: caption.value.trim() }, currentEditor);
      form.reset();
      document.querySelector('#editorModal').close();
      await refreshGallery();
      toast('Fotos publicadas en la galería.', 'success');
    } catch {
      error.textContent = 'No se completó la carga. Revisa el formato, el tamaño y el límite de 6 fotos.';
    } finally {
      submit.disabled = false;
      submit.textContent = 'Publicar fotos';
    }
  }
  if (event.target.id === 'loginForm') {
    event.preventDefault();
    const form = event.target; const button = form.querySelector('button'); const error = form.querySelector('#loginError');
    button.disabled = true; button.textContent = 'Verificando…'; error.textContent = '';
    try { const values = new FormData(form); currentEditor = await signIn(values.get('email'), values.get('password')); await openEditor(editorView === 'gallery' ? 'gallery' : 'home'); toast('Acceso concedido.', 'success'); }
    catch { error.textContent = 'No fue posible iniciar sesión. Verifica tus datos y permisos.'; button.disabled = false; button.innerHTML = `Ingresar ${icon('arrow-right', 18)}`; createIcons({ icons }); }
  }

  if (event.target.id === 'passwordForm') {
    event.preventDefault();
    const form = event.target; const button = form.querySelector('button'); const error = form.querySelector('#passwordError'); const values = new FormData(form);
    const password = values.get('password');
    error.textContent = '';
    if (password !== values.get('confirmation')) {
      error.textContent = 'Las contraseñas no coinciden.';
      return;
    }
    button.disabled = true; button.textContent = 'Guardando…';
    try {
      await updatePassword(password);
      passwordSetupRequired = false;
      window.history.replaceState({}, document.title, window.location.pathname);
      renderAuthNavigation();
      renderEditor();
      toast('Contraseña guardada. Tu cuenta está activa.', 'success');
    } catch {
      error.textContent = 'No se pudo guardar la contraseña. Solicita un enlace nuevo e intenta otra vez.';
      button.disabled = false; button.innerHTML = `Guardar contraseña ${icon('arrow-right', 18)}`; createIcons({ icons });
    }
  }

  if (event.target.id === 'articleForm') {
    event.preventDefault();
    const form = event.target; const error = form.querySelector('#articleError'); const values = new FormData(form);
    const buttons = [...form.querySelectorAll('button[type="submit"]')];
    buttons.forEach((button) => { button.disabled = true; });
    error.textContent = '';
    try {
      const status = event.submitter?.value === 'pending' ? 'pending' : 'draft';
      const changes = { title: values.get('title').trim(), excerpt: values.get('excerpt').trim(), content: values.get('content').trim(), category: values.get('category'), status };
      const image = values.get('image')?.size ? values.get('image') : null;
      if (editingArticleId) {
        const previousArticle = ownedArticles.find((article) => article.id === editingArticleId);
        if (!previousArticle) throw new Error('La noticia no está disponible.');
        await updateArticle(editingArticleId, changes, image, currentEditor, previousArticle);
      } else {
        await createArticleProposal(changes, image, currentEditor);
      }
      await openEditor('manage');
      toast(status === 'pending' ? 'Propuesta enviada a revisión.' : 'Borrador guardado.', 'success');
    } catch { error.textContent = 'No se pudo guardar la noticia. Revisa los datos o los permisos de la cuenta.'; }
    finally { buttons.forEach((button) => { button.disabled = false; }); }
  }
});

const menuButton = document.querySelector('#menuButton');
document.querySelector('#newsSearch').addEventListener('input', (event) => {
  newsSearch = event.target.value;
  renderNews();
});
menuButton.addEventListener('click', () => {
  const open = document.querySelector('#navLinks').classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.innerHTML = icon(open ? 'x' : 'menu'); createIcons({ icons });
});
document.querySelectorAll('#navLinks a').forEach((link) => link.addEventListener('click', closeMobileMenu));
document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', unlockPage);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeProfileMenu();
  if (!document.querySelector('#photoModal').open) return;
  if (event.target.closest('#photoEditForm')) return;
  if (event.key === 'ArrowLeft') showGalleryPhoto(activePhoto - 1);
  if (event.key === 'ArrowRight') showGalleryPhoto(activePhoto + 1);
});

if (supabase && !previewMode) {
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') passwordSetupRequired = true;
    if (!['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT', 'PASSWORD_RECOVERY'].includes(event)) return;
    window.setTimeout(async () => {
      currentEditor = await getCurrentEditor();
      renderAuthNavigation();
      if (passwordSetupRequired || document.querySelector('#editorModal').open) renderEditor();
      const modal = document.querySelector('#editorModal');
      if (passwordSetupRequired && currentEditor && !modal.open) openDialog(modal);
    }, 0);
  });
}

void refreshGallery();
try { articles = await listPublishedNews(); }
catch { newsUnavailable = true; }
newsLoading = false;
renderNews();

const requestedArticle = new URLSearchParams(window.location.search).get('noticia');
if (requestedArticle && !passwordSetupRequired) {
  if (articles.some((article) => article.id === requestedArticle)) openArticle(requestedArticle);
  else toast(newsUnavailable ? 'El listado de noticias no está disponible.' : 'Esta noticia ya no está disponible.');
}
