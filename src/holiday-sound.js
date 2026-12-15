let current;

export function applyHolidaySound(event, enabled, preview) {
  const active = enabled && !preview ? event : 'none';
  if (active === (current?.event ?? 'none')) return;
  current?.stop();
  current = undefined;
  if (active === 'none') return;

  const audio = new Audio(`${import.meta.env.BASE_URL}assets/eventos/entrada-${active}.wav`);
  const gestures = new AbortController();
  const options = { signal: gestures.signal };
  current = { event: active, stop: () => { gestures.abort(); audio.pause(); } };
  const play = () => {
    audio.play().then(() => gestures.abort()).catch((error) => {
      if (error.name !== 'NotAllowedError' || gestures.signal.aborted) return;
      document.addEventListener('click', play, options);
      document.addEventListener('keydown', play, options);
    });
  };
  play();
}
