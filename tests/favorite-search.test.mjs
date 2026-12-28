import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = ts.createSourceFile('App.tsx',
  ['../src/App.tsx', '../src/components/personal-list.tsx']
    .map((path) => readFileSync(new URL(path, import.meta.url), 'utf8')).join('\n'),
  ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const elements = [];
function visit(node) {
  if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) elements.push(node);
  ts.forEachChild(node, visit);
}
visit(source);
function attribute(node, name) {
  return (node.openingElement ?? node).attributes.properties.find(
    (item) => ts.isJsxAttribute(item) && item.name.getText(source) === name,
  )?.initializer;
}
function callback(node, name, bindings) {
  const expression = attribute(node, name)?.expression;
  assert.ok(expression, `Missing ${name} callback`);
  return new Function(...Object.keys(bindings), `return (${expression.getText(source)});`)(...Object.values(bindings));
}

test('favorite magnifier searches the selected name without removing the favorite', () => {
  const button = elements.find((node) =>
    attribute(node, 'data-testid')?.getText(source).includes('button-search-favorite-'));
  assert.ok(button);
  assert.ok(attribute(button, 'aria-label'));
  const searches = [];
  const producer = { name: 'Tenuta l’Apparita' };
  callback(button, 'onClick', { producer, onSearchProducer: (name) => searches.push(name) })();
  assert.deepEqual(searches, [producer.name]);
});

test('favorite search hands the query to the results', () => {
  const list = elements.find((node) => attribute(node, 'onSearchProducer'));
  const calls = [];
  callback(list, 'onSearchProducer', {
    updateSearch: (value) => calls.push(['search', value]),
    open: (value) => calls.push(['route', value]),
    listUrl: '/?vista=elenco',
    sendJourneyEvent: () => {},
    analyticsEntityId: value => value,
    producerKey: value => value.name,
  })('A Mì Manera');
  assert.deepEqual(calls, [['search', { query: 'A Mì Manera' }], ['route', '/?vista=elenco']]);
});
