// Herstelpagina voor de JAVAC-apps: javacsoftware.be/herstel/?app=<account>
//
// Veiligheid, in het kort:
// - Het hersteltoken staat in het #-deel van de link. Dat gaat nooit naar de
//   webserver; deze pagina haalt het meteen uit de adresbalk en de geschiedenis.
// - Het token wordt pas gebruikt bij "Bewaar", één keer, en leeft alleen in het
//   geheugen. Daarna worden alle sessies van het account afgemeld.
// - Geen externe scripts, geen analytics, geen cookies. De CSP in herstel.html
//   laat alleen verkeer naar Supabase toe. In een frame toont de pagina niets.
// - Welke app (naam, schema) komt uitsluitend uit de vaste lijst in
//   herstel-apps.js; tekst wordt alleen als tekst gezet, nooit als HTML.
(() => {
  'use strict';
  const ENDPOINT = 'https://lpcyhwsxqrcxvttjscrd.supabase.co/auth/v1';
  const KEY = 'sb_publishable_fDP00HnZ-cU_t8eziCAzkA_8n0g0DCX';
  const PAGE = 'https://javacsoftware.be/herstel/';
  const $ = (id) => document.getElementById(id);

  const APPS = window.JAVAC_HERSTEL_APPS || {};
  function readLink() {
    const q = new URLSearchParams(location.search);
    const f = new URLSearchParams(location.hash.slice(1));
    const key = q.get('app');
    const appKey = q.getAll('app').length === 1 && Object.hasOwn(APPS, key) ? key : null;
    // De taal van de app (uit de mail of de app zelf); alleen bekende talen.
    const wanted = q.getAll('lang').length === 1 ? q.get('lang') : null;
    const linkLang = ['nl', 'en', 'da', 'de', 'fr', 'es'].includes(wanted) ? wanted : null;
    history.replaceState(null, '', location.pathname + (appKey ? '?app=' + appKey + (linkLang ? '&lang=' + linkLang : '') : ''));
    const invalid = [...q.keys()].some(k => k !== 'app' && k !== 'lang') || (q.has('app') && !appKey) || (q.has('lang') && !linkLang);
    if (!invalid && !f.toString()) return { appKey, linkLang };
    const hash = f.get('token_hash'), jwt = f.get('access_token');
    const allowed = ['type','token_hash','access_token','expires_at','expires_in','refresh_token','token_type'];
    if (invalid || (appKey && !APPS[appKey].web) ||
        [...f.keys()].some(k => !allowed.includes(k) || f.getAll(k).length !== 1) ||
        f.get('type') !== 'recovery' || f.has('token_hash') === f.has('access_token') ||
        (hash !== null && (Array.from(f).length !== 2 || !/^[a-zA-Z0-9_-]{32,200}$/.test(hash))) ||
        (jwt !== null && (jwt.length > 4096 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(jwt))))
      return { appKey, linkLang, linkError: true };
    return { appKey, linkLang, tokenHash: hash, accessToken: jwt };
  }
  let { appKey, linkLang, tokenHash, accessToken, linkError } = readLink();
  if (window.top !== window.self || (location.origin !== 'https://javacsoftware.be' &&
      !['localhost','127.0.0.1','[::1]'].includes(location.hostname))) return;
  const app = appKey ? APPS[appKey] : null;
  document.addEventListener('DOMContentLoaded', () => {
  // ── Taal: die uit de link (de taal van de app), anders die van de telefoon, anders die van de app ──
  const T = {
    nl: {
      ruleLength: 'Minstens 12 tekens', ruleMatch: 'De wachtwoorden komen overeen', sentTitle: 'Kijk in je mail.', sentBody: (e) => `Als ${e} bij een account hoort, ontvang je een eenmalige link. Kijk ook in je spammap.`, showPw: 'Toon wachtwoord', hidePw: 'Verberg wachtwoord', titleRequest: 'Wachtwoord vergeten?', titleReset: 'Nieuw wachtwoord', titleDone: 'Wachtwoord gewijzigd',
      introRequest: (n) => `Vul het e-mailadres in waarmee je inlogt bij ${n}. We mailen je een eenmalige herstellink.`,
      introReset: (n) => `Je nieuwe wachtwoord geldt voor ${n} en alle andere JAVAC-apps waarin je dit e-mailadres gebruikt.`,
      email: 'E-mailadres', send: 'Stuur herstellink', password: 'Nieuw wachtwoord', confirm: 'Herhaal het wachtwoord',
      show: 'Toon wachtwoorden', everywhere: 'Meld me overal af (aanbevolen)',
      hint: 'Minstens 12 tekens. Een zin van een paar woorden is sterk en makkelijk te onthouden.',
      save: 'Bewaar nieuw wachtwoord', busy: 'Even geduld…',
      sent: 'Als er een account bij dit adres hoort, krijg je zo een mail. Kijk ook in je spammap.',
      done: (n) => `Je kunt nu weer inloggen bij ${n} met je nieuwe wachtwoord.`,
      open: (n) => `Open ${n}`, again: 'Nieuwe herstellink aanvragen',
      invalidEmail: 'Vul een geldig e-mailadres in.', short: 'Gebruik minstens 12 tekens.', long: 'Gebruik hoogstens 72 bytes. Emoji’s en accenten kunnen meer ruimte innemen.',
      mismatch: 'De twee wachtwoorden zijn niet gelijk.', weak: 'Dit wachtwoord is te makkelijk te raden. Kies een ander.',
      expired: 'Deze link is verlopen of al gebruikt. Vraag een nieuwe aan.', rate: 'Te veel pogingen. Wacht even en probeer opnieuw.',
      wait: (s) => `Wacht nog ${s} seconden voor je een nieuwe link vraagt.`, network: 'Geen verbinding. Controleer je internet en probeer opnieuw.',
      rejected: 'Dit wachtwoord werd niet aanvaard. Kies een ander, sterker wachtwoord.', failure: 'Dit lukt nu niet. Probeer het later opnieuw.',
      footer: (n) => `${n} · Jack Van Hecke`, privacy: 'Privacy', pageTitle: 'Nieuw wachtwoord', steps: ['Vraag een herstellink aan', 'Open de mail op je toestel', 'Kies een nieuw wachtwoord'], eyebrow: 'Account herstellen',
    },
    en: {
      ruleLength: 'At least 12 characters', ruleMatch: 'Both fields match', sentTitle: 'Check your email.', sentBody: (e) => `If ${e} belongs to an account, an email with a link is on its way. It works only once.`, showPw: 'Show password', hidePw: 'Hide password', titleRequest: 'Forgot your password?', titleReset: 'Choose a new password.', titleDone: 'Done.',
      introRequest: (n) => `Enter the email address of your ${n} account. We'll send you a link to choose a new password.`,
      introReset: (n) => `For your ${n} account. The new password also works in the other JAVAC apps where you use this email address.`,
      email: 'Email address', send: 'Send the reset link', password: 'New password', confirm: 'Repeat the password',
      show: 'Show passwords', everywhere: 'Sign me out everywhere (recommended)',
      hint: 'At least 12 characters. A sentence of a few words is strong and easy to remember.',
      save: 'Save new password', busy: 'One moment…',
      sent: "If an account exists for this address, an email is on its way. Check your spam folder too.",
      done: (n) => `Your password has been changed. Open ${n} and sign in with your new password.`,
      open: (n) => `Open ${n}`, again: 'Request a new reset link',
      invalidEmail: 'Enter a valid email address.', short: 'Use at least 12 characters.', long: 'Use at most 72 characters.',
      mismatch: "The two passwords don't match.", weak: 'This password is too easy to guess. Choose another one.',
      expired: 'This link has expired or was already used. Request a new one.', rate: 'Too many attempts. Wait a moment and try again.',
      wait: (s) => `Wait ${s} more seconds before requesting a new link.`, network: 'No connection. Check your internet and try again.',
      rejected: 'This password was not accepted. Choose a different, stronger one.', failure: "This isn't working right now. Please try again later.",
      footer: (n) => `${n} · Jack Van Hecke`, privacy: 'Privacy', pageTitle: 'New password', steps: ['Request a reset link', 'Open the email', 'Choose a new password'], eyebrow: 'Account recovery',
    },
    da: {
      ruleLength: 'Mindst 12 tegn', ruleMatch: 'Begge felter ens', sentTitle: 'Tjek din mail.', sentBody: (e) => `Hvis ${e} hører til en konto, er en mail med et link på vej. Det virker kun én gang.`, showPw: 'Vis adgangskode', hidePw: 'Skjul adgangskode', titleRequest: 'Glemt din adgangskode?', titleReset: 'Vælg en ny adgangskode.', titleDone: 'Færdig.',
      introRequest: (n) => `Indtast e-mailadressen til din ${n}-konto. Du får et link til at vælge en ny adgangskode.`,
      introReset: (n) => `Til din ${n}-konto. Den nye adgangskode gælder også i de andre JAVAC-apps, hvor du bruger denne e-mail.`,
      email: 'E-mailadresse', send: 'Send nulstillingslinket', password: 'Ny adgangskode', confirm: 'Gentag adgangskoden',
      show: 'Vis adgangskoder', everywhere: 'Log mig ud overalt (anbefalet)',
      hint: 'Mindst 12 tegn. En sætning med et par ord er stærk og nem at huske.',
      save: 'Gem ny adgangskode', busy: 'Et øjeblik…',
      sent: 'Hvis der findes en konto med denne adresse, er en mail på vej. Tjek også din spammappe.',
      done: (n) => `Din adgangskode er ændret. Åbn ${n} og log ind med din nye adgangskode.`,
      open: (n) => `Åbn ${n}`, again: 'Bed om et nyt link',
      invalidEmail: 'Indtast en gyldig e-mailadresse.', short: 'Brug mindst 12 tegn.', long: 'Brug højst 72 tegn.',
      mismatch: 'De to adgangskoder er ikke ens.', weak: 'Denne adgangskode er for let at gætte. Vælg en anden.',
      expired: 'Dette link er udløbet eller allerede brugt. Bed om et nyt.', rate: 'For mange forsøg. Vent lidt, og prøv igen.',
      wait: (s) => `Vent ${s} sekunder mere, før du beder om et nyt link.`, network: 'Ingen forbindelse. Tjek dit internet, og prøv igen.',
      rejected: 'Denne adgangskode blev ikke godkendt. Vælg en anden, stærkere.', failure: 'Det virker ikke lige nu. Prøv igen senere.',
      footer: (n) => `${n} · Jack Van Hecke`, privacy: 'Privatliv', pageTitle: 'Ny adgangskode', steps: ['Bed om et link', 'Åbn mailen', 'Vælg en ny adgangskode'], eyebrow: 'Gendan konto',
    },
    de: {
      ruleLength: 'Mindestens 12 Zeichen', ruleMatch: 'Beide Felder gleich', sentTitle: 'Schau in deine Mails.', sentBody: (e) => `Wenn ${e} zu einem Konto gehört, ist eine Mail mit einem Link unterwegs. Er funktioniert nur einmal.`, showPw: 'Passwort zeigen', hidePw: 'Passwort verbergen', titleRequest: 'Passwort vergessen?', titleReset: 'Wähle ein neues Passwort.', titleDone: 'Fertig.',
      introRequest: (n) => `Gib die E-Mail-Adresse deines ${n}-Kontos ein. Du bekommst einen Link, um ein neues Passwort zu wählen.`,
      introReset: (n) => `Für dein ${n}-Konto. Das neue Passwort gilt auch in den anderen JAVAC-Apps, in denen du diese E-Mail nutzt.`,
      email: 'E-Mail-Adresse', send: 'Link senden', password: 'Neues Passwort', confirm: 'Passwort wiederholen',
      show: 'Passwörter anzeigen', everywhere: 'Überall abmelden (empfohlen)',
      hint: 'Mindestens 12 Zeichen. Ein Satz aus ein paar Wörtern ist stark und leicht zu merken.',
      save: 'Neues Passwort speichern', busy: 'Einen Moment…',
      sent: 'Wenn zu dieser Adresse ein Konto gehört, ist eine Mail unterwegs. Sieh auch im Spam-Ordner nach.',
      done: (n) => `Dein Passwort wurde geändert. Öffne ${n} und melde dich mit dem neuen Passwort an.`,
      open: (n) => `${n} öffnen`, again: 'Neuen Link anfordern',
      invalidEmail: 'Gib eine gültige E-Mail-Adresse ein.', short: 'Verwende mindestens 12 Zeichen.', long: 'Verwende höchstens 72 Zeichen.',
      mismatch: 'Die beiden Passwörter stimmen nicht überein.', weak: 'Dieses Passwort ist zu leicht zu erraten. Wähle ein anderes.',
      expired: 'Dieser Link ist abgelaufen oder wurde schon verwendet. Fordere einen neuen an.', rate: 'Zu viele Versuche. Warte kurz und versuche es erneut.',
      wait: (s) => `Warte noch ${s} Sekunden, bevor du einen neuen Link anforderst.`, network: 'Keine Verbindung. Prüfe dein Internet und versuche es erneut.',
      rejected: 'Dieses Passwort wurde nicht akzeptiert. Wähle ein anderes, stärkeres.', failure: 'Das klappt gerade nicht. Versuche es später erneut.',
      footer: (n) => `${n} · Jack Van Hecke`, privacy: 'Datenschutz', pageTitle: 'Neues Passwort', steps: ['Link anfordern', 'Mail öffnen', 'Neues Passwort wählen'], eyebrow: 'Konto wiederherstellen',
    },
    fr: {
      ruleLength: 'Au moins 12 caractères', ruleMatch: 'Les deux champs identiques', sentTitle: 'Regarde tes e-mails.', sentBody: (e) => `Si ${e} correspond à un compte, un e-mail avec un lien est en route. Il ne fonctionne qu’une fois.`, showPw: 'Afficher le mot de passe', hidePw: 'Masquer le mot de passe', titleRequest: 'Mot de passe oublié ?', titleReset: 'Choisis un nouveau mot de passe.', titleDone: "C'est fait.",
      introRequest: (n) => `Saisis l'adresse e-mail de ton compte ${n}. Tu recevras un lien pour choisir un nouveau mot de passe.`,
      introReset: (n) => `Pour ton compte ${n}. Le nouveau mot de passe vaut aussi dans les autres apps JAVAC où tu utilises cet e-mail.`,
      email: 'Adresse e-mail', send: 'Envoyer le lien', password: 'Nouveau mot de passe', confirm: 'Répète le mot de passe',
      show: 'Afficher les mots de passe', everywhere: 'Me déconnecter partout (recommandé)',
      hint: 'Au moins 12 caractères. Une phrase de quelques mots est solide et facile à retenir.',
      save: 'Enregistrer le mot de passe', busy: 'Un instant…',
      sent: 'Si un compte existe pour cette adresse, un e-mail est en route. Regarde aussi dans tes spams.',
      done: (n) => `Ton mot de passe a été changé. Ouvre ${n} et connecte-toi avec ton nouveau mot de passe.`,
      open: (n) => `Ouvrir ${n}`, again: 'Demander un nouveau lien',
      invalidEmail: 'Saisis une adresse e-mail valide.', short: 'Utilise au moins 12 caractères.', long: 'Utilise au plus 72 caractères.',
      mismatch: 'Les deux mots de passe ne sont pas identiques.', weak: 'Ce mot de passe est trop facile à deviner. Choisis-en un autre.',
      expired: 'Ce lien a expiré ou a déjà servi. Demandes-en un nouveau.', rate: 'Trop de tentatives. Attends un peu et réessaie.',
      wait: (s) => `Attends encore ${s} secondes avant de demander un nouveau lien.`, network: 'Pas de connexion. Vérifie ton internet et réessaie.',
      rejected: "Ce mot de passe n'a pas été accepté. Choisis-en un autre, plus solide.", failure: "Ça ne marche pas pour l'instant. Réessaie plus tard.",
      footer: (n) => `${n} · Jack Van Hecke`, privacy: 'Confidentialité', pageTitle: 'Nouveau mot de passe', steps: ['Demande un lien', 'Ouvre l’e-mail', 'Choisis un nouveau mot de passe'], eyebrow: 'Récupération du compte',
    },
    es: {
      ruleLength: 'Al menos 12 caracteres', ruleMatch: 'Ambos campos iguales', sentTitle: 'Revisa tu correo.', sentBody: (e) => `Si ${e} pertenece a una cuenta, te llegará un correo con un enlace. Solo funciona una vez.`, showPw: 'Mostrar contraseña', hidePw: 'Ocultar contraseña', titleRequest: '¿Has olvidado la contraseña?', titleReset: 'Elige una contraseña nueva.', titleDone: 'Listo.',
      introRequest: (n) => `Escribe el correo de tu cuenta de ${n}. Te enviaremos un enlace para elegir una contraseña nueva.`,
      introReset: (n) => `Para tu cuenta de ${n}. La contraseña nueva también sirve en las otras apps de JAVAC donde usas este correo.`,
      email: 'Correo electrónico', send: 'Enviar el enlace', password: 'Contraseña nueva', confirm: 'Repite la contraseña',
      show: 'Mostrar contraseñas', everywhere: 'Cerrar sesión en todas partes (recomendado)',
      hint: 'Al menos 12 caracteres. Una frase de unas pocas palabras es segura y fácil de recordar.',
      save: 'Guardar contraseña nueva', busy: 'Un momento…',
      sent: 'Si existe una cuenta con este correo, te llegará un mensaje. Mira también en spam.',
      done: (n) => `Tu contraseña ha cambiado. Abre ${n} e inicia sesión con la nueva contraseña.`,
      open: (n) => `Abrir ${n}`, again: 'Pedir un enlace nuevo',
      invalidEmail: 'Escribe un correo válido.', short: 'Usa al menos 12 caracteres.', long: 'Usa como máximo 72 caracteres.',
      mismatch: 'Las dos contraseñas no coinciden.', weak: 'Esta contraseña es demasiado fácil de adivinar. Elige otra.',
      expired: 'Este enlace ha caducado o ya se ha usado. Pide uno nuevo.', rate: 'Demasiados intentos. Espera un momento y vuelve a intentarlo.',
      wait: (s) => `Espera ${s} segundos más antes de pedir un enlace nuevo.`, network: 'Sin conexión. Comprueba tu internet y vuelve a intentarlo.',
      rejected: 'Esta contraseña no se ha aceptado. Elige otra más segura.', failure: 'Ahora mismo no funciona. Inténtalo más tarde.',
      footer: (n) => `${n} · Jack Van Hecke`, privacy: 'Privacidad', pageTitle: 'Contraseña nueva', steps: ['Pide un enlace', 'Abre el correo', 'Elige una contraseña nueva'], eyebrow: 'Recuperar la cuenta',
    },
  };
  const browser = (navigator.language || '').slice(0, 2).toLowerCase();
  const lang = linkLang && T[linkLang] ? linkLang : T[browser] ? browser : app && T[app.language] ? app.language : 'nl';
  // De mail bestaat in het Nederlands en het Engels.
  const mailLang = lang === 'nl' ? 'nl' : 'en';
  const t = T[lang];
  const name = app ? app.name : 'JAVAC';

  const [choose, change, native, logoutWarning] = {
    nl: ['Kies de app waarvoor je een nieuw wachtwoord wilt.', 'Andere app kiezen', 'Open de app op je eigen toestel en kies ‘Wachtwoord vergeten?’. Open de link uit de mail op datzelfde toestel.', 'Je wachtwoord is gewijzigd. Afmelden is niet bevestigd. Controleer je andere toestellen.'],
    en: ['Choose the app you need a new password for.', 'Choose another app', 'Open the app and select “Forgot password?”. Open the email link on that same device.', 'Password changed. Sign-out was not confirmed. Check your other devices.'],
    fr: ['Choisis ton application.', 'Changer d’application', 'Dans l’application, choisis « Mot de passe oublié ? ». Ouvre le lien reçu par e-mail sur le même appareil.', 'Mot de passe modifié. Déconnexion non confirmée. Vérifie tes autres appareils.'],
    de: ['Wähle deine App aus.', 'Andere App wählen', 'Wähle in der App „Passwort vergessen?“. Öffne den Link aus der E-Mail auf demselben Gerät.', 'Passwort geändert. Abmeldung nicht bestätigt. Prüfe deine anderen Geräte.'],
    es: ['Elige tu aplicación.', 'Cambiar de aplicación', 'Selecciona «¿Olvidaste tu contraseña?» en la aplicación. Abre el enlace del correo en el mismo dispositivo.', 'Contraseña cambiada. No se confirmó el cierre de sesión. Revisa tus otros dispositivos.'],
    da: ['Vælg din app.', 'Vælg en anden app', 'Vælg “Glemt adgangskode?” i appen. Åbn linket i mailen på samme enhed.', 'Adgangskode ændret. Logud blev ikke bekræftet. Tjek dine andre enheder.']
  }[lang];
  if (app) {
    $('privacy').href = '/privacy-' + app.privacy + '/';
  }
  document.documentElement.lang = lang;
  document.title = `${t.pageTitle} · JAVAC Software`;
  const text = (id, value) => { $(id).textContent = value; };
  text('switchApp', change);
  text('emailLabel', t.email); text('send', t.send);
  text('passwordLabel', t.password); text('confirmLabel', t.confirm);
  text('everywhereLabel', t.everywhere); text('save', t.save);
  text('ruleLength', t.ruleLength); text('ruleMatch', t.ruleMatch);
  $('eye').setAttribute('aria-label', t.showPw);
  text('again', t.again); text('privacy', t.privacy);
  text('eyebrow', app ? `${t.eyebrow} · ${name}` : t.eyebrow);
  t.steps.forEach((step, i) => text('step' + (i + 1), step));
  $('again').href = location.pathname + (app ? '?app=' + encodeURIComponent(appKey) + '&lang=' + lang : '');

  const status = (message, kind = '') => {
    $('status').textContent = message;
    $('banner').hidden = !message;
    $('banner').className = 'banner' + (kind === 'error' ? ' error' : '');
    $('bannerIcon').textContent = kind === 'error' ? '!' : '✓';
  };
  const show = (stage, email = '') => {
    $('page').setAttribute('data-stage', stage);
    $('request').hidden = !(stage === 'request' || stage === 'expired');
    $('reset').hidden = stage !== 'reset';
    $('doneBox').hidden = stage !== 'done';
    $('again').hidden = !(stage === 'reset' || stage === 'sent');
    text('title', stage === 'reset' ? t.titleReset : stage === 'done' ? t.titleDone : stage === 'sent' ? t.sentTitle : t.titleRequest);
    text('intro', stage === 'reset' ? t.introReset(name) : stage === 'done' ? t.done(name) : stage === 'sent' ? t.sentBody(email) : t.introRequest(name));
    $('switchApp').hidden = !app || stage !== 'request' && stage !== 'expired';
    if (!app && stage === 'expired') { $('request').hidden = true; $('switchApp').hidden = false; }
    if (!$('page').hidden) $('title').focus();
  };

  // ── Supabase ──
  class Failure extends Error { constructor(kind) { super(kind); this.kind = kind; } }
  async function api(path, { method = 'POST', body, token } = {}) {
    let response, data;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      response = await fetch(ENDPOINT + path, {
        method,
        headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        credentials: 'omit', redirect: 'error', signal: controller.signal,
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
      });
      data = await response.json().catch(() => ({}));
    } catch { throw new Failure('network'); }
    finally { clearTimeout(timeout); }
    if (!response.ok) {
      if (response.status >= 500) throw new Failure('failure');
      if (response.status === 429) throw new Failure('rate');
      if (path.startsWith('/verify') || response.status === 401 || response.status === 403) throw new Failure('expired');
      if (path === '/user') throw new Failure(/weak|pwned|leaked|short/i.test(JSON.stringify(data)) ? 'weak' : 'rejected');
      throw new Failure('failure');
    }
    return data;
  }
  const say = (error) => status(t[error && error.kind] || t.failure, 'error');

  // ── Herstellink aanvragen ──
  const COOLDOWN = 90_000;
  let nextRequest = 0;
  try { nextRequest = Number(sessionStorage.getItem('herstel.next')) || 0; } catch {}
  $('request').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('send');
    if (button.disabled || $('request').hidden || !app?.web) return;
    const email = $('email').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) return status(t.invalidEmail, 'error');
    if (Date.now() < nextRequest) return status(t.wait(Math.ceil((nextRequest - Date.now()) / 1000)), 'error');
    button.disabled = true; text('send', t.busy);
    nextRequest = Date.now() + COOLDOWN;
    try { sessionStorage.setItem('herstel.next', String(nextRequest)); } catch {}
    try {
      // Terug naar deze pagina, voor dezelfde app. Supabase aanvaardt enkel adressen uit zijn lijst.
      await api('/recover?redirect_to=' + encodeURIComponent(PAGE + (app ? '?app=' + appKey + '&lang=' + mailLang : '')), { body: { email } });
      status(''); show('sent', email);
    } catch (error) {
      // Toon nooit een fouttekst of accountgegevens van de server.
      say(error);
    } finally { button.disabled = false; text('send', t.send); }
  });

  // ── Nieuw wachtwoord ──
  $('eye').addEventListener('click', () => {
    const visible = $('eye').getAttribute('aria-pressed') !== 'true';
    $('eye').setAttribute('aria-pressed', String(visible));
    $('eye').setAttribute('aria-label', visible ? t.hidePw : t.showPw);
    for (const id of ['password', 'confirm']) $(id).type = visible ? 'text' : 'password';
  });
  const checkRules = () => {
    const p = $('password').value, c = $('confirm').value;
    $('ruleLength').classList.toggle('ok', Array.from(p).length >= 12 && new TextEncoder().encode(p).length <= 72);
    $('ruleMatch').classList.toggle('ok', p.length > 0 && p === c);
  };
  $('password').addEventListener('input', checkRules);
  $('confirm').addEventListener('input', checkRules);
  const COMMON = /^(.)\1+$|^(0123456789|1234567890|qwertyuiop|azertyuiop|password|wachtwoord|passwort|motdepasse|adgangskode|contrase)/i;
  const tries = [];
  $('reset').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('save');
    if (button.disabled || $('reset').hidden || !(tokenHash || accessToken)) return;
    const password = $('password').value;
    if (Array.from(password).length < 12) return status(t.short, 'error');
    if (new TextEncoder().encode(password).length > 72) return status(t.long, 'error');
    if (password !== $('confirm').value) return status(t.mismatch, 'error');
    if (COMMON.test(password) || password.toLowerCase().includes(name.toLowerCase())) return status(t.weak, 'error');
    const now = Date.now();
    while (tries.length && tries[0] < now - 60_000) tries.shift();
    if (tries.length >= 5) return status(t.rate, 'error');
    tries.push(now);

    button.disabled = true; text('save', t.busy); status('');
    try {
      if (!accessToken) {
        if (!tokenHash) throw new Failure('expired');
        const session = await api('/verify', { body: { token_hash: tokenHash, type: 'recovery' } });
        tokenHash = null;
        if (!session.access_token) throw new Failure('expired');
        accessToken = session.access_token;
      }
      await api('/user', { method: 'PUT', body: { password }, token: accessToken });
      // De herstelsessie mag niet blijven bestaan; "overal" meldt ook andere toestellen af.
      const scope = $('everywhere').checked ? 'global' : 'local';
      const signedOut = await api('/logout?scope=' + scope, { token: accessToken }).then(() => true, () => false);
      clearSecrets();
      status(signedOut ? '' : logoutWarning, signedOut ? '' : 'error');
      show('done');
      if (app && app.scheme) {
        const open = $('openApp');
        open.href = app.scheme + '://';
        open.textContent = t.open(name);
        open.hidden = false;
      }
    } catch (error) {
      if (error.kind === 'expired') { clearSecrets(); show('expired'); }
      say(error);
    } finally { button.disabled = false; text('save', t.save); }
  });

  function clearSecrets() {
    accessToken = tokenHash = null;
    $('reset').reset();
    $('request').reset();
    for (const id of ['password','confirm']) { $(id).value = ''; $(id).type = 'password'; }
    $('eye').setAttribute('aria-pressed', 'false');
    $('eye').setAttribute('aria-label', t.showPw);
    checkRules();
  }
  window.addEventListener('pagehide', () => {
    clearSecrets();
    $('page').hidden = true;
    text('intro', '');
  });
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  if (tokenHash || accessToken) show('reset');
  else if (!app) {
    text('title', t.titleRequest);
    text('intro', choose);
    for (const [key, brand] of Object.entries(APPS).sort((a,b) => a[1].name.localeCompare(b[1].name, lang))) {
      const link = document.createElement('a');
      link.href = '/herstel/?app=' + key + '&lang=' + lang;
      link.textContent = brand.name;
      $('choices').append(link);
    }
    $('choices').hidden = false;
  } else if (!app.web) {
    text('title', t.titleRequest);
    text('intro', native);
    text('openApp', t.open(name));
    $('openApp').href = app.scheme + '://';
    $('openApp').hidden = $('doneBox').hidden = $('switchApp').hidden = false;
  } else show(linkError ? 'expired' : 'request');
  if (linkError) status(t.expired, 'error');
  $('page').hidden = false;
  });
})();
