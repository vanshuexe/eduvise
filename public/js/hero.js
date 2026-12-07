'use strict';

(() => {
  const frame = document.querySelector('#home .hero-media');
  if (!frame) return;
  const photos = [...frame.querySelectorAll('.hero-photos img')];
  const labels = ['01 / 02 · Jorhat', '02 / 02 · Guidance desk'];
  const captions = ['Hungary Scholarship Seminar', 'Student counselling session'];
  const play = frame.querySelector('[data-hero-play]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !motion.matches;
  let index = 0;
  let timer;

  function next() {
    index = (index + 1) % photos.length;
    photos.forEach((photo, n) => {
      photo.classList.toggle('is-current', n === index);
      photo.setAttribute('aria-hidden', String(n !== index));
    });
    frame.querySelector('[data-hero-label]').textContent = labels[index];
    frame.querySelector('[data-hero-caption]').textContent = captions[index];
  }
  function schedule() {
    clearInterval(timer);
    if (playing && !document.hidden) timer = setInterval(next, 4500);
    play.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
    play.classList.toggle('is-paused', !playing);
  }
  play.addEventListener('click', () => { playing = !playing; schedule(); });
  frame.querySelector('[data-hero-next]').addEventListener('click', () => { next(); schedule(); });
  motion.addEventListener('change', () => { playing = !motion.matches; schedule(); });
  document.addEventListener('visibilitychange', schedule);
  frame.querySelector('.hero-photo-controls').hidden = false;
  schedule();
})();
