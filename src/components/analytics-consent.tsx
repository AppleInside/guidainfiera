'use client';

import { Check, X } from 'lucide-react';
import { Link } from '@/lib/router';

export function AnalyticsConsentBanner({
  visible,
  onAccept,
  onReject,
}: {
  visible: boolean;
  onAccept: () => void;
  onReject: () => void;
}) {
  if (!visible) return null;

  return (
    <aside className="analytics-consent" role="dialog" aria-labelledby="analytics-consent-title" data-testid="analytics-consent">
      <h2 id="analytics-consent-title">Statistiche facoltative</h2>
      <div className="analytics-consent-copy" role="region" aria-label="Informazioni sulle statistiche facoltative" tabIndex={0}>
          <p>
            Solo se acconsenti, salviamo un codice casuale limitato all’edizione della fiera in questo browser per collegare le attività
            anche tra visite successive. Non è un account né un identificativo della persona: dispositivi
            diversi restano separati. Registriamo ricerche confermate e risultati numerici, esposizioni a schermo
            (almeno metà elemento per un secondo), aperture, preferiti, visite dichiarate, assaggi e voti,
            condivisioni avviate, clic ai siti dei vignaioli, eventuali tag della campagna di provenienza e
            tempo attivo (pagina visibile, inattività esclusa oltre un minuto).
            Dopo il consenso inviamo anche lo stato salvato di preferiti, visitati, assaggiati e valutazioni,
            distinguendolo dalle nuove modifiche. Gli elementi già salvati non vengono presentati come azioni avvenute in quel momento.
            Registriamo separatamente ora dell’azione e ricezione, origine nell’app, posizione del risultato
            e visibilità misurata. Se manca la connessione, fino a 500 eventi statistici possono restare
            sul dispositivo e vengono ritrasmessi senza duplicarli. Gli eventi più vecchi di 7 giorni vengono scartati
            alla successiva attività dell’app. Il rifiuto elimina anche questa coda.
            Il questionario su profilo ed esperienza è facoltativo. Gli eventi statistici non contengono
            nome, email, identificativo dell’account o posizione GPS. Il profilo facoltativo è separato:
            l’accesso e gli elenchi sincronizzati servono solo a ritrovare i dati su altri dispositivi,
            anche senza consenso alle statistiche.
            I percorsi pseudonimi più vecchi di 180 giorni vengono eliminati automaticamente alla successiva attività del servizio; i conteggi aggregati
            possono restare più a lungo. Non inserire dati personali nelle ricerche.
            Puoi cambiare scelta nelle preferenze statistiche: il rifiuto interrompe la raccolta e rimuove il
            codice dal browser, senza cancellare retroattivamente i dati già inviati.
            Puoi usare tutte le funzionalità della guida anche se rifiuti.
          </p>
          <p><Link href="/privacy">Leggi l’informativa privacy completa</Link></p>
      </div>
      <div className="analytics-consent-actions">
        <button className="analytics-consent-reject" type="button" onClick={onReject} data-testid="button-reject-analytics">
          <X size={15} aria-hidden="true" />
          Rifiuta
        </button>
        <button className="analytics-consent-accept" type="button" onClick={onAccept} data-testid="button-accept-analytics">
          <Check size={15} aria-hidden="true" />
          Acconsento
        </button>
      </div>
    </aside>
  );
}