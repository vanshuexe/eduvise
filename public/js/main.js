'use strict';

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

const siteHeader = document.getElementById('site-header');
const menu = document.getElementById('menu');
const links = document.getElementById('links');
const moreButton = document.querySelector('.nav-more');

if (siteHeader) {
  const syncHeader = () => siteHeader.classList.toggle('scrolled', window.scrollY > 24);
  syncHeader();
  window.addEventListener('scroll', syncHeader, { passive: true });
}

if (menu && links) {
  const isOpen = () => links.classList.contains('open');

  const setMenu = (open) => {
    links.classList.toggle('open', open);
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.querySelector('.menu-label').textContent = open ? 'Close' : 'Menu';
    document.body.classList.toggle('nav-open', open);
    if (!open) {
      links.classList.remove('more-open');
      moreButton?.setAttribute('aria-expanded', 'false');
    }
  };

  menu.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    setMenu(!isOpen());
  });

  links.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setMenu(false));
  });

  document.addEventListener('click', (event) => {
    if (isOpen() && siteHeader && !siteHeader.contains(event.target)) setMenu(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen() && !links.classList.contains('more-open')) {
      setMenu(false);
      menu.focus();
    }

    if (event.key === 'Tab' && isOpen()) {
      const visibleLinks = [...links.querySelectorAll('a')].filter((link) => link.getClientRects().length);
      const lastLink = visibleLinks.at(-1);
      if (event.shiftKey && document.activeElement === menu) {
        event.preventDefault();
        lastLink.focus();
      } else if (!event.shiftKey && document.activeElement === lastLink) {
        event.preventDefault();
        menu.focus();
      }
    }
  });

  window.matchMedia('(max-width: 900px)').addEventListener('change', () => setMenu(false));
  siteHeader.querySelector('.brand').addEventListener('click', () => setMenu(false));
}

if (moreButton && links) {
  const closeMore = () => {
    links.classList.remove('more-open');
    moreButton.setAttribute('aria-expanded', 'false');
  };

  moreButton.addEventListener('click', () => {
    const open = !links.classList.contains('more-open');
    links.classList.toggle('more-open', open);
    moreButton.setAttribute('aria-expanded', String(open));
  });

  links.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', closeMore);
  });

  document.addEventListener('click', (event) => {
    if (!moreButton.contains(event.target) && !event.target.closest('.nav-sub')) closeMore();
  });
  links.addEventListener('focusout', (event) => {
    if (!links.contains(event.relatedTarget)) closeMore();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && links.classList.contains('more-open')) {
      closeMore();
      moreButton.focus();
    }
  });

  const sections = [...links.querySelectorAll('a[href^="/#"]:not(.nav-enquire)')]
    .map((link) => document.getElementById(link.hash.slice(1)))
    .filter(Boolean);

  const syncCurrentSection = () => {
    let current = null;
    const threshold = window.scrollY + siteHeader.getBoundingClientRect().height + 160;

    const visibleSections = sections
      .map((section) => ({ id: section.id, top: section.getBoundingClientRect().top + window.scrollY }))
      .filter((section) => section.top <= threshold)
      .sort((first, second) => second.top - first.top);
    current = visibleSections[0]?.id || null;

    links.querySelectorAll('a[aria-current="location"]').forEach((link) => {
      link.removeAttribute('aria-current');
    });

    const matchingLinks = current ? [...links.querySelectorAll(`a[href="/#${current}"]`)] : [];
    const active = matchingLinks.find((link) => link.getClientRects().length) || matchingLinks[0];
    if (active) active.setAttribute('aria-current', 'location');
    moreButton.classList.toggle('has-current', Boolean(active?.closest('.nav-sub')));
  };

  syncCurrentSection();
  window.addEventListener('scroll', syncCurrentSection, { passive: true });
  window.addEventListener('resize', syncCurrentSection);
}

/* ------------------------------------------------------------------ */
/* University logo carousel                                            */
/* ------------------------------------------------------------------ */

