'use client';

import { ChevronLeft } from 'lucide-react';
import { TopStrip } from '@/components/top-strip';
import { Link } from '@/lib/router';
import '@/components/profile-sync-panel.css';

export function PrivacyPage() {
  return (
    <main className="document-page"><TopStrip /><article className="psp privacy-policy">
      <div className="psp-top">
        <Link className="back-link" href="/?vista=altro">
          <ChevronLeft size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>Torna alla guida</span>
        </Link>
      </div>
      <h1 className="psp-title">Privacy e dati salvati</h1>
      <p className="psp-lead">Informativa aggiornata il 27 ottobre 2026. La guida è utilizzabile senza account e senza statistiche.</p>
      <section className="psp-card">
        <h2>Gestore e contatti</h2>
        <p>Per informazioni sul trattamento e per esercitare i tuoi diritti, contatta il gestore di Guida in Fiera:
          {' '}<a href="mailto:an.mindmash@gmail.com">an.mindmash@gmail.com</a>.
          Guida in Fiera è un’app indipendente e non ufficiale. Vedi anche i
          {' '}<Link href="/termini">termini di servizio</Link>.</p>
        <h2>Uso senza profilo</h2>
        <p>Preferiti, produttori visitati, vini assaggiati e valutazioni sono salvati nel browser.
          Non vengono sincronizzati con un account finché non accedi e scegli di importarli.
          La cancellazione dei dati del browser può eliminarli. Sono memorizzazioni necessarie
          alla funzione richiesta, non un consenso alle statistiche.</p>
        <h2>Profilo facoltativo e sincronizzazione</h2>
        <p>Se crei un profilo o accedi, trattiamo l’identificativo dell’account e i tuoi elenchi
          e valutazioni per conservarli e renderli disponibili sugli altri browser e dispositivi
          sui quali accedi allo stesso account. L’importazione dei dati locali è facoltativa ed esplicita.
          Non usiamo l’account per marketing, classificazione commerciale del singolo o accesso Admin.</p>
        <p>La base giuridica è l’esecuzione del servizio di profilo e sincronizzazione che richiedi
          (art. 6, par. 1, lett. b GDPR). Rifiutare le statistiche non impedisce di creare o usare il profilo.
          I dati dell’account non sono dati anonimi.</p>
        <h2>Accesso, fornitori e dati di identità</h2>
        <p>L’autenticazione è gestita da Supabase: email, password cifrata, dati di verifica e sessione
          sono trattati dal servizio di autenticazione. Se scegli Google, Google e Supabase gestiscono
          l’accesso e i dati di profilo autorizzati nella relativa schermata.
          Il database della guida conserva l’identificativo dell’account e gli elenchi, non la password
          o i codici di accesso. Cookie e memorizzazioni di sessione servono al login.</p>
        <p>Vercel ospita il servizio; Supabase ospita il database e l’autenticazione. I fornitori possono trattare dati anche fuori
          dallo Spazio economico europeo: consulta le loro informative e le condizioni applicabili
          per luoghi, subfornitori e garanzie sui trasferimenti:
          {' '}<a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noreferrer">Vercel</a>,
          {' '}<a href="https://supabase.com/privacy" target="_blank" rel="noreferrer">Supabase</a>,
          {' '}<a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google</a>.</p>
        <h2>Conservazione, uscita e cancellazione</h2>
        <p>Gli elenchi sincronizzati restano disponibili finché non li elimini.
          In “Profilo e sincronizzazione” puoi cancellare tutti i dati sincronizzati, con conferma:
          l’account di accesso resta attivo. Uscire dal profilo non equivale a cancellarlo.
          Il browser conserva una copia separata per account e le modifiche in attesa di connessione;
          su un dispositivo condiviso cancella anche i dati del sito dal browser.</p>
        <p>Per cancellare anche l’account e richiedere la rimozione dei dati associati, scrivi al contatto
          indicato sopra. La rimozione dai backup e dai sistemi dei fornitori segue i relativi tempi
          tecnici e gli eventuali obblighi legali. I dati salvati come ospite rimangono separati.</p>
        <h2>Statistiche facoltative, separate dal profilo</h2>
        <p>Solo con il tuo consenso registriamo attività quali aperture, ricerche confermate,
          risultati numerici, esposizioni effettive a schermo, preferiti, visite dichiarate,
          assaggi, valutazioni, condivisioni avviate, clic ai siti, provenienza della campagna
          e tempo attivo. Possiamo inviare anche una fotografia dello stato salvato,
          distinta dalle nuove azioni. Il questionario è facoltativo.</p>
        <p>Usiamo un codice casuale di browser limitato all’edizione e un identificativo di sessione:
          sono pseudonimi, non persone identificate né dati automaticamente anonimi.
          Non aggiungiamo l’identificativo dell’account o l’email agli eventi statistici.
          Le attività su browser diversi restano separate nelle statistiche anche se il profilo
          sincronizza gli elenchi. Non raccogliamo GPS. Non inserire dati personali nelle ricerche.</p>
        <p>La finalità è analizzare l’utilizzo e gli interessi in forma aggregata, anche per report
          destinati all’organizzatore e agli espositori, non fornire loro cronologie individuali.
          La base giuridica è il consenso (art. 6, par. 1, lett. a GDPR), revocabile nelle
          “Preferenze statistiche” della guida senza perdere accesso o sincronizzazione.</p>
        <p>Gli eventi pseudonimi oltre 180 giorni sono eliminati alla successiva attività del servizio.
          I conteggi aggregati possono essere conservati più a lungo. Offline possono restare fino
          a 500 eventi in attesa, scartati dopo 7 giorni alla successiva attività. Il rifiuto elimina
          la coda e ferma la raccolta, senza cancellare retroattivamente i dati già ricevuti.</p>
        <h2>Pareri scritti</h2>
        <p>Se scegli di lasciarci un parere scritto, conserviamo solo il testo e la data di invio,
          senza account, email o codice del browser, per leggerlo e migliorare la guida.
          Non inserire dati personali nel testo. L’indirizzo di rete serve solo per pochi minuti
          a limitare gli invii ripetuti e non viene salvato con il parere.
          Puoi chiederne la cancellazione al contatto indicato sopra.</p>
        <h2>Sicurezza e diritti</h2>
        <p>Log tecnici e dati di richiesta possono essere trattati per erogare e proteggere il servizio,
          separatamente dagli analytics facoltativi. Non possiamo garantire anonimato ai dati di account.
          Puoi richiedere accesso, rettifica, cancellazione, limitazione, portabilità ove applicabile
          e revocare il consenso. Puoi presentare reclamo al Garante per la protezione dei dati personali.
          Non prendiamo decisioni con effetti giuridici basate esclusivamente su trattamenti automatizzati.</p>
      </section>
    </article></main>
  );
}
