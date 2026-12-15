import { colorAreas, colorKey, currentEvent, eventImageKey, eventThemes, isHexColor, stockEventImage } from './site-appearance.js';
import { bannerDefaults, bannerKey } from './christmas.js';

export function bindAppearanceEditor(panel, getDraft, getPreviewUrl, change, changeImage, previewSection) {
  const areas = panel.querySelector('[data-color-area]');
  const fields = panel.querySelector('.site-color-fields');
  const events = panel.querySelector('[data-event-theme]');
  const decorations = panel.querySelector('.site-event-images');
  const usePalette = panel.querySelector('[data-use-event-palette]');
  const christmas = panel.querySelector('.site-christmas-settings');
  const christmasInputs = Object.fromEntries(['title', 'message'].map((name) => [name, christmas.querySelector(`[data-christmas-${name}]`)]));
  const christmasBanner = christmas.querySelector('[data-christmas-banner]');
  const sound = panel.querySelector('[data-event-sound]');
  christmasBanner.addEventListener('change', () => changeImage(bannerKey(events.value, 'banner'), christmasBanner));
  christmas.querySelector('[data-reset-christmas-banner]').addEventListener('click', () => {
    christmasBanner.value = '';
    changeImage(bannerKey(events.value, 'banner'));
  });
  sound.addEventListener('input', () => change({ 'appearance.event.sound': sound.checked }));
  areas.replaceChildren(...Object.entries(colorAreas).map(([key, { label }]) => new Option(label, key)));
  events.replaceChildren(...Object.entries(eventThemes).map(([key, { label }]) => new Option(label, key)));
  for (const [name, input] of Object.entries(christmasInputs)) {
    input.addEventListener('input', () => {
      change({ [bannerKey(events.value, name)]: input.value });
    });
  }

  function renderColors() {
    const { colors } = colorAreas[areas.value];
    const general = colorAreas.general.colors;
    const draft = getDraft();
    fields.replaceChildren(...Object.entries(colors).map(([property, [name, fallback]]) => {
      const key = colorKey(areas.value, property);
      const base = draft[colorKey('general', property)];
      const inherited = areas.value !== 'general' && Object.hasOwn(general, property) && isHexColor(base) ? base : fallback;
      const input = document.createElement('input');
      input.type = 'color';
      input.value = isHexColor(draft[key]) ? draft[key] : inherited;
      const code = document.createElement('output');
      code.textContent = input.value;
      input.addEventListener('input', () => {
        code.textContent = input.value;
        change({ [key]: input.value });
      });
      const label = document.createElement('label');
      label.append(name, input);
      const row = document.createElement('div');
      row.append(label, code);
      return row;
    }));
  }

  function renderEvent() {
    const event = events.value;
    const { images = [], palette } = eventThemes[event];
    usePalette.hidden = !palette;
    sound.closest('label').hidden = event === 'none';
    sound.checked = getDraft()['appearance.event.sound'] !== false;
    christmas.hidden = !Object.hasOwn(bannerDefaults, event);
    if (!christmas.hidden) {
      for (const [name, input] of Object.entries(christmasInputs)) {
        const value = getDraft()[bannerKey(event, name)];
        input.value = value ?? bannerDefaults[event][name];
      }
    }
    decorations.replaceChildren(...images.map((name, index) => {
      const key = eventImageKey(event, index);
      const card = document.createElement('div');
      const image = document.createElement('img');
      image.src = getPreviewUrl(key) || getDraft()[key] || stockEventImage(name);
      image.alt = '';
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/png,image/webp';
      input.addEventListener('change', () => {
        if (changeImage(key, input, ['image/png', 'image/webp'])) image.src = getPreviewUrl(key);
      });
      const label = document.createElement('label');
      label.append(`Figura ${index + 1}`, input);
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'site-color-link';
      reset.textContent = 'Usar figura original';
      reset.addEventListener('click', () => {
        changeImage(key);
        renderEvent();
      });
      card.append(image, label, reset);
      return card;
    }));
  }

  areas.addEventListener('change', () => {
    renderColors();
    previewSection(colorAreas[areas.value].target);
  });
  events.addEventListener('change', () => {
    christmasBanner.value = '';
    change({ 'appearance.event': events.value });
    renderEvent();
  });
  panel.querySelector('[data-reset-colors]').addEventListener('click', () => {
    change(Object.fromEntries(Object.keys(colorAreas[areas.value].colors).map((property) => [colorKey(areas.value, property), undefined])));
    renderColors();
  });
  usePalette.addEventListener('click', () => {
    const { palette } = eventThemes[events.value];
    if (!palette) return;
    const properties = Object.keys(colorAreas.general.colors);
    change(Object.fromEntries(properties.map((property, i) => [colorKey('general', property), palette[i]])));
    areas.value = 'general';
    renderColors();
  });

  return () => {
    events.value = currentEvent(getDraft()['appearance.event']);
    renderColors();
    renderEvent();
  };
}
