import { deleteGalleryPhoto, editGalleryPhoto, listEventPhotos, uploadEventPhotos } from './services/gallery.js';

export function bindGalleryManager(panel, editor, onSaved) {
  const list = panel.querySelector('.site-photo-list');
  const more = panel.querySelector('[data-more-photos]');
  const status = panel.querySelector('.site-gallery-status');
  const form = panel.querySelector('.site-photo-form');
  const preview = form.querySelector('img');
  const consent = form.elements.consent;
  const remove = form.querySelector('[data-delete-photo]');
  let photos = [];
  let selected;
  let busy = false;
  let objectUrl;
  let pending = false;

  function releasePreview() {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = undefined;
  }

  function select(photo) {
    releasePreview();
    selected = photo;
    pending = false;
    form.reset();
    form.hidden = false;
    remove.hidden = !photo?.updated_at;
    form.querySelector('h3').textContent = photo ? 'Editar foto' : 'Subir fotos';
    form.elements.eventName.value = photo?.event_name ?? '';
    form.elements.eventDate.value = photo?.event_date ?? '';
    form.elements.eventDate.required = !photo;
    form.elements.caption.value = photo?.caption ?? '';
    form.elements.files.multiple = !photo;
    form.elements.files.required = !photo;
    consent.required = !photo;
    consent.closest('label').hidden = Boolean(photo);
    preview.hidden = !photo;
    if (photo) preview.src = photo.url;
    else preview.removeAttribute('src');
    for (const item of list.children) item.setAttribute('aria-pressed', String(item.dataset.id === photo?.id));
    form.querySelector('h3').focus();
  }

  function maySwitch() {
    return !busy && (!pending || window.confirm('¿Descartar los cambios de esta foto?'));
  }

  async function load(append = false, keepMessage = false) {
    if (busy) return;
    busy = true;
    more.disabled = true;
    if (!keepMessage) status.textContent = 'Cargando fotos…';
    try {
      const result = await listEventPhotos(append ? photos.length : 0);
      photos = append ? [...photos, ...result.photos] : result.photos;
      list.replaceChildren(...photos.map((photo) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.id = photo.id;
        button.setAttribute('aria-pressed', String(selected?.id === photo.id));
        const image = document.createElement('img');
        image.src = photo.url;
        image.alt = '';
        image.loading = 'lazy';
        const label = document.createElement('span');
        label.textContent = photo.event_name;
        button.append(image, label);
        button.addEventListener('click', () => { if (maySwitch()) select(photo); });
        return button;
      }));
      more.hidden = !result.more;
      if (!keepMessage) status.textContent = photos.length ? '' : 'Todavía no hay fotos en la galería.';
    } catch {
      status.textContent = keepMessage ? 'Cambios guardados. Recarga la lista para verlos.' : 'No se pudieron cargar las fotos.';
    } finally {
      busy = false;
      more.disabled = false;
    }
  }

  panel.querySelector('[data-new-photo]').addEventListener('click', () => { if (maySwitch()) select(null); });
  panel.querySelector('[data-reload-photos]').addEventListener('click', () => void load());
  more.addEventListener('click', () => void load(true));
  remove.addEventListener('click', async () => {
    if (busy || !selected || !window.confirm(`¿Eliminar la foto de «${selected.event_name}» de la galería?`)) return;
    busy = true;
    form.inert = true;
    try {
      const cleaned = await deleteGalleryPhoto(selected);
      status.textContent = cleaned ? 'Foto eliminada.' : 'Foto retirada de la galería. El archivo quedó en el almacenamiento.';
    } catch {
      status.textContent = 'No se pudo eliminar la foto. Recarga la lista si hubo cambios simultáneos.';
      return;
    } finally {
      busy = false;
      form.inert = false;
    }
    await refreshAfterSave();
  });
  form.addEventListener('input', () => { pending = true; });
  form.elements.files.addEventListener('change', () => {
    releasePreview();
    const file = form.elements.files.files[0];
    consent.required = Boolean(file) || !selected;
    consent.closest('label').hidden = !consent.required;
    preview.hidden = !file && !selected;
    if (file) {
      objectUrl = URL.createObjectURL(file);
      preview.src = objectUrl;
    } else if (selected) {
      preview.src = selected.url;
    }
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    const files = [...form.elements.files.files];
    const values = {
      eventName: form.elements.eventName.value.trim(),
      eventDate: form.elements.eventDate.value,
      caption: form.elements.caption.value.trim(),
    };
    if (files.length && selected?.creditUrl && values.caption === selected.caption) {
      status.textContent = 'Actualiza la descripción para retirar el crédito de la imagen anterior.';
      return;
    }
    busy = true;
    form.inert = true;
    status.textContent = 'Guardando fotos…';
    try {
      if (selected) await editGalleryPhoto(selected, { ...values, file: files[0] }, editor);
      else await uploadEventPhotos({ ...values, files }, editor);
    } catch (error) {
      status.textContent = error.message || 'No se pudo guardar. Recarga la lista si hubo cambios simultáneos.';
      return;
    } finally {
      busy = false;
      form.inert = false;
    }
    status.textContent = 'Galería actualizada.';
    await refreshAfterSave();
  });
  async function refreshAfterSave() {
    releasePreview();
    form.hidden = true;
    form.reset();
    pending = false;
    selected = undefined;
    onSaved();
    await load(false, true);
  }
  return { load, isBusy: () => busy, hasPending: () => pending, dispose: releasePreview };
}