(() => {
  const marquee = document.querySelector('.partner-marquee');
  const track = marquee?.querySelector('.partner-marquee-track');
  if (!marquee || !track) return;

  const originalItems = Array.from(track.children);
  if (!originalItems.length) return;

  for (let copyNumber = 1; copyNumber < 3; copyNumber += 1) {
    originalItems.forEach((item) => {
      const clone = item.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      clone.setAttribute('tabindex', '-1');
      track.append(clone);
    });
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const slideSpeed = 18;
  let cycleWidth = 0;
  let pointerId = null;
  let touchPointerId = null;
  let startX = 0;
  let startScrollLeft = 0;
  let dragged = false;
  let suppressClick = false;
  let hovered = false;
  let focused = false;
  let lastInputMethod = 'pointer';
  let resumeTimer = null;
  let animationFrame = null;
  let lastFrameTime = 0;

  const normalizeScrollLeft = (scrollLeft) => {
    if (!cycleWidth) return scrollLeft;
    while (scrollLeft < cycleWidth) scrollLeft += cycleWidth;
    while (scrollLeft >= cycleWidth * 2) scrollLeft -= cycleWidth;
    return scrollLeft;
  };

  const measureTrack = () => {
    cycleWidth = track.scrollWidth / 3;
    marquee.scrollLeft = cycleWidth;
  };

  const canAutoSlide = () => (
    !hovered &&
    !focused &&
    !pointerId &&
    !touchPointerId &&
    !reducedMotion.matches &&
    document.visibilityState === 'visible'
  );

  const stopAutoSlide = () => {
    if (animationFrame !== null) {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }
    lastFrameTime = 0;
  };

  const animate = (time) => {
    animationFrame = null;
    if (!canAutoSlide()) return;

    if (lastFrameTime) {
      const elapsed = Math.min(time - lastFrameTime, 50);
      marquee.scrollLeft = normalizeScrollLeft(
        marquee.scrollLeft + (elapsed * slideSpeed) / 1000
      );
    }
    lastFrameTime = time;
    animationFrame = window.requestAnimationFrame(animate);
  };

  const updateAutoSlide = () => {
    if (!canAutoSlide()) {
      stopAutoSlide();
      return;
    }
    if (animationFrame === null) {
      animationFrame = window.requestAnimationFrame(animate);
    }
  };

  const scheduleResume = () => {
    window.clearTimeout(resumeTimer);
    resumeTimer = window.setTimeout(updateAutoSlide, 1400);
  };

  marquee.addEventListener('scroll', () => {
    const normalized = normalizeScrollLeft(marquee.scrollLeft);
    if (Math.abs(normalized - marquee.scrollLeft) > 1) {
      marquee.scrollLeft = normalized;
    }
  }, { passive: true });

  marquee.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = true;
    updateAutoSlide();
  });
  marquee.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = false;
    updateAutoSlide();
  });
  marquee.addEventListener('focusin', () => {
    focused = lastInputMethod === 'keyboard';
    updateAutoSlide();
  });
  marquee.addEventListener('focusout', () => {
    window.setTimeout(() => {
      focused = lastInputMethod === 'keyboard' && marquee.contains(document.activeElement);
      updateAutoSlide();
    }, 0);
  });

  document.addEventListener('keydown', () => {
    lastInputMethod = 'keyboard';
    if (!marquee.contains(document.activeElement)) return;
    focused = true;
    updateAutoSlide();
  });

  marquee.addEventListener('pointerdown', (event) => {
    lastInputMethod = 'pointer';
    focused = false;
    if (event.pointerType === 'touch') {
      touchPointerId = event.pointerId;
      updateAutoSlide();
      return;
    }
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    pointerId = event.pointerId;
    startX = event.clientX;
    startScrollLeft = marquee.scrollLeft;
    dragged = false;
    updateAutoSlide();
  });

  window.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointerId) return;
    const distance = event.clientX - startX;
    if (!dragged && Math.abs(distance) < 5) return;
    dragged = true;
    marquee.classList.add('is-dragging');
    marquee.scrollLeft = normalizeScrollLeft(startScrollLeft - distance);
    startX = event.clientX;
    startScrollLeft = marquee.scrollLeft;
    event.preventDefault();
  });

  const finishPointer = (event) => {
    if (event.pointerId === touchPointerId) {
      touchPointerId = null;
      scheduleResume();
      return;
    }
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    marquee.classList.remove('is-dragging');
    if (dragged) {
      suppressClick = true;
      window.setTimeout(() => {
        suppressClick = false;
      }, 100);
    }
    dragged = false;
    scheduleResume();
  };

  window.addEventListener('pointerup', finishPointer);
  window.addEventListener('pointercancel', finishPointer);
  marquee.addEventListener('click', (event) => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    suppressClick = false;
  }, true);

  document.addEventListener('visibilitychange', updateAutoSlide);
  reducedMotion.addEventListener('change', updateAutoSlide);
  window.addEventListener('resize', measureTrack);
  measureTrack();
  updateAutoSlide();
})();

