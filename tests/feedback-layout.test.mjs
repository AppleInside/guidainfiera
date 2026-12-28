import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('feedback lives in "Altro", never inside the results or behind a search', () => {
  const source = ts.createSourceFile('App.tsx', read('App.tsx'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const hosts = [];
  const visit = (node) => {
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(source) === 'FeedbackSection') {
      const attribute = (() => { let parent = node.parent; while (!ts.isJsxAttribute(parent)) parent = parent.parent; return parent; })();
      hosts.push([attribute.parent.parent.tagName.getText(source), attribute.name.getText(source)]);
      let condition = attribute; while (!ts.isBinaryExpression(condition)) condition = condition.parent;
      assert.equal(condition.left.getText(source), "screen === 'more'");
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert.deepEqual(hosts, [['MorePage', 'feedback']]);
  assert.match(read('components/more-page.tsx'), /\{feedback\}/);
});

test('feedback keeps its visibility rules: consent given and not answered yet', () => {
  const section = read('components/feedback-section.tsx');
  assert.match(section, /useState\(\(\) => !hasSubmittedFeedback\(\)\)/);
  assert.match(section, /feedbackPanelVisible = showFeedbackPanel && consented/);
  assert.match(section, /\{feedbackPanelVisible && \(\s*<section className="feedback-card"/);
  assert.match(read('App.tsx'), /consented=\{analytics\.consent === 'accepted'\} track/);
});
