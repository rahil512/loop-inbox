(() => {
  'use strict';
  const KEY = 'loop.links.v1';
  const THEME_KEY = 'loop.theme.v1';
  const $ = (selector) => document.querySelector(selector);
  const list = $('#link-list');
  let links = readLinks();
  let view = 'inbox';
  let filter = 'all';
  let toastTimer;

  function setTheme(theme) {
    const dark = theme === 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const button = $('#theme-button');
    button.textContent = dark ? '☼' : '☾';
    button.title = dark ? 'Use light theme' : 'Use dark theme';
    button.setAttribute('aria-label', button.title);
    document.querySelector('meta[name="theme-color"]').content = dark ? '#242124' : '#fefdf3';
  }
  let savedTheme = 'light';
  try { savedTheme = localStorage.getItem(THEME_KEY) || 'light'; } catch { /* Theme still works for this tab. */ }
  setTheme(savedTheme);
  $('#theme-button').addEventListener('click', () => {
    const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* Keep the selected theme until this tab closes. */ }
  });

  function readLinks() { try { const value = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } }
  function persist() { localStorage.setItem(KEY, JSON.stringify(links)); }
  function escapeHtml(value='') { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function dateOnly(date = new Date()) { return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,10); }
  function normalizedUrl(value) { const url = new URL(value); if (!['http:','https:'].includes(url.protocol)) throw new Error('Please use a link that starts with http or https.'); return url; }
  function showToast(message) { const node = $('#toast'); node.textContent = message; node.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('show'), 2500); }
  function dayLabel(link) { if (!link.due) return 'No reminder'; const today = dateOnly(); if (link.due < today) return 'Overdue · ' + formatDate(link.due); if (link.due === today) return 'Due today'; return 'Pick up · ' + formatDate(link.due); }
  function formatDate(value) { return new Date(value + 'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'}); }
  function hostName(link) { try { return new URL(link.url).hostname.replace(/^www\./,''); } catch { return link.url; } }
  function titleFor(link) { return link.title || hostName(link); }
  function getVisible() {
    const query = $('#search-input').value.trim().toLowerCase();
    return links.filter(link => {
      const today = dateOnly();
      if (view === 'today' && (link.done || link.due !== today)) return false;
      if (view === 'upcoming' && (link.done || !link.due || link.due <= today)) return false;
      if (view === 'done' && !link.done) return false;
      if (view === 'inbox' && link.done) return false;
      if (filter === 'today' && link.due !== today) return false;
      if (filter === 'overdue' && (!link.due || link.due >= today || link.done)) return false;
      if (filter === 'no-date' && link.due) return false;
      const haystack = [link.title, link.url, link.reason, link.action].join(' ').toLowerCase();
      return !query || haystack.includes(query);
    }).sort((a,b) => (a.done - b.done) || ((a.due || '9999').localeCompare(b.due || '9999')) || (b.createdAt-a.createdAt));
  }
  function render() {
    const today = dateOnly();
    const labels = {inbox:['Inbox','Good links deserve a next step. Give yours one.'],today:['Today','A small, doable list for right now.'],upcoming:['Upcoming','Future you left a few useful breadcrumbs.'],done:['Done','Look at all the things you came back for.']};
    $('#page-title').innerHTML = `${labels[view][0]}<span class="title-period">.</span>`; $('#crumb-view').textContent = labels[view][0]; $('#page-subtitle').textContent = labels[view][1];
    $('#inbox-count').textContent = links.filter(x=>!x.done).length; $('#today-count').textContent = links.filter(x=>!x.done&&x.due===today).length;
    const items = getVisible(); $('#visible-count').textContent = items.length; $('#list-heading').firstChild.textContent = view==='inbox'?'Your links ':labels[view][0]+' ';
    $('#list-caption').textContent = view==='inbox'?'THE THREADS YOU WANT TO PICK BACK UP':'';
    list.innerHTML = items.map(link => {
      const dueClass = !link.due ? '' : link.due < today ? ' overdue' : link.due === today ? ' today' : '';
      const favicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostName(link))}&sz=64`;
      return `<article class="link-card" data-id="${escapeHtml(link.id)}"><div class="site-thumb"><img src="${favicon}" alt="" onerror="this.remove()"><span>${escapeHtml(hostName(link).slice(0,1).toUpperCase())}</span></div><div class="card-main"><a class="card-title" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(titleFor(link))}</a><div class="card-domain">${escapeHtml(hostName(link))}</div><div class="card-context">${link.reason?`<span class="reason-chip">${escapeHtml(link.reason)}</span>`:''}${link.action?`<span class="action-text">${escapeHtml(link.action)}</span>`:''}</div></div><div class="card-meta"><span class="due-label${dueClass}">${escapeHtml(dayLabel(link))}</span><div class="card-actions"><button data-action="done" title="${link.done?'Restore':'Mark done'}">${link.done?'↶':'✓'}</button><button data-action="details" title="View details">···</button><button data-action="delete" title="Delete link">×</button></div></div></article>`;
    }).join('');
    $('#empty-state').hidden = items.length > 0; list.hidden = items.length === 0;
    $('#empty-title').textContent = links.length===0?'A little breathing room.':view==='today'?'Nothing due today.':view==='upcoming'?'Clear skies ahead.':view==='done'?'Your next win is waiting.':'No links match that search.';
    $('#empty-copy').textContent = links.length===0?'Nothing here yet. Save the first link you don’t want to lose.':view==='today'?'Enjoy the space, or pull a saved link into today.':'Try another view, or save a link worth revisiting.';
    $('#empty-cta').hidden = view==='done' || links.length>0;
  }
  function clearForm() { $('#capture-form').reset(); $('#due-label').textContent = 'Remind me'; }
  $('#capture-form').addEventListener('submit', async event => {
    event.preventDefault();
    let url; try { url = normalizedUrl($('#url-input').value.trim()); } catch (error) { showToast(error.message || 'That link doesn’t look right.'); return; }
    const link = {id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), url:url.href, title:'', reason:$('#reason-input').value.trim(), action:$('#action-input').value.trim(), due:$('#due-input').value, done:false, createdAt:Date.now()};
    links.unshift(link); persist(); clearForm(); render(); showToast('Saved. You’ll know why you kept it.');
    try { const response = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(link.url)}&data.title=true`); const data=await response.json(); if(data?.data?.title){link.title=data.data.title;persist();render();} } catch { /* Link previews are optional; capture works offline. */ }
  });
  $('#due-input').addEventListener('change', () => { $('#due-label').textContent = $('#due-input').value ? formatDate($('#due-input').value) : 'Remind me'; });
  $('.nav-list').addEventListener('click', event => { const button=event.target.closest('[data-view]'); if(!button)return; view=button.dataset.view; document.querySelectorAll('.nav-item').forEach(x=>x.classList.toggle('active',x===button)); filter='all'; $('#filter-button span:nth-child(2)').textContent='All links'; render(); });
  $('#search-input').addEventListener('input',render);
  $('#filter-button').addEventListener('click',() => { $('#filter-menu').hidden=!$('#filter-menu').hidden; });
  $('#filter-menu').addEventListener('click',event => { const button=event.target.closest('[data-filter]'); if(!button)return; filter=button.dataset.filter; $('#filter-button span:nth-child(2)').textContent=button.textContent; $('#filter-menu').hidden=true; render(); });
  document.addEventListener('click',event=>{ if(!event.target.closest('.list-controls')) $('#filter-menu').hidden=true; });
  $('#link-list').addEventListener('click',event => { const card=event.target.closest('.link-card'); if(!card)return; const link=links.find(x=>x.id===card.dataset.id); if(!link)return; const action=event.target.closest('[data-action]')?.dataset.action; if(action==='delete'){links=links.filter(x=>x.id!==link.id);persist();render();showToast('Link removed.');} if(action==='done'){link.done=!link.done;persist();render();showToast(link.done?'Nicely done.':'Back in your inbox.');} if(action==='details') openDetails(link); });
  function openDetails(link) { const dialog=$('#detail-dialog'); $('#dialog-content').innerHTML=`<div class="eyebrow">SAVED ${new Date(link.createdAt).toLocaleDateString()}</div><h3>${escapeHtml(titleFor(link))}</h3><a class="detail-link" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.url)}</a><div class="dialog-row"><span>WHY YOU SAVED IT</span>${escapeHtml(link.reason||'No note yet')}</div><div class="dialog-row"><span>NEXT STEP</span>${escapeHtml(link.action||'No next step yet')}</div><div class="dialog-row"><span>REMINDER</span>${escapeHtml(link.due?dayLabel(link):'No reminder')}</div><div class="dialog-actions"><button class="done-action" data-dialog-done="${escapeHtml(link.id)}">${link.done?'Restore to inbox':'Mark as done'}</button><button data-dialog-delete="${escapeHtml(link.id)}">Delete link</button></div>`; dialog.showModal(); }
  $('#dialog-content').addEventListener('click',event=>{const id=event.target.dataset.dialogDone||event.target.dataset.dialogDelete;if(!id)return;const link=links.find(x=>x.id===id);if(event.target.dataset.dialogDone&&link)link.done=!link.done;if(event.target.dataset.dialogDelete)links=links.filter(x=>x.id!==id);persist();$('#detail-dialog').close();render();showToast(event.target.dataset.dialogDelete?'Link removed.':link?.done?'Nicely done.':'Back in your inbox.');});
  $('#empty-cta').addEventListener('click',()=>$('#url-input').focus());
  $('#export-button').addEventListener('click',()=>{const blob=new Blob([JSON.stringify({app:'Loop',version:1,exportedAt:new Date().toISOString(),links},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`loop-backup-${dateOnly()}.json`;a.click();URL.revokeObjectURL(a.href);showToast('Backup downloaded.');});
  $('#import-input').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());const rows=Array.isArray(data)?data:data.links;if(!Array.isArray(rows))throw new Error();const valid=rows.filter(x=>{if(!x||typeof x.url!=='string'||!x.id)return false;try{normalizedUrl(x.url);return true;}catch{return false;}});links=[...valid,...links.filter(old=>!valid.some(x=>x.id===old.id))];persist();render();showToast(`Imported ${valid.length} links.`);}catch{showToast('That backup file could not be read.');}event.target.value='';});
  $('#reminder-button').addEventListener('click',async()=>{if(!('Notification'in window)){showToast('Browser notifications aren’t available here.');return;}const permission=await Notification.requestPermission();if(permission==='granted'){showToast('Reminders are on while Loop is open.');checkReminders();}else showToast('Notifications are turned off in your browser.');});
  const notified=new Set();function checkReminders(){if(!('Notification'in window)||Notification.permission!=='granted')return;const today=dateOnly();links.filter(x=>!x.done&&x.due&&x.due<=today&&!notified.has(x.id)).forEach(x=>{notified.add(x.id);new Notification('Loop · time to pick this back up',{body:x.action||x.reason||titleFor(x)});});}setInterval(checkReminders,60000);
  $('#date-label').textContent = new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}).toUpperCase();
  render();
})();
