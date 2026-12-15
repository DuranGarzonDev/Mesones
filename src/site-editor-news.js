import { categories } from './config.js';
import { deletePublishedArticle, editPublishedArticle, listPublishedForAdmin } from './services/news.js';

export function bindPublishedManager(panel, editor, onSaved) {
  const list = panel.querySelector('.site-published-list');
  const status = panel.querySelector('.site-published-status');
  const form = panel.querySelector('.site-published-form');
  const more = panel.querySelector('[data-more-published]');
  const cover = form.querySelector('img');
  form.elements.category.replaceChildren(...categories.map(({ label, value }) => new Option(label, value)));
  let records = [];
  let active;
  let pending = false;
  let busy = false;
  let objectUrl;
  function resetCover() {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = undefined;
  }

  function select(article) {
    if (busy || (pending && !window.confirm('¿Descartar los cambios de la noticia?'))) return;
    resetCover();
    active = article;
    pending = false;
    for (const button of list.children) {
      button.setAttribute('aria-pressed', String(button.dataset.articleId === article.id));
    }
    form.reset();
    for (const name of ['title', 'excerpt', 'content', 'category']) form.elements[name].value = article[name];
    cover.hidden = !article.image_url;
    if (article.image_url) cover.src = article.image_url;
    form.hidden = false;
    form.elements.title.focus();
  }

  async function load(append = false, keepMessage = false) {
    if (busy) return;
    busy = true;
    more.disabled = true;
    if (!keepMessage) status.textContent = 'Cargando noticias…';
    try {
      const result = await listPublishedForAdmin(append ? records.length : 0);
      records = append ? [...records, ...result.articles] : result.articles;
      list.replaceChildren(...records.map((article) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.articleId = article.id;
        button.setAttribute('aria-pressed', String(active?.id === article.id));
        if (article.image_url) {
          const img = document.createElement('img');
          img.src = article.image_url;
          img.alt = '';
          img.loading = 'lazy';
          button.append(img);
        }
        const title = document.createElement('span');
        title.textContent = article.title;
        button.append(title);
        button.addEventListener('click', () => select(article));
        return button;
      }));
      more.hidden = !result.more;
      if (!keepMessage) status.textContent = records.length ? '' : 'Todavía no hay noticias publicadas.';
    } catch {
      status.textContent = keepMessage ? 'Cambios guardados. Recarga la lista para verlos.' : 'No se pudieron cargar las noticias.';
    } finally {
      busy = false;
      more.disabled = false;
    }
  }
  panel.querySelector('[data-reload-published]').addEventListener('click', () => void load());
  more.addEventListener('click', () => void load(true));
  form.querySelector('[data-delete-news]').addEventListener('click', async () => {
    if (busy || !active || !window.confirm(`¿Eliminar «${active.title}»? Su enlace dejará de mostrar la noticia.`)) return;
    busy = true;
    form.inert = true;
    try {
      await deletePublishedArticle(active, editor);
    } catch {
      status.textContent = 'No se pudo eliminar la noticia. Recarga la lista si hubo cambios simultáneos.';
      return;
    } finally {
      busy = false;
      form.inert = false;
    }
    await refreshAfterSave('Noticia eliminada.');
  });
  form.addEventListener('input', () => { pending = true; });
  form.elements.cover.addEventListener('change', () => {
    resetCover();
    const file = form.elements.cover.files[0];
    if (file) objectUrl = URL.createObjectURL(file);
    const src = objectUrl || active?.image_url;
    cover.hidden = !src;
    if (src) cover.src = src;
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !active) return;
    const file = form.elements.cover.files[0];
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !form.elements.consent.checked)) {
      status.textContent = 'Elige una imagen JPG, PNG o WebP y confirma la autorización para publicarla.';
      return;
    }
    const values = Object.fromEntries(['title','excerpt','content','category'].map((name) => [name, form.elements[name].value.trim()]));
    busy = true;
    form.inert = true;
    status.textContent = 'Guardando noticia…';
    try {
      await editPublishedArticle(active, values, file, editor);
    } catch {
      status.textContent = 'No se pudo guardar. Revisa los campos o vuelve a seleccionar la noticia si alguien la editó.';
      return;
    } finally {
      busy = false;
      form.inert = false;
    }
    await refreshAfterSave('Noticia actualizada.');
  });
  async function refreshAfterSave(message) {
    resetCover();
    active = undefined;
    pending = false;
    form.hidden = true;
    for (const button of list.children) button.setAttribute('aria-pressed', 'false');
    status.textContent = message;
    onSaved();
    await load(false, true);
  }
  return { load, isBusy: () => busy, hasPending: () => pending, dispose: resetCover };
}
