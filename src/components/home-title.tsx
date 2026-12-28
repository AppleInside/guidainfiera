'use client';

import { Fragment, useEffect, useState, type CSSProperties } from 'react';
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
const phraseTime = 4500;

/**
 * Home title whose phrases take turns, each one composed word by word. They all share one grid cell, so the search field below
 * never moves. Screen readers get one fixed sentence; with reduced motion the first phrase stays.
 */
export function HomeTitle({ paused }: { paused: boolean }) {
  const [current, setCurrent] = useState(0);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (paused || hovered || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setCurrent((index) => (index + 1) % phrases.length), phraseTime);
    return () => window.clearInterval(timer);
  }, [paused, hovered]);

  const previous = (current + phrases.length - 1) % phrases.length;
  return (
    <h1 className="home-title" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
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
