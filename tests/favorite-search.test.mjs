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

test('a favorite opens its own stand directly, without removing it', () => {
  const row = elements.find((node) => attribute(node, 'data-testid')?.getText(source).includes('button-open-personal-stand'));
  assert.ok(row);
  const opened = [];
  callback(row, 'onClick', { onOpen: () => opened.push('open') });
  const item = elements.find((node) => attribute(node, 'onCheck')?.getText(source).includes('onToggleVisited'));
  callback(item, 'onOpen', { key: 'tenuta', list: 'favorites', onOpenStand: (...args) => opened.push(args) })();
  assert.deepEqual(opened, [['tenuta', 'favorites']]);
});

test('reopening from the favorites is counted, from the other lists is not', () => {
  const list = elements.find((node) => attribute(node, 'onOpenStand'));
  const run = (from, selectedStand) => {
    const calls = [];
    callback(list, 'onOpenStand', {
      selectedStand, standScreen: false,
      sendJourneyEvent: (event) => calls.push(event),
      open: (url) => calls.push(url),
      standUrl: (area, id) => `${area}:${id}`,
      analyticsEntityId: (value) => value,
    })('tenuta', from);
    return calls;
  };
  assert.deepEqual(run('favorites'), [{ kind: 'favorite_reopen', entityId: 'tenuta' }, 'personal:tenuta']);
  assert.deepEqual(run('visited'), ['personal:tenuta']);
  assert.deepEqual(run('favorites', { key: 'tenuta' }), []);
});