/* ------------------------------------------------------------------ */
/* Social placeholder notice                                           */
/* ------------------------------------------------------------------ */

document.querySelectorAll('[data-social-notice]').forEach((button) => {
  button.addEventListener('click', () => {
    const platform = button.dataset.socialNotice;
    const note = document.getElementById('social-note');
    if (!note) return;
    note.textContent = `Our ${platform} channel is coming soon. Follow us on Instagram, Facebook or WhatsApp for updates.`;
    note.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
});

/* ------------------------------------------------------------------ */
/* Event filters                                                       */
/* ------------------------------------------------------------------ */

document.querySelectorAll('.impact-filter').forEach((button) => {
  button.addEventListener('click', () => {
    const selected = button.dataset.filter;
    document.querySelectorAll('.impact-filter').forEach((other) => {
      const active = other === button;
      other.classList.toggle('active', active);
      other.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('.impact-card').forEach((card) => {
      card.hidden = selected !== 'all' && card.dataset.category !== selected;
    });
  });
});

/* ------------------------------------------------------------------ */
/* Event photo gallery                                                 */
/* ------------------------------------------------------------------ */

(() => {
  const photos = [...document.querySelectorAll('.hg-photo')];
  const dialog = document.getElementById('hg-dialog');
  if (!photos.length || !dialog) return;

  const visible = () => photos.filter((photo) => !photo.hidden);
  let index = 0;

  function show(nextIndex) {
    const list = visible();
    if (!list.length) return;
    index = (nextIndex + list.length) % list.length;
    const photo = list[index];
    const image = photo.querySelector('img');
    dialog.querySelector('img').src = image.src;
    dialog.querySelector('img').alt = image.alt;
    document.getElementById('hg-caption').textContent = photo.querySelector('span').textContent;
  }

  photos.forEach((photo) => {
    photo.addEventListener('click', () => {
      show(visible().indexOf(photo));
      if (typeof dialog.showModal === 'function') dialog.showModal();
    });
  });

  dialog.querySelector('.hg-close')?.addEventListener('click', () => dialog.close());
  document.getElementById('hg-prev')?.addEventListener('click', () => show(index - 1));
  document.getElementById('hg-next')?.addEventListener('click', () => show(index + 1));
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  document.querySelectorAll('[data-hg-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('[data-hg-filter]').forEach((other) => {
        other.classList.toggle('active', other === button);
      });
      photos.forEach((photo) => {
        photo.hidden =
          button.dataset.hgFilter !== 'All' && photo.dataset.category !== button.dataset.hgFilter;
      });
    });
  });
})();

/* ------------------------------------------------------------------ */
/* Career counselling galleries                                        */
/* ------------------------------------------------------------------ */

