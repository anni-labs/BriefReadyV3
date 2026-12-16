/* Comprehensive unit, language extraction, reply validation, priority, template, sharing & privacy tests for BriefReady V9. */
const assert = require('node:assert/strict');
const B = require('./load.cjs');

let total = 0;
const failures = [];
function check(ok, name) {
  total++;
  if (!ok) failures.push(name);
}

// 1. 5 Project Templates
check(Array.isArray(B.PROJECT_TEMPLATES) && B.PROJECT_TEMPLATES.length === 5, '5 templates defined');
for (const tpl of B.PROJECT_TEMPLATES) {
  const rev = B.review(tpl.text);
  const view = B.scope(B.makeView(rev, {}), tpl.selection);
  check(view.points.length >= 4 && !view.points.some(p => p.source === 'ai'), 'template valid rules only: ' + tpl.id);
}

// 2. Expanded Language Extraction (English + Hinglish Section 6)
check(B.review('I want an app where students can book tutors by the hour.').points.some(p => p.category === 'feature' && /booking/i.test(p.meaning) && p.status === 'confirmed'), 'book tutors');
check(B.review('Students pay inside the app.').points.some(p => p.category === 'feature' && /payment/i.test(p.meaning) && p.status === 'confirmed'), 'pay inside the app');
check(B.review('Users can pay inside the app.').points.some(p => p.category === 'feature' && /payment/i.test(p.meaning) && p.status === 'confirmed'), 'users pay inside the app');
{
  const r = B.review('Do not remove booking.');
  check(r.points.some(p => p.category === 'constraint') && !r.points.some(p => p.category === 'exclusion') && !r.points.some(p => p.status === 'confirmed'), 'do not remove booking preserved as unclear constraint not exclusion');
}
{
  const r = B.review('Purana logo waisa hi rakhna, usse mat badalna.');
  check(r.points.some(p => p.category === 'constraint' && /logo/i.test(p.meaning) && p.status === 'confirmed') && !r.points.some(p => p.category === 'exclusion'), 'hinglish preserve logo');
}
{
  const r = B.review('Member login ko haath mat lagana, wo chalta rehna chahiye.');
  check(r.points.some(p => p.category === 'constraint' && /login/i.test(p.meaning) && p.status === 'confirmed') && !r.points.some(p => p.category === 'exclusion'), 'hinglish preserve login');
}
{
  const r = B.review('No budget yet.');
  const view = B.scope(B.makeView(r, {}));
  check(!r.points.some(p => p.category === 'budget' && p.status === 'confirmed') && view.checklist.find(c => c.key === 'budget')?.status === 'unclear', 'no budget yet stays unresolved unclear');
}
check(B.review('Budget 7000 ke andar hai.').points[0]?.meaning === 'Budget: 7000 ke andar' && B.review('Budget 7000 ke andar hai.').points[0]?.status === 'confirmed', 'budget 7000 ke andar exact bound');
check(B.review('Budget is not more than 40,000.').points.some(p => p.category === 'budget' && p.status === 'confirmed'), 'budget not more than ceiling');
check(B.review('Bina internet ke bhi chalna chahiye.').points.some(p => p.category === 'constraint' && p.status === 'confirmed'), 'offline hinglish constraint');
check(B.review('Brand colours are brown and cream.').points.some(p => p.category === 'constraint' && /brown and cream/i.test(p.meaning) && p.status === 'confirmed'), 'brand colours constraint');
check(B.review('Marathi mein chahiye.').points.some(p => p.category === 'constraint' && /marathi/i.test(p.meaning) && p.status === 'confirmed'), 'marathi language constraint');

// 3. Remaining Reply Validation Bugs (Section 7)
const snap = B.snapshot(
  '1. Which pages do you need?\n2. What will count as completed work?\n3. What is your budget?\n4. When must the project be delivered?\n5. Should users sign in?\n A) Include login\n B) No login\n6. Who supplies the text?',
  [
    { key: 'pages', id: 'qp', ask: 'Which pages do you need?', pointIds: [] },
    { key: 'done', id: 'qd', ask: 'What will count as completed work?', pointIds: [] },
    { key: 'budget', id: 'qb', ask: 'What is your budget?', pointIds: [] },
    { key: 'deadline', id: 'qt', ask: 'When must the project be delivered?', pointIds: [] },
    { key: 'auth', id: 'qa', ask: 'Should users sign in?', pointIds: [] },
    { key: 'content', id: 'qc', ask: 'Who supplies the text?', pointIds: [] }
  ]
);
for (const bad of ['1: Blue', '1: 123 bananas', '1: -4 pages', '1: 0', '2: Bananas', '2: yes', '3: 15 March', '3: 123 bananas', '3: Rs -5000', '3: Rs 5000 or Rs 8000', '3: Rs 5000 if approved', '4: 31 February', '4: Friday or Monday', '6: bananas']) {
  const ans = B.parseAnswers(bad, snap, 'reply-1');
  check(ans.length >= 1 && ans.every(a => a.point.status === 'unclear'), 'reject invalid reply: ' + bad);
}
check(B.parseAnswers('Pages needed: 123 bananas', snap, 'reply-1').every(a => a.point.status === 'unclear'), 'reject natural-language 123 bananas pages');
for (const good of ['1: 5 pages', '1: Home, About, Contact', '2: Staging passes tests and client approves', '3: Rs 15,000', '4: 29 February 2028', '5: yes', '6: We will send all copy']) {
  const ans = B.parseAnswers(good, snap, 'reply-1');
  check(ans.length === 1 && ans[0].point.status === 'confirmed', 'accept valid reply: ' + good);
}

