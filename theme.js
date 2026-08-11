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

  /* --- Mockups laten bewegen zodra ze in beeld komen --------------------
     De klasse gaat er weer af zodra het toestel uit beeld is: lopende
     animaties buiten het scherm kosten alleen maar batterij. */
  if ('IntersectionObserver' in window &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const live = new IntersectionObserver((entries) => {
      entries.forEach((e) => e.target.classList.toggle('in-view', e.isIntersecting));
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.25 });
    document.querySelectorAll('.device').forEach((d) => live.observe(d));
  }
})();
