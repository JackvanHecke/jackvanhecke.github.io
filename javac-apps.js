/* App-carrousel op /javac/. Elke app: een flow van schermen. Een scherm is een echte
   schermafbeelding (shot) of een eigen ontwerp in HTML (ui: hero, rijen, chips).
   Omschrijvingen komen van de homepage; nieuwe schermafbeeldingen in /javac-apps/screens/. */
(() => {
  const S = '/javac-apps/screens/';
  const ui = (h, r, c) => ({ h, r, c });
  const APPS = [
    {id:'forma', name:'forma', kind:'Running coach', c:'#e0592a', tags:['SwiftUI','WidgetKit','Garmin FIT','HealthKit'],
     desc:'The coach next to your Garmin. It reads the raw per-second data from the watch and a smart scale, then says in plain words how recovered you are, what to run today and why.',
     flow:[{t:'Today',s:'The workout and why',shot:S+'forma-1-vandaag.jpg'},
           {t:'Body',s:'Weight, fat and muscle',shot:S+'forma-2-lichaam.jpg'},
           {t:'Plan',s:'The week, on the watch',shot:S+'forma-3-plan.jpg'}]},
    {id:'dispatch', name:'Dispatch', kind:'Travel & social', c:'#2c5b4c', tags:['Expo','Supabase RLS','expo-camera','Background location'],
     desc:'A travel journal that doubles as a social feed. Post from the road and pick who sees it, while your route and the towns you pass fill the log by themselves.',
     flow:[{t:'My trip',s:'Today on the road',shot:S+'dispatch-1-reis.jpg'},
           {t:'Social',s:'Friends on the road',shot:S+'dispatch-2-social.jpg'},
           {t:'Travel log',s:'Route, places, kilometres',shot:S+'dispatch-3-log.jpg'}]},
    {id:'atlas', name:'Atlas', kind:'Events & meetups', c:'#1f6f66', tags:['SwiftUI','MapKit','Supabase RLS'],
     desc:'What’s on in Leuven, filtered on your interests, budget and distance. Going? Open a small group with free spots and the group chat does the rest.',
     flow:[{t:'For you',s:'Picks for today',shot:S+'atlas-1-voorjou.jpg'},
           {t:'Map',s:'What’s around you',shot:S+'atlas-2-kaart.jpg'},
           {t:'Together',s:'Groups and requests',shot:S+'atlas-3-samen.jpg'}]},
    {id:'vana', name:'vana', kind:'Habit tracker', c:'#4860f0', tags:['Expo','Swift WidgetKit','Supabase'],
     desc:'Cutting down on nicotine with daily goals, streaks and statistics. Three tracking modes, 40+ brands, native widgets and a leaderboard for friends.',
     flow:[{t:'Today',s:'Count and daily goal',shot:S+'vana-1-vandaag.jpg'},
           {t:'Statistics',s:'Use per day',shot:S+'vana-2-stats.jpg'},
           {t:'Log',s:'Pick a brand',shot:S+'vana-3-loggen.jpg'}]},
    {id:'lumina', name:'Lumina', kind:'Skincare routine', c:'#d9668f', tags:['Expo','expo-camera','Open Beauty Facts'],
     desc:'Tells you which skincare product to use and when, with live search across thousands of real products by name, brand or barcode.',
     flow:[{t:'Routine',s:'Today’s steps',shot:S+'lumina-1-routine.jpg'},
           {t:'Discover',s:'Search by category',shot:S+'lumina-2-ontdek.jpg'},
           {t:'Product',s:'When and how to use it',shot:S+'lumina-3-product.jpg'}]},
    {id:'vigor', name:'Vigor', kind:'Supplements', c:'#189060', tags:['Expo','Supabase','expo-notifications'],
     desc:'A daily supplement checklist with barcode lookup, per-weekday reminders and a progress log.',
     flow:[{t:'Today',s:'Your stack',shot:S+'vigor-1-vandaag.jpg'},
           {t:'Supplements',s:'Everything you take',shot:S+'vigor-2-supplementen.jpg'},
           {t:'Details',s:'Dose and reminder',shot:S+'vigor-3-detail.jpg'}]},
    {id:'culina', name:'Culina', kind:'Cookbook', c:'#a86048', tags:['Expo SDK 54','Supabase RLS','iOS · Android'],
     desc:'Your own cookbook, page by page. It knows what you can make with what’s in the house and lets you share pages with the people you cook for.',
     flow:[{t:'Cookbook',s:'Your pages',shot:S+'culina-1-kookboek.jpg'},
           {t:'Recipe',s:'Ingredients and steps',shot:S+'culina-2-recept.jpg'},
           {t:'At the table',s:'What friends cooked',shot:S+'culina-3-aantafel.jpg'}]},
    {id:'simplesave', name:'Simple Save', kind:'Savings goals', c:'#3b7a12', tags:['Expo SDK 54','Offline'],
     desc:'Set a goal, add money as you save and watch it fill up. No account — everything stays on the phone.',
     flow:[{t:'Goals',s:'What you save for',shot:S+'simplesave-1-doelen.jpg'},
           {t:'Add money',s:'Put something aside',shot:S+'simplesave-2-inleggen.jpg'},
           {t:'Progress',s:'How far you are',shot:S+'simplesave-3-doel.jpg'}]},
    {id:'halo', name:'Halo', kind:'NFC tool', c:'#1D1D1F', tags:['Expo SDK 54','react-native-nfc-manager','NDEF'],
     desc:'Reads, writes, copies, erases and locks NFC tags, including the ring on your finger, with haptic feedback on every action.',
     mock:true,
     flow:[{t:'Scan',s:'What is on the tag',shot:S+'halo-1-scan.jpg'},
           {t:'Write',s:'A link, text or contact',shot:S+'halo-2-write.jpg'},
           {t:'History',s:'Everything you read and wrote',shot:S+'halo-3-history.jpg'}]},
    {id:'ludus', name:'Ludus', kind:'Learn to code', c:'#4830d8', tags:['Expo SDK 54','TypeScript','Offline'],
     desc:'Short daily coding lessons in ten languages plus interview prep, each in three levels, ending in a test and a shareable certificate.',
     flow:[{t:'Today',s:'Your next lesson',shot:S+'ludus-1-today.jpg'},
           {t:'Exercise',s:'What does this print?',shot:S+'ludus-2-oefening.jpg'},
           {t:'Courses',s:'Languages and tracks',shot:S+'ludus-3-courses.jpg'}]},
    {id:'merces', name:'Merces', kind:'Shifts & pay', c:'#8a3a6c', tags:['Expo SDK 54','Offline'],
     desc:'Start a shift and watch what you earn tick up live, with an overview per job and a full history.',
     flow:[{t:'Working',s:'Earnings, live',shot:S+'merces-1-teller.jpg'},
           {t:'Overview',s:'Per month and job',shot:S+'merces-2-overzicht.jpg'},
           {t:'History',s:'Every shift',shot:S+'merces-3-historiek.jpg'}]},
    {id:'tempo', name:'Tempo', kind:'Running plan', c:'#c7e83a', tags:['Expo SDK 54','Offline'],
     desc:'A ten-week running plan toward your goal time, with every session explained and a coach briefing you can adjust.',
     flow:[{t:'Plan',s:'The week ahead',shot:S+'tempo-1-home.jpg'},
           {t:'Workout',s:'Every interval',shot:S+'tempo-2-training.jpg'},
           {t:'Coach',s:'Adjust the plan',shot:S+'tempo-3-coach.jpg'}]},
    {id:'cerebrum', name:'Cerebrum', kind:'Database explorer', c:'#3d4bff', tags:['SwiftUI Canvas','Supabase','PostgreSQL'],
     desc:'A whole Supabase backend as one living 3D brain: every app a lobe, every table a neuron sized by its rows.',
     flow:[{t:'Brain',s:'Roll it like a globe',shot:S+'cerebrum-1-brein.jpg'},
           {t:'Table',s:'Rows and latest entry',shot:S+'cerebrum-2-tabel.jpg'},
           {t:'Zoom',s:'Into one app',shot:S+'cerebrum-3-zoom.jpg'}]},
  ];

  const esc = s => String(s).replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));

  function screenHTML(app, step) {
    if (step.shot) return `<img src="${step.shot}" alt="${esc(app.name)} — ${esc(step.t)} screen" loading="lazy" draggable="false">`;
    const u = step.ui;
    return `<div class="aw-ui" style="--c:${app.c}" aria-hidden="true">
      <div class="aw-sb"><span>9:41</span><span>● ● ●</span></div>
      <div class="aw-top"><span class="aw-title">${esc(step.t)}</span><img src="/javac-apps/icons/${app.id}.png" alt="" draggable="false"></div>
      <div class="aw-hero"><small>${esc(u.h[0])}</small><b>${esc(u.h[1])}</b><span>${esc(u.h[2])}</span></div>
      ${u.c ? `<div class="aw-chips">${u.c.map(x => `<i>${esc(x)}</i>`).join('')}</div>` : ''}
      <div class="aw-list">${u.r.map(([b, s]) => `<div class="aw-row"><div><b>${esc(b)}</b><span>${esc(s)}</span></div></div>`).join('')}</div>
      <div class="aw-tabs"><i></i><i></i><i></i><i></i></div>
    </div><span class="aw-island"></span>`;
  }
  const phone = (app, step) => `<div class="aw-phone"><div class="aw-screen">${screenHTML(app, step)}</div></div>`;

  const root = document.getElementById('apps');
  if (!root) return;
  const track = root.querySelector('.aw-track'), viewport = root.querySelector('.aw-viewport');
  root.querySelector('[data-count]').textContent = ['Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen','Twenty'][APPS.length] || APPS.length;
  const card = (app, i) => `<button class="aw-card" type="button" data-i="${i}" aria-label="${esc(app.name)}, ${esc(app.kind)}: open screens">
      ${phone(app, app.flow[0])}<h3>${esc(app.name)}</h3><span class="aw-kind">${esc(app.kind)}</span><p>${esc(app.desc)}</p></button>`;
  // Twee keer dezelfde rij: de lus loopt naadloos door. De kopie is onzichtbaar voor schermlezers.
  track.innerHTML = APPS.map(card).join('') + APPS.map(card).join('');
  track.querySelectorAll('.aw-card').forEach((c, n) => { if (n >= APPS.length) { c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; } });

  /* beweging: zacht vanzelf, slepen met muis of vinger, uitglijden na loslaten */
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let x = 0, v = 0, dragging = false, lastX = 0, lastT = 0, moved = 0, hover = false, idleUntil = 0, visible = true;
  const dialog = document.getElementById('app-dialog');
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  function frame(t) {
    if (visible || dragging) {
      if (!dragging) {
        x += v; v *= 0.94;
        const paused = hover || t < idleUntil || dialog.open || reduced.matches || document.body.classList.contains('paused');
        if (!paused && Math.abs(v) < 0.2) x -= 0.45;
      }
      const h = track.scrollWidth / 2;
      if (x <= -h) x += h; if (x > 0) x -= h;
      track.style.transform = `translate3d(${x}px,0,0)`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  viewport.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    dragging = true; moved = 0; lastX = e.clientX; lastT = performance.now(); v = 0;
  });
  viewport.addEventListener('pointermove', e => {
    if (!dragging) return;
    const now = performance.now(), dx = e.clientX - lastX;
    x += dx; moved += Math.abs(dx); v = dx / Math.max(1, now - lastT) * 16; lastX = e.clientX; lastT = now;
    // Pas vangen zodra er echt gesleept wordt: zo komt een gewone klik nog bij de kaart aan.
    if (moved > 6 && !viewport.hasPointerCapture(e.pointerId)) {
      viewport.setPointerCapture(e.pointerId); viewport.classList.add('dragging');
    }
  });
  function release() {
    if (!dragging) return;
    dragging = false; viewport.classList.remove('dragging'); idleUntil = performance.now() + 2500;
    setTimeout(() => { moved = 0; }, 0); // na de klik die op het loslaten volgt
  }
  viewport.addEventListener('pointerup', release);
  viewport.addEventListener('pointercancel', release);
  viewport.addEventListener('mouseenter', () => { hover = true; });
  viewport.addEventListener('mouseleave', () => { hover = false; });
  viewport.addEventListener('focusin', () => { hover = true; });
  viewport.addEventListener('focusout', () => { hover = false; });
  viewport.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    x -= e.deltaX; idleUntil = performance.now() + 2500; e.preventDefault();
  }, { passive: false });
  root.querySelectorAll('.aw-arrow').forEach(b => b.addEventListener('click', () => {
    v = -Number(b.dataset.dir) * 22; idleUntil = performance.now() + 3000;
  }));
  track.addEventListener('click', e => {
    const c = e.target.closest('.aw-card'); if (!c) return;
    if (e.detail !== 0 && moved > 6) { e.preventDefault(); return; } // detail 0 = toetsenbord
    open(APPS[c.dataset.i]);
  });

  /* pop-up met de schermen en de flow */
  let current = null, step = 0, opener = null;
  const $ = id => document.getElementById(id);
  function show(n) {
    step = (n + current.flow.length) % current.flow.length;
    $('aw-d-phone').innerHTML = phone(current, current.flow[step]);
    $('aw-d-count').textContent = `${step + 1} / ${current.flow.length}`;
    dialog.querySelectorAll('.aw-step').forEach((s, i) => s.setAttribute('aria-current', String(i === step)));
  }
  function open(app) {
    current = app; opener = document.activeElement;
    $('aw-d-icon').src = `/javac-apps/icons/${app.id}.png`;
    $('aw-d-kind').textContent = app.kind;
    $('aw-d-name').textContent = app.name;
    $('aw-d-desc').textContent = app.desc;
    $('aw-d-tags').innerHTML = app.tags.map(t => `<li>${esc(t)}</li>`).join('');
    $('aw-d-flow').innerHTML = app.flow.map((s, i) => `<li><button class="aw-step" type="button" data-n="${i}"><span class="aw-thumb">${phone(app, s)}</span><div><b>${i + 1}. ${esc(s.t)}</b><span>${esc(s.s)}</span></div></button></li>`).join('');
    $('aw-d-note').textContent = app.mock ? 'Mock-up: NFC needs a paid Apple account, so these screens show how the app works on a signed build.' : 'Screens from the app, with sample data.';
    $('aw-d-cta').href = `mailto:jackvanhecke1@gmail.com?subject=${encodeURIComponent('An app like ' + app.name)}`;
    show(0);
    dialog.showModal();
  }
  $('aw-d-flow').addEventListener('click', e => { const s = e.target.closest('.aw-step'); if (s) show(Number(s.dataset.n)); });
  dialog.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => show(step + Number(b.dataset.step))));
  dialog.querySelector('.aw-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(step + 1); if (e.key === 'ArrowLeft') show(step - 1); });
  dialog.addEventListener('close', () => { if (opener) opener.focus(); idleUntil = performance.now() + 2000; });
  const deep = APPS.find(a => location.hash === '#app-' + a.id);
  if (deep) open(deep);
})();
