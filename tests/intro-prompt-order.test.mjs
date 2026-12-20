import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = ts.createSourceFile('App.tsx',
  readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8'),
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

test('guide, consent and installation prompts are mutually exclusive', () => {
  const visibility = [
    expression('IntroGuide', 'open'),
    expression('AnalyticsConsentBanner', 'visible'),
    expression('PwaInstallPrompt', 'enabled'),
  ].map((code) => new Function('introOpen', 'showPersonalList', 'analytics', `return (${code});`));
  for (const introOpen of [true, false]) {
    for (const showPersonalList of [true, false]) {
      for (const consent of [null, 'accepted', 'rejected']) {
        const visible = visibility.map((read) => Boolean(read(introOpen, showPersonalList, { consent })));
        assert.ok(visible.filter(Boolean).length <= 1);
        if (showPersonalList) assert.deepEqual(visible, [false, false, false]);
        else if (introOpen) assert.deepEqual(visible, [true, false, false]);
        else if (consent === null) assert.deepEqual(visible, [false, true, false]);
        else assert.deepEqual(visible, [false, false, true]);
      }
    }
  }
});

test('finishing or skipping persists completion before closing the guide', () => {
  const calls = [];
  const finish = new Function('markIntroGuideSeen', 'setIntroOpen',
    `return (${expression('IntroGuide', 'onFinish')});`)(
    () => calls.push('remember'),
    (open) => calls.push(open),
  );
  finish();
  assert.deepEqual(calls, ['remember', false]);
});
