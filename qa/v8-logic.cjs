const assert = require('node:assert/strict');
const B = require('./load.cjs');
require('../workspace.js');

const qs = [
  { key: 'budget', id: 'budget', label: 'Budget', ask: 'What is your budget?', pointIds: [] },
  { key: 'deadline', id: 'deadline', label: 'Deadline', ask: 'When must the project be delivered?', pointIds: [] },
  { key: 'done', id: 'done', label: 'Definition of done', ask: 'What will count as completed work?', pointIds: [] },
  { key: 'auth', id: 'auth', label: 'Authentication', ask: 'Should users sign in?', pointIds: [] },
  { key: 'booking', id: 'booking', label: 'Booking', ask: 'Should customers be able to book?', pointIds: [] }
];
const snapText = [
  '1. What is your budget?',
  '2. When must the project be delivered?',
  '3. What will count as completed work?',
  '4. Should users sign in?',
  '   A) Include login',
  '   B) No login',
  '5. Should customers be able to book?',
  '   A) Include booking',
  '   B) No booking'
].join('\n');
const snap = B.snapshot(snapText, qs);

function testNumberedReplies() {
  const mustBeUnclear = [
    ['1: 15 March', 'budget'],
    ['1: 123 bananas', 'budget'],
    ['1: Rs -5000', 'budget'],
    ['1: Rs 0', 'budget'],
    ['1: Rs 5000 or Rs 8000', 'budget'],
    ['1: Rs 5000 if approved', 'budget'],
    ['2: Friday or Monday', 'deadline'],
    ['2: 31 February', 'deadline'],
    ['2: 30 Feb', 'deadline'],
    ['2: 2026-02-29', 'deadline'],
    ['2: 31/04/2026', 'deadline'],
    ['2: Friday if possible', 'deadline'],
    ['3: I do not know', 'done'],
    ['3: not decided', 'done'],
    ['3: yes', 'done']
  ];
  for (const [reply, expectedKey] of mustBeUnclear) {
    const res = B.parseAnswers(reply, snap, 'reply-test');
    assert(res.length >= 1, `Expected proposal for "${reply}"`);
    assert.equal(res[0].key, expectedKey, `Expected key ${expectedKey} for "${reply}", got ${res[0].key}`);
    assert.equal(res[0].point.status, 'unclear', `Expected unclear for "${reply}", got ${res[0].point.status} (${res[0].point.meaning})`);
    assert.notEqual(res[0].point.category, 'exclusion', `"${reply}" must not become exclusion`);
  }

  // Correction: never exclusion, never auto-confirmed with wrong old value
  const corr = B.parseAnswers('1: Rs 5000 nahi Rs 8000', snap, 'reply-corr');
  assert.equal(corr.length, 1);
  assert.equal(corr[0].key, 'budget');
  assert.notEqual(corr[0].point.category, 'exclusion', 'Correction must not become exclusion');
  if (corr[0].point.status === 'confirmed') {
    assert(corr[0].point.meaning.includes('8000') && !/5000(?!.*replaced|.*corrected|.*from)/i.test(corr[0].point.meaning));
  } else {
    assert.equal(corr[0].point.status, 'unclear');
  }

  // Bad correction replacement must NEVER confirm
  const badCorr = B.parseAnswers('1: Rs 5000 nahi Rs -8000', snap, 'reply-badcorr');
  assert.equal(badCorr[0].point.status, 'unclear');

  // Duplicate conflicting question answers
  const dup = B.parseAnswers('1: Rs 5000, 1: Rs 8000', snap, 'reply-dup');
  assert(dup.length >= 2);
  assert(dup.every(p => p.point.status === 'unclear'), 'Duplicate conflicting answers must remain unclear');
  assert(dup.every(p => p.point.conflicts && p.point.conflicts.length), 'Duplicate conflicting answers must record conflicts');

  // Valid answers must still confirm properly
  const validCases = [
    ['1: Rs 5000', 'budget', 'budget'],
    ['1: ₹5,000 - ₹8,000', 'budget', 'budget'],
    ['1: $1200', 'budget', 'budget'],
    ['1: 15k INR', 'budget', 'budget'],
    ['2: 20 March', 'deadline', 'date'],
    ['2: 2028-02-29', 'deadline', 'date'],
    ['2: 2027-04-30', 'deadline', 'date'],
    ['3: Client signs off after staging demo', 'done', 'done'],
    ['4: yes', 'auth', 'feature'],
    ['4: no', 'auth', 'exclusion'],
    ['5: yes', 'booking', 'feature']
  ];
  for (const [reply, key, cat] of validCases) {
    const res = B.parseAnswers(reply, snap, 'reply-ok');
    assert.equal(res.length, 1, `Expected 1 proposal for valid "${reply}"`);
    assert.equal(res[0].key, key, `Key mismatch for "${reply}"`);
    assert.equal(res[0].point.category, cat, `Category mismatch for "${reply}"`);
    assert.equal(res[0].point.status, 'confirmed', `Expected confirmed for valid "${reply}", reasons: ${res[0].point.reasons}`);
  }
}

