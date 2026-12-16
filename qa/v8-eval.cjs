const assert = require('node:assert/strict');
const fs = require('node:fs');
const B = require('./load.cjs');
require('../workspace.js');

const evalData = JSON.parse(fs.readFileSync(require.resolve('./v8-eval.json'), 'utf8'));

let expectedLabels = 0;
let matchedLabels = 0;
let predictedTotal = 0;
let unsupportedConfirmed = 0;
let exactSpans = 0;
let totalSpans = 0;
let completeRequests = 0;
let conflictTargets = 0;
let conflictDetected = 0;
let unknownPassed = 0;
let unknownTotal = 0;
const timings = [];

for (const req of evalData.requests) {
  const t0 = performance.now();
  const r = B.review(req.text);
  timings.push(performance.now() - t0);

  for (const p of r.points) {
    for (const e of p.evidence || []) {
      totalSpans++;
      if (e.quote === req.text.slice(e.start, e.end)) exactSpans++;
    }
  }

  const remaining = r.points.slice();
  predictedTotal += remaining.length;
  expectedLabels += req.expect.length;
  let hits = 0;
  for (const [cat, part, status] of req.expect) {
    const idx = remaining.findIndex(p =>
      p.category === cat &&
      p.status === status &&
      (p.meaning.toLowerCase().includes(part.toLowerCase()) || p.quotes.some(q => q.toLowerCase().includes(part.toLowerCase())))
    );
    if (idx >= 0) {
      hits++;
      matchedLabels++;
      remaining.splice(idx, 1);
    }
  }
  unsupportedConfirmed += remaining.filter(p => p.status === 'confirmed').length;

  const hasConflict = r.points.some(p => p.conflicts && p.conflicts.length > 0);
  if (req.conflictExpected) {
    conflictTargets++;
    if (hasConflict) conflictDetected++;
  }

  let unkOk = true;
  if (req.expectUnknownClause) {
    unknownTotal++;
    unkOk = r.notUnderstood.length >= 1;
    if (unkOk) unknownPassed++;
  }

  if (hits === req.expect.length && unkOk && (!req.conflictExpected || hasConflict)) {
    completeRequests++;
  } else {
    console.error('Eval miss on', req.id, { hits, expected: req.expect.length, points: r.points.map(p => [p.category, p.status, p.meaning]) });
  }
}

// Reply validation benchmark
const qs = [
  { key: 'budget', id: 'budget', label: 'Budget', ask: 'What is your budget?', pointIds: [] },
  { key: 'deadline', id: 'deadline', label: 'Deadline', ask: 'When must the project be delivered?', pointIds: [] },
  { key: 'done', id: 'done', label: 'Definition of done', ask: 'What will count as completed work?', pointIds: [] }
];
const snap = B.snapshot('1. What is your budget?\n2. When must the project be delivered?\n3. What will count as completed work?', qs);
let replyRight = 0;
for (const rc of evalData.replyCases) {
  const props = B.parseAnswers(rc.input, snap, 'eval-reply');
  const allUnclear = props.length > 0 && props.every(p => p.point.status === 'unclear');
  const anyConfirmed = props.some(p => p.point.status === 'confirmed');
  const ok = rc.expectUnclear ? (allUnclear && !anyConfirmed) : (props.length === 1 && props[0].point.status === 'confirmed');
  if (ok) replyRight++;
  else console.error('Reply eval miss:', rc.input, props.map(p => p.point));
}

// Scope change benchmark
let scopeRight = 0;
for (const sc of evalData.scopeChanges) {
  const basePts = B.scope(B.makeView(B.review(sc.base))).points;
  const followPts = B.review(sc.followUp).points;
  const delta = B.delta(basePts, followPts);
  const ok = delta.some(d =>
    d.kind === sc.expectKind &&
    (!sc.expectExplicit || d.explicit === true) &&
    (!sc.expectNewTotal || d.newTotal === sc.expectNewTotal) &&
    (!sc.expectRefinement || !!d.refinementOf)
  );
  if (ok) scopeRight++;
  else console.error('Scope eval miss:', sc, delta);
}

const pct = (a, b) => (b ? +(100 * a / b).toFixed(2) : 0);
timings.sort((a, b) => a - b);

const summary = {
  benchmark: 'BriefReady V8 Independent Holdout (Synthetic)',
  requests: evalData.requests.length,
  completeRequests,
  labelsMatched: matchedLabels,
  expectedLabels,
  predictedPoints: predictedTotal,
  recallPct: pct(matchedLabels, expectedLabels),
  precisionPct: pct(matchedLabels, predictedTotal),
  unsupportedConfirmed,
  exactSpans,
  totalSpans,
  evidenceValidityPct: pct(exactSpans, totalSpans),
  conflicts: { detected: conflictDetected, target: conflictTargets },
  replyValidation: { passed: replyRight, total: evalData.replyCases.length, accuracyPct: pct(replyRight, evalData.replyCases.length) },
  scopeChanges: { passed: scopeRight, total: evalData.scopeChanges.length },
  latencyMs: {
    median: +timings[Math.floor(timings.length / 2)].toFixed(3),
    mean: +(timings.reduce((a, b) => a + b, 0) / timings.length).toFixed(3)
  }
};

fs.writeFileSync('qa/v8-eval-result.json', JSON.stringify(summary, null, 2));
console.log('V8 Independent Holdout Evaluation:', JSON.stringify(summary));

assert.equal(completeRequests, evalData.requests.length);
assert.equal(unsupportedConfirmed, 0);
assert.equal(exactSpans, totalSpans);
assert.equal(replyRight, evalData.replyCases.length);
assert.equal(scopeRight, evalData.scopeChanges.length);
