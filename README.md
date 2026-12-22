# Guida in Fiera

Web app (PWA) per orientarsi al **Mercato dei Vini 2026**: si cerca per vino, vignaiolo o regione
e si trovano subito padiglione, corsia, stand e vini censiti di ogni banco.

## Piattaforme utilizzate

| Piattaforma | A cosa serve |
|---|---|
| **GitHub** | Codice sorgente: [AppleInside/guidainfiera](https://github.com/AppleInside/guidainfiera) |
| **Vercel** | Deploy e hosting dell'app: pubblica automaticamente ogni push su `main` |
| **Supabase** | Database Postgres e autenticazione degli utenti (Supabase Auth) |
| **Hostinger** | Dominio: registrazione e DNS, puntati su Vercel |

## Funzionalità

- **Ricerca e consultazione** dei vignaioli espositori e dei loro vini (dati in `src/data/catalogo.json`).
- **La mia fiera**: preferiti e percorso personale, salvati nel browser e sincronizzati sul profilo
  per chi accede.
- **Account** con Supabase Auth: email e password, oppure accesso con Google.
- **Condivisione**: QR code dell'app e invio di un produttore via WhatsApp.
- **Installabile come app** (PWA con service worker, attivo solo in produzione).
- **Statistiche anonime** (solo con consenso): utilizzo, ricerche, risultati visualizzati, percorsi in fiera.
- **Pareri scritti** dagli utenti nell'app, anonimi, letti nell'area admin.
- **Area admin** (`/admin`) con pareri, statistiche, ricerche effettuate, segnalazioni sui prodotti e
  configurazione MQTT.

## Stack

- **Next.js 16** (App Router) con **React 19** e TypeScript
- **Tailwind CSS 4** e componenti Radix UI / shadcn
- **Postgres su Supabase** tramite **Drizzle ORM**
- **Supabase Auth** per il login

## Avvio in locale

Serve Node.js 20.9 o superiore.

```bash
npm install
cp .env.example .env.local   # su Windows (cmd): copy .env.example .env.local
npm run dev                  # http://localhost:3000
```

Compila `.env.local` con i valori del progetto Supabase (vedi [Variabili d'ambiente](#variabili-dambiente)).

| Comando | Cosa fa |
|---|---|
| `npm run dev` | Server di sviluppo |
| `npm run build` / `npm start` | Build di produzione e avvio |
| `npm run typecheck` | Controllo dei tipi TypeScript |
| `npm test` | Test (`node --test`). 47 su 48 passano: quello su "guide, consent and installation prompts" falliva già nel progetto Replit originale |
| `npm run db:push` | Applica al database lo schema in `src/server/db/schema` |

## Variabili d'ambiente

| Variabile | A cosa serve |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Login con Supabase Auth |
| `NEXT_PUBLIC_AUTH_GOOGLE` | `true` per mostrare "Continua con Google" |
| `DATABASE_URL` | Postgres Supabase (Transaction pooler, porta 6543) |
| `ADMIN_EMAIL` | Unica email verificata che può aprire `/admin` |
| `SESSION_SECRET` | Chiave per cifrare la configurazione MQTT salvata nel database |

I file `.env*` sono esclusi da git, tranne `.env.example`.

## 1. Database su Supabase

1. Crea un progetto su https://supabase.com (regione europea, es. Frankfurt). Annota la password del database.
2. Importa i dati: Supabase → *SQL Editor* → incolla il contenuto di `_replit_originale/db_supabase.sql` → *Run*
   (struttura e dati delle 4 tabelle, con RLS attivo per bloccare l'accesso dalle API pubbliche di Supabase).
   `db_replit.sql` è il dump originale in formato `psql`: il SQL Editor non lo accetta.
   **Questi file non sono nel repository**: si trovano solo nella copia locale del progetto.
3. Prendi la connection string: *Connect* → **Transaction pooler** (porta 6543). È quella da usare come
   `DATABASE_URL` su Vercel (le funzioni serverless aprono molte connessioni brevi).
   Se la password contiene caratteri speciali vanno codificati (`@` → `%40`, `#` → `%23`, `/` → `%2F`…),
   come spiega la [guida di Supabase](https://supabase.com/docs/guides/database/postgres/roles#special-symbols-in-passwords).
   Va impostata **anche su Vercel** (Settings → Environment Variables), poi serve un *Redeploy*:
   senza, pareri, statistiche, sincronizzazione e admin non funzionano. Se manca, l'app prova `POSTGRES_URL`,
   creata in automatico dall'integrazione Supabase per Vercel.

Se cambi lo schema in `src/server/db/schema`, applicalo con `npm run db:push`.

> Piano Free: 500 MB di database (questo progetto ne usa pochi KB). Il progetto viene **messo in pausa dopo
> una settimana senza attività sul database** e si riattiva dalla dashboard. Durante la fiera, con l'app
> in uso, non succede.

## 2. Autenticazione con Supabase Auth

Nello stesso progetto Supabase:

1. **Chiavi** – *Project Settings → API keys*: copia l'URL del progetto e la **publishable key**
   (o la vecchia *anon key*) in `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
2. **Indirizzi** – *Authentication → URL Configuration*:
   - *Site URL*: il dominio pubblico (quello di Hostinger, es. `https://www.tuodominio.it`); in locale `http://localhost:3000`;
   - *Redirect URLs*: aggiungi `http://localhost:3000/**`, `https://<tuo-dominio>/**` e, se serve,
     l'indirizzo `*.vercel.app` del progetto.
3. **Email** – il servizio email integrato di Supabase serve solo per i test: invia **solo agli indirizzi
   dei membri del team Supabase** e pochissime email l'ora. Per gli utenti veri configura un SMTP
   (es. Brevo, o la casella email di Hostinger) in *Authentication → Emails → SMTP Settings*. Senza SMTP
   gli utenti non ricevono la conferma della registrazione né il recupero password.
4. **Google** – l'accesso con Google è configurato tramite **Google Cloud Console**
   ([console.cloud.google.com](https://console.cloud.google.com)), progetto con client OAuth di tipo
   *Applicazione web*:
   - *API e servizi → Schermata consenso OAuth*: tipo Esterno, nome "Guida in Fiera";
   - *API e servizi → Credenziali → ID client OAuth*: tra gli *URI di reindirizzamento autorizzati* c'è
     il callback indicato da Supabase (`https://<id-progetto>.supabase.co/auth/v1/callback`);
   - in Supabase, *Authentication → Sign In / Providers → Google*: attivo, con Client ID e Client Secret
     del client OAuth;
   - `NEXT_PUBLIC_AUTH_GOOGLE=true` (su Vercel e in `.env.local`), poi *Redeploy*: le variabili
     `NEXT_PUBLIC_` entrano nel codice al momento del build.

   Con Google l'email risulta già verificata: l'account admin può entrare direttamente.
5. **Admin** – registra subito il tuo account con l'email indicata in `ADMIN_EMAIL` e confermala:
   `/admin` si apre solo per quell'email verificata. Se disattivi "Confirm email", registra l'account
   admin per primo, così nessun altro può usare quell'indirizzo.

I 4 profili importati da Replit erano legati agli utenti Clerk: con Supabase Auth gli utenti sono nuovi
e ripartono con liste vuote. Le statistiche anonime restano intatte.

## 3. Deploy su Vercel

1. Vercel → *Add New Project* → importa il repository GitHub `AppleInside/guidainfiera`
   (framework rilevato: Next.js, nessuna configurazione extra).
2. *Settings → Environment Variables*: inserisci le variabili di `.env.example` con i valori veri.
3. *Deploy*. Da quel momento ogni push su `main` viene pubblicato in automatico, e ogni altro branch
   ottiene un'anteprima.

> Il piano **Hobby** di Vercel è gratuito ma, secondo i termini di Vercel, è solo per uso personale e non
> commerciale. Se la guida è un lavoro per un cliente o un'attività commerciale, serve il piano Pro.

## 4. Dominio su Hostinger

Il dominio è registrato su Hostinger; l'app resta ospitata su Vercel.

1. Su Vercel: progetto → *Settings → Domains* → aggiungi il dominio (es. `tuodominio.it` e `www.tuodominio.it`).
   Vercel mostra i record DNS da creare.
2. Su Hostinger: *Domini → tuodominio → DNS / Nameserver* e crea i record indicati da Vercel, di solito:
   - `A` per `@` → `76.76.21.21`
   - `CNAME` per `www` → `cname.vercel-dns.com`

   Elimina eventuali record `A` o `CNAME` già presenti per `@` e `www` (quelli predefiniti di Hostinger),
   altrimenti vanno in conflitto. Se Vercel indica valori diversi, usa quelli.
3. Attendi la propagazione (da pochi minuti a qualche ora): Vercel segna il dominio come valido e
   genera il certificato HTTPS da solo.
4. Aggiorna *Site URL* e *Redirect URLs* su Supabase con il nuovo dominio (vedi punto 2).

## Struttura

```
src/
  app/          pagine (/, /la-mia-fiera, /profilo, /admin, /privacy, /sign-in, ...) e API in app/api
  components/   componenti dell'interfaccia (ui/ = componenti base shadcn)
  data/         dati di vignaioli e vini
  hooks/, lib/  logica lato client, client API, autenticazione
  server/       database (Drizzle), validazione delle API (zod), utilità server
  views/        viste admin, privacy, 404
  proxy.ts      rinnovo della sessione Supabase
public/         icone, manifest PWA, service worker
tests/          test Node
openapi.yaml    specifica delle API
```

## Origine del progetto

L'app nasce come progetto Replit ("GuidaInFiera") ed è stata convertita in un'unica app Next.js:

| Replit | Next.js |
|---|---|
| Frontend React + Vite + wouter | Pagine in `src/app/` |
| API Express | Route Handlers in `src/app/api/**/route.ts`, stessi URL `/api/...` |
| `lib/db` (Drizzle) | `src/server/db` |
| `lib/api-client-react`, `lib/api-zod` (generati da OpenAPI) | `src/lib/api-client-react`, `src/server/api-zod` (stessi import `@workspace/...` tramite alias) |
| Clerk | Supabase Auth: `src/lib/auth.tsx`, `src/proxy.ts`, `src/server/supabase.ts`, pagine `/sign-in`, `/sign-up`, `/reset-password`, `/auth/callback` |
| pino logger | log JSON su console, visibili nei log di Vercel |

Le viste dell'app sono renderizzate solo nel browser (era una SPA che legge `localStorage` già al primo
render); titolo, descrizione e meta per i social sono comunque nel layout server.

## Note

- **MQTT**: su Replit c'era un client sempre connesso. Su Vercel non esiste un processo sempre acceso:
  il client si collega alla prima richiesta di ogni istanza. Al momento dell'export la configurazione MQTT
  era vuota, quindi la funzione non era in uso.
- Service worker e PWA (`public/sw.js`, `manifest.webmanifest`) sono registrati solo in produzione.
