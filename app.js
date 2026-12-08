(() => {
  'use strict';

  const LEGACY_LINKS_KEY = 'loop.links.v1';
  const THEME_KEY = 'loop.theme.v1';
  const LEGACY_PROFILE_KEY = 'loop.profile.v1';
  const WORKSPACES_KEY = 'loop.workspaces.v1';
  const MAX_WORKSPACES = 20;
  const $ = (selector) => document.querySelector(selector);
  const list = $('#link-list');
  const initialWorkspace = readWorkspace();
  let profiles = initialWorkspace.profiles;
  let activeProfileId = initialWorkspace.activeProfileId;
  let links = getActiveProfile(profiles, activeProfileId).links;
  let view = 'inbox';
  let filter = 'all';
  let toastTimer;
  let settings = settingsFor(getActiveProfile(profiles, activeProfileId));
  let editingProfileId = activeProfileId;
  let detailProfileId = activeProfileId;

  function dateOnly(date = new Date()) {
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  function tomorrowDate() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return dateOnly(tomorrow);
  }

  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }

  function normalizedUrl(value) {
    if (typeof value !== 'string' || value.length > 4096) throw new Error('Please use a link that starts with http or https.');
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
      throw new Error('Please use a public link that starts with http or https.');
    }
    return url;
  }

  function normalizeLink(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

    let id;
    if (typeof value.id === 'string' && value.id.trim() && value.id.length <= 200) id = value.id.trim();
    else if (typeof value.id === 'number' && Number.isFinite(value.id)) id = String(value.id);
    else return null;

    let url;
    try { url = normalizedUrl(value.url).href; } catch { return null; }

    const due = value.due == null ? '' : value.due;
    if (due !== '' && !validDate(due)) return null;
    const textFields = ['title', 'reason', 'action'];
    for (const field of textFields) {
      if (value[field] != null && typeof value[field] !== 'string') return null;
    }
    if (value.done != null && typeof value.done !== 'boolean') return null;

    const createdAt = Number.isFinite(value.createdAt) && value.createdAt >= 0
      ? value.createdAt
      : typeof value.createdAt === 'string' && Number.isFinite(Date.parse(value.createdAt))
        ? Date.parse(value.createdAt)
        : Date.now();

    return {
      id,
      url,
      title: (value.title || '').slice(0, 1000),
      reason: (value.reason || '').slice(0, 100),
      action: (value.action || '').slice(0, 100),
      due,
      done: value.done === true,
      createdAt
    };
  }

  function normalizeRows(rows) {
    const normalized = [];
    const ids = new Set();
    let skipped = 0;
    for (const row of rows) {
      const link = normalizeLink(row);
      if (!link || ids.has(link.id)) {
        skipped += 1;
        continue;
      }
      ids.add(link.id);
      normalized.push(link);
    }
    return { links: normalized, skipped };
  }

  function parseLinkList(raw) {
    if (!raw) return { links: [], skipped: 0 };
    let rows;
    try { rows = JSON.parse(raw); } catch { return { links: [], skipped: 1 }; }
    if (!Array.isArray(rows)) return { links: [], skipped: 1 };
    return normalizeRows(rows);
  }

  function settingsFor(profile) {
    return { name: profile.name, fetchTitles: profile.fetchTitles };
  }

  function getActiveProfile(profileList, profileId) {
    return profileList.find(profile => profile.id === profileId) || profileList[0];
  }

  function normalizeProfile(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || !Array.isArray(value.links)) return null;
    const id = typeof value.id === 'string' && value.id.trim() && value.id.length <= 200
      ? value.id.trim()
      : typeof value.id === 'number' && Number.isFinite(value.id) ? String(value.id) : '';
    const name = typeof value.name === 'string' ? value.name.trim().slice(0, 32) : '';
    if (!id || !name) return null;
    const normalizedLinks = normalizeRows(value.links);
    return {
      profile: { id, name, fetchTitles: value.fetchTitles === true, links: normalizedLinks.links },
      skipped: normalizedLinks.skipped
    };
  }

  function normalizeProfiles(rows) {
    const normalized = [];
    const ids = new Set();
    let skipped = 0;
    for (const row of rows) {
      const result = normalizeProfile(row);
      if (!result || ids.has(result.profile.id) || normalized.length >= MAX_WORKSPACES) {
        skipped += 1;
        continue;
      }
      ids.add(result.profile.id);
      normalized.push(result.profile);
      skipped += result.skipped;
    }
    return { profiles: normalized, skipped };
  }

  function defaultWorkspace(error) {
    return {
      profiles: [{ id: 'personal', name: 'Your personal space', fetchTitles: false, links: [] }],
      activeProfileId: 'personal',
      skipped: 0,
      error
    };
  }

  function applyWorkspaceState(workspace) {
    const changedProfile = activeProfileId !== workspace.activeProfileId;
    profiles = workspace.profiles;
    activeProfileId = workspace.activeProfileId;
    const active = getActiveProfile(profiles, activeProfileId);
    links = active.links;
    settings = settingsFor(active);
    if (changedProfile) {
      view = 'inbox';
      filter = 'all';
      if ($('#detail-dialog').open) $('#detail-dialog').close();
      $('#search-input').value = '';
      $('#filter-button span:nth-child(2)').textContent = 'All links';
      document.querySelectorAll('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.view === view));
      notified.clear();
    }
    setSaveStatus(true);
    updateProfileUI();
    syncProfileDialog();
    render();
    checkReminders();
  }

  function parseWorkspace(raw) {
    let value;
    try { value = JSON.parse(raw); } catch (error) { return defaultWorkspace(error); }
    if (!value || typeof value !== 'object' || value.version !== 1 || !Array.isArray(value.profiles)) {
      return defaultWorkspace(new Error('Invalid workspace data.'));
    }
    const normalized = normalizeProfiles(value.profiles);
    if (!normalized.profiles.length) return defaultWorkspace(new Error('No valid workspaces were found.'));
    const activeProfileId = normalized.profiles.some(profile => profile.id === value.activeProfileId)
      ? value.activeProfileId
      : normalized.profiles[0].id;
    return { profiles: normalized.profiles, activeProfileId, skipped: normalized.skipped };
  }

  function readLegacySettings() {
    const fallback = { name: 'Your personal space', fetchTitles: false };
    try {
      const value = JSON.parse(localStorage.getItem(LEGACY_PROFILE_KEY) || '{}');
      return {
        name: typeof value.name === 'string' && value.name.trim() ? value.name.trim().slice(0, 32) : fallback.name,
        fetchTitles: value.fetchTitles === true
      };
    } catch { return fallback; }
  }

  function readWorkspace() {
    let raw;
    try { raw = localStorage.getItem(WORKSPACES_KEY); }
    catch (error) { return defaultWorkspace(error); }
    if (raw !== null) return parseWorkspace(raw);

    let legacy;
    try { legacy = parseLinkList(localStorage.getItem(LEGACY_LINKS_KEY)); }
    catch (error) { return defaultWorkspace(error); }
    const legacySettings = readLegacySettings();
    const migrated = {
      version: 1,
      activeProfileId: 'personal',
      profiles: [{ id: 'personal', ...legacySettings, links: legacy.links }]
    };
    try {
      localStorage.setItem(WORKSPACES_KEY, JSON.stringify(migrated));
      try {
        localStorage.removeItem(LEGACY_LINKS_KEY);
        localStorage.removeItem(LEGACY_PROFILE_KEY);
      } catch { /* The migrated workspace is already the source of truth. */ }
      return { profiles: migrated.profiles, activeProfileId: migrated.activeProfileId, skipped: legacy.skipped };
    } catch (error) {
      return { profiles: migrated.profiles, activeProfileId: migrated.activeProfileId, skipped: legacy.skipped, error };
    }
  }

  function persistWorkspace(nextProfiles, nextActiveProfileId) {
    const normalized = normalizeProfiles(nextProfiles);
    if (!normalized.profiles.length || normalized.skipped) {
      showToast('That workspace change contained invalid data and was not saved.');
      return false;
    }
    const active = getActiveProfile(normalized.profiles, nextActiveProfileId);
    const workspace = {
      version: 1,
      activeProfileId: active.id,
      profiles: normalized.profiles
    };
    try { localStorage.setItem(WORKSPACES_KEY, JSON.stringify(workspace)); }
    catch {
      setSaveStatus(false);
      showToast('Couldn’t save that change. Check this browser’s storage space and try again.');
      return false;
    }
    applyWorkspaceState(workspace);
    return true;
  }

  function setSaveStatus(saved) {
    $('#saved-status-label').textContent = saved ? 'Auto-saved' : 'Not saved';
  }

  // Apply changes to the latest whole workspace so tabs do not replace a newer snapshot.
  function updateWorkspace(transform) {
    const current = readWorkspace();
    if (current.error) {
      setSaveStatus(false);
      showToast('Browser storage is unavailable. Your change was not saved.');
      return false;
    }
    let proposed;
    try { proposed = transform({
      profiles: current.profiles.map(profile => ({ ...profile, links: profile.links.map(link => ({ ...link })) })),
      activeProfileId: current.activeProfileId
    }); }
    catch (error) {
      showToast(error.message || 'That change could not be applied.');
      return false;
    }
    if (!proposed || !Array.isArray(proposed.profiles)) {
      showToast('That change could not be applied.');
      return false;
    }
    if (proposed.profiles.length > MAX_WORKSPACES) {
      showToast(`Loop supports up to ${MAX_WORKSPACES} local workspaces.`);
      return false;
    }
    return persistWorkspace(proposed.profiles, proposed.activeProfileId);
  }

  function updateLinks(transform, profileId = activeProfileId) {
    return updateWorkspace(current => {
      const target = current.profiles.find(profile => profile.id === profileId);
      if (!target) throw new Error('Workspace no longer exists.');
      const proposed = transform(target.links.map(link => ({ ...link })));
      if (!Array.isArray(proposed)) throw new Error('Invalid link update.');
      const normalized = normalizeRows(proposed);
      if (normalized.skipped) throw new Error('Invalid link data.');
      return {
        ...current,
        profiles: current.profiles.map(profile => profile.id === profileId ? { ...profile, links: normalized.links } : profile)
      };
    });
  }

  function escapeHtml(value = '') {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[character]));
  }

  function setTheme(theme) {
    const dark = theme === 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const button = $('#theme-button');
    button.textContent = dark ? '☼' : '☾';
    button.title = dark ? 'Use light theme' : 'Use dark theme';
    button.setAttribute('aria-label', button.title);
    document.querySelector('meta[name="theme-color"]').content = dark ? '#242124' : '#f4f0f2';
  }

  let savedTheme = 'light';
  try { savedTheme = localStorage.getItem(THEME_KEY) || 'light'; } catch { /* Theme still works for this tab. */ }
  setTheme(savedTheme);
  $('#theme-button').addEventListener('click', () => {
    const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* Keep the selected theme until this tab closes. */ }
  });

  function showToast(message) {
    const node = $('#toast');
    const activeDialogs = document.querySelectorAll('dialog[open]');
    const activeDialog = activeDialogs[activeDialogs.length - 1];
    node.classList.toggle('in-dialog', Boolean(activeDialog));
    (activeDialog || document.body).append(node);
    node.textContent = message;
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), 4500);
  }

  document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('close', () => {
    const toast = $('#toast');
    const activeDialogs = document.querySelectorAll('dialog[open]');
    const activeDialog = activeDialogs[activeDialogs.length - 1];
    toast.classList.toggle('in-dialog', Boolean(activeDialog));
    (activeDialog || document.body).append(toast);
  }));

  function formatDate(value) {
    return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function dayLabel(link) {
    if (!link.due) return 'No reminder';
    const today = dateOnly();
    if (link.due < today) return `Overdue · ${formatDate(link.due)}`;
    if (link.due === today) return 'Due today';
    return `Pick up · ${formatDate(link.due)}`;
  }

  function hostName(link) {
    try { return new URL(link.url).hostname.replace(/^www\./, ''); }
    catch { return link.url; }
  }

  function titleFor(link) { return link.title || hostName(link); }

  function profileInitial() {
    return Array.from(settings.name.trim())[0]?.toLocaleUpperCase() || 'Y';
  }

  function renderProfileOptions() {
    const select = $('#profile-switch-select');
    select.innerHTML = profiles.map(profile => `<option value="${escapeHtml(profile.id)}">${escapeHtml(profile.name)}</option>`).join('');
    select.value = activeProfileId;
  }

  function updateProfileUI() {
    $('#profile-name-label').textContent = settings.name;
    document.querySelectorAll('[data-profile-initial]').forEach(node => { node.textContent = profileInitial(); });
    renderProfileOptions();
  }

  function syncProfileDialog() {
    if (!$('#profile-dialog').open) return;
    editingProfileId = activeProfileId;
    $('#profile-switch-select').value = activeProfileId;
    $('#profile-name-input').value = settings.name;
    $('#title-lookup-input').checked = settings.fetchTitles;
  }

  function openProfile() {
    editingProfileId = activeProfileId;
    renderProfileOptions();
    $('#profile-dialog').showModal();
    syncProfileDialog();
  }

  function switchProfile(profileId) {
    const profile = profiles.find(item => item.id === profileId);
    if (!profile) return false;
    return updateWorkspace(current => {
      if (!current.profiles.some(item => item.id === profileId)) throw new Error('That workspace is no longer available.');
      return { ...current, activeProfileId: profileId };
    });
  }

  function createProfile(name) {
    const workspaceName = name.trim().slice(0, 32);
    if (!workspaceName) {
      showToast('Enter a name for the new workspace.');
      $('#new-profile-name').focus();
      return;
    }
    const id = window.crypto && typeof window.crypto.randomUUID === 'function'
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const saved = updateWorkspace(current => {
      if (current.profiles.some(profile => profile.name.toLocaleLowerCase() === workspaceName.toLocaleLowerCase())) {
        throw new Error('A workspace with that name already exists.');
      }
      if (current.profiles.length >= MAX_WORKSPACES) throw new Error(`Loop supports up to ${MAX_WORKSPACES} local workspaces.`);
      return {
        activeProfileId: id,
        profiles: [...current.profiles, { id, name: workspaceName, fetchTitles: false, links: [] }]
      };
    });
    if (saved) {
      $('#new-profile-name').value = '';
      showToast(`${workspaceName} workspace created.`);
    }
  }

  $('#profile-button').addEventListener('click', openProfile);
  $('#profile-shortcut').addEventListener('click', openProfile);
  $('#profile-switch-select').addEventListener('change', event => {
    const name = profiles.find(profile => profile.id === event.target.value)?.name;
    if (switchProfile(event.target.value) && name) showToast(`Switched to ${name}.`);
  });
  $('#create-profile-button').addEventListener('click', () => createProfile($('#new-profile-name').value));
  document.querySelectorAll('[data-profile-preset]').forEach(button => {
    button.addEventListener('click', () => createProfile(button.dataset.profilePreset));
  });
  $('#profile-dialog').addEventListener('click', event => {
    if (event.target.closest('[data-close-profile]')) $('#profile-dialog').close();
  });
  $('#profile-form').addEventListener('submit', event => {
    event.preventDefault();
    const name = $('#profile-name-input').value.trim();
    if (!name) {
      showToast('Enter a workspace name.');
      $('#profile-name-input').focus();
      return;
    }
    const saved = updateWorkspace(current => {
      if (!current.profiles.some(profile => profile.id === editingProfileId)) throw new Error('That workspace is no longer available.');
      if (current.profiles.some(profile => profile.id !== editingProfileId && profile.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        throw new Error('A workspace with that name already exists.');
      }
      return {
        ...current,
        profiles: current.profiles.map(profile => profile.id === editingProfileId
          ? { ...profile, name: name.slice(0, 32), fetchTitles: $('#title-lookup-input').checked }
          : profile)
      };
    });
    if (saved) {
      $('#profile-dialog').close();
      showToast('Workspace settings saved.');
    }
  });
  updateProfileUI();

  function syncPlacement() {
    const due = $('#due-input').value;
    const today = dateOnly();
    $('#placement-select').value = !due ? 'inbox' : due === today ? 'today' : due > today ? 'upcoming' : 'custom';
    $('#due-label').textContent = !due ? 'Remind me' : due === today ? 'Today' : due === tomorrowDate() ? 'Tomorrow' : formatDate(due);
    $('#due-input').setCustomValidity($('#placement-select').value === 'custom' && !due ? 'Choose a reminder date.' : '');
  }

  function clearForm() {
    $('#capture-form').reset();
    syncPlacement();
  }

  $('#placement-select').addEventListener('change', () => {
    const placement = $('#placement-select').value;
    const today = dateOnly();
    const existingDue = $('#due-input').value;
    if (placement === 'inbox') $('#due-input').value = '';
    if (placement === 'today') $('#due-input').value = today;
    if (placement === 'upcoming') {
      $('#due-input').value = existingDue > today ? existingDue : tomorrowDate();
    }
    if (placement === 'custom' && !existingDue) {
      $('#due-input').focus();
      try { $('#due-input').showPicker?.(); } catch { /* The date field remains keyboard-accessible. */ }
    }
    syncPlacement();
  });
  $('#due-input').addEventListener('change', syncPlacement);
  $('#due-input').addEventListener('input', syncPlacement);

  function getVisible() {
    const query = $('#search-input').value.trim().toLowerCase();
    const today = dateOnly();
    return links.filter(link => {
      if (view === 'today' && (link.done || link.due !== today)) return false;
      if (view === 'upcoming' && (link.done || !link.due || link.due <= today)) return false;
      if (view === 'done' && !link.done) return false;
      if (view === 'inbox' && link.done) return false;
      if (filter === 'today' && link.due !== today) return false;
      if (filter === 'overdue' && (!link.due || link.due >= today || link.done)) return false;
      if (filter === 'no-date' && link.due) return false;
      const haystack = [link.title, link.url, link.reason, link.action].join(' ').toLowerCase();
      return !query || haystack.includes(query);
    }).sort((first, second) => (first.done - second.done)
      || (first.due || '9999').localeCompare(second.due || '9999')
      || (second.createdAt - first.createdAt));
  }

  function render() {
    const today = dateOnly();
    const labels = {
      inbox: ['Inbox', 'Good links deserve a next step. Give yours one.'],
      today: ['Today', 'A small, doable list for right now.'],
      upcoming: ['Upcoming', 'Future you left a few useful breadcrumbs.'],
      done: ['Done', 'Look at all the things you came back for.']
    };
    $('#page-title').innerHTML = `${labels[view][0]}<span class="title-period">.</span>`;
    $('#crumb-view').textContent = labels[view][0];
    $('#page-subtitle').textContent = labels[view][1];
    $('#inbox-count').textContent = links.filter(link => !link.done).length;
    $('#today-count').textContent = links.filter(link => !link.done && link.due === today).length;
    const items = getVisible();
    $('#visible-count').textContent = items.length;
    $('#list-heading').firstChild.textContent = view === 'inbox' ? 'Your links ' : `${labels[view][0]} `;
    $('#list-caption').textContent = view === 'inbox' ? 'THE THREADS YOU WANT TO PICK BACK UP' : '';
    list.innerHTML = items.map(link => {
      const dueClass = !link.due ? '' : link.due < today ? ' overdue' : link.due === today ? ' today' : '';
      const initial = escapeHtml((hostName(link)[0] || '↗').toLocaleUpperCase());
      return `<article class="link-card" data-id="${escapeHtml(link.id)}" data-profile-id="${escapeHtml(activeProfileId)}"><div class="site-thumb" aria-hidden="true"><span>${initial}</span></div><div class="card-main"><a class="card-title" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(titleFor(link))}</a><div class="card-domain">${escapeHtml(hostName(link))}</div><div class="card-context">${link.reason ? `<span class="reason-chip">${escapeHtml(link.reason)}</span>` : ''}${link.action ? `<span class="action-text">${escapeHtml(link.action)}</span>` : ''}</div></div><div class="card-meta"><span class="due-label${dueClass}">${escapeHtml(dayLabel(link))}</span><div class="card-actions"><button type="button" data-action="done" title="${link.done ? 'Restore' : 'Mark done'}" aria-label="${link.done ? 'Restore' : 'Mark done'}">${link.done ? '↶' : '✓'}</button><button type="button" data-action="details" title="View details" aria-label="View details">···</button><button type="button" data-action="delete" title="Delete link" aria-label="Delete link">×</button></div></div></article>`;
    }).join('');
    $('#empty-state').hidden = items.length > 0;
    list.hidden = items.length === 0;
    $('#empty-title').textContent = links.length === 0 ? 'A little breathing room.' : view === 'today' ? 'Nothing due today.' : view === 'upcoming' ? 'Clear skies ahead.' : view === 'done' ? 'Your next win is waiting.' : 'No links match that search.';
    $('#empty-copy').textContent = links.length === 0 ? 'Nothing here yet. Save the first link you don’t want to lose.' : view === 'today' ? 'Enjoy the space, or pull a saved link into today.' : 'Try another view, or save a link worth revisiting.';
    $('#empty-cta').hidden = view === 'done' || links.length > 0;
  }

  $('#capture-form').addEventListener('submit', event => {
    event.preventDefault();
    let url;
    try { url = normalizedUrl($('#url-input').value); }
    catch (error) { showToast(error.message || 'That link doesn’t look right.'); return; }
    const placement = $('#placement-select').value;
    let due = $('#due-input').value;
    if (placement === 'today') due = dateOnly();
    if (placement === 'upcoming' && (!due || due <= dateOnly())) due = tomorrowDate();
    if (placement === 'custom' && !due) {
      showToast('Choose a date for this reminder.');
      $('#due-input').focus();
      return;
    }
    const link = {
      id: window.crypto && typeof window.crypto.randomUUID === 'function' ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      url: url.href,
      title: '',
      reason: $('#reason-input').value.trim(),
      action: $('#action-input').value.trim(),
      due,
      done: false,
      createdAt: Date.now()
    };
    const captureProfileId = activeProfileId;
    const titleLookupEnabled = settings.fetchTitles;
    if (!updateLinks(current => [link, ...current], captureProfileId)) return;
    clearForm();
    showToast('Saved. You’ll know why you kept it.');
    if (titleLookupEnabled) fetchTitle(captureProfileId, link.id, link.url);
    checkReminders();
  });

  async function fetchTitle(profileId, id, url) {
    try {
      const response = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}&data.title=true`);
      if (!response.ok) return;
      const data = await response.json();
      const title = typeof data?.data?.title === 'string' ? data.data.title.trim().slice(0, 1000) : '';
      if (!title) return;
      updateLinks(current => current.map(link => link.id === id ? { ...link, title } : link), profileId);
    } catch { /* Title lookup is optional and never blocks saving. */ }
  }

  $('.nav-list').addEventListener('click', event => {
    const button = event.target.closest('[data-view]');
    if (!button) return;
    view = button.dataset.view;
    document.querySelectorAll('.nav-item').forEach(item => item.classList.toggle('active', item === button));
    filter = 'all';
    $('#filter-button span:nth-child(2)').textContent = 'All links';
    render();
  });
  $('#search-input').addEventListener('input', render);
  $('#filter-button').addEventListener('click', () => { $('#filter-menu').hidden = !$('#filter-menu').hidden; });
  $('#filter-menu').addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    filter = button.dataset.filter;
    $('#filter-button span:nth-child(2)').textContent = button.textContent;
    $('#filter-menu').hidden = true;
    render();
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.list-controls')) $('#filter-menu').hidden = true;
  });

  $('#link-list').addEventListener('click', event => {
    const actionButton = event.target.closest('[data-action]');
    const card = event.target.closest('.link-card');
    if (!actionButton || !card) return;
    const id = card.dataset.id;
    const profileId = card.dataset.profileId;
    const action = actionButton.dataset.action;
    if (action === 'delete') {
      if (updateLinks(current => current.filter(link => link.id !== id), profileId)) showToast('Link removed.');
    }
    if (action === 'done') {
      let nowDone = false;
      const saved = updateLinks(current => current.map(link => {
        if (link.id !== id) return link;
        nowDone = !link.done;
        return { ...link, done: nowDone };
      }), profileId);
      if (saved) showToast(nowDone ? 'Nicely done.' : 'Back in your inbox.');
    }
    if (action === 'details') {
      const link = links.find(item => item.id === id);
      if (link) openDetails(link, profileId);
    }
  });

  function openDetails(link, profileId = activeProfileId) {
    const dialog = $('#detail-dialog');
    detailProfileId = profileId;
    $('#dialog-content').innerHTML = `<div class="eyebrow">SAVED ${new Date(link.createdAt).toLocaleDateString()}</div><h3>${escapeHtml(titleFor(link))}</h3><a class="detail-link" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.url)}</a><div class="dialog-row"><span>WHY YOU SAVED IT</span>${escapeHtml(link.reason || 'No note yet')}</div><div class="dialog-row"><span>NEXT STEP</span>${escapeHtml(link.action || 'No next step yet')}</div><div class="dialog-row"><span>REMINDER</span>${escapeHtml(link.due ? dayLabel(link) : 'No reminder')}</div><div class="dialog-actions"><button type="button" class="done-action" data-dialog-done="${escapeHtml(link.id)}">${link.done ? 'Restore to inbox' : 'Mark as done'}</button><button type="button" data-dialog-delete="${escapeHtml(link.id)}">Delete link</button></div>`;
    dialog.showModal();
  }

  $('#dialog-content').addEventListener('click', event => {
    const doneId = event.target.dataset.dialogDone;
    const deleteId = event.target.dataset.dialogDelete;
    const id = doneId || deleteId;
    if (!id) return;
    let nowDone = false;
    const saved = updateLinks(current => deleteId
      ? current.filter(link => link.id !== id)
      : current.map(link => {
        if (link.id !== id) return link;
        nowDone = !link.done;
        return { ...link, done: nowDone };
      }), detailProfileId);
    if (!saved) return;
    $('#detail-dialog').close();
    showToast(deleteId ? 'Link removed.' : nowDone ? 'Nicely done.' : 'Back in your inbox.');
  });

  $('#empty-cta').addEventListener('click', () => $('#url-input').focus());

  function uniqueWorkspaceName(name, existingProfiles) {
    const occupied = new Set(existingProfiles.map(profile => profile.name.toLocaleLowerCase()));
    if (!occupied.has(name.toLocaleLowerCase())) return name;
    for (let suffix = 2; suffix < 1000; suffix += 1) {
      const marker = ` (${suffix})`;
      const candidate = `${name.slice(0, 32 - marker.length)}${marker}`;
      if (!occupied.has(candidate.toLocaleLowerCase())) return candidate;
    }
    return `${name.slice(0, 25)} (imported)`;
  }

  function mergeWorkspaceBackup(data) {
    const imported = normalizeProfiles(data.profiles);
    if (!imported.profiles.length) {
      showToast('No valid workspaces were found in that backup.');
      return;
    }
    let skipped = imported.skipped;
    const importedLinkCount = imported.profiles.reduce((total, profile) => total + profile.links.length, 0);
    const saved = updateWorkspace(current => {
      const merged = current.profiles.map(profile => ({ ...profile, links: [...profile.links] }));
      const idMap = new Map();
      for (const incoming of imported.profiles) {
        const existingIndex = merged.findIndex(profile => profile.id === incoming.id);
        if (existingIndex >= 0) {
          const existing = merged[existingIndex];
          const incomingIds = new Set(incoming.links.map(link => link.id));
          const otherProfiles = merged.filter((_, index) => index !== existingIndex);
          merged[existingIndex] = {
            ...existing,
            name: uniqueWorkspaceName(incoming.name, otherProfiles),
            fetchTitles: incoming.fetchTitles,
            links: [...incoming.links, ...existing.links.filter(link => !incomingIds.has(link.id))]
          };
          idMap.set(incoming.id, existing.id);
          continue;
        }
        if (merged.length >= MAX_WORKSPACES) {
          skipped += 1;
          continue;
        }
        const profile = { ...incoming, name: uniqueWorkspaceName(incoming.name, merged) };
        merged.push(profile);
        idMap.set(incoming.id, profile.id);
      }
      return {
        profiles: merged,
        activeProfileId: idMap.get(data.activeProfileId) || current.activeProfileId
      };
    });
    if (saved) {
      const skippedMessage = skipped ? ` Skipped ${skipped} invalid or duplicate entries.` : '';
      showToast(`Imported ${imported.profiles.length} workspaces and ${importedLinkCount} links.${skippedMessage}`);
    }
  }

  $('#export-button').addEventListener('click', () => {
    try {
      const latest = readWorkspace();
      if (latest.error) throw latest.error;
      profiles = latest.profiles;
      activeProfileId = latest.activeProfileId;
      links = getActiveProfile(profiles, activeProfileId).links;
      settings = settingsFor(getActiveProfile(profiles, activeProfileId));
      updateProfileUI();
      render();
      const blob = new Blob([JSON.stringify({ app: 'Loop', version: 2, exportedAt: new Date().toISOString(), activeProfileId, profiles }, null, 2)], { type: 'application/json' });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = `loop-backup-${dateOnly()}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      showToast('Backup downloaded.');
    } catch { showToast('Couldn’t read your links for export.'); }
  });

  $('#import-input').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data && data.version === 2 && Array.isArray(data.profiles)) {
        mergeWorkspaceBackup(data);
        return;
      }
      const rows = Array.isArray(data) ? data : data && Array.isArray(data.links) ? data.links : null;
      if (!rows) throw new Error('The backup does not contain a link list.');
      const imported = normalizeRows(rows);
      if (!imported.links.length) {
        showToast(rows.length ? 'No valid links were found in that backup.' : 'That backup has no links to import.');
        return;
      }
      const importedIds = new Set(imported.links.map(link => link.id));
      const targetProfileId = activeProfileId;
      const saved = updateLinks(current => [
        ...imported.links,
        ...current.filter(link => !importedIds.has(link.id))
      ], targetProfileId);
      if (saved) {
        const skipped = imported.skipped ? ` Skipped ${imported.skipped} invalid or duplicate ${imported.skipped === 1 ? 'entry' : 'entries'}.` : '';
        showToast(`Imported ${imported.links.length} ${imported.links.length === 1 ? 'link.' : 'links.'}${skipped}`);
      }
    } catch (error) {
      showToast(error.message || 'That backup file could not be read.');
    } finally { event.target.value = ''; }
  });

  $('#reminder-button').addEventListener('click', async () => {
    if (!('Notification' in window)) {
      showToast('Browser notifications aren’t available here.');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        showToast('Reminders are on while Loop is open.');
        checkReminders();
      } else showToast('Notifications are turned off in your browser.');
    } catch { showToast('Could not enable browser reminders.'); }
  });

  const notified = new Set();
  function checkReminders() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const today = dateOnly();
    links.filter(link => !link.done && link.due && link.due <= today && !notified.has(link.id)).forEach(link => {
      try {
        new Notification('Loop · time to pick this back up', { body: link.action || link.reason || titleFor(link) });
        notified.add(link.id);
      } catch { /* Browser or OS notification failures can be retried on the next check. */ }
    });
  }
  checkReminders();
  setInterval(checkReminders, 60000);

  window.addEventListener('storage', event => {
    if (event.key === WORKSPACES_KEY || event.key === null) {
      const result = event.key === WORKSPACES_KEY && event.newValue ? parseWorkspace(event.newValue) : readWorkspace();
      if (result.error) {
        setSaveStatus(false);
        showToast('Browser storage could not be read.');
        return;
      }
      applyWorkspaceState(result);
      if (result.skipped) showToast('Some invalid workspace data from another tab was ignored.');
      else if (event.key === null) showToast('Browser storage changed in another tab.');
    }
    if (event.key === THEME_KEY || event.key === null) {
      let theme = event.key === THEME_KEY ? event.newValue : 'light';
      if (event.key === null) {
        try { theme = localStorage.getItem(THEME_KEY) || 'light'; } catch { theme = 'light'; }
      }
      setTheme(theme === 'dark' ? 'dark' : 'light');
    }
  });

  $('#date-label').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase();
  render();
  if (initialWorkspace.error) {
    setSaveStatus(false);
    showToast('Workspace storage could not be read. Saving may be unavailable.');
  }
  else if (initialWorkspace.skipped) showToast(`Ignored ${initialWorkspace.skipped} invalid saved workspace ${initialWorkspace.skipped === 1 ? 'entry' : 'entries'}.`);
})();
