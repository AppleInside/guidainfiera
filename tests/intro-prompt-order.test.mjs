import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const app = read('../src/App.tsx').replace(/\r\n/g, '\n');
const source = ts.createSourceFile('App.tsx', app,
  ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const components = new Map();
function visit(node) {
  if (ts.isJsxSelfClosingElement(node)) components.set(node.tagName.getText(source), node);
  ts.forEachChild(node, visit);
}
visit(source);
function expression(component, prop) {
  const attribute = components.get(component).attributes.properties.find(
    (attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText(source) === prop,
  );
  assert.ok(attribute?.initializer?.expression);
  return attribute.initializer.expression.getText(source);
}

const states = ['introOpen', 'installOpen', 'surveyOpen', 'registrationComplete', 'consentRequested'];
const consentVisible = new Function('analytics', 'screen', ...states,
  `return (${app.match(/const consentVisible = ([\s\S]*?);/)[1]});`);
const show = (consent, screen, open = {}) => consentVisible({ consent }, screen, ...states.map((name) => Boolean(open[name])));

test('on first access only the consent appears; guide and installation never open by themselves', () => {
  assert.equal(expression('AnalyticsConsentBanner', 'visible'), 'consentVisible');
  assert.equal(expression('IntroGuide', 'open'), 'introOpen');
  assert.equal(expression('PwaInstallPrompt', 'open'), 'installOpen');
  for (const [state, setter] of [['introOpen', 'setIntroOpen'], ['installOpen', 'setInstallOpen']]) {
    assert.ok(app.includes(`const [${state}, ${setter}] = useState(false);`));
    // The only way to open them is a button in "Altro".
    assert.equal(app.split(`${setter}(true)`).length - 1, 1);
  }
  assert.equal(expression('MorePage', 'onOpenIntro'), '() => setIntroOpen(true)');
  assert.equal(expression('MorePage', 'onInstall'), '() => setInstallOpen(true)');
  assert.equal(show(null, 'home'), true);
});

test('the consent waits on the home until a choice, and never over another panel', () => {
  for (const consent of ['accepted', 'rejected']) assert.equal(show(consent, 'home'), false);
  for (const screen of ['list', 'stand', 'personal', 'more', 'profile']) {
    assert.equal(show(null, screen), false);
    // "Preferenze statistiche" asks again on any screen.
    assert.equal(show(null, screen, { consentRequested: true }), true);
  }
  for (const panel of ['introOpen', 'installOpen', 'surveyOpen', 'registrationComplete']) {
    assert.equal(show(null, 'home', { [panel]: true }), false);
  }
});

test('installation is offered to everyone but the installed app, whatever was dismissed before', () => {
  assert.equal(expression('MorePage', 'canInstall'), '!installed');
  const install = read('../src/lib/pwa-install.ts') + read('../src/components/pwa-install-prompt.tsx');
  assert.doesNotMatch(install, /localStorage|sessionStorage/);
});

test('both answers have the same visual weight and the full text stays one touch away', () => {
  const banner = read('../src/components/analytics-consent.tsx');
  assert.match(banner, /<button type="button" onClick=\{onReject\}[^>]*>Rifiuta<\/button>\s*<button type="button" onClick=\{onAccept\}[^>]*>Acconsento<\/button>/);
  assert.match(banner, /Leggi cosa registriamo/);
  for (const promise of ['fino a 500 eventi statistici', 'più vecchi di 7 giorni', 'più vecchi di 180 giorni', 'Il rifiuto elimina anche questa coda', 'Puoi usare tutte le funzionalità della guida anche se rifiuti']) {
    assert.ok(banner.replace(/\s+/g, ' ').includes(promise), promise);
  }
});