function testNaturalLanguageParity() {
  const mustStayUnclear = [
    'Budget is 15 March',
    'Budget is 123 bananas',
    'Budget is Rs -5000',
    'Budget is Rs 5000 or Rs 8000',
    'Budget is Rs 5000 if approved',
    'Budget is Rs 5000 nahi Rs 8000',
    'Deadline Friday or Monday',
    'Deadline 31 February',
    'Deadline Friday if possible',
    'Definition of done is I do not know',
    'Definition of done is not decided'
  ];
  for (const txt of mustStayUnclear) {
    const r = B.review(txt);
    assert(r.points.every(p => p.status !== 'confirmed'), `Natural text "${txt}" falsely confirmed: ${JSON.stringify(r.points)}`);
    const ans = B.parseAnswers(txt, snap, 'reply-nat');
    assert(ans.every(a => a.point.status !== 'confirmed'), `Natural reply "${txt}" falsely confirmed: ${JSON.stringify(ans)}`);
  }

  // Readiness must NOT increase when applying invalid answers
  const baseView = B.scope(B.makeView(B.review('Need a website.')), 'business');
  const baseScore = baseView.score.confirmed;
  const badProps = B.parseAnswers('1: 15 March, 2: 31 February, 3: I do not know', snap, 'reply-bad');
  const merged = B.makeView(B.review('Need a website.'), { added: badProps.map(p => p.point) });
  const afterScore = B.scope(merged, 'business').score.confirmed;
  assert.equal(afterScore, baseScore, 'Invalid replies must never increase confirmed readiness count');
}

function testScopeChanges() {
  const base = B.scope(B.makeView(B.review('Booking required. Three pages website. Login required.'))).points;

  // Case 1: Explicit removal
  const remPts = B.review('Remove booking.').points;
  const remDelta = B.delta(base, remPts);
  assert(remDelta.some(d => d.kind === 'Removed' && d.explicit && /booking/i.test(d.before.meaning)),
    'Expected explicit removal for "Remove booking", got: ' + JSON.stringify(remDelta));
  // Omission must NOT invent removals
  const addOnly = B.review('Add live chat.').points;
  const addDelta = B.delta(base, addOnly);
  assert(!addDelta.some(d => d.kind === 'Removed'), 'Omission must never infer removal');

  // Case 2: Three pages -> Add two more pages => 5 pages
  const plusPages = B.review('Add two more pages.').points;
  const plusDelta = B.delta(base, plusPages);
  const pageChange = plusDelta.find(d => d.kind === 'Modified' && d.newTotal === 5 && d.prevTotal === 3);
  assert(pageChange, 'Expected page quantity increase from 3 to 5, got: ' + JSON.stringify(plusDelta));

  // Case 3: Login required -> Admin login refinement without silent deletion
  const loginRefPts = B.review('Admin login.').points;
  const loginDelta = B.delta(base, loginRefPts);
  const refChange = loginDelta.find(d => d.refinementOf && /login/i.test(d.refinementOf.meaning));
  assert(refChange, 'Expected refinement link to existing Login scope, got: ' + JSON.stringify(loginDelta));
}

function testMultiIntentAndUnrecognized() {
  const complex = 'Need a mobile app and admin dashboard with role-based permissions, Stripe payment integration, email notifications, and CRM webhook. Keep existing brand guidelines. Also chahiye ek bilkul naya jadu module.';
  const view = B.scope(B.makeView(B.review(complex)));
  assert(view.points.some(p => /mobile app/i.test(p.meaning)));
  assert(view.points.some(p => /dashboard/i.test(p.meaning)));
  assert(view.points.some(p => /permissions/i.test(p.meaning)));
  assert(view.points.some(p => /stripe/i.test(p.meaning) || /payment/i.test(p.meaning)));
  assert(view.points.some(p => /notifications/i.test(p.meaning)));
  assert(view.points.some(p => /brand/i.test(p.meaning)));
  assert(view.notUnderstood.some(c => /jadu/i.test(c.text)), 'Unknown Hinglish phrase must stay in notUnderstood');
}

testNumberedReplies();
testNaturalLanguageParity();
testScopeChanges();
testMultiIntentAndUnrecognized();
console.log('V8 logic, reply validation, calendar date, and scope change tests PASSED');
