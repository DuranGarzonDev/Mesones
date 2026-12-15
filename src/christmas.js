import './christmas.css';

export const christmasDefaults = {
  title: 'Felices fiestas, Los Mesones',
  message: 'Que esta Navidad nos encuentre compartiendo con quienes más queremos.',
};

let banner;
let audio;
let soundButton;
let enabled = false;
let preferred;
try { preferred = sessionStorage.getItem('mesones:christmas-audio'); } catch { /* Storage can be disabled. */ }

function syncButton() {
  const playing = !audio.paused;
  soundButton.setAttribute('aria-pressed', String(playing));
  soundButton.textContent = playing ? 'Pausar música' : 'Escuchar música';
}

function playMusic() {
  audio.play().catch(syncButton);
}

function buildBanner() {
  banner = document.createElement('section');
  banner.className = 'christmas-banner';
  banner.setAttribute('aria-label', 'Saludo navideño');
  banner.innerHTML = `
    <div class="christmas-garland" aria-hidden="true">${'<span></span>'.repeat(12)}</div>
    <div class="container christmas-inner">
      <img class="christmas-figure christmas-figure-tree" alt="">
      <div class="christmas-copy"><h2></h2><p></p></div>
      <img class="christmas-figure christmas-figure-gift" alt="">
      <button class="christmas-audio" type="button" aria-pressed="false" hidden>Escuchar música</button>
    </div>`;
  document.querySelector('.hero').before(banner);
  soundButton = banner.querySelector('.christmas-audio');
  audio = new Audio(`${import.meta.env.BASE_URL}assets/eventos/navidad.wav`);
  audio.preload = 'none';
  audio.loop = true;
  audio.addEventListener('playing', syncButton);
  audio.addEventListener('pause', syncButton);
  soundButton.addEventListener('click', () => {
    preferred = audio.paused ? 'on' : 'off';
    try { sessionStorage.setItem('mesones:christmas-audio', preferred); } catch { /* Storage can be disabled. */ }
    if (preferred === 'on') playMusic();
    else audio.pause();
  });
}

export function applyChristmas(active, values, images, preview) {
  const app = document.querySelector('#app');
  app.classList.toggle('christmas-edition', active);
  if (!active) {
    if (banner) banner.hidden = true;
    if (enabled) audio.pause();
    enabled = false;
    return;
  }
  if (!banner) buildBanner();
  banner.hidden = false;
  for (const [field, selector] of [['title', 'h2'], ['message', 'p']]) {
    const text = values[`appearance.christmas.${field}`];
    banner.querySelector(selector).textContent = typeof text === 'string' ? text.slice(0, field === 'title' ? 90 : 180) : christmasDefaults[field];
  }
  banner.querySelector('.christmas-figure-tree').src = images[0];
  banner.querySelector('.christmas-figure-gift').src = images[1];
  const wasEnabled = enabled;
  enabled = values['appearance.christmas.music'] !== false;
  soundButton.hidden = !enabled;
  if (!enabled) audio.pause();
  if (enabled && !wasEnabled && !preview && preferred !== 'off'
    && (preferred === 'on' || values['appearance.christmas.autoplay'] !== false)) playMusic();
}
