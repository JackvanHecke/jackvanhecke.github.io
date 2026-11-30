# Lectio — design-systeem

Studentenmarktplaats voor samenvattingen. Richting: **redactioneel en warm-academisch**, maar snel en modern.
Papierkleurige achtergrond, inktzwarte serif-koppen, één elektrisch indigo als actiekleur en een
gele **markeerstift** als signatuur (alsof je zelf in je cursus aanduidt). Licht + donker thema, mobiel eerst.

## Tokens (`assets/lectio.css`, `:root`)

| Groep | Token | Licht | Donker | Gebruik |
|---|---|---|---|---|
| Vlak | `--bg` | `#F7F5F0` | `#0E0E14` | pagina |
| | `--surface` | `#FFFFFF` | `#16161F` | kaarten, panelen |
| | `--surface-2` | `#F1EEE6` | `#1E1E2A` | invoer, rustige vlakken |
| Inkt | `--ink` / `--ink-2` / `--ink-3` | `#14141B` / `#4B4B57` / `#76768A` | `#F3F1EC` / `#BDBCC8` / `#8C8B99` | tekst, secundair, meta |
| Lijn | `--line` | `#E4DFD3` | `#2A2A38` | haarlijnen |
| Merk | `--brand` / `--brand-soft` | `#3D3BF3` / `#E9E8FF` | `#8F8DFF` / `#23224A` | knoppen, links, focus |
| Signatuur | `--mark` | `#FFD84D` | `#E8C33A` | markeerstift `.hl` |
| AI laag | `--ok` / `--ok-soft` | `#12825A` / `#DDF3E9` | `#4ED39C` / `#11342A` | "grotendeels menselijk" |
| AI gemiddeld | `--warn` / `--warn-soft` | `#A35F00` / `#FFF1D6` | `#F5B54A` / `#3A2A0C` | "deels AI" |
| AI hoog | `--danger` / `--danger-soft` | `#C4352B` / `#FDE4E1` | `#FF7B6E` / `#3D1714` | waarschuwing |

Typografie: **Fraunces** (variabel, optische grootte) voor koppen en prijzen; **Inter** (variabel) voor tekst.
Beide lokaal in `fonts/` (geen Google-servers → privacyvriendelijk).
Schaal: 12 · 14 · 16 · 18 · 22 · 28 · 36 · 48 · 64 px (vloeiend via `clamp`). Cijfers: `tabular-nums`.

Ruimte: 4-puntsraster (`--s1` 4px … `--s8` 64px). Radius: `--r-sm 8` · `--r 14` · `--r-lg 22` · `--r-xl 30`.
Schaduw: `--sh-1` (rust), `--sh-2` (hover), `--sh-3` (dialogen). Beweging: 160–280 ms, `cubic-bezier(.2,.8,.2,1)`;
`prefers-reduced-motion` schakelt alles uit.

## Componenten

| Component | Klasse | Varianten / staten | Toegankelijkheid |
|---|---|---|---|
| Knop | `.btn` | `.btn-primary`, `.btn-ghost`, `.btn-soft`, `.btn-danger`, `.btn-sm`, `.btn-lg`, `[disabled]`, `.is-loading` | min. 44×44 px, zichtbare focusring |
| Invoer | `.field`, `.input`, `.select`, `.textarea` | foutstaat `.is-invalid` + `.field-error` | label altijd gekoppeld |
| Documentkaart | `.doc-card` | papierstapel met gevouwen hoek, type-etiket, AI-chip, prijs | volledige kaart is één link |
| AI-chip | `.ai-chip` | `.ai-laag`, `.ai-gemiddeld`, `.ai-hoog` | tekstlabel naast kleur (niet enkel kleur) |
| AI-meter | `.ai-meter` | ring met drie zones + score + uitleg + signalen | `role="meter"` met `aria-valuenow` |
| AI-waarschuwing | `.ai-warning` | getoond bij hoog niveau en bij verklaarde AI-hulp | `role="note"` |
| Badge | `.badge` | `.badge-brand`, `.badge-ok`, `.badge-warn`, `.badge-danger` | |
| Tabs | `.tabs` | `[aria-selected=true]` | `role=tablist/tab` |
| Dialoog | `<dialog class="modal">` | | native focus trap, Esc sluit |
| Toast | `.toast` | `.toast-ok`, `.toast-error` | `aria-live="polite"` |
| Dropzone | `.dropzone` | `.is-over`, `.has-file` | ook klik/toetsenbord |
| Tabbalk (mobiel) | `.tabbar` | actief item | iOS safe-area |
| Lege staat | `.empty` | illustratie + actie | |

## Patronen
- **Markeerstift**: `<span class="hl">woord</span>` — maximaal één per kop.
- **Prijs**: altijd Fraunces, € met komma (nl-BE), "Gratis" in groen.
- **AI-transparantie**: elke documentkaart én detailpagina toont de AI-score. Hoog = gele/rode waarschuwingsbalk,
  nooit verbergen of blokkeren (AI-gebruik mag), altijd met de disclaimer dat detectie een inschatting is.
- **Mobiel**: onderaan een tabbalk (Ontdek · Zoek · Verkoop · Bibliotheek · Account), bovenaan compacte kop.
  iPad: twee kolommen vanaf 760 px, drie vanaf 1080 px.

## Taal (NL/EN)
- De interface is in het Nederlands geschreven. In het Engels vertaalt `assets/i18n.js` de schermtekst live met het woordenboek `assets/i18n-en.js` (sleutel = Nederlandse tekst, `§` = getal/bedrag, `{0}` = opgemaakt stukje zoals `<b>`).
- Nieuwe tekst toevoegen? Zet de Engelse vertaling erbij in `i18n-en.js`. In de browserconsole toont `__i18nMisses` (in het Engels) wat nog geen vertaling heeft.
- Inhoud van gebruikers (titels, beschrijvingen, reviews, documenttekst) krijgt `translate="no"` en wordt nooit vertaald. Woorden met twee betekenissen krijgen `data-en="…"`.
- Taalkeuze: knop NL/EN in de kop, links in de footer, of `?lang=en` in de link (handig voor flyers). Wordt onthouden in de browser. Juridische pagina's: `privacy/en/`, `voorwaarden/en/`.
- De beheerhandleiding blijft bewust Nederlands.
