'use strict';

(() => {
  const frame = document.querySelector('#home .hero-media');
  if (!frame) return;
  const photos = [...frame.querySelectorAll('.hero-photos img')];
  if (photos.length <= 1) return;
  const play = frame.querySelector('[data-hero-play]');
  const nextBtn = frame.querySelector('[data-hero-next]');
  const labelEl = frame.querySelector('[data-hero-label]');
  const captionEl = frame.querySelector('[data-hero-caption]');
  const controls = frame.querySelector('.hero-photo-controls');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !motion.matches;
  let index = 0;
  let timer;

  function renderSlide(i) {
    photos.forEach((photo, n) => {
      photo.classList.toggle('is-current', n === i);
      photo.setAttribute('aria-hidden', String(n !== i));
    });
    const current = photos[i];
    const fallbackLabel = `${String(i + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')}`;
    if (labelEl) labelEl.textContent = current.dataset.label || fallbackLabel;
    if (captionEl) captionEl.textContent = current.dataset.caption || current.alt || '';
  }

  function next() {
    index = (index + 1) % photos.length;
    renderSlide(index);
  }
  function schedule() {
    clearInterval(timer);
    if (playing && !document.hidden) timer = setInterval(next, 4500);
    if (play) {
      play.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
      play.classList.toggle('is-paused', !playing);
    }
  }
  if (play) play.addEventListener('click', () => { playing = !playing; schedule(); });
  if (nextBtn) nextBtn.addEventListener('click', () => { next(); schedule(); });
  motion.addEventListener('change', () => { playing = !motion.matches; schedule(); });
  document.addEventListener('visibilitychange', schedule);
  if (controls) controls.hidden = false;
  schedule();
})();
