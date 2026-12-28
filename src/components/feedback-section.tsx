'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { MessageSquareText, Send, Star, ThumbsDown, ThumbsUp } from 'lucide-react';
import type { AnalyticsEventInput } from '@workspace/api-client-react';
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { hasSubmittedFeedback, markFeedbackSubmitted } from '@/lib/feedback-preference';

const OPINION_MIN_LENGTH = 3;
const OPINION_MAX_LENGTH = 1000;

/** "Ti è stata utile?" with its dialogs. Shown only with consent and until answered. */
export function FeedbackSection({ consented, track }: {
  consented: boolean;
  track: (event: AnalyticsEventInput) => void;
}) {
  const [showFeedbackPanel, setShowFeedbackPanel] = useState(() => !hasSubmittedFeedback());
  const [feedbackDialog, setFeedbackDialog] = useState<'rating' | 'rating-thanks' | 'opinion-ask' | 'opinion-write' | 'opinion-thanks' | null>(null);
  // Free-text opinion, saved anonymously and read in the admin panel.
  const [opinionText, setOpinionText] = useState('');
  const [opinionStatus, setOpinionStatus] = useState<'idle' | 'sending' | 'error' | 'server' | 'throttled'>('idle');
  const [opinionFlying, setOpinionFlying] = useState(false);
  const sendOpinion = async () => {
    const message = opinionText.trim();
    if (message.length < OPINION_MIN_LENGTH || opinionStatus === 'sending') return;
    setOpinionStatus('sending');
    // The text folds into a paper plane that flies away while the request runs.
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) setOpinionFlying(true);
    const flight = new Promise((resolve) => window.setTimeout(resolve, reduced ? 0 : 950));
    let outcome: 'ok' | 'error' | 'server' | 'throttled' = 'error';
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      outcome = res.ok ? 'ok' : res.status === 429 ? 'throttled' : 'server';
      if (!res.ok) console.warn('Parere non salvato: HTTP', res.status);
    } catch {
      outcome = 'error';
    }
    await flight;
    setOpinionFlying(false);
    if (outcome !== 'ok') { setOpinionStatus(outcome); return; }
    setOpinionText('');
    setOpinionStatus('idle');
    setFeedbackDialog('opinion-thanks');
  };
  const [feedbackRating, setFeedbackRating] = useState<number | null>(null);
  // "No, grazie" in the email dialog: the pieces crumble and fall, then the dialog closes.
  const [mailRuins, setMailRuins] = useState(false);
  const mailRuinsTimer = useRef<number | null>(null);
  useEffect(() => {
    if (feedbackDialog !== 'opinion-ask') {
      if (mailRuinsTimer.current !== null) window.clearTimeout(mailRuinsTimer.current);
      mailRuinsTimer.current = null;
      setMailRuins(false);
    }
  }, [feedbackDialog]);
  const dismissMailWithRuins = () => {
    if (mailRuins) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setFeedbackDialog(null); return; }
    setMailRuins(true);
    mailRuinsTimer.current = window.setTimeout(() => {
      mailRuinsTimer.current = null;
      setFeedbackDialog(null);
    }, 1250);
  };
  // "Quanto ti è stata utile?": stars fill in sequence, then thanks, then the dialog closes by itself.
  const [feedbackRatingPick, setFeedbackRatingPick] = useState<number | null>(null);
  const feedbackRatingTimer = useRef<number | null>(null);
  useEffect(() => {
    if (feedbackDialog === 'rating-thanks' || feedbackDialog === 'opinion-thanks') {
      feedbackRatingTimer.current = window.setTimeout(() => {
        feedbackRatingTimer.current = null;
        setFeedbackDialog(null);
      }, 1000);
    }
    if (feedbackDialog === null) setFeedbackRatingPick(null);
    return () => {
      if (feedbackRatingTimer.current !== null) window.clearTimeout(feedbackRatingTimer.current);
      feedbackRatingTimer.current = null;
    };
  }, [feedbackDialog]);
  const feedbackPanelVisible = showFeedbackPanel && consented;

  const handleUsefulFeedback = () => {
    markFeedbackSubmitted();
    setShowFeedbackPanel(false);
    setFeedbackRating(null);
    track({ metric: 'feedback_useful' });
    setFeedbackDialog('rating');
  };

  const handleNotUsefulFeedback = () => {
    markFeedbackSubmitted();
    setShowFeedbackPanel(false);
    track({ metric: 'feedback_not_useful' });
    setFeedbackDialog('opinion-ask');
  };

  const handleFeedbackRating = (rating: number) => {
    track({
      metric: 'feedback_rating',
      dimensionKey: `rating-${rating}`,
      label: `${rating} ${rating === 1 ? 'stella' : 'stelle'}`,
    });
    setFeedbackRating(rating);
    setFeedbackDialog('rating-thanks');
  };
  return (
    <>
      {feedbackPanelVisible && (
        <section className="feedback-card" aria-labelledby="feedback-title" data-testid="feedback-card">
          <div className="feedback-copy">
            <h2 id="feedback-title">Ti è stata utile?</h2>
          </div>
          <div className="feedback-actions" aria-label="Valuta l’app">
            <button
              className="feedback-vote"
              type="button"
              aria-label="Sì, mi è stata utile"
              onClick={handleUsefulFeedback}
              data-testid="feedback-useful"
            >
              <ThumbsUp size={16} aria-hidden="true" />
              Sì
            </button>
            <button
              className="feedback-vote"
              type="button"
              aria-label="No, non mi è stata utile"
              onClick={handleNotUsefulFeedback}
              data-testid="feedback-not-useful"
            >
              <ThumbsDown size={16} aria-hidden="true" />
              No
            </button>
          </div>
          <button
            className="contact-link"
            type="button"
            onClick={() => { setOpinionStatus('idle'); setFeedbackDialog('opinion-write'); }}
            data-testid="contact-developer"
          >
            <MessageSquareText size={15} aria-hidden="true" />
            <span>Suggerisci</span>
          </button>
        </section>
      )}
      <Dialog
        open={feedbackDialog !== null}
        onOpenChange={(open) => {
          if (!open) setFeedbackDialog(null);
        }}
      >
        <DialogContent className={`feedback-dialog-content ${mailRuins ? 'is-ruins' : ''} ${opinionFlying ? 'is-flying' : ''}`} data-testid="dialog-feedback">
          {feedbackDialog === 'rating' && (
            <>
              <DialogHeader className="feedback-dialog-header">
                <DialogTitle className="feedback-dialog-title">Quanto ti è stata utile?</DialogTitle>
                <DialogDescription className="feedback-dialog-description">
                  Scegli da 1 a 5 stelle. La valutazione viene conteggiata in forma anonima solo se hai acconsentito alle statistiche.
                </DialogDescription>
              </DialogHeader>
              <div className={`feedback-star-picker ${feedbackRatingPick ? 'rated-a' : ''}`} role="group" aria-label="Valuta da 1 a 5 stelle">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <button
                    key={rating}
                    className={`feedback-star-button ${feedbackRatingPick && rating <= feedbackRatingPick ? 'active' : ''} ${rating === feedbackRatingPick ? 'is-last' : ''}`}
                    style={{ '--i': rating - 1 } as CSSProperties}
                    type="button"
                    aria-label={`${rating} ${rating === 1 ? 'stella' : 'stelle'}`}
                    aria-pressed={feedbackRatingPick === rating}
                    data-testid={`button-feedback-rating-${rating}`}
                    onClick={() => {
                      if (feedbackRatingPick !== null) return;
                      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { handleFeedbackRating(rating); return; }
                      setFeedbackRatingPick(rating);
                      // Let the stars fill and the last one shine, then thank.
                      feedbackRatingTimer.current = window.setTimeout(() => {
                        feedbackRatingTimer.current = null;
                        handleFeedbackRating(rating);
                      }, (rating - 1) * 50 + 520);
                    }}
                  >
                    <Star size={30} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </>
          )}
          {feedbackDialog === 'rating-thanks' && (
            <>
              <DialogHeader className="feedback-dialog-header feedback-thanks" data-testid="feedback-thanks">
                <DialogTitle className="feedback-dialog-title">Grazie per la valutazione!</DialogTitle>
                <DialogDescription className="feedback-dialog-description">
                  Hai assegnato {feedbackRating ?? 0} {feedbackRating === 1 ? 'stella' : 'stelle'} alla guida.
                </DialogDescription>
              </DialogHeader>
            </>
          )}
          {feedbackDialog === 'opinion-ask' && (
            <div className={`feedback-mail ${mailRuins ? 'is-ruins' : ''}`}>
              <span className="feedback-mail-icon" aria-hidden="true"><MessageSquareText size={26} strokeWidth={1.8} /></span>
              <DialogHeader className="feedback-dialog-header feedback-mail-header">
                <DialogTitle className="feedback-dialog-title">Cosa possiamo migliorare?</DialogTitle>
                <DialogDescription className="feedback-dialog-description">
                  Grazie per la sincerità. Vuoi lasciarci un parere in due righe?
                </DialogDescription>
              </DialogHeader>
              <div className="feedback-mail-actions">
                <button
                  className="feedback-dialog-button feedback-dialog-primary"
                  type="button"
                  data-testid="button-feedback-write"
                  onClick={() => { setOpinionStatus('idle'); setFeedbackDialog('opinion-write'); }}
                >
                  <MessageSquareText size={17} aria-hidden="true" />
                  Sì, dacci il tuo parere
                </button>
                <button className="feedback-dialog-button feedback-mail-skip" type="button" data-testid="button-feedback-no-email" onClick={dismissMailWithRuins}>
                  No, grazie
                </button>
              </div>
              <p className="feedback-mail-note">Il tuo voto resta anonimo.</p>
            </div>
          )}
          {feedbackDialog === 'opinion-write' && (
            <form
              className={`feedback-mail feedback-opinion ${opinionFlying ? 'is-flying' : ''}`}
              onSubmit={(event) => { event.preventDefault(); void sendOpinion(); }}
            >
              <DialogHeader className="feedback-dialog-header feedback-mail-header">
                <DialogTitle className="feedback-dialog-title">Il tuo parere</DialogTitle>
                <DialogDescription className="feedback-dialog-description">
                  Cosa ti è mancato o cosa cambieresti?
                </DialogDescription>
              </DialogHeader>
              <div className="feedback-opinion-field">
                <textarea
                  className="feedback-opinion-input"
                  value={opinionText}
                  onChange={(event) => { setOpinionText(event.target.value.slice(0, OPINION_MAX_LENGTH)); if (opinionStatus !== 'sending') setOpinionStatus('idle'); }}
                  placeholder="Scrivi qui il tuo parere…"
                  aria-label="Il tuo parere"
                  maxLength={OPINION_MAX_LENGTH}
                  rows={5}
                  autoFocus
                  data-testid="input-feedback-opinion"
                />
                <span className="opinion-plane" aria-hidden="true"><Send size={30} strokeWidth={1.8} /></span>
                <span className="feedback-opinion-count" aria-hidden="true">{opinionText.length}/{OPINION_MAX_LENGTH}</span>
              </div>
              {opinionStatus === 'error' && <p className="feedback-opinion-error" role="alert">Invio non riuscito. Controlla la connessione e riprova.</p>}
              {opinionStatus === 'server' && <p className="feedback-opinion-error" role="alert">Il parere non è stato salvato per un problema del servizio. Riprova tra poco.</p>}
              {opinionStatus === 'throttled' && <p className="feedback-opinion-error" role="alert">Hai già inviato diversi pareri: riprova tra qualche minuto.</p>}
              <div className="feedback-mail-actions">
                <button
                  className="feedback-dialog-button feedback-dialog-primary"
                  type="submit"
                  disabled={opinionText.trim().length < OPINION_MIN_LENGTH || opinionStatus === 'sending'}
                  data-testid="button-feedback-send"
                >
                  <Send size={16} aria-hidden="true" />
                  {opinionStatus === 'sending' ? 'Invio…' : 'Invia parere'}
                </button>
                <DialogClose asChild>
                  <button className="feedback-dialog-button feedback-mail-skip" type="button" data-testid="button-feedback-cancel">
                    Annulla
                  </button>
                </DialogClose>
              </div>
            </form>
          )}
          {feedbackDialog === 'opinion-thanks' && (
            <DialogHeader className="feedback-dialog-header feedback-thanks" data-testid="feedback-opinion-thanks">
              <DialogTitle className="feedback-dialog-title">Grazie per il tuo parere!</DialogTitle>
              <DialogDescription className="feedback-dialog-description">
                Lo leggeremo con attenzione.
              </DialogDescription>
            </DialogHeader>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