(() => {
  const photos = [...document.querySelectorAll('.afg-photo')];
  const dialog = document.getElementById('afg-dialog');
  if (!photos.length || !dialog) return;

  let group = [];
  let index = 0;

  function show(nextIndex) {
    if (!group.length) return;
    index = (nextIndex + group.length) % group.length;
    const photo = group[index];
    const image = photo.querySelector('img');
    const expanded = dialog.querySelector('img');
    expanded.src = image.src;
    expanded.alt = image.alt;
    document.getElementById('afg-caption').textContent =
      `${photo.dataset.album} · ${index + 1} of ${group.length}`;
  }

  photos.forEach((photo) => {
    photo.addEventListener('click', () => {
      group = photos.filter((item) => item.dataset.album === photo.dataset.album);
      show(group.indexOf(photo));
      if (typeof dialog.showModal === 'function') dialog.showModal();
    });
  });

  dialog.querySelector('.afg-close')?.addEventListener('click', () => dialog.close());
  document.getElementById('afg-prev')?.addEventListener('click', () => show(index - 1));
  document.getElementById('afg-next')?.addEventListener('click', () => show(index + 1));
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  });
})();

/* ------------------------------------------------------------------ */
/* Student success videos                                              */
/* ------------------------------------------------------------------ */

(() => {
  const allowedHosts = new Set([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'youtu.be',
    'instagram.com',
    'www.instagram.com',
    'facebook.com',
    'www.facebook.com',
    'fb.watch',
  ]);

  document.querySelectorAll('.success-photo[data-video-url]').forEach((photo) => {
    const url = (photo.dataset.videoUrl || '').trim();
    if (!url || photo.querySelector('.success-video')) return;

    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return;
    }
    if (parsed.protocol !== 'https:' || !allowedHosts.has(parsed.hostname.toLowerCase())) return;

    const profile = photo.closest('.success-profile');
    const name = profile?.querySelector('h3')?.textContent?.trim() || 'student';
    const link = document.createElement('a');
    link.className = 'success-video';
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Watch story ↗';
    link.setAttribute('aria-label', `Watch ${name}'s success story`);
    photo.appendChild(link);
  });
})();

/* ------------------------------------------------------------------ */
/* Study material tabs                                                 */
/* ------------------------------------------------------------------ */

(() => {
  const tabs = [
    document.getElementById('study-tab-board'),
    document.getElementById('study-tab-cuet'),
  ].filter(Boolean);
  const panels = [
    document.getElementById('study-board-panel'),
    document.getElementById('study-cuet-panel'),
  ].filter(Boolean);
  if (tabs.length !== 2 || panels.length !== 2) return;

  function activate(index, focus) {
    tabs.forEach((tab, tabIndex) => {
      tab.setAttribute('aria-selected', String(index === tabIndex));
      tab.tabIndex = index === tabIndex ? 0 : -1;
      panels[tabIndex].hidden = index !== tabIndex;
    });
    if (focus) tabs[index].focus();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activate(index, false));
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? tabs.length - 1
            : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      activate(next, true);
    });
  });
})();

/* ------------------------------------------------------------------ */
/* Enquiry forms                                                       */
/* ------------------------------------------------------------------ */

