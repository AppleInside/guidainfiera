import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { mondayOf, shiftDay, weeklyUsage } from '../src/lib/usage-week.ts';

test('weeks run Monday to Sunday across year boundaries and daylight-saving changes', () => {
  assert.equal(mondayOf('2026-10-16'), '2026-10-12');
  assert.equal(mondayOf('2026-10-18'), '2026-10-12');
  assert.equal(mondayOf('2026-10-19'), '2026-10-19');
  assert.equal(mondayOf('2027-01-01'), '2026-12-28');
  assert.equal(shiftDay('2026-10-25', 1), '2026-10-26');
  assert.equal(shiftDay('2026-03-29', -1), '2026-03-28');
  assert.equal(shiftDay('2028-02-28', 1), '2028-02-29');
});

test('weekly openings use daily totals once, zero-fill and disable out-of-period days', () => {
  const base = { day: '2026-10-12', dimensionKey: '', label: '', action: 'count', count: 10 };
  const rows = [
    { ...base, metric: 'app_open' },
    { ...base, metric: 'hourly_open', dimensionKey: '09' },
    { ...base, metric: 'hourly_activity', dimensionKey: '09', count: 3 },
    { ...base, metric: 'hourly_activity', dimensionKey: '10', count: 4 },
    { ...base, day: '2026-10-18', metric: 'app_open', count: 99 },
  ];
  const week = weeklyUsage(rows, '2026-10-12', ['2026-10-12', '2026-10-13']);
  assert.equal(week.length, 7);
  assert.equal(week[0].open, 10);
  assert.equal(week[0].act, 7);
  assert.equal(week[1].available, true);
  assert.equal(week[1].open, 0);
  assert.equal(week[6].available, false);
  assert.equal(week[6].open, 0);
  assert.equal(week[6].day, '2026-10-18');
});

test('chart starts weekly; day drill-down works by tap and keyboard with an explicit return', () => {
  const source = readFileSync(new URL('../src/components/admin-usage-panel.tsx', import.meta.url), 'utf8');
  assert.match(source, /useState<string \| null>\(null\)/);
  assert.match(source, /selectedDay !== null/);
  assert.match(source, /data-testid="select-usage-week"/);
  assert.match(source, /if \(!detail && available\) zoomDay\(weekly\[i\]\.day\)/);
  assert.match(source, /event\.key === 'Enter' \|\| event\.key === ' '/);
  assert.match(source, /setSelectedDay\(null\); setTip\(''\);[\s\S]*?data-testid="button-usage-week-back"/);
  assert.match(source, /Tabella dei dati settimanali/);
});

test('weekly visits chart stays compact and labels both bar series, including zero counts', () => {
  const source = readFileSync(new URL('../src/components/admin-usage-panel.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/components/admin-usage-panel.css', import.meta.url), 'utf8');
  assert.match(source, /'Visite della settimana'/);
  assert.doesNotMatch(source, /Accessi della settimana/);
  assert.match(source, /H = 200/);
  assert.match(css, /\.usage-week-svg \{ max-width: 560px/);
  assert.match(source, /available && <>[\s\S]*?className="usage-bar-value"[\s\S]*?\{nf\.format\(value\)\}[\s\S]*?className="usage-bar-value"[\s\S]*?\{nf\.format\(chartAct\[i\]\)\}/);
  assert.match(css, /\.usage-hour-svg \{ min-width: 1080px/);
});
