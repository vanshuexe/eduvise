'use strict';

(() => {
  const IMAGE_FIELDS = new Set([
    'src', 'image', 'photo', 'headerLogo', 'footerLogo', 'favicon', 'ogImage', 'hungaryFeatureImage',
  ]);
  const LONG_FIELDS = new Set([
    'description', 'intro', 'lede', 'note', 'finePrint', 'calloutText',
    'formNote', 'formDescription', 'boardDescription', 'cuetDescription',
    'boardConsent', 'cuetConsent', 'consentLabel', 'boardNotice', 'cuetNotice',
    'hungaryDescription', 'hungaryIntroDescription', 'hungaryEndText',
    'teamDescription', 'teamNote', 'studentDescription', 'studentNote',
    'footerDescription', 'homeDescription', 'metaDescription', 'emptyIndiaMessage',
  ]);

  function humanLabel(key) {
    return String(key)
      .replace(/([A-Z])/g, ' $1')
      .replace(/[_-]+/g, ' ')
      .replace(/^\w/, (c) => c.toUpperCase());
  }

  function showAlert(container, kind, message) {
    if (!container) return;
    container.innerHTML = '';
    const div = document.createElement('div');
    div.className = `alert ${kind}`;
    div.textContent = message;
    container.appendChild(div);
  }

  async function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read selected file.'));
      reader.readAsDataURL(file);
    });
  }

  async function uploadImageFile(file, csrf) {
    const dataUrl = await fileToDataUrl(file);
    const res = await fetch('/admin/api/media/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrf || '',
      },
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      throw new Error(json.message || 'Upload failed.');
    }
    return json.media;
  }

  /* ---------------------------------------------------------------- */
  /* 1. Pages Overview Health Check                                   */
  /* ---------------------------------------------------------------- */
  const checkBtn = document.getElementById('cms-run-check');
  if (checkBtn) {
    const output = document.getElementById('cms-check-output');
    checkBtn.addEventListener('click', async () => {
      checkBtn.disabled = true;
      checkBtn.textContent = 'Checking…';
      try {
        const res = await fetch('/admin/api/health-check');
        const json = await res.json();
        if (!res.ok) throw new Error(json.message || 'Check failed.');
        if (json.ok) {
          showAlert(
            output,
            'ok',
            `All good! ${json.totalSections} sections active, ${json.checkedImages} referenced images verified on disk, ${json.totalMediaFiles} total media files available.`,
          );
        } else {
          showAlert(
            output,
            'error',
            `Found ${json.missingImages.length} missing image(s): ${json.missingImages.map((m) => `${m.section} → ${m.url}`).join(', ')}`,
          );
        }
      } catch (err) {
        showAlert(output, 'error', err.message);
      } finally {
        checkBtn.disabled = false;
        checkBtn.textContent = 'Check All Pages & Images';
      }
    });
  }

  /* ---------------------------------------------------------------- */
  /* 2. Media Library Page                                            */
  /* ---------------------------------------------------------------- */
  const mediaLibGrid = document.getElementById('media-lib-grid');
  if (mediaLibGrid) {
    const csrf = mediaLibGrid.dataset.csrf || '';
    const feedback = document.getElementById('media-lib-feedback');
    const searchInput = document.getElementById('media-lib-search');
    const folderSelect = document.getElementById('media-lib-folder');
    const uploadInput = document.getElementById('media-lib-upload');

    function filterCards() {
      const q = (searchInput?.value || '').trim().toLowerCase();
      const folder = folderSelect?.value || '';
      for (const card of mediaLibGrid.querySelectorAll('.media-card')) {
        const matchQ = !q || (card.dataset.search || '').includes(q);
        const matchF = !folder || card.dataset.folder === folder;
        card.hidden = !(matchQ && matchF);
      }
    }

    searchInput?.addEventListener('input', filterCards);
    folderSelect?.addEventListener('change', filterCards);

    mediaLibGrid.addEventListener('click', async (event) => {
      const copyBtn = event.target.closest('[data-copy-url]');
      if (copyBtn) {
        const url = copyBtn.dataset.copyUrl;
        try {
          await navigator.clipboard.writeText(url);
          showAlert(feedback, 'ok', `Copied URL: ${url}`);
        } catch {
          showAlert(feedback, 'info', `Image URL: ${url}`);
        }
        return;
      }
      const delBtn = event.target.closest('[data-delete-media]');
      if (delBtn) {
        const filename = delBtn.dataset.deleteMedia;
        if (!window.confirm(`Delete uploaded image "${filename}"?`)) return;
        delBtn.disabled = true;
        try {
          const res = await fetch(`/admin/api/media/${encodeURIComponent(filename)}`, {
            method: 'DELETE',
            headers: { 'X-CSRF-Token': csrf },
          });
          const json = await res.json();
          if (!res.ok || !json.ok) throw new Error(json.message || 'Delete failed.');
          delBtn.closest('.media-card')?.remove();
          showAlert(feedback, 'ok', `Deleted ${filename}.`);
        } catch (err) {
          showAlert(feedback, 'error', err.message);
          delBtn.disabled = false;
        }
      }
    });

    uploadInput?.addEventListener('change', async () => {
      const file = uploadInput.files?.[0];
      if (!file) return;
      try {
        showAlert(feedback, 'info', `Uploading ${file.name}…`);
        const media = await uploadImageFile(file, csrf);
        const card = document.createElement('article');
        card.className = 'media-card';
        card.dataset.search = `${media.filename} ${media.folder} ${media.url}`.toLowerCase();
        card.dataset.folder = media.folder;
        card.innerHTML = `
          <img src="${media.url}" alt="" loading="lazy" />
          <div class="media-card-body">
            <div class="media-card-name"></div>
            <div class="muted">uploads · ${Math.max(1, Math.round(media.sizeBytes / 1024))} KB</div>
            <div class="media-card-actions">
              <button class="btn btn-ghost btn-sm" type="button" data-copy-url="${media.url}">Copy URL</button>
              <button class="btn btn-danger btn-sm" type="button" data-delete-media="${media.filename}">Delete</button>
            </div>
          </div>`;
        card.querySelector('.media-card-name').textContent = media.filename;
        mediaLibGrid.prepend(card);
        showAlert(feedback, 'ok', `Uploaded ${media.filename} (${media.url}).`);
      } catch (err) {
        showAlert(feedback, 'error', err.message);
      } finally {
        uploadInput.value = '';
      }
    });
  }

  /* ---------------------------------------------------------------- */
  /* 3. Dynamic Section Editor                                        */
  /* ---------------------------------------------------------------- */
  const editorRoot = document.getElementById('cms-editor-root');
  const initialDataEl = document.getElementById('cms-initial-data');
  if (!editorRoot || !initialDataEl) return;

  const sectionKey = editorRoot.dataset.section;
  const csrf = editorRoot.dataset.csrf || '';
  const feedback = document.getElementById('cms-feedback');
  const statusEl = document.getElementById('cms-save-status');
  const saveBtn = document.getElementById('cms-save-btn');
  const resetBtn = document.getElementById('cms-reset-btn');
  const pickerModal = document.getElementById('media-picker-modal');
  const pickerGrid = document.getElementById('media-picker-grid');
  const pickerSearch = document.getElementById('media-picker-search');
  const pickerUpload = document.getElementById('media-picker-upload');
  const pickerClose = document.getElementById('media-picker-close');

  let state = JSON.parse(initialDataEl.textContent || '{}');
  let activeImageCallback = null;
  let cachedMedia = null;

  function setAtPath(path, value) {
    let target = state;
    for (let i = 0; i < path.length - 1; i += 1) {
      target = target[path[i]];
    }
    target[path[path.length - 1]] = value;
  }

  function getAtPath(path) {
    let target = state;
    for (const seg of path) target = target[seg];
    return target;
  }

  function blankLike(sample) {
    if (typeof sample === 'string') return '';
    if (typeof sample === 'number') return 0;
    if (typeof sample === 'boolean') return false;
    if (Array.isArray(sample)) return [];
    if (sample && typeof sample === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(sample)) {
        out[k] = blankLike(v);
      }
      return out;
    }
    return '';
  }

  async function openMediaPicker(onSelect) {
    activeImageCallback = onSelect;
    if (!cachedMedia) {
      const res = await fetch('/admin/api/media');
      const json = await res.json();
      cachedMedia = json.media || [];
    }
    renderPickerGrid();
    pickerModal?.showModal();
  }

  function renderPickerGrid() {
    if (!pickerGrid) return;
    const q = (pickerSearch?.value || '').trim().toLowerCase();
    pickerGrid.innerHTML = '';
    const items = (cachedMedia || []).filter(
      (m) => !q || `${m.filename} ${m.folder} ${m.url}`.toLowerCase().includes(q),
    );
    if (!items.length) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'No matching images.';
      pickerGrid.appendChild(p);
      return;
    }
    for (const m of items) {
      const card = document.createElement('article');
      card.className = 'media-card';
      const img = document.createElement('img');
      img.src = m.url;
      img.alt = m.filename;
      img.loading = 'lazy';
      const body = document.createElement('div');
      body.className = 'media-card-body';
      const name = document.createElement('div');
      name.className = 'media-card-name';
      name.textContent = m.filename;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-gold btn-sm';
      btn.textContent = 'Use Image';
      btn.addEventListener('click', () => {
        if (activeImageCallback) activeImageCallback(m.url);
        pickerModal?.close();
      });
      body.appendChild(name);
      body.appendChild(btn);
      card.appendChild(img);
      card.appendChild(body);
      pickerGrid.appendChild(card);
    }
  }

  pickerSearch?.addEventListener('input', renderPickerGrid);
  pickerClose?.addEventListener('click', () => pickerModal?.close());
  pickerUpload?.addEventListener('change', async () => {
    const file = pickerUpload.files?.[0];
    if (!file) return;
    try {
      const media = await uploadImageFile(file, csrf);
      cachedMedia = [media, ...(cachedMedia || [])];
      if (activeImageCallback) activeImageCallback(media.url);
      pickerModal?.close();
      showAlert(feedback, 'ok', `Uploaded and selected ${media.filename}.`);
    } catch (err) {
      showAlert(feedback, 'error', err.message);
    } finally {
      pickerUpload.value = '';
    }
  });

  function renderField(key, value, path) {
    const wrap = document.createElement('div');

    if (typeof value === 'boolean') {
      wrap.className = 'cms-field';
      const label = document.createElement('label');
      label.className = 'cms-toggle';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = value;
      input.addEventListener('change', () => setAtPath(path, input.checked));
      label.appendChild(input);
      label.appendChild(document.createTextNode(` ${humanLabel(key)}`));
      wrap.appendChild(label);
      return wrap;
    }

    if (typeof value === 'number') {
      wrap.className = 'cms-field';
      const label = document.createElement('label');
      label.textContent = humanLabel(key);
      const input = document.createElement('input');
      input.type = 'number';
      input.value = String(value);
      input.addEventListener('input', () => setAtPath(path, Number(input.value) || 0));
      wrap.appendChild(label);
      wrap.appendChild(input);
      return wrap;
    }

    if (typeof value === 'string') {
      wrap.className = 'cms-field';
      const label = document.createElement('label');
      label.textContent = humanLabel(key);
      wrap.appendChild(label);

      if (IMAGE_FIELDS.has(key)) {
        const row = document.createElement('div');
        row.className = 'cms-img-row';
        const preview = document.createElement('img');
        preview.className = 'cms-img-preview';
        preview.src = value || '/images/eduvise-logo.jpg';
        preview.alt = '';
        const input = document.createElement('input');
        input.type = 'text';
        input.value = value;
        input.placeholder = '/images/... or https://...';
        input.addEventListener('input', () => {
          setAtPath(path, input.value);
          if (input.value) preview.src = input.value;
        });
        const pickBtn = document.createElement('button');
        pickBtn.type = 'button';
        pickBtn.className = 'btn btn-ghost btn-sm';
        pickBtn.textContent = 'Choose';
        pickBtn.addEventListener('click', () => {
          openMediaPicker((url) => {
            input.value = url;
            preview.src = url;
            preview.style.opacity = '1';
            clearBtn.hidden = false;
            setAtPath(path, url);
          });
        });
        const uploadLabel = document.createElement('label');
        uploadLabel.className = 'btn btn-gold btn-sm';
        uploadLabel.style.cursor = 'pointer';
        uploadLabel.textContent = 'Upload';
        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'btn btn-danger btn-sm';
        clearBtn.textContent = 'Clear';
        clearBtn.hidden = !value;
        clearBtn.addEventListener('click', () => {
          input.value = '';
          preview.src = '/images/eduvise-logo.jpg';
          preview.style.opacity = '0.35';
          clearBtn.hidden = true;
          setAtPath(path, '');
        });
        if (!value) preview.style.opacity = '0.35';
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = 'image/jpeg,image/png,image/webp,image/gif';
        fileInput.hidden = true;
        fileInput.addEventListener('change', async () => {
          const f = fileInput.files?.[0];
          if (!f) return;
          try {
            const media = await uploadImageFile(f, csrf);
            cachedMedia = cachedMedia ? [media, ...cachedMedia] : null;
            input.value = media.url;
            preview.src = media.url;
            preview.style.opacity = '1';
            clearBtn.hidden = false;
            setAtPath(path, media.url);
            showAlert(feedback, 'ok', `Uploaded ${media.filename}. Click "Save Changes" to publish.`);
          } catch (err) {
            showAlert(feedback, 'error', err.message);
          } finally {
            fileInput.value = '';
          }
        });
        uploadLabel.appendChild(fileInput);
        row.appendChild(preview);
        row.appendChild(input);
        row.appendChild(pickBtn);
        row.appendChild(uploadLabel);
        row.appendChild(clearBtn);
        wrap.appendChild(row);
        return wrap;
      }

      if (LONG_FIELDS.has(key) || value.length > 120) {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.addEventListener('input', () => setAtPath(path, textarea.value));
        wrap.appendChild(textarea);
      } else {
        const input = document.createElement('input');
        input.type = 'text';
        input.value = value;
        input.addEventListener('input', () => setAtPath(path, input.value));
        wrap.appendChild(input);
      }
      return wrap;
    }

    if (Array.isArray(value)) {
      return renderArray(key, value, path);
    }

    if (value && typeof value === 'object') {
      const box = document.createElement('div');
      box.className = 'cms-array';
      const title = document.createElement('strong');
      title.textContent = humanLabel(key);
      box.appendChild(title);
      for (const [k, v] of Object.entries(value)) {
        box.appendChild(renderField(k, v, [...path, k]));
      }
      return box;
    }

    return wrap;
  }

  function renderArray(key, arr, path) {
    const box = document.createElement('div');
    box.className = 'cms-array';

    const head = document.createElement('div');
    head.className = 'cms-array-head';
    const title = document.createElement('strong');
    title.textContent = `${humanLabel(key)} (${arr.length})`;
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn btn-primary btn-sm';
    addBtn.textContent = `+ Add ${humanLabel(key).replace(/s$/, '')}`;
    addBtn.addEventListener('click', () => {
      const targetArr = getAtPath(path);
      const template = targetArr.length ? blankLike(targetArr[0]) : '';
      if (template && typeof template === 'object' && 'src' in template && !template.width) {
        template.width = 1280;
        template.height = 960;
      }
      targetArr.push(template);
      renderEditor();
    });
    head.appendChild(title);
    head.appendChild(addBtn);
    box.appendChild(head);

    arr.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'cms-array-item';

      const itemHead = document.createElement('div');
      itemHead.className = 'cms-array-item-head';
      const label = document.createElement('span');
      const previewName =
        item && typeof item === 'object'
          ? item.title || item.name || item.school || item.heading || item.caption || item.label || item.alt || ''
          : '';
      label.textContent = `#${index + 1}${previewName ? ' · ' + previewName.slice(0, 48) : ''}`;

      const btns = document.createElement('div');
      btns.className = 'cms-item-btns';

      const up = document.createElement('button');
      up.type = 'button';
      up.className = 'btn btn-ghost btn-sm';
      up.textContent = '↑';
      up.disabled = index === 0;
      up.addEventListener('click', () => {
        const a = getAtPath(path);
        [a[index - 1], a[index]] = [a[index], a[index - 1]];
        renderEditor();
      });

      const down = document.createElement('button');
      down.type = 'button';
      down.className = 'btn btn-ghost btn-sm';
      down.textContent = '↓';
      down.disabled = index === arr.length - 1;
      down.addEventListener('click', () => {
        const a = getAtPath(path);
        [a[index + 1], a[index]] = [a[index], a[index + 1]];
        renderEditor();
      });

      const rem = document.createElement('button');
      rem.type = 'button';
      rem.className = 'btn btn-danger btn-sm';
      rem.textContent = 'Remove';
      rem.addEventListener('click', () => {
        getAtPath(path).splice(index, 1);
        renderEditor();
      });

      btns.appendChild(up);
      btns.appendChild(down);
      btns.appendChild(rem);
      itemHead.appendChild(label);
      itemHead.appendChild(btns);
      card.appendChild(itemHead);

      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const grid = document.createElement('div');
        grid.className = 'cms-item-grid';
        for (const [k, v] of Object.entries(item)) {
          const fieldEl = renderField(k, v, [...path, index, k]);
          if (Array.isArray(v) || IMAGE_FIELDS.has(k) || LONG_FIELDS.has(k)) {
            fieldEl.style.gridColumn = '1 / -1';
          }
          grid.appendChild(fieldEl);
        }
        card.appendChild(grid);
      } else {
        card.appendChild(renderField(`${key} ${index + 1}`, item, [...path, index]));
      }

      box.appendChild(card);
    });

    return box;
  }

  function renderEditor() {
    editorRoot.innerHTML = '';
    for (const [k, v] of Object.entries(state)) {
      editorRoot.appendChild(renderField(k, v, [k]));
    }
  }

  renderEditor();

  saveBtn?.addEventListener('click', async () => {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving…';
    if (statusEl) statusEl.textContent = 'Saving changes…';
    try {
      const res = await fetch(`/admin/api/pages/${encodeURIComponent(sectionKey)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrf,
        },
        body: JSON.stringify(state),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.message || 'Save failed.');
      state = json.record.data;
      renderEditor();
      showAlert(feedback, 'ok', 'Section saved! The live website has been updated immediately.');
      if (statusEl) statusEl.textContent = 'Saved just now.';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showAlert(feedback, 'error', err.message);
      if (statusEl) statusEl.textContent = 'Save failed.';
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Changes';
    }
  });

  resetBtn?.addEventListener('click', async () => {
    if (!window.confirm('Reset this section back to the original default content?')) return;
    resetBtn.disabled = true;
    try {
      const res = await fetch(`/admin/api/pages/${encodeURIComponent(sectionKey)}/reset`, {
        method: 'POST',
        headers: { 'X-CSRF-Token': csrf },
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.message || 'Reset failed.');
      state = json.record.data;
      renderEditor();
      showAlert(feedback, 'ok', 'Section reset to default content.');
      if (statusEl) statusEl.textContent = 'Reset to defaults.';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showAlert(feedback, 'error', err.message);
    } finally {
      resetBtn.disabled = false;
    }
  });
})();