// 4. Requirement Prioritization (Section 8)
{
  const rev = B.review('Website with contact form. Blog optional. Budget Rs 10,000.');
  const vRaw = B.scope(B.makeView(rev, {}));
  check(vRaw.points.every(p => p.priority === 'unassigned' && !p.priorityConfirmed), 'extracted priorities remain unassigned until reviewed');
  check(vRaw.points.every(p => ['must', 'should', 'could'].includes(p.suggestedPriority)), 'suggested priority always populated');
  const firstId = vRaw.points[0].id;
  const vPrioritized = B.scope(B.makeView(rev, { priorities: { [firstId]: { value: 'must', confirmed: true } } }));
  check(vPrioritized.points[0].priority === 'must' && vPrioritized.points[0].priorityConfirmed === true, 'explicit priority saved');
  check(vPrioritized.score.percent === vRaw.score.percent, 'priorities do not alter readiness formula');
  const briefTxt = B.buildBrief(vPrioritized);
  check(briefTxt.includes('[Must have]'), 'approved priority rendered in brief');
}

// 5. Freelancer Protection Guide + Markdown Export (Sections 10 & 12)
{
  const rev = B.review('Website with Home page. Budget Rs 12000. Delivery by 20 May.');
  const view = B.scope(B.makeView(rev, {}));
  const prot = B.Projects.sanitizeProtection({ enabled: true, clauses: B.PROTECTION_DEFAULTS });
  const mdOff = B.buildMarkdownBrief(view, { title: 'Test Site', version: 1, approvedLocally: false, criteria: [], protection: { enabled: false, clauses: B.PROTECTION_DEFAULTS } });
  const mdOn = B.buildMarkdownBrief(view, { title: 'Test Site', version: 2, approvedLocally: true, criteria: [{ status: 'Approved', text: 'Home page works', meaning: 'Home page' }], protection: prot, workingBrief: 'Custom note here' });
  check(!mdOff.includes('Suggested Commercial Terms'), 'disabled protection excluded from markdown');
  check(mdOn.includes('Suggested Commercial Terms — Subject to Agreement'), 'enabled protection section labelled properly');
  check(mdOn.includes('Approved locally'), 'approved status reflected');
  check(mdOn.includes('Manually Edited Working Brief Notes'), 'edited brief kept distinct from structured scope');
  check(mdOn.includes('Optional freelancer commercial suggestions only'), 'no legal claim disclaimer');
}

// 6. Team Share JSON Validation, Redaction & Security (Sections 9 & 17)
{
  const rec = B.Projects.buildRecord({
    id: 'prj-sec1',
    title: 'Clinic Site 9876543210',
    draft: 'Need clinic website. Call 9876543210 or mail doc@clinic.in. Budget Rs 25000.',
    reviewed: { text: 'Need clinic website. Call 9876543210 or mail doc@clinic.in. Budget Rs 25000.', mode: 'rules' }
  });
  const redactedJson = B.Projects.exportBundle([rec], { redactSensitive: true, sensitiveTerms: 'Clinic' });
  check(!redactedJson.includes('9876543210') && !redactedJson.includes('doc@clinic.in') && !redactedJson.includes('workerUrl'), 'redacted bundle hides secrets and contacts');
  const roundTrip = B.Projects.validateImport(redactedJson, ['prj-other']);
  check(roundTrip.ok && roundTrip.projects.length === 1 && !roundTrip.projects[0].idCollision, 'valid round-trip import succeeds');

  // Untrusted payloads must fail or revalidate
  check(!B.Projects.validateImport('', []).ok, 'reject empty import');
  check(!B.Projects.validateImport('{bad json', []).ok, 'reject malformed JSON');
  check(!B.Projects.validateImport('{"__proto__":{"polluted":true},"format":"briefready-workspace","schemaVersion":1,"projects":[]}', []).ok, 'reject __proto__ injection');
  check(!B.Projects.validateImport('{"format":"wrong","schemaVersion":1,"projects":[]}', []).ok, 'reject unknown format');
  check(!B.Projects.validateImport('{"format":"briefready-workspace","schemaVersion":99,"projects":[{}]}', []).ok, 'reject bad schemaVersion');
  check(!B.Projects.validateImport('x'.repeat(1024 * 1024 + 50), []).ok, 'reject oversized >1MB payload');

  // Revalidate fake AI / inflated readiness in untrusted import
  const evil = JSON.stringify({
    format: 'briefready-workspace',
    schemaVersion: 1,
    projects: [{
      id: 'prj-sec1',
      title: 'Evil <script>alert(1)</script>',
      draft: 'Need a website.',
      readinessPercent: 100,
      reviewed: {
        text: 'Need a website.',
        mode: 'ai',
        ai: [{ clause: 1, category: 'deliverable', meaning: 'Website with unlimited revisions', quote: 'website' }]
      },
      extra: { baseline: { time: '2026-01-01', key: 'k', points: [], approved: [] } }
    }]
  });
  const checkEvil = B.Projects.validateImport(evil, ['prj-sec1']);
  check(checkEvil.ok && checkEvil.projects[0].idCollision, 'detect ID collision');
  check(checkEvil.projects[0].record.readinessPercent < 100, 'recalculate inflated readiness honestly (' + checkEvil.projects[0].record.readinessPercent + ')');
  check(checkEvil.projects[0].record.importedRecord === true, 'imported baseline marked as imported record');
  const revCheck = B.review(checkEvil.projects[0].record.reviewed.text, checkEvil.projects[0].record.reviewed.ai);
  check(!revCheck.points.some(p => p.status === 'confirmed' && /unlimited revisions/i.test(p.meaning)), 'imported unsupported AI never confirmed');
}

console.log('V9 feature & security tests:', total - failures.length, '/', total, failures);
assert.equal(failures.length, 0, 'Failures: ' + failures.join('; '));
