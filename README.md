# Guida ai Vignaioli in Fiera

Web app (PWA) per orientarsi al **Mercato dei Vini FIVI 2026**: si cerca per vino, vignaiolo o regione
e si trovano subito padiglione, corsia, stand e vini censiti di ogni banco.

## Funzionalità

- **Ricerca e consultazione** dei vignaioli espositori e dei loro vini (dati in `src/data/fivi-data.json`).
- **La mia fiera**: preferiti e percorso personale, salvati nel browser e sincronizzati sul profilo
  per chi accede.
- **Account** con Supabase Auth: email e password, Google facoltativo.
- **Condivisione**: QR code dell'app e invio di un produttore via WhatsApp.
- **Installabile come app** (PWA con service worker, attivo solo in produzione).
- **Statistiche anonime** (solo con consenso): utilizzo, ricerche, risultati visualizzati, percorsi in fiera.
- **Area admin** (`/admin`) con statistiche, ricerche effettuate, segnalazioni sui prodotti e
  configurazione MQTT.

## Stack

- **Next.js 16** (App Router) con **React 19** e TypeScript
- **Tailwind CSS 4** e componenti Radix UI / shadcn
- **Postgres su Supabase** tramite **Drizzle ORM**
- **Supabase Auth** per il login
- Pubblicazione pensata per **Vercel**

## Avvio rapido

Serve Node.js 20.9 o superiore.

```bash
npm install
cp .env.example .env.local   # su Windows (cmd): copy .env.example .env.local
npm run dev                  # http://localhost:3000
```

Compila `.env.local` con i valori del tuo progetto Supabase (vedi la tabella sotto).

| Comando | Cosa fa |
|---|---|
| `npm run dev` | Server di sviluppo |
| `npm run build` / `npm start` | Build di produzione e avvio |
| `npm run typecheck` | Controllo dei tipi TypeScript |
| `npm test` | Test (`node --test`) |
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

## Configurazione e pubblicazione

La guida completa è in [LEGGIMI.md](LEGGIMI.md): creazione del database su Supabase, configurazione di
login, email e Google, account admin e pubblicazione su Vercel.

> Il dump del database citato in LEGGIMI.md (`_replit_originale/db_supabase.sql`) non è nel repository:
> si trova solo nella copia locale del progetto.
