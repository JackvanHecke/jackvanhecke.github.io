# Playful Index — designoverdracht

## Richting en goedgekeurde keuzes
Persoonlijk portfolio voor Jack Van Hecke, full-stack developer in de regio Antwerpen. De gebruiker koos concept 05: Playful Index. Warme papierkleur, grote compacte zwarte typografie, oranjerode accenten en tastbare, versleepbare projectkaarten. Website-inhoud is Engels; overleg met Jack in het Nederlands.

Dit is een werkende statische HTML/CSS/JS-preview voor GitHub Pages. De actuele bronbestanden zijn leidend; eerdere AI-mock-ups bevatten illustratieve projectschermen en onjuiste labels. Verzin geen projectfeiten.

## Visuele basis
- Achtergrond #f5f2e9; tekst #20211e; secundaire tekst #595b54.
- Accent #ed4b23; aanvullend blauw #244cca.
- Displaylettertype Anton; lopende tekst DM Sans; metadata monospace; incidenteel Georgia voor redactionele accenten.
- Fonts zijn lokaal meegeleverd als display.woff2 en body.woff2.
- Hoofdmarges via --pad: clamp(22px,4vw,68px); --maxw: 1440px.
- Grote sectietitels, asymmetrische hero en haarlijnen. Geen generieke SaaS-layout toevoegen.

## Paginaopbouw
1. Navigatie met Work, My apps, About, CV, Contact en motionknop.
2. Hero: SERIOUS CODE. PLAYFUL MIND. met drie sleepkaarten (anima, Agora, IPitup).
3. Oranje bewegende tekststrook met BUILD / EXPERIMENT / SHIP / REPEAT en draaiende sterretjes. Drie identieke groepen vullen de volledige breedte; de lus mag nooit leeg lopen.
4. Persoonlijke introductie en vier cijferkaarten: 6 teamprojecten, 7 eigen apps, 2026 afstuderen, 4 talen. Cijfers zijn overgenomen van de oude site.
5. Teamprojecten, platform/infrastructuur, eigen apps, vroege projecten, toolkit.
6. Tijdlijn met alle oorspronkelijke opleidingen en werkervaringen; afstudeerfoto ernaast op desktop, eronder op mobiel.
7. Off the clock, contact, footer. CV en privacy zijn aparte HTML-pagina’s.

## Expliciete gebruikersfeedback die behouden moet blijven
- Alle oorspronkelijke inhoud moet behouden blijven, inclusief volledige teksten, links, opleiding, ervaring, contactgegevens, originele afstudeerfoto en CV/PDF.
- Tekst mag niet tegen randen staan. Cijferkaarten hebben 24–30px binnenruimte; vroege-projectkaarten ongeveer 26–30px.
- Tijdlijn moet overzichtelijk zijn: één verticale lijn met markeringen, vaste datumkolom op desktop, afstuderen als accent. Foto mag de tijdlijn niet verdringen.
- De vroegere lege JAVAC-pill is vervangen door een donkere compacte strip met zeven klikbare appicoontjes.
- Cijferkaarten hebben zachte verschillende kleuren en bescheiden hoverbeweging.
- Bewegende balk moet over de hele breedte gevuld en speels zijn.
- Vana is hersteld: globale .hero-card-styling botste met .m-snus .hero-card. Alle nieuwe sleepkaartregels zijn nu gescoped naar .deck .hero-card. Houd dit zo.
- Vana-preview is 180px breed, 259px hoog, met 7.5px basislettergrootte en eigen toestelrand. Geen absolute positionering op het dagoverzicht.

## Interacties en toegankelijkheid
Kaarten zijn sleepbaar en bedienbaar met knoppen/pijltjestoetsen. Explore opent de bijbehorende projectbeschrijving. Projectdetails gebruiken details/summary; zonder JS blijven beschrijvingen zichtbaar. Zoekfunctie filtert projectteksten en technologieën. Hoverkanteling, scroll-reveals en lopende tekst worden gerespecteerd door Pause motion en prefers-reduced-motion. Behoud focusstijlen, labels en responsive gedrag.

## Bronbestanden en grenzen
- index.html: alle portfolio-inhoud en HTML/CSS-appvoorbeelden.
- original.css: oorspronkelijke componentstijlen; style.css: redesign en opeenvolgende verfijningen. Let op specificiteit en naamconflicten bij verdere wijzigingen.
- interactions.js: interacties en Duolingo-datumteller.
- images/graduation.jpg: originele afstudeerfoto, niet vervangen door een gegenereerde foto.
- assets/Jack-Van-Hecke-CV.pdf: originele PDF.
- analytics.js is aanwezig maar wordt niet geladen; privacy.html vermeldt dit.
- Geen backend, npm of buildstap. Niets is gepubliceerd of gepusht vanuit deze chat.

## Validatie bij verdere wijzigingen
Controleer desktop en mobiel (375/414px), geen horizontale overflow, leesbaarheid van appvoorbeelden, de ticker over een volledige lus, kaartbediening, zoeken, details, motionknop, afbeelding/PDF en alle lokale ankers. Screenshots in reference-previews tonen eerdere gecontroleerde toestanden van afzonderlijke secties; bronbestanden zijn altijd leidend.
