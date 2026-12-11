'use strict';

const directory = document.getElementById('directory');

if (directory) {
  const locationSelect = document.getElementById('directory-location');
  const locationLabel = document.getElementById('directory-location-label');
  const courseInput = document.getElementById('directory-course');
  const budgetInput = document.getElementById('directory-budget');
  const scholarshipOnly = document.getElementById('directory-scholarship-only');
  const results = document.getElementById('directory-results');
  const count = document.getElementById('directory-count');
  let entries = [];

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  const scope = () => directory.querySelector('input[name="catalog-scope"]:checked').value;

  function updateLocations() {
    const india = scope() === 'India';
    const values = entries
      .filter((entry) => entry.kind === (india ? 'state' : 'country') && (!india || entry.country === 'India'))
      .map((entry) => entry.name)
      .filter((name) => !india || name);
    const fromUniversities = entries
      .filter((entry) => entry.kind === 'university' && (india ? entry.country === 'India' : entry.country !== 'India'))
      .map((entry) => india ? entry.state : entry.country)
      .filter(Boolean);
    locationSelect.replaceChildren(new Option(india ? 'All states' : 'All countries', ''));
    [...new Set([...values, ...fromUniversities])].filter((name) => india || name !== 'India').sort().forEach((name) => {
      locationSelect.add(new Option(name, name));
    });
    locationLabel.querySelector('span').textContent = india ? 'State' : 'Country';
  }

  const addRow = (parent, label, value) => {
    if (!value) return;
    const row = element('div');
    row.append(element('dt', '', label), element('dd', '', value));
    parent.append(row);
  };

  function addCard(item, relatedCourses = [], scholarshipAvailable = false) {
    const card = element('article', 'directory-card');
    const head = element('div', 'opportunity-head');
    head.append(element('span', 'opportunity-kind', item.kind === 'university' ? 'University' : 'Scholarship'));
    head.append(element('h3', '', item.name));
    const place = [item.state, item.country].filter(Boolean).join(', ');
    if (place) head.append(element('p', 'opportunity-place', place));
    card.append(head);

    const facts = element('dl', 'opportunity-facts');
    const more = element('details', 'opportunity-more');
    const moreBody = element('dl', 'opportunity-more-body');

    if (item.kind === 'university') {
      addRow(facts, 'Courses', relatedCourses.map((course) => course.name).join(', ') || item.course);
      addRow(facts, 'Fees', item.fees);
      addRow(moreBody, 'Eligibility', item.eligibility);
      addRow(moreBody, 'Admission requirements', item.requirements);
      addRow(moreBody, 'Details', item.details);
    } else {
      card.classList.add('scholarship-result');
      if (item.amount) addRow(facts, 'Amount', item.amount);
      addRow(facts, 'What’s included', item.included);
      if (!item.amount && !item.included) addRow(facts, 'Funding', item.funding);
      addRow(facts, 'Provider', item.source);
      addRow(facts, 'Study level / course', item.course);
      addRow(facts, 'Eligibility', item.eligibility);
      addRow(facts, 'How to apply', item.requirements);
      addRow(moreBody, 'Award terms', item.details);
    }
    card.append(facts);
    if (moreBody.childElementCount) {
      more.append(element('summary', '', item.kind === 'university' ? 'Eligibility & requirements' : 'Award terms & notes'), moreBody);
      card.append(more);
    }

    const actions = element('div', 'opportunity-actions');
    if (scholarshipAvailable) actions.append(element('span', 'opportunity-tag', 'Scholarship listed'));
    const action = element('a', 'directory-apply');
    action.href = `https://wa.me/919707612678?text=${encodeURIComponent(`Hello Eduvise Global, I would like to know more about ${item.name}.`)}`;
    action.target = '_blank';
    action.rel = 'noopener noreferrer';
    action.setAttribute('aria-label', `Enquire on WhatsApp about ${item.name}`);
    const icon = element('span', 'directory-apply-icon');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.91-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37s-1.04 1.02-1.04 2.48 1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.7.3 1.26.49 1.69.63.71.22 1.36.19 1.87.11.57-.08 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.28-.2-.57-.35m-5.42 7.4h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88a9.83 9.83 0 0 1 6.98 2.9 9.83 9.83 0 0 1 2.9 6.99c-.01 5.45-4.45 9.88-9.9 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.89 11.89 0 0 0 5.69 1.45c6.55 0 11.89-5.34 11.89-11.9 0-3.17-1.23-6.16-3.48-8.4Z"/></svg>';
    action.append(icon, document.createTextNode('Enquire'));
    actions.append(action);
    card.append(actions);
    return card;
  }

  function group(title, items, emptyText, cards) {
    const wrap = element('div', 'directory-group');
    const head = element('div', 'directory-group-head');
    head.append(element('h3', '', title), element('span', 'directory-group-count', String(items.length)));
    wrap.append(head);
    cards.forEach((card) => wrap.append(card));
    if (!items.length) wrap.append(element('p', 'directory-empty', emptyText));
    return wrap;
  }

  function render() {
    const india = scope() === 'India';
    const location = locationSelect.value;
    const selectedFlag = document.getElementById('directory-selected-flag');
    if (selectedFlag) {
      const country = india ? 'India' : location;
      const button = [...directory.querySelectorAll('[data-scholarship-country]')].find((item) => item.dataset.scholarshipCountry === country);
      const flag = india ? directory.querySelector('.scope-switch .directory-flag') : button?.querySelector('.directory-flag');
      selectedFlag.replaceChildren();
      selectedFlag.hidden = !flag;
      if (flag) selectedFlag.append(flag.cloneNode(true));
      locationLabel.classList.toggle('has-country-flag', !!flag);
    }
    directory.querySelectorAll('[data-scholarship-country]').forEach((button) => {
      button.setAttribute('aria-pressed', String(!india && location === button.dataset.scholarshipCountry));
    });
    const courseQuery = courseInput.value.trim().toLowerCase();
    const maxBudget = Number(budgetInput.value) || null;
    const locationMatches = (item) => (india ? item.country === 'India' && (!location || item.state === location) : item.country !== 'India' && (!location || item.country === location));
    const courses = entries.filter((item) => item.kind === 'course');
    const scholarships = entries.filter((item) => item.kind === 'scholarship' && (india ? item.country === 'India' && (!location || !item.state || item.state === location) : locationMatches(item)) && (!courseQuery || `${item.name} ${item.course} ${item.details}`.toLowerCase().includes(courseQuery)));
    const universities = entries.filter((item) => {
      if (item.kind !== 'university' || !locationMatches(item)) return false;
      const related = courses.filter((course) => course.university === item.name && course.country === item.country);
      if (courseQuery && !`${item.name} ${item.course} ${related.map((course) => course.name).join(' ')}`.toLowerCase().includes(courseQuery)) return false;
      if (maxBudget && (!item.budget || item.budget > maxBudget)) return false;
      if (scholarshipOnly.checked && !entries.some((scholarship) => scholarship.kind === 'scholarship' && scholarship.university === item.name && scholarship.country === item.country)) return false;
      return true;
    });
    results.replaceChildren();
    const universityCards = universities.map((item) => addCard(
      item,
      courses.filter((course) => course.university === item.name && course.country === item.country),
      entries.some((scholarship) => scholarship.kind === 'scholarship' && scholarship.university === item.name && scholarship.country === item.country)
    ));
    const universityGroup = group('Universities', universities, india ? 'Indian university listings are temporarily unavailable. Contact us for current admission guidance.' : 'No universities match these filters yet.', universityCards);
    const scholarshipGroups = [];
    const countries = [...new Set(scholarships.map((item) => item.country))].sort();
    for (const country of countries) {
      const countryItems = scholarships.filter((item) => item.country === country);
      const countryGroup = group(`${country} scholarships`, countryItems, '', countryItems.map((item) => addCard(item)));
      countryGroup.classList.add('scholarship-country-results');
      scholarshipGroups.push(countryGroup);
    }
    if (!scholarshipGroups.length) scholarshipGroups.push(group('Scholarships', [], 'No scholarships match this selection.', []));
    if (scholarshipOnly.checked) results.append(...scholarshipGroups);
    else if (!india) results.append(...scholarshipGroups, universityGroup);
    else results.append(universityGroup, ...scholarshipGroups);
    count.textContent = `${universities.length} ${universities.length === 1 ? 'university' : 'universities'} · ${scholarships.length} ${scholarships.length === 1 ? 'scholarship' : 'scholarships'}`;
  }

  directory.querySelectorAll('input[name="catalog-scope"]').forEach((radio) => radio.addEventListener('change', () => {
    updateLocations();
    render();
  }));
  [locationSelect, courseInput, budgetInput, scholarshipOnly].forEach((control) => control.addEventListener('input', render));
  document.getElementById('explore-global-scholarships')?.addEventListener('click', () => {
    directory.querySelector('input[name="catalog-scope"][value="Abroad"]').checked = true;
    updateLocations();
    locationSelect.value = '';
    courseInput.value = '';
    budgetInput.value = '';
    scholarshipOnly.checked = true;
    render();
    document.getElementById('directory-results-panel').open = true;
  });
  directory.querySelectorAll('[data-scholarship-country]').forEach((button) => {
    button.addEventListener('click', () => {
      directory.querySelector('input[name="catalog-scope"][value="Abroad"]').checked = true;
      updateLocations();
      locationSelect.value = button.dataset.scholarshipCountry;
      courseInput.value = '';
      budgetInput.value = '';
      scholarshipOnly.checked = true;
      render();
      document.getElementById('directory-results-panel').open = true;
      count.scrollIntoView({ block: 'center', behavior: 'auto' });
    });
  });

  fetch('/api/catalog').then((response) => {
    if (!response.ok) throw new Error('Directory unavailable');
    return response.json();
  }).then((data) => {
    entries = data.items || [];
    updateLocations();
    render();
    directory.querySelectorAll('[data-scholarship-country]').forEach((button) => { button.disabled = false; });
  }).catch(() => {
    count.textContent = 'The directory is temporarily unavailable. Please contact us for current options.';
  });
}

const reviewsContainer = document.getElementById('google-reviews');
if (reviewsContainer) {
  fetch('/api/google-reviews').then((response) => response.json()).then((data) => {
    if (!data.configured || !Number.isFinite(Number(data.rating)) || !Number.isFinite(Number(data.count))) return;
    const heading = document.createElement('p');
    heading.className = 'google-rating';
    heading.textContent = `${Number(data.rating).toFixed(1)} ★ · ${data.count} Google ratings`;
    reviewsContainer.prepend(heading);
    (data.reviews || []).forEach((review) => {
      const quote = document.createElement('blockquote');
      quote.textContent = review.text;
      const credit = document.createElement('cite');
      if (review.authorUrl?.startsWith('https://')) {
        const author = document.createElement('a');
        author.href = review.authorUrl;
        author.target = '_blank';
        author.rel = 'noopener noreferrer';
        author.textContent = review.author;
        credit.append(author);
      } else {
        credit.append(document.createTextNode(review.author));
      }
      credit.append(document.createTextNode(` · ${review.rating} ★`));
      quote.append(credit);
      reviewsContainer.append(quote);
    });
  }).catch(() => {});
}
