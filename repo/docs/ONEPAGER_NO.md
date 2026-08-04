# bulkIMG / AURORA Asset Studio

## Fra idé eller CSV til ferdige, godkjente bilder – i én samlet arbeidsflyt

bulkIMG er en lokal produksjonsapp for å lage, sammenligne, forbedre, kvalitetssikre og eksportere bilder med flere AI-generatorer. Appen er utviklet for både enkeltbilder og større bildebatcher, og samler hele prosessen i ett grensesnitt: fra prompt eller eksisterende bilde til godkjente filer på maskinen eller direkte i Canva.

Appen kan brukes til blant annet spillgrafikk, produktbilder, ikoner, illustrasjoner, albumcover, annonsemateriell og andre visuelle produksjoner der man ønsker flere forslag, tydelig versjonskontroll og en effektiv godkjenningsprosess.

## Gjeldende workflow

### 1. Velg hvordan arbeidet skal starte

Brukeren kan starte på tre måter:

- **CSV Batch:** Last inn en CSV med filnavn, prompts, kategorier og seksjoner. Appen validerer innholdet, viser hvilke rader som er klare, gir advarsler og forklarer hva som må rettes.
- **Single Prompt:** Skriv én prompt direkte, velg filnavn og kategori, og sammenlign resultatet på tvers av generatorer uten å lage en CSV.
- **Edit Image:** Last opp et eget PNG-, JPG- eller WebP-bilde på opptil 20 MB og beskriv ønsket endring med vanlig tekst.

### 2. Koble til og velg AI-generatorer

Appen støtter **ChatGPT Images, Gemini, Grok, Leonardo AI og Stable Diffusion** for bildegenerering. Den kontrollerer om API-nøkler, modeller, tilganger og kvoter er tilgjengelige, og viser en tydelig status for hver leverandør. Brukeren kan oppdatere statusen etter endringer i nøkkel, tilgang eller betaling.

Ekte bilde-til-bilde-redigering av opplastede bilder støttes med **ChatGPT Images og Gemini**.

### 3. Sammenlign resultater

Den samme eksakte prompten kan sendes til flere valgte generatorer samtidig. Resultatene vises side om side med leverandør, modell, status, genereringstid og eventuell feilmelding. Brukeren kan:

- velge vinneren
- laste ned enkeltresultater
- prøve en leverandør på nytt
- lage en ny variant
- sende et resultat til Review
- fortsette med flere prompts uten å miste tidligere sammenligninger

For CSV-batcher kan den valgte vinneren brukes som generator for resten av batchen.

### 4. Generer hele batchen

Appen oppretter en varig produksjonsjobb og genererer alle klargjorte bilder. Fremdrift, aktiv fil, fullførte bilder og feil vises underveis. Jobben kan pauses, fortsettes eller stoppes, og mislykkede bilder kan forsøkes på nytt senere. Resultater og jobbstatus bevares lokalt, også når en produksjon blir avbrutt.

### 5. Gjennomgå og forbedre

Alle genererte bilder samles i **Review**. Her kan brukeren:

- velge ett eller flere bilder
- godkjenne eller avvise
- bruke **Approve selected** eller **Approve all**
- regenerere et bilde
- laste ned en bestemt variant
- åpne tidligere og nyere versjoner
- skrive en naturlig redigeringsinstruks

Ved redigering kan brukeren angi at motivets identitet, komposisjon, stil eller layout skal bevares. For ChatGPT og Gemini brukes den valgte bildeversjonen som faktisk kildebilde i neste bilde-til-bilde-redigering. Originalbildet beholdes, og hver justering lagres som en ny, sporbar versjon med original prompt, brukerens instruks, leverandør, modell og versjonsforhold.

### 6. Eksporter ferdige bilder

Godkjente bilder kan eksporteres på to måter:

- **Til denne maskinen:** Appen oppretter en ryddig bildemappe under `exports`, håndterer filnavnkollisjoner og lager en manifestfil med informasjon om eksporten.
- **Direkte til Canva:** Brukeren kobler Canva-kontoen sikkert via Canva OAuth og kan velge Google-innlogging på Canva-siden. Godkjente bilder sendes direkte til brukerens Canva-bibliotek. Kontoen kan kobles fra igjen i appen.

Det er også mulig å inkludere genererte, men ikke gjennomgåtte resultater når dette velges eksplisitt. Avviste bilder eksporteres ikke.

### 7. Finn tilbake til alt i History

History gir oversikt over batcher, enkeltprompts og bilde­redigeringer. Brukeren kan søke og filtrere på navn, kilde, status, provider, prompt, filnavn og eksport. Tidligere jobber kan åpnes i Review, gis nytt navn, eksporteres på nytt, fortsettes etter avbrudd eller slettes. Nedlastinger, beslutninger, feil, versjoner og eksportdestinasjoner er knyttet til riktig produksjonsløp.

## Resultatet

bulkIMG erstatter en fragmentert arbeidsprosess med én sammenhengende produksjonslinje:

**Importer eller skriv prompt → velg generatorer → sammenlign → generer → gjennomgå → forbedre → godkjenn → eksporter lokalt eller til Canva.**

Appen er lokal-først: genererte bilder, opplastede originaler, historikk og eksportfiler lagres på brukerens maskin. API-hemmeligheter vises ikke i historikk eller feillogger, og eksterne tjenester brukes bare når brukeren starter en relevant generering, redigering eller eksport.
