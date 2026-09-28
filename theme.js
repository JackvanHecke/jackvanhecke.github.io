/* Dag/nacht-schakelaar + de Deense streak.
   Wordt door beide pagina's geladen; alles is optioneel, dus een pagina
   zonder streak-teller of zonder knop werkt gewoon. */
(() => {
  const root = document.documentElement;

  /* --- Thema ---------------------------------------------------------- */
  const btn = document.querySelector('.theme-toggle');

  function apply(theme, remember) {
    root.dataset.theme = theme;
    if (btn) btn.setAttribute('aria-checked', String(theme === 'dark'));
    if (remember) {
      try { localStorage.setItem('theme', theme); } catch (e) { /* privémodus */ }
    }
    // het wortelcanvas tekent met andere kleuren per thema
    document.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
  }

  apply(root.dataset.theme || 'dark', false);

  if (btn) {
    btn.addEventListener('click', () => {
      apply(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
    });
  }

  // Volg het systeem zolang er nog niets zelf gekozen is.
  const system = window.matchMedia('(prefers-color-scheme: light)');
  system.addEventListener('change', (e) => {
    let chosen = null;
    try { chosen = localStorage.getItem('theme'); } catch (err) { /* niets */ }
    if (!chosen) apply(e.matches ? 'light' : 'dark', false);
  });

  /* --- Duolingo: dagen Deens ------------------------------------------ */
  /* Op 1 augustus 2026 stond de teller op 682 dagen. Vanaf dat ankerpunt
     telt de pagina zelf verder, zodat ik dit nooit meer hoef bij te werken.
     (Optimistisch, ja. Vraag de uil.) */
  const ANCHOR_DAY = Date.UTC(2026, 7, 1);   // maanden zijn 0-based
  const ANCHOR_STREAK = 682;
  const DAY = 86400000;

  const el = document.getElementById('streak-days');
  if (el) {
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const days = ANCHOR_STREAK + Math.round((today - ANCHOR_DAY) / DAY);
    el.textContent = days.toLocaleString('en-GB');
  }

  /* --- Secties laten opkomen ------------------------------------------
     .grow staat in de stylesheet onzichtbaar tot het .seen krijgt. index en
     cv doen dat zelf; de privacypagina's niet, en die bleven dus leeg op de
     kop na. Een tweede waarnemer op dezelfde sectie kan geen kwaad. */
  const grows = document.querySelectorAll('.grow:not(.seen)');
  if (!('IntersectionObserver' in window)) {
    grows.forEach((el) => el.classList.add('seen'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    grows.forEach((el) => io.observe(el));
  }

  /* --- Terug naar boven ----------------------------------------------- */
  const toTop = document.querySelector('.to-top');
  if (toTop) {
    const sync = () => toTop.classList.toggle('on', window.scrollY > window.innerHeight * 0.9);
    sync();
    window.addEventListener('scroll', sync, { passive: true });
  }

  /* --- Lange omschrijvingen inklappen op een telefoon -------------------
     Progressieve verbetering: zonder JavaScript staat alles gewoon open. */
  const narrow = window.matchMedia('(max-width: 620px)');

  function setupClamps() {
    document.querySelectorAll('.project-body > p, .project > p, .dept p').forEach((p) => {
      const btn = p.nextElementSibling?.classList?.contains('more') ? p.nextElementSibling : null;

      if (!narrow.matches) {                       // terug naar volledig op groot scherm
        p.classList.remove('clamped');
        btn?.remove();
        return;
      }
      if (btn) return;                             // al klaar

      p.classList.add('clamped');
      // past de tekst toch binnen drie regels? dan geen knop
      if (p.scrollHeight <= p.clientHeight + 2) {
        p.classList.remove('clamped');
        return;
      }

      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'more';
      more.setAttribute('aria-expanded', 'false');
      more.textContent = 'More';
      more.addEventListener('click', () => {
        const open = p.classList.toggle('clamped') === false;
        more.setAttribute('aria-expanded', String(open));
        more.textContent = open ? 'Less' : 'More';
      });
      p.insertAdjacentElement('afterend', more);
    });
  }

  setupClamps();
  narrow.addEventListener('change', setupClamps);

  /* --- Mockups laten bewegen ------------------------------------------
     Alleen in het donkere thema, en pas wanneer het toestel echt in beeld
     staat — niet al bij het laden van de pagina. Een korte vertraging maakt
     dat het voelt alsof de mockup reageert op jouw aankomst. */
  if ('IntersectionObserver' in window &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {

    const DELAY = 220;                    // ms nadat het toestel in beeld komt
    const isDark = () => document.documentElement.dataset.theme === 'dark';
    const visible = new Set();
    const timers = new Map();

    const show = (el) => { if (isDark()) el.classList.add('in-view'); };
    const hide = (el) => el.classList.remove('in-view');

    const devices = [...document.querySelectorAll('.device')];

    const live = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const el = entry.target;
        clearTimeout(timers.get(el));
        timers.delete(el);

        if (entry.isIntersecting) {
          visible.add(el);
          // staan er meerdere naast elkaar, dan komen ze na elkaar op gang
          const stagger = (devices.indexOf(el) % 3) * 130;
          timers.set(el, setTimeout(() => { show(el); timers.delete(el); }, DELAY + stagger));
        } else {
          visible.delete(el);
          hide(el);
        }
      });
    }, {
      // pas tellen als het toestel voor meer dan de helft en dicht bij het
      // midden van het scherm staat
      threshold: 0.55,
      rootMargin: '-8% 0px -12% 0px',
    });

    devices.forEach((d) => live.observe(d));

    // wisselen van thema: in het licht staat alles stil
    document.addEventListener('themechange', () => {
      if (isDark()) visible.forEach(show);
      else document.querySelectorAll('.device.in-view').forEach(hide);
    });
  }
})();
