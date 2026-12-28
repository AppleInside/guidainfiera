'use client';

import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { producers, wines } from '@/lib/catalog';

// Always with the dot (8.048): some browsers leave it out on four digits.
const number = (value: number) => String(value).replace(/\B(?=(\d{3})+$)/g, '.');
const stands = number(producers.length);
const labels = number(wines.length);

/** The first one is also the title in app-skeleton.tsx: nothing changes when the page arrives. */
const phrases = [
  'Cerca un vino, un vignaiolo o una regione',
  `Cerca tra ${stands} banchi, scegli tra ${labels} vini`,
  'Segna i banchi da non perdere',
  'Dai un voto ai vini che assaggi',
  'Condividi con gli amici i tuoi vini preferiti',
];
const firstPhraseTime = 1500;
const phraseTime = 4000;

/**
 * Home title whose phrases take turns, each one composed word by word. They all share one grid cell, so the search field below
 * never moves. Screen readers get one fixed sentence; with reduced motion the phrases only fade.
 * They wait while the search field is in use or the mouse is on the title (a tap is not a hover:
 * on phones it would never end).
 */
export function HomeTitle() {
  const [current, setCurrent] = useState(0);
  const hovered = useRef(false);

  useEffect(() => {
    let timer = 0;
    const next = () => {
      const searching = document.activeElement instanceof HTMLInputElement;
      if (!searching && !hovered.current) setCurrent((index) => (index + 1) % phrases.length);
      timer = window.setTimeout(next, phraseTime);
    };
    timer = window.setTimeout(next, firstPhraseTime);
    return () => window.clearTimeout(timer);
  }, []);

  const previous = (current + phrases.length - 1) % phrases.length;
  return (
    <h1 className="home-title"
      onPointerEnter={(event) => { hovered.current = event.pointerType === 'mouse'; }}
      onPointerLeave={() => { hovered.current = false; }}>
      <span className="sr-only">{phrases[0]}: {stands} banchi e {labels} vini</span>
      {phrases.map((phrase, index) => (
        <span key={phrase} className={`home-phrase ${index === current ? 'is-current' : index === previous ? 'is-past' : ''}`} aria-hidden="true">
          {phrase.split(' ').map((word, position) => (
            <Fragment key={position}>{position > 0 && ' '}<span className="home-word" style={{ '--word': position } as CSSProperties}>{word}</span></Fragment>
          ))}
        </span>
      ))}
    </h1>
  );
}
