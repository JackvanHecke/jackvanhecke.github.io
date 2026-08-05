/* ==========================================================================
   Cookieloze statistieken via GoatCounter.

   Wat er gemeten wordt: paginaweergaves, verwijzers, land, apparaattype, en
   de acties hieronder. Wat er NIET gebeurt: geen cookies, geen localStorage,
   geen identifier per bezoeker, geen IP-adres in de opslag. Daarom is er ook
   geen toestemmingsbanner nodig — er wordt niets op het toestel van de
   bezoeker gezet en niemand is individueel herleidbaar.

   Aanzetten: zet SITE op je GoatCounter-subdomein. Zolang het leeg is wordt
   er niets geladen en vertrekt er geen enkel verzoek.
   ========================================================================== */
(() => {
  const SITE = '';            // bv. 'jackvanhecke'  →  jackvanhecke.goatcounter.com
  if (!SITE) return;

  // Wie expliciet zegt niet gevolgd te willen worden, wordt niet geteld.
  const nav = window.navigator;
  if (nav.doNotTrack === '1' || nav.globalPrivacyControl === true || window.doNotTrack === '1') return;

  // Eigen bezoekjes tellen niet mee tijdens het ontwikkelen.
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;

  /* --- GoatCounter laden ---------------------------------------------- */
  window.goatcounter = { path: () => location.pathname + location.search };
  const s = document.createElement('script');
  s.async = true;
  s.dataset.goatcounter = `https://${SITE}.goatcounter.com/count`;
  s.src = 'https://gc.zgo.at/count.js';
  document.head.appendChild(s);

  /* Events kunnen al vallen voordat het script binnen is, dus zetten we ze
     zolang in de wachtrij. */
  const queue = [];
  let ready = false;
  s.addEventListener('load', () => {
    ready = true;
    queue.splice(0).forEach(send);
  });

  function send(hit) {
    if (!ready) { if (queue.length < 30) queue.push(hit); return; }
    try { window.goatcounter.count(hit); } catch (e) { /* geblokkeerd, geeft niet */ }
  }

  const track = (path, title) => send({ path, title, event: true });

  /* --- Welke links worden aangeklikt ---------------------------------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    const href = a.getAttribute('href') || '';

    if (href.endsWith('.pdf')) return track('cv-download', 'CV downloaded (PDF)');
    if (/github\.com/.test(href)) {
      const repo = (href.match(/github\.com\/[^/]+\/([^/?#]+)/) || [])[1];
      return track(repo ? `source/${repo}` : 'github-profile', 'GitHub link');
    }
    if (/linkedin\.com/.test(href)) return track('linkedin', 'LinkedIn link');
    if (href.startsWith('mailto:')) return track('email', 'Email link');
    if (href === 'cv.html' || href.endsWith('/cv.html')) return track('to-cv', 'Opened the CV page');
  }, { passive: true });

  /* --- Licht of donker ------------------------------------------------ */
  document.querySelector('.theme-toggle')?.addEventListener('click', () => {
    // na de klik staat het nieuwe thema al op de root
    setTimeout(() => track(`theme/${document.documentElement.dataset.theme}`, 'Theme switched'), 0);
  }, { passive: true });

  /* --- Hoe ver men leest ---------------------------------------------- */
  const depths = [25, 50, 75, 100];
  const seenDepth = new Set();
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max <= 0) return;
    const pct = (window.scrollY / max) * 100;
    for (const d of depths) {
      if (pct >= d && !seenDepth.has(d)) {
        seenDepth.add(d);
        track(`scroll/${d}`, `Scrolled ${d}%`);
      }
    }
    if (seenDepth.size === depths.length) window.removeEventListener('scroll', onScroll);
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  /* --- Welke secties men echt bekijkt ---------------------------------
     Pas tellen na twee seconden in beeld, anders telt langsscrollen mee. */
  const sections = document.querySelectorAll('main section[id]');
  if (sections.length && 'IntersectionObserver' in window) {
    const timers = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const id = entry.target.id;
        if (entry.isIntersecting) {
          if (!timers.has(id)) {
            timers.set(id, setTimeout(() => {
              track(`section/${id}`, `Read: ${id}`);
              io.unobserve(entry.target);
            }, 2000));
          }
        } else {
          clearTimeout(timers.get(id));
          timers.delete(id);
        }
      });
    }, { threshold: 0.4 });
    sections.forEach((el) => io.observe(el));
  }
})();