(() => {
  const forms = document.querySelectorAll('[data-enquiry-form]');
  const staticSite = document.body.dataset.staticSite === 'true';
  const staticWhatsAppNumber = '919707612678';

  function statusElement(form) {
    let element = form.querySelector('.form-status');
    if (!element) {
      element = document.createElement('p');
      element.className = 'form-status';
      element.setAttribute('role', 'status');
      element.setAttribute('aria-live', 'polite');
      form.appendChild(element);
    }
    return element;
  }

  function setStatus(form, state, message, whatsappUrl) {
    const element = statusElement(form);
    element.dataset.state = state;
    element.replaceChildren(document.createTextNode(message));

    if (whatsappUrl && state === 'success') {
      const link = document.createElement('a');
      link.href = whatsappUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = ' Continue on WhatsApp ↗';
      element.append(link);
    }
    element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function buildStaticWhatsAppUrl(form) {
    const type = form.querySelector('input[name="type"]')?.value || '';
    const introductions = {
      student: 'Hello Eduvise Global, I would like admission guidance.',
      study_board: 'Hello Eduvise Global, I would like Class 12 Board study material.',
      study_cuet: 'Hello Eduvise Global, I would like CUET study material.',
      partnership: 'Hello Eduvise Global, I would like to discuss a university partnership.',
      career: 'Hello Eduvise Global, I would like to apply for a career opportunity.',
    };
    const fields = Array.from(new FormData(form).entries())
      .filter(([name, value]) => (
        !['type', 'consent', 'website'].includes(name) &&
        typeof value === 'string' &&
        value.trim()
      ))
      .map(([name, value]) => {
        const field = form.elements.namedItem(name);
        const label = Array.from(form.querySelectorAll('label')).find((candidate) => (
          (field instanceof Element && field.id && candidate.htmlFor === field.id) ||
          (field instanceof Element && candidate.contains(field))
        ));
        const labelCopy = label?.cloneNode(true);
        labelCopy?.querySelectorAll('input, select, textarea, button').forEach((control) => {
          control.remove();
        });
        const labelText = labelCopy?.textContent
          .replace(/\s+/g, ' ')
          .trim()
          .replace(/\s*\*$/, '');
        const fallbackLabel = name
          .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
          .replace(/[_-]+/g, ' ')
          .replace(/^./, (character) => character.toUpperCase());
        return `${labelText || fallbackLabel}: ${value.trim()}`;
      });
    const message = [introductions[type] || 'Hello Eduvise Global, I have an enquiry.', '', ...fields]
      .join('\n');

    return `https://wa.me/${staticWhatsAppNumber}?text=${encodeURIComponent(message)}`;
  }

  forms.forEach((form) => {
    if (staticSite) {
      const notice = form.querySelector('.fine, .study-notice, .career-note, .partner-form small');
      if (notice) {
        notice.textContent =
          'Submitting opens a prefilled WhatsApp message. Review it and tap Send to contact us.';
      }
    }

    // Honeypot: hidden from people, tempting for bots.
    if (!form.querySelector('input[name="website"]')) {
      const honeypot = document.createElement('input');
      honeypot.type = 'text';
      honeypot.name = 'website';
      honeypot.tabIndex = -1;
      honeypot.autocomplete = 'off';
      honeypot.setAttribute('aria-hidden', 'true');
      honeypot.style.cssText =
        'position:absolute;left:-9999px;top:auto;width:1px;height:1px;overflow:hidden';
      form.appendChild(honeypot);
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      if (!form.reportValidity()) return;

      if (staticSite) {
        const whatsappUrl = buildStaticWhatsAppUrl(form);
        window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
        setStatus(
          form,
          'success',
          'Review the prefilled WhatsApp message and tap Send to submit your enquiry.',
          whatsappUrl,
        );
        return;
      }

      const submit = form.querySelector('button[type="submit"]');
      const submitLabel = submit?.querySelector('.partner-submit-label');
      const originalText = submitLabel ? submitLabel.textContent : submit ? submit.textContent : '';
      if (submit) {
        submit.disabled = true;
        if (submitLabel) submitLabel.textContent = 'Sending…';
        else submit.textContent = 'Sending…';
      }
      setStatus(form, 'pending', 'Sending your enquiry…');

      const payload = Object.fromEntries(new FormData(form).entries());

      try {
        const response = await fetch(form.getAttribute('action') || '/api/enquiries', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok || !result.ok) {
          throw new Error(result.message || 'We could not send your enquiry. Please try again.');
        }

        form.reset();
        setStatus(
          form,
          'success',
          result.message || 'Thank you. Your enquiry has been received.',
          result.whatsappUrl,
        );
      } catch (error) {
        setStatus(
          form,
          'error',
          error.message ||
            'We could not send your enquiry right now. Please try again or contact us on WhatsApp.',
        );
      } finally {
        if (submit) {
          submit.disabled = false;
          if (submitLabel) submitLabel.textContent = originalText;
          else submit.textContent = originalText;
        }
      }
    });
  });
})();
