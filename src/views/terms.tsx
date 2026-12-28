'use client';

import { ChevronLeft } from 'lucide-react';
import { TopStrip } from '@/components/top-strip';
import { Link } from '@/lib/router';
import '@/components/profile-sync-panel.css';

const contact = 'an.mindmash@gmail.com';

export function TermsPage() {
  return (
    <main className="document-page"><TopStrip /><article className="psp privacy-policy">
      <div className="psp-top">
        <Link className="back-link" href="/?vista=altro">
          <ChevronLeft size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>Torna alla guida</span>
        </Link>
      </div>
      <h1 className="psp-title">Termini di servizio</h1>
      <p className="psp-lead">Termini aggiornati il 22 dicembre 2026. Usando la guida accetti queste condizioni.</p>
      <section className="psp-card">
        <h2>Chi gestisce la guida</h2>
        <p>Guida in Fiera è un’app indipendente, gestita da un privato e non affiliata agli organizzatori
          della fiera né agli espositori. Per domande o segnalazioni scrivi a
          {' '}<a href={`mailto:${contact}`}>{contact}</a>.</p>

        <h2>Il servizio</h2>
        <p>La guida aiuta a trovare in fiera vignaioli, vini e stand, a salvare preferiti, visite e assaggi
          e, se lo desideri, a sincronizzarli con un profilo. È gratuita e utilizzabile senza account.
          Possiamo modificare, sospendere o interrompere funzioni del servizio in qualsiasi momento.</p>

        <h2>Dati del catalogo</h2>
        <p>Espositori, padiglioni, stand e vini sono raccolti da fonti pubbliche, in particolare dai siti
          dei produttori, e hanno valore indicativo. Possono essere incompleti, non aggiornati o cambiare
          durante la fiera: la disponibilità dei vini in fiera non è garantita. Per informazioni certe
          rivolgiti all’espositore. Se noti un errore, segnalacelo: lo correggiamo appena possibile.</p>

        <h2>Uso consentito</h2>
        <p>Puoi usare la guida per scopi personali e non commerciali. Non è consentito estrarre in modo
          automatizzato o massivo i contenuti, sovraccaricare o tentare di aggirare le protezioni del servizio,
          né usarlo per attività illecite o per inviare contenuti molesti.</p>

        <h2>Profilo facoltativo</h2>
        <p>Il profilo serve solo a ritrovare le tue liste su altri dispositivi. Sei responsabile della
          custodia delle tue credenziali; con l’accesso tramite Google valgono anche le condizioni di Google.
          Puoi cancellare i dati sincronizzati dalla sezione “Profilo e sincronizzazione” e chiedere la
          cancellazione dell’account al contatto indicato sopra.</p>

        <h2>Valutazioni e pareri</h2>
        <p>Valutazioni e pareri scritti sono facoltativi. Non inserire dati personali, contenuti offensivi,
          diffamatori o pubblicitari. Inviando un parere ci consenti di usarlo, in forma anonima, per migliorare
          la guida. Possiamo eliminare i contenuti che violano questi termini.</p>

        <h2>Marchi e contenuti</h2>
        <p>Nomi, marchi ed etichette di cantine, vini e manifestazioni appartengono ai rispettivi titolari e sono
          citati solo per identificarli. La grafica, i testi e il codice della guida non possono essere copiati
          o riutilizzati senza autorizzazione.</p>

        <h2>Consumo responsabile</h2>
        <p>La guida riguarda il vino ed è rivolta a persone maggiorenni. Bevi con moderazione e non metterti
          alla guida dopo aver bevuto.</p>

        <h2>Responsabilità</h2>
        <p>Il servizio è offerto così com’è, senza garanzia di disponibilità continua o di assenza di errori.
          Nei limiti consentiti dalla legge, il gestore non risponde di danni derivanti dall’uso della guida
          o da informazioni del catalogo non corrette. Restano salvi i diritti che la legge riconosce ai
          consumatori e che non possono essere limitati.</p>

        <h2>Privacy</h2>
        <p>Il trattamento dei dati personali è descritto nell’<Link href="/privacy">informativa privacy</Link>.</p>

        <h2>Modifiche e legge applicabile</h2>
        <p>Possiamo aggiornare questi termini: la data in alto indica l’ultima versione, e le modifiche
          valgono dalla pubblicazione. Si applica la legge italiana; per i consumatori è competente il
          foro del luogo di residenza o domicilio.</p>
      </section>
    </article></main>
  );
}
