import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

test('feedback remains outside the results area hidden before searching', () => {
  const text = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const source = ts.createSourceFile('App.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const className = (node) => {
    if (!ts.isJsxElement(node)) return '';
    const attribute = node.openingElement.attributes.properties.find(
      (attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText(source) === 'className',
    );
    return attribute?.initializer?.getText(source) ?? '';
  };
  let feedbackGroups = 0;
  const visit = (node) => {
    if (className(node).includes('feedback-footer-group')) {
      feedbackGroups += 1;
      for (let parent = node.parent; parent; parent = parent.parent) {
        assert.ok(!className(parent).includes('results-area'),
          'Feedback must not inherit display:none from the idle results area');
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert.equal(feedbackGroups, 1);
});
