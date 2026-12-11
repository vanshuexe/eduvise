'use strict';

const partnerSection = document.getElementById('university-partners');

if (partnerSection) {
  const countryButtons = [...partnerSection.querySelectorAll('[data-partner-country]')];
  const panels = [...partnerSection.querySelectorAll('[data-partner-panel]')];
  const search = partnerSection.querySelector('#partner-search');
  const count = partnerSection.querySelector('#partner-result-count');
  const picker = partnerSection.querySelector('#partner-country-select');
  const statePicker = partnerSection.querySelector('#partner-state-select');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const shelf = partnerSection.querySelector('#network-shelf');
  let selectedCountry = countryButtons[0]?.dataset.partnerCountry || '';
  let selectedState = '';

  function render() {
    const query = search.value.trim().toLocaleLowerCase();
    countryButtons.forEach((button) => {
      const active = button.dataset.partnerCountry === selectedCountry;
      button.setAttribute('aria-pressed', String(active));
    });

    let visibleCount = 0;
    panels.forEach((panel) => {
      const active = panel.dataset.partnerPanel === selectedCountry;
      panel.hidden = !active;
      if (!active) return;
      panel.querySelectorAll('[data-partner-name]').forEach((card) => {
        const matchesState = selectedCountry !== 'India' || !selectedState || (card.dataset.partnerState || 'Other states') === selectedState;
        card.hidden = !matchesState || !card.dataset.partnerName.includes(query);
        if (!card.hidden) visibleCount += 1;
      });
      const empty = panel.querySelector('.partner-no-results');
      if (empty) empty.hidden = visibleCount !== 0;
    });
    count.textContent = `${visibleCount} ${visibleCount === 1 ? 'university' : 'universities'} in ${selectedState || selectedCountry}`;
    statePicker.parentElement.hidden = selectedCountry !== 'India' || !panels.find((panel) => panel.dataset.partnerPanel === 'India')?.querySelector('[data-partner-name]');
  }

  function selectCountry(country) {
    selectedCountry = country;
    selectedState = '';
    search.value = '';
    picker.value = country;
    statePicker.value = '';
    const button = countryButtons.find((item) => item.dataset.partnerCountry === country);
    const track = button.parentElement;
    if (track.clientWidth) track.scrollBy({
      left: button.getBoundingClientRect().left - track.getBoundingClientRect().left - (track.clientWidth - button.offsetWidth) / 2,
      behavior: reducedMotion.matches ? 'instant' : 'smooth'
    });
    render();
  }

  countryButtons.forEach((button) => button.addEventListener('click', () => selectCountry(button.dataset.partnerCountry)));
  statePicker.addEventListener('change', () => {
    selectedState = statePicker.value;
    render();
  });
  picker.addEventListener('change', () => selectCountry(picker.value));
  search.addEventListener('input', render);
  partnerSection.querySelector('#partner-prev').addEventListener('click', () => {
    const current = countryButtons.findIndex((button) => button.dataset.partnerCountry === selectedCountry);
    selectCountry(countryButtons[(current - 1 + countryButtons.length) % countryButtons.length].dataset.partnerCountry);
  });
  partnerSection.querySelector('#partner-next').addEventListener('click', () => {
    const current = countryButtons.findIndex((button) => button.dataset.partnerCountry === selectedCountry);
    selectCountry(countryButtons[(current + 1) % countryButtons.length].dataset.partnerCountry);
  });

  if (shelf) {
    const controls = partnerSection.querySelector('.network-controls');
    const [prev, next] = controls.querySelectorAll('[data-network-step]');
    const toggle = controls.querySelector('.network-autoplay');
    let playing = !reducedMotion.matches;
    let visible = false;
    let touching = false;
    let frame;
    const schedule = () => {
      cancelAnimationFrame(frame);
      toggle.textContent = playing ? 'Pause' : 'Play';
      toggle.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} featured university slideshow`);
      if (!playing || !visible || touching || document.hidden || controls.hidden || shelf.contains(document.activeElement)) return;
      let previous = performance.now();
      let fraction = 0;
      const advance = (now) => {
        fraction += Math.min(64, Math.max(0, now - previous)) * .078;
        previous = now;
        const pixels = Math.floor(fraction);
        fraction -= pixels;
        if (pixels) shelf.scrollLeft = shelf.scrollLeft >= shelf.scrollWidth - shelf.clientWidth - 1 ? 0 : shelf.scrollLeft + pixels;
        frame = requestAnimationFrame(advance);
      };
      frame = requestAnimationFrame(advance);
    };
    const syncShelf = () => {
      controls.hidden = shelf.scrollWidth <= shelf.clientWidth + 1;
      prev.disabled = shelf.scrollLeft <= 1;
      next.disabled = shelf.scrollLeft + shelf.clientWidth >= shelf.scrollWidth - 1;
    };
    for (const button of [prev, next]) button.addEventListener('click', () => {
      shelf.scrollBy({ left: Number(button.dataset.networkStep) * shelf.clientWidth, behavior: 'instant' });
    });
    syncShelf();
    shelf.addEventListener('scroll', syncShelf, { passive: true });
    window.addEventListener('resize', () => { syncShelf(); schedule(); });
    toggle.addEventListener('click', () => { playing = !playing; schedule(); });
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(shelf);
    shelf.addEventListener('touchstart', () => { touching = true; schedule(); }, { passive: true });
    const endTouch = () => { touching = false; schedule(); };
    shelf.addEventListener('touchend', endTouch);
    shelf.addEventListener('touchcancel', endTouch);
    shelf.addEventListener('focusin', schedule);
    shelf.addEventListener('focusout', () => queueMicrotask(schedule));
    controls.addEventListener('click', schedule);
    document.addEventListener('visibilitychange', schedule);
    reducedMotion.addEventListener('change', () => { playing = !reducedMotion.matches; schedule(); });
    schedule();

    partnerSection.querySelectorAll('[data-featured-country]').forEach((card) => card.addEventListener('click', (event) => {
      event.preventDefault();
      selectCountry(card.dataset.featuredCountry);
      search.value = card.dataset.featuredName;
      render();
      panels.find((panel) => panel.dataset.partnerPanel === card.dataset.featuredCountry)
        ?.querySelector('.partner-directory-layout')
        ?.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' });
    }));
  }

  render();
}
