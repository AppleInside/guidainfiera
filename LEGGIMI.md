# Guida ai Vignaioli in Fiera — versione Next.js

Conversione del progetto Replit "FIVI GuidaInFiera" in un'unica app **Next.js 16 (App Router) + React 19**,
pronta per Vercel, con database **Postgres su Supabase** e login **Supabase Auth** (email/password, Google opzionale).

## Cosa è cambiato rispetto a Replit

| Replit | Next.js |
|---|---|
| Frontend React + Vite + wouter (`artifacts/fivi-banco-facile`) | Pagine in `src/app/` (`/`, `/la-mia-fiera`, `/profilo`, `/registrazione-completata`, `/admin`, `/privacy`, `/sign-in`, `/sign-up`) |
| API Express (`artifacts/api-server`) | Route Handlers in `src/app/api/**/route.ts` — stessi URL `/api/...` |
| `lib/db` (Drizzle) | `src/server/db` |
| `lib/api-client-react`, `lib/api-zod` (generati da OpenAPI) | `src/lib/api-client-react`, `src/server/api-zod` (stessi import `@workspace/...` tramite alias) |
| Clerk (gestito da Replit) | Supabase Auth: `src/lib/auth.tsx` (stato utente nel browser), `src/proxy.ts` (rinnovo sessione), `src/server/supabase.ts` (utente nelle API), pagine `/sign-in`, `/sign-up`, `/reset-password`, `/auth/callback` |
| pino logger | log JSON su console (visibili nei log di Vercel) |
| `mockup-sandbox` | non portato (era solo per i mockup) |

Le viste dell'app sono renderizzate solo nel browser (come prima, era una SPA che legge `localStorage`
già al primo render); titolo, descrizione e meta per i social sono comunque nel layout server.

Il codice originale e il dump del database sono in `_replit_originale/` (esclusa da git).

## Avvio in locale (Windows)

Serve Node.js 20.9 o superiore.

```bash
cd guidainfiera-next
npm install
copy .env.example .env.local    # poi compila i valori
npm run dev                     # http://localhost:3000
```

Altri comandi: `npm run build`, `npm run typecheck`, `npm test` (47/48 test passano: quello su
"guide, consent and installation prompts" falliva già nel progetto Replit originale).

## 1. Database su Supabase (piano Free)

1. Crea un progetto su https://supabase.com (regione europea, es. Frankfurt). Annota la password del DB.
2. Importa i dati: Supabase → *SQL Editor* → incolla il contenuto di `_replit_originale/db_supabase.sql` → *Run*
   (struttura + dati delle 4 tabelle, con RLS attivo per bloccare l'accesso dalle API pubbliche di Supabase).
   `db_replit.sql` è il dump originale in formato `psql`: il SQL Editor non lo accetta (comandi `\restrict`, `COPY … FROM stdin`).
3. Prendi la connection string: *Connect* → **Transaction pooler** (porta 6543). È quella da usare come
   `DATABASE_URL` su Vercel (le funzioni serverless aprono molte connessioni brevi).

Se in futuro cambi lo schema in `src/server/db/schema`, applicalo con `npm run db:push`.

> Piano Free: 500 MB di database (questo progetto ne usa pochi KB); il progetto viene **messo in pausa dopo
> una settimana senza attività sul database** — si riattiva dalla dashboard. Durante la fiera, con l'app
> usata, non succede.

## 2. Login con Supabase Auth

Nello stesso progetto Supabase:

1. **Chiavi** – *Project Settings → API keys*: copia l'URL del progetto e la **publishable key**
   (o la vecchia *anon key*) in `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
2. **Indirizzi** – *Authentication → URL Configuration*:
   - *Site URL*: l'indirizzo pubblico (es. `https://guidainfiera.vercel.app`), in locale `http://localhost:3000`;
   - *Redirect URLs*: aggiungi `http://localhost:3000/**` e `https://<tuo-dominio>/**`.
3. **Email** – il servizio email integrato di Supabase serve solo per i test: invia **solo agli indirizzi
   dei membri del team Supabase** e pochissime email l'ora. Per gli utenti veri configura un SMTP gratuito
   (es. Brevo) in *Authentication → Emails → SMTP Settings*. Senza SMTP gli utenti non ricevono
   conferma registrazione e recupero password.
4. **Google (facoltativo)** – *Authentication → Sign In / Providers → Google*: inserisci Client ID e
   Secret creati su Google Cloud Console (redirect URI indicato da Supabase), poi metti
   `NEXT_PUBLIC_AUTH_GOOGLE=true`.
5. **Admin** – registra subito il tuo account con l'email indicata in `ADMIN_EMAIL` e conferma l'email:
   `/admin` si apre solo per quell'email verificata. Se disattivi "Confirm email", registra l'account
   admin per primo, così nessun altro può usare quell'indirizzo.

I 4 profili importati da Replit erano legati agli utenti Clerk: con Supabase Auth gli utenti sono nuovi
e ripartono con liste vuote. Le statistiche anonime restano intatte.

## 3. Pubblicazione su Vercel

1. Metti la cartella su un repository GitHub (`.gitignore` esclude già `.env*`, `node_modules` e `_replit_originale`).
2. Vercel → *Add New Project* → importa il repo (framework rilevato: Next.js, nessuna configurazione extra).
3. *Environment Variables*: copia le variabili di `.env.example` con i valori veri
   (`DATABASE_URL` = transaction pooler Supabase, URL e chiave Supabase, `ADMIN_EMAIL`, `SESSION_SECRET`).
4. *Deploy*.

> Il piano **Hobby** di Vercel è gratuito ma, secondo i termini di Vercel, è solo per uso personale e non
> commerciale. Se la guida è un lavoro per un cliente o un'attività commerciale, serve il piano Pro.

## Variabili d'ambiente

| Variabile | A cosa serve |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Login Supabase Auth |
| `NEXT_PUBLIC_AUTH_GOOGLE` | `true` per mostrare "Continua con Google" |
| `DATABASE_URL` | Postgres (Supabase) |
| `ADMIN_EMAIL` | Unica email (verificata) che può aprire `/admin` |
| `SESSION_SECRET` | Cifra la configurazione MQTT salvata nel DB |

## Note

- **MQTT**: su Replit c'era un client sempre connesso. Su Vercel non esiste un processo sempre acceso:
  il client si collega alla prima richiesta di ogni istanza. Al momento dell'export la configurazione MQTT
  era vuota, quindi la funzione non era in uso.
- Service worker / PWA (`public/sw.js`, `manifest.webmanifest`) registrati solo in produzione, come prima.
