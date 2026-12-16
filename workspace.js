/* Local workspace controller. All untrusted text is rendered as DOM text nodes. */
(function (B) {
  'use strict';
  B.demo = 'Studio booking website. Home page and contact page. Booking required. No payments. I will provide content.';
  B.initial = () => ({ selection: 'auto', title: '', overrides: {}, criteria: {}, rounds: [], replies: [], baseline: null, versions: [], round: -1, protection: B.Projects ? B.Projects.sanitizeProtection(null) : { enabled: false, clauses: [] } });
  const clone = x => structuredClone(x);
  const stamp = () => new Date().toISOString();
  const stampText = t => new Date(t).toLocaleString();

  B.workspace = ({ $, el, get, render, save, say, add, jump, cancel, dashboard }) => {
    const node = (tag, text, cls) => el(tag, { text, class: cls });
    const p = text => node('p', text, 'hint');
    const row = cls => node('div', null, cls || 'record');
    const button = (text, onclick, extraCls) => el('button', { type: 'button', class: 'btn small' + (extraCls ? ' ' + extraCls : ''), text, onclick });
    const option = (value, text) => el('option', { value, text });
    const msg = text => { $('answer-note').textContent = text; say(text); };
    const current = () => get().extra;
    const projectTitle = () => ($('project-title')?.value || '').trim() || (current().title || '').trim();
    const confirmed = () => get().view.points.filter(x => x.status === 'confirmed' && x.category !== 'other');
    const criteria = () => B.criteria(get().view, current().criteria);
    const approved = () => criteria().filter(c => c.status === 'Approved');
    const approvalKey = () => JSON.stringify([projectTitle(), get().view.type, confirmed(), approved(), current().overrides,
      get().view.questions.map(q => [q.key, q.status, q.evidence])]);
    const signed = () => !current().baseline?.importedRecord && current().baseline?.key === approvalKey();

    let criteriaFilter = 'All';
    let undoSnapshot = null;

    const record = () => {
      const { edits, nextAdd, view } = get();
      const { selection, title, overrides, criteria, rounds, replies, round, baseline, protection } = current();
      const source = { mode: get().review.mode, text: get().review.text, ai: get().review.aiRaw, aiModel: get().review.aiModel, aiStats: get().review.aiStats, sent: get().review.sent };
      const working = { draft: $('request').value, reply: $('reply').value, change: $('change').value,
        brief: get().briefDirty ? $('brief').value : undefined, questions: get().questionsDirty ? $('questions').value : undefined };
      return clone({ source, working, signed: signed(), edits, nextAdd, selection, title, overrides, criteria, rounds, replies, round, baseline, protection, points: view.points, score: view.score });
    };

    let preview = [], generation = 0;
    function invalidate() {
      preview = []; $('proposals').replaceChildren(); $('apply').hidden = true;
    }
    function reset() {
      generation++; invalidate(); undoSnapshot = null; criteriaFilter = 'All';
      if ($('undo-restore')) $('undo-restore').hidden = true;
      for (const id of ['reply', 'change']) if ($(id)) $(id).value = '';
      for (const id of ['delta', 'form-note', 'answer-note', 'pdf-status', 'sent-message', 'diff', 'restore-status']) if ($(id)) $(id).textContent = '';
    }

    function saveRound() {
      if (!$('questions').value.trim()) { msg('Write a numbered question first.'); return false; }
      const x = current();
      try {
        const s = B.snapshot($('questions').value, get().view.questions);
        if (!s.items.length) throw Error('Start each question with a number and a period.');
        x.round = x.rounds.push({ ...s, time: stamp() }) - 1;
        invalidate(); render(); msg('Saved round ' + (x.round + 1) + ' exactly as written.');
        return true;
      } catch (e) { msg(e.message); return false; }
    }

    function showRounds() {
      const x = current();
      $('round').replaceChildren(option(-1, 'Natural reply · no numbering'), ...x.rounds.map((s, i) => option(i, 'Round ' + (i + 1) + ' · ' + stampText(s.time))));
      $('round').value = String(x.round);
      $('snapshot-details').hidden = x.round < 0;
      $('sent-message').textContent = x.rounds[x.round]?.text || '';
    }

    /* ---------- Grouped Dynamic Scope & Readiness Checklist ---------- */
    function renderScopeRow(v, r) {
      const li = node('li');
      const action = r.canToggle
        ? button(r.status === 'na' ? 'Include' : 'N/A', () => { current().overrides[r.key] = r.status === 'na'; render(); })
        : r.pointIds.length
          ? button('Inspect', () => { jump(r.pointIds[0]); if (B.ui?.setTab) B.ui.setTab('evidence'); })
          : button('Fill in', () => { add(r.key); if (B.ui?.setTab) B.ui.setTab('requirements'); });
      action.setAttribute('aria-label', action.textContent + ' · ' + r.label);
      const q = v.questions.find(x => x.key === r.key);
      const clarifyBtn = !['confirmed', 'excluded', 'na'].includes(r.status) && q
        ? button('Clarify', () => { if (B.ui?.setTab) B.ui.setTab('clarify'); })
        : null;
      const btns = el('div', { class: 'row' }, [clarifyBtn, action].filter(Boolean));
      li.append(
        node('span', B.STATUS_WORD[r.status], 'chip chip-' + r.status),
        node('span', r.label, 'label'),
        node('p', [r.why, r.evidence, q?.ask].filter(Boolean).join('\n'), 'detail'),
        btns
      );
      return li;
    }

    function showRows(v) {
      const container = $('checklist'); container.replaceChildren();
      const orderRank = s => ({ unclear: 0, missing: 1, confirmed: 2, excluded: 3, na: 4 }[s] ?? 5);
      const active = v.checklist.filter(r => r.status !== 'na');
      const naRows = v.checklist.filter(r => r.status === 'na');

      const groupsOrder = B.SCOPE_GROUPS || ['Deliverables', 'Core functionality', 'Content and responsibilities', 'Technical requirements', 'Budget and timeline', 'Completion criteria'];
      const extraGroups = [...new Set(active.map(r => r.group).filter(g => g && !groupsOrder.includes(g)))];
      for (const groupName of [...groupsOrder, ...extraGroups]) {
        const rows = active.filter(r => (r.group || 'Core functionality') === groupName)
          .sort((a, b) => orderRank(a.status) - orderRank(b.status));
        if (!rows.length) continue;
        const resolvedCount = rows.filter(r => r.status === 'confirmed' || r.status === 'excluded').length;
        const box = el('section', { class: 'scope-group' });
        box.append(el('div', { class: 'scope-group-h' }, [
          node('span', groupName),
          node('span', resolvedCount + ' / ' + rows.length + ' resolved')
        ]));
        const ul = el('ul', { class: 'checklist' });
        for (const r of rows) ul.append(renderScopeRow(v, r));
        box.append(ul);
        container.append(box);
      }

      if (naRows.length) {
        const naDet = el('details', { class: 'sub', id: 'na-details' }, [
          node('summary', 'Non-applicable decisions (' + naRows.length + ' excluded from readiness denominator)')
        ]);
        const naList = el('ul', { class: 'checklist', style: 'margin-top:8px;border:1px solid var(--line);border-radius:var(--radius)' });
        for (const r of naRows) naList.append(renderScopeRow(v, r));
        naDet.append(naList);
        container.append(naDet);
      }

      const d = el('details', { class: 'sub', open: v.blockers.length > 0 }, [
        node('summary', v.blockers.length + ' critical/high open decisions · blocker severity does not change readiness %')
      ]);
      for (const q of v.blockers) {
        const item = row('record');
        item.append(
          el('div', { class: 'pt-head' }, [
            node('span', q.priority, 'badge'),
            node('strong', q.label),
            node('span', B.STATUS_WORD[q.status], 'chip chip-' + q.status)
          ]),
          p(q.reason + ' — ' + q.ask)
        );
        d.append(item);
      }
      $('blockers').replaceChildren(d);
    }

    function showQuestions(v) {
      $('ranked').replaceChildren(); $('later').replaceChildren();
      $('more').hidden = v.questions.length <= 5;
      $('remaining').textContent = 'Show ' + Math.max(0, v.questions.length - 5) + ' remaining questions';
      if (!v.questions.length) $('ranked').append(p('No open decisions found. Review final brief and approve scope locally.'));
      v.questions.forEach((q, i) => {
        const a = row();
        a.append(
          node('p', q.priority + ' · ' + q.label, 'tagline'),
          node('strong', q.ask),
          p(q.reason),
          p(q.options.length ? q.options.join(' / ') + ' / Free text' : 'Free text')
        );
        const btns = el('div', { class: 'row', style: 'margin-top:6px' });
        if (q.pointIds.length) btns.append(button('Inspect requirement', () => { jump(q.pointIds[0]); if (B.ui?.setTab) B.ui.setTab('evidence'); }));
        if (i >= 5) btns.append(button('Add to message', () => {
          const ta = $('questions');
          if (ta.value.includes(q.ask)) return;
          const n = Math.max(0, ...Array.from(ta.value.matchAll(/^(\d+)[.):]/gm), m => Number(m[1])));
          ta.value += '\n\n' + B.formatQuestion(q, n); ta.dispatchEvent(new Event('input'));
        }));
        if (btns.childElementCount) a.append(btns);
        $(i >= 5 ? 'later' : 'ranked').append(a);
      });
    }

    /* ---------- Grouped & Filterable Acceptance Criteria ---------- */
    function showCriteria() {
      const box = $('tests-list'); box.replaceChildren();
      const all = criteria();
      const filterRow = $('criteria-filters');
      if (filterRow) {
        Array.from(filterRow.querySelectorAll('[data-crit-filter]')).forEach(btn => {
          const f = btn.getAttribute('data-crit-filter');
          const count = f === 'All' ? all.length : all.filter(c => c.status === f).length;
          btn.textContent = f + ' (' + count + ')';
          const active = f === criteriaFilter;
          btn.classList.toggle('primary', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
      }
      const list = criteriaFilter === 'All' ? all : all.filter(c => c.status === criteriaFilter);
      if (!list.length) {
        box.append(p(all.length ? 'No criteria match the "' + criteriaFilter + '" filter.' : 'Confirm at least one deliverable, feature, or constraint to see suggested acceptance criteria.'));
        return;
      }
      const byReq = new Map();
      for (const c of list) {
        if (!byReq.has(c.meaning)) byReq.set(c.meaning, []);
        byReq.get(c.meaning).push(c);
      }
      for (const [meaning, items] of byReq) {
        const group = row('record');
        group.append(el('p', { class: 'tagline', text: 'Requirement · ' + meaning }));
        for (const c of items) {
          const field = el('textarea', { rows: 2, maxlength: 1200, 'aria-label': 'Criterion for ' + c.meaning });
          field.value = c.text;
          const update = status => {
            if (!field.value.trim()) { field.focus(); return; }
            current().criteria[c.id] = { text: field.value.trim(), status };
            render(); say('Criterion ' + status.toLowerCase());
          };
          const statusCls = c.status === 'Approved' ? 'chip chip-confirmed' : c.status === 'Rejected' ? 'chip chip-missing' : 'chip chip-unclear';
          group.append(
            el('div', { class: 'pt-head', style: 'margin:6px 0' }, [node('span', c.status, statusCls)]),
            field,
            el('div', { class: 'row', style: 'margin-top:8px' }, [
              button('Approve criterion', () => update('Approved'), 'primary'),
              button('Save suggestion', () => update('Suggested')),
              button('Reject', () => update('Rejected'))
            ])
          );
        }
        box.append(group);
      }
    }

    /* ---------- Document-Style Final Brief Preview, Protection Guide, Print Spec & Sensitivity Check ---------- */
    function renderProtectionGuide() {
      const toggle = $('protection-toggle'), list = $('protection-list');
      if (!toggle || !list) return;
      const prot = current().protection || (current().protection = B.Projects ? B.Projects.sanitizeProtection(null) : { enabled: false, clauses: [] });
      toggle.checked = !!prot.enabled;
      list.replaceChildren();
      list.hidden = !prot.enabled;
      if (!prot.enabled) return;
      for (const clause of prot.clauses) {
        const box = el('div', { class: 'prot-item' });
        const cb = el('input', { type: 'checkbox', checked: !!clause.selected });
        cb.addEventListener('change', () => {
          clause.selected = !!cb.checked;
          if (get().view) { renderDocPreview(get().view); if (!get().briefDirty && $('brief')) $('brief').value = B.buildBrief(get().view, { protection: current().protection }); }
          save();
        });
        const lbl = el('label', { class: 'check' }, [cb, el('span', { text: clause.label })]);
        const ta = el('input', { type: 'text', maxlength: 400, value: clause.text, 'aria-label': 'Commercial suggestion: ' + clause.label });
        ta.addEventListener('input', () => {
          clause.text = ta.value;
          if (get().view) { renderDocPreview(get().view); if (!get().briefDirty && $('brief')) $('brief').value = B.buildBrief(get().view, { protection: current().protection }); }
          save();
        });
        box.append(lbl, ta);
        list.append(box);
      }
    }

    function renderPrintSpec(v) {
      const spec = $('print-spec'); if (!spec || !v) return;
      spec.replaceChildren();
      const verNum = current().versions.at(-1)?.number || 1;
      const titleText = projectTitle() || (B.types[v.type] + ' Project');
      const b = current().baseline;
      const statusText = signed() ? (b?.importedRecord ? 'Imported approval record (verify locally)' : 'Approved locally (working record — not legal signature)') : 'Working draft — local approval pending';
      const head = el('div', { class: 'ps-head' }, [
        node('p', 'BRIEFREADY · DEVELOPMENT SPECIFICATION · VERSION V' + verNum + ' · ' + new Date().toLocaleDateString('sv-SE'), 'ps-meta'),
        el('h1', { text: titleText }),
        node('p', B.types[v.type] + ' · ' + v.score.percent + '% readiness (' + v.score.confirmed + ' of ' + v.score.total + ' applicable decisions) · ' + statusText, 'ps-meta')
      ]);
      spec.append(head);

      const addSec = (heading, bodyNodes) => {
        const s = el('section', { class: 'ps-sec' }, [el('h2', { text: heading })]);
        bodyNodes.forEach(n => s.append(n));
        spec.append(s);
      };

      const pts = v.points.filter(p => p.category !== 'other');
      const table = el('table', { class: 'ps-table' }, [
        el('thead', null, [el('tr', null, ['Priority', 'Status', 'Category', 'Requirement', 'Supporting evidence'].map(h => el('th', { text: h })))]),
        el('tbody', null, (pts.length ? pts : [{ priority: 'unassigned', status: 'missing', category: 'other', meaning: 'No requirements extracted.', quotes: [], source: 'rule' }]).map(pt => {
          const pr = pt.priority && pt.priority !== 'unassigned' ? (B.PRIORITY_WORD[pt.priority] || pt.priority) : (pt.suggestedPriority ? 'Unassigned (' + B.PRIORITY_WORD[pt.suggestedPriority] + ' suggested)' : 'Unassigned');
          const ev = pt.quotes?.length ? '“' + pt.quotes.join('” / “') + '” [' + (B.sources[pt.source] || pt.source) + ']' : (pt.source === 'user' ? 'User-approved local decision (no direct quote)' : 'Local reading');
          return el('tr', null, [
            el('td', { text: pr }),
            el('td', { text: B.STATUS_WORD[pt.status] || pt.status }),
            el('td', { text: B.CATEGORY_WORD[pt.category] || pt.category }),
            el('td', { text: pt.meaning }),
            el('td', { text: ev })
          ]);
        }))
      ]);
      addSec('1. Functional scope, constraints & priorities', [table]);

      const exclusions = v.points.filter(p => p.status === 'confirmed' && p.category === 'exclusion').map(p => p.meaning);
      const miss = v.checklist.filter(r => r.status === 'missing').map(r => r.label + ' — Missing (not specified; not excluded)');
      const unc = v.checklist.filter(r => r.status === 'unclear').map(r => r.label + ' — Unresolved: ' + r.why);
      addSec('2. Explicit exclusions (distinct from missing decisions)', [
        el('ul', { class: 'ps-list' }, (exclusions.length ? exclusions : ['No explicit exclusions confirmed.']).map(t => el('li', { text: t })))
      ]);

      const allCriteria = criteria();
      addSec('3. Acceptance criteria', [
        el('ul', { class: 'ps-list' }, (allCriteria.length ? allCriteria.map(c => '[' + c.status + '] ' + c.text + ' (Req: ' + c.meaning + ')') : ['No acceptance criteria generated yet.']).map(t => el('li', { text: t })))
      ]);

      const openAll = [...unc, ...miss, ...v.notUnderstood.map(c => 'Not understood clause ' + c.id + ': “' + c.redacted + '”'), ...v.questions.map((q, i) => 'Q' + (i + 1) + ' [' + q.priority + ']: ' + q.ask)];
      addSec('4. Open decisions & client questions', [
        el('ul', { class: 'ps-list' }, (openAll.length ? openAll : ['No open decisions remaining.']).map(t => el('li', { text: t })))
      ]);

      const prot = current().protection;
      if (prot?.enabled && prot.clauses?.some(c => c.selected)) {
        addSec('5. Suggested commercial terms — subject to agreement', [
          el('p', { class: 'ps-meta', text: 'Optional freelancer commercial suggestions only. Not client-confirmed requirements or legal advice.' }),
          el('ul', { class: 'ps-list' }, prot.clauses.filter(c => c.selected && c.text.trim()).map(c => el('li', { text: c.text.trim() })))
        ]);
      }
    }

    function renderDocPreview(v) {
      const box = $('doc-preview'); if (!box) return;
      box.replaceChildren();
      const b = current().baseline;
      const verNum = current().versions.at(-1)?.number || 1;
      const titleText = projectTitle() || (B.types[v.type] + ' Project');
      const confirmedPts = confirmed();
      const fmtPt = p => p.meaning + (p.priority && p.priority !== 'unassigned' ? ' [' + (B.PRIORITY_WORD[p.priority] || p.priority) + ']' : '');
      const list = (...cats) => confirmedPts.filter(p => cats.includes(p.category)).map(fmtPt);
      const missingRows = v.checklist.filter(r => r.status === 'missing').map(r => r.label + ' — Missing information (not specified; not excluded)');
      const unclearRows = v.checklist.filter(r => r.status === 'unclear').map(r => r.label + ' — Unresolved: ' + r.why);
      const approvalChip = signed() ? (b?.importedRecord ? 'Imported approval record · verify locally' : 'Approved locally · Baseline active')
        : b ? 'Edited after approval · Review again' : 'Working draft · Unapproved';

      box.append(el('div', { class: 'doc-head' }, [
        el('div', null, [
          node('p', 'PROJECT BRIEF DOCUMENT · VERSION ' + verNum, 'mono-pill'),
          el('h3', { text: titleText, style: 'font-family:var(--serif);font-size:1.85rem;font-weight:400;margin-top:4px' }),
          p(B.types[v.type] + ' · ' + v.score.percent + '% ready (' + v.score.confirmed + ' of ' + v.score.total + ' applicable decisions resolved)')
        ]),
        node('span', approvalChip, signed() && !b?.importedRecord ? 'chip chip-confirmed' : 'chip chip-unclear')
      ]));

      const secGrid = el('div', { class: 'doc-sections' });
      const addSec = (title, items) => {
        const s = el('div', { class: 'doc-sec' }, [el('h4', { text: title })]);
        const ul = el('ul');
        for (const t of (items.length ? items : ['None recorded'])) ul.append(node('li', t));
        s.append(ul); secGrid.append(s);
      };
      addSec('Confirmed scope & deliverables', list('deliverable', 'feature'));
      addSec('Technical & format constraints', list('constraint', 'done'));
      addSec('Explicit exclusions (client ruled out)', list('exclusion').length ? list('exclusion') : ['No explicit exclusions recorded']);
      addSec('Budget & timeline', [...confirmedPts.filter(p => p.category === 'budget').map(p => p.meaning), ...confirmedPts.filter(p => p.item === 'deadline').map(p => p.meaning)]);
      addSec('Responsibilities', list('responsibility'));
      addSec('Approved acceptance criteria', approved().map(c => c.text));
      addSec('Open & missing decisions (not exclusions)', [...unclearRows, ...missingRows]);
      addSec('Supporting evidence', confirmedPts.map(p => p.meaning + ' [' + B.sources[p.source] + '] ' + (p.quotes.length ? '— “' + p.quotes.join(' / ') + '”' : '(Manual / user-approved, no quote)')));
      const prot = current().protection;
      if (prot?.enabled && prot.clauses?.some(c => c.selected)) {
        addSec('Suggested commercial terms — subject to agreement (optional)', prot.clauses.filter(c => c.selected && c.text.trim()).map(c => c.text.trim()));
      }
      box.append(secGrid);
      renderPrintSpec(v);

      // Update Export panel status & sensitive quote warning
      const banner = $('export-status-banner');
      if (banner) banner.textContent = signed()
        ? (b?.importedRecord ? 'Imported approval record (' + stampText(b.time) + ') · Re-verify quotes locally before treating as signed.' : 'Approved locally (' + stampText(b.time) + ') · Open questions are listed separately from the approved scope.')
        : 'Draft status — Local approval pending. PDF clearly marks this document as a draft for review.';
      const warn = $('export-sensitivity-warn');
      if (warn) {
        const sensitiveTerms = ($('sensitive')?.value || '').split(',').map(s => s.trim()).filter(Boolean);
        const joinedQuotes = [projectTitle(), $('brief').value, ...approved().map(c => c.text), ...v.questions.map(q => q.ask),
          ...v.points.flatMap(p => [p.meaning, ...(p.quotes || []), ...(p.evidence || []).map(e => e.question)])].join('\n');
        const masked = B.redactText(joinedQuotes, sensitiveTerms.join(','));
        const hasMask = /\[(?:PHONE|EMAIL|LINK|KEY|PRIVATE|SECRET|ADDRESS|ID)\]/.test(masked);
        const rawPersonal = /\b(?:phone|email|whatsapp|address|password|secret|key)\b/i.test(v.text || '');
        warn.hidden = !(hasMask || rawPersonal || confirmedPts.some(p => p.quotes.length));
        if (!warn.hidden) {
          warn.textContent = (hasMask || rawPersonal)
            ? 'Privacy warning: Your source text or quotes may contain contact details, links, or sensitive terms. Review quotations before sending exports externally.'
            : 'Pre-export reminder: Supporting client quotations are included verbatim inside the exported brief.';
        }
      }
    }

    function showApproval(v) {
      const b = current().baseline;
      $('approval-status').textContent = (signed() ? 'Approved locally · ' + stampText(b.time) : b ? 'Changes since local approval · review again' : 'Draft · awaiting local review') + ' · ' + v.questions.length + ' open decisions';
      const conflicts = v.questions.some(q => q.priority === 'Critical');
      $('approve').disabled = !confirmed().length || signed() || conflicts;
      if (conflicts) $('approval-status').textContent += ' · Resolve conflicts before approval.';
      else if (!confirmed().length) $('approval-status').textContent += ' · Confirm at least one requirement first.';
      $('baseline').textContent = b ? 'Baseline approved ' + stampText(b.time) + '. Compare proposed follow-up changes against this baseline.' : 'Approve scope locally in Final Brief to unlock baseline change comparison.';
      if(b?.importedRecord){
        $('baseline').textContent='This comparison uses an imported baseline. Review it and approve locally before relying on it.';
        $('approval-status').textContent='Imported baseline · Local approval pending';
      }
      $('check-change').disabled = !b;
      $('go-approve').hidden = !!b;
      $('demo-change').disabled = !b;
      const box = $('final-review'); box.replaceChildren();
      for (const [title, items] of [
        ['Confirmed scope', confirmed().filter(p => p.category !== 'exclusion').map(p => p.meaning)],
        ['Explicit exclusions', confirmed().filter(p => p.category === 'exclusion').map(p => p.meaning)],
        ['Approved acceptance criteria', approved().map(c => c.text)],
        ['Open decisions (excluded from baseline)', v.score.remaining]
      ]) {
        const a = row(), list = node('ul'); a.append(node('strong', title), list);
        for (const item of items.length ? items : ['None recorded']) list.append(node('li', item));
        box.append(a);
      }
      renderDocPreview(v);
    }

    const describe = d => d.kind + ' · ' + (d.before ? d.before.meaning + ' → ' : '') + d.point.meaning + ' · ' + d.point.status + ' · ' + B.sources[d.point.source] + (d.point.quotes.length ? ' “' + d.point.quotes.join('” “') + '”' : '');

    function compare() {
      const index = Number($('version').value), v = current().versions[index];
      if (!v) return;
      const box = $('diff');
      box.replaceChildren(p('Comparing V' + v.number + ' (' + v.score.percent + '%) → Current (' + get().view.score.percent + '%)'));
      const diffs = B.compare(v.points, get().view.points);
      document.querySelectorAll('#history-timeline li').forEach(li => li.classList.toggle('active', Number(li.dataset.index) === index));
      if (v.title !== current().title) box.append(p('Project title changed.'));
      if (JSON.stringify(v.edits?.priorities || {}) !== JSON.stringify(get().edits?.priorities || {})) box.append(p('Requirement priorities changed since V' + v.number + '.'));
      if (v.rounds.length !== current().rounds.length) box.append(p('Saved question rounds changed.'));
      if (!diffs.length) box.append(p('Requirements match the selected snapshot.'));
      if (JSON.stringify(v.criteria) !== JSON.stringify(current().criteria)) box.append(p('Acceptance criteria statuses or wording changed.'));
      if (v.baseline?.time !== current().baseline?.time) box.append(p('Local approval baseline changed.'));
      for (const d of diffs) {
        const badge = d.explicit ? 'Explicitly removed' : d.kind;
        box.append(el('div', { class: 'delta-card kind-' + d.kind }, [
          node('span', badge, 'badge'),
          node('strong', (d.before ? d.before.meaning + ' → ' : '') + (d.explicit ? 'Removed: ' + d.point.meaning : d.point.meaning)),
          p(B.sources[d.point.source] + (d.point.quotes.length ? ' · “' + d.point.quotes.join('” “') + '”' : ''))
        ]));
      }
      const detail = el('details', { class: 'sub' }, [node('summary', 'Recorded points & notes in V' + v.number)]);
      for (const d of v.changes) detail.append(p(d));
      for (const point of v.points) detail.append(p(point.meaning + ' · ' + (point.quotes.join(' / ') || 'Local decision')));
      box.append(detail);
    }

    function history(v) {
      const x = current(), list = x.versions, last = list.at(-1);
      const snap = record();
      const signature = B.key(JSON.stringify([snap.source, snap.edits, snap.selection, snap.title, snap.overrides, snap.criteria, snap.points, snap.rounds, snap.baseline?.time]));
      if (!last || last.signature !== signature) {
        const prevScore = last?.score?.percent;
        const deltaText = prevScore != null ? (prevScore + '% → ' + v.score.percent + '%') : ('Initial ' + v.score.percent + '%');
        list.push({ ...snap, time: stamp(), number: (last?.number || 0) + 1, signature, deltaText, changes: B.compare(last?.points || [], v.points).map(describe) });
        if (list.length > 30) list.shift();
      }
      const prev = list.at(-2), latest = list.at(-1);
      $('movement').textContent = prev ? 'V' + prev.number + ' → V' + latest.number + ' · ' + prev.score.percent + '% → ' + v.score.percent + '%' : 'Initial review · V1';
      $('version').replaceChildren(...list.map((s, i) => option(i, 'V' + s.number + ' · ' + stampText(s.time) + ' · ' + s.score.percent + '%')).reverse());
      $('version').value = String(Math.max(0, list.length - 2));

      // Render chronological visual timeline newest first
      const tl = $('history-timeline');
      if (tl) {
        tl.replaceChildren();
        for (let i = list.length - 1; i >= 0; i--) {
          const item = list[i];
          const li = el('li', { class: 'tl-item' + (Number($('version').value) === i ? ' active' : '') });
          li.dataset.index = i;
          li.append(
            el('div', { class: 'row between' }, [
              el('strong', { text: 'Version V' + item.number + (item.signed ? ' · Approved' : item.baseline ? ' · Changed' : '') }),
              node('span', item.deltaText || (item.score.percent + '%'), 'badge')
            ]),
            p(stampText(item.time) + ' · ' + item.points.length + ' requirements · ' + (item.changes.length ? item.changes.length + ' changes' : 'Snapshot')),
            el('div', { class: 'row' }, [
              button('Compare', () => { $('version').value = String(i); compare(); $('history').scrollIntoView({block: 'nearest'}); }),
              button('Restore V' + item.number, () => triggerRestore(i))
            ])
          );
          tl.append(li);
        }
      }
      compare();
    }

    function restoreWorking(snap) {
      const s = get(), w = snap.working || {};
      $('project-title').value = current().title || 'Untitled project';
      $('request').value = w.draft ?? snap.source.text;
      $('count').textContent = $('request').value.length + ' / 6000';
      $('reply').value = w.reply || '';
      $('change').value = w.change || '';
      $('answer-note').textContent = '';
      s.briefDirty = typeof w.brief === 'string';
      s.questionsDirty = typeof w.questions === 'string';
      s.editingId = null;
      B.AI.refresh();
      render(w);
    }

    function applyRestoreByIndex(index) {
      cancel();
      const s = get(), x = current();
      const v = clone(x.versions[index]);
      if (!v) return;
      undoSnapshot = record();
      for (const k of ['selection', 'title', 'overrides', 'criteria', 'rounds', 'replies', 'round', 'baseline', 'protection']) {
        if (k in v) x[k] = v[k];
      }
      if ($('project-title')) $('project-title').value = x.title || 'Untitled project';
      if (v.source) {
        const { text, ai, aiModel, aiStats, sent } = v.source;
        s.review = Object.assign(B.review(text, ai && clone(ai)), { aiRaw: ai, aiModel, aiStats, sent });
        if(v.source.mode) s.review.mode = v.source.mode;
      }
      s.edits = v.edits; s.nextAdd = v.nextAdd; s.briefDirty = s.questionsDirty = false;
      if ($('undo-restore')) $('undo-restore').hidden = false;
      resetRestoredText('Restored version V' + v.number + '. Use Undo last restore if needed.');
      restoreWorking(v); say('Restored version ' + v.number);
    }

    function resetRestoredText(note) {
      generation++; invalidate();
      if ($('restore-status')) $('restore-status').textContent = note || '';
    }

    function triggerRestore(index) {
      const x = current(), v = x.versions[index];
      if (!v) return;
      if (B.ui?.confirm) {
        B.ui.confirm(
          'Restore version V' + v.number + '?',
          'Current work is preserved automatically for 1-click Undo if you change your mind.',
          'Restore V' + v.number,
          () => applyRestoreByIndex(index)
        );
      } else {
        applyRestoreByIndex(index);
      }
    }

    function applySelectedProposals(list) {
      const s = get(), x = current(), before = s.view.score.percent;
      const invalid = list.filter(a => a.point.status !== 'confirmed');
      list = list.filter(a => !a.unknown && a.point.status === 'confirmed');
      if (!list.length) return msg('No valid changes selected. Correct the unclear answers and preview again.');
      // Reuse the original reply and its offsets across individual approvals.
      const message = list[0].point.evidence[0].message;
      if (message === 'reply-' + (x.replies.length + 1)) x.replies.push({ round: x.round, text: $('reply').value, time: stamp() });
      const remaining = preview.filter(a => !list.includes(a));
      for (const a of list) {
        if (a.replace?.checked) {
          a.point.supersededClauses = s.view.points.filter(p => a.old.includes(p.id)).flatMap(p => [...(p.supersededClauses || []), ...(p.evidence || []).filter(e => e.message === 'request-1').map(e => e.clause)]);
          for (const id of a.old) s.edits.removed[id] = true;
        }
        s.edits.added.push({ ...a.point, updated: Date.now(), id: 'r' + s.nextAdd++ });
      }
      s.questionsDirty = false;
      if (!remaining.length) $('reply').value = '';
      render();
      if (remaining.length) displayProposals(remaining);
      msg('Approved ' + list.length + ' change' + (list.length === 1 ? '' : 's') + ' · ' + before + '% → ' + get().view.score.percent + '%.' +
        (invalid.length ? ' Skipped ' + invalid.length + ' unclear answers.' : ''));
    }

    function proposalTag(a) {
      if (a.unknown) return ['Unmatched answer', 'chip chip-not-understood'];
      if (a.point.conflicts?.length) return ['Conflicting answers', 'chip chip-unclear'];
      if (a.correction) return ['Inline correction', 'chip chip-unclear'];
      if (a.point.status === 'confirmed') return ['Valid answer', 'chip chip-confirmed'];
      return ['Invalid / Uncertain — review', 'chip chip-unclear'];
    }

    function propose() {
      invalidate();
      const x = current(), text = $('reply').value;
      displayProposals(B.parseAnswers(text, x.rounds[x.round], 'reply-' + (x.replies.length + 1)));
    }

    function displayProposals(items) {
      preview = items;
      const active = get().view.points;
      const deltas = B.delta(active, items.map(a => a.point));
      for (const a of preview) {
        const change = deltas.find(d => d.rawPoint === a.point && d.changeType === 'quantity_increase');
        if (change && change.before.status === 'confirmed') {
          a.point = {...change.point, quotes:[...a.point.quotes, ...change.before.quotes], evidence: [...a.point.evidence, ...(change.before.evidence || [])]};
          a.incrementOf = change.before.id;
        }
        a.replace = null;
        const card = row('proposal-card');
        const [tagLabel, tagCls] = proposalTag(a);
        const head = el('div', { class: 'pt-head' }, [node('span', tagLabel, tagCls), node('strong', a.label)]);
        const label = node('label', null, 'check');
        a.select = el('input', { type: 'checkbox', disabled: a.unknown || a.point.status !== 'confirmed' });
        label.append(a.select, document.createTextNode(a.unknown ? 'Unmatched — check question number or answer wording' : a.point.status === 'confirmed' ? 'Select for batch approval' : 'Needs clarification · skipped during approval'));

        a.old = get().view.checklist.find(r => r.key === a.key)?.pointIds || [];
        if (a.old.length > 1 && !['budget', 'deadline', 'done'].includes(a.key)) {
          const same = a.old.filter(id => get().view.points.some(p => p.id === id && B.topic(p) === B.topic(a.point)));
          if (same.length) a.old = same;
        }
        if (a.incrementOf) a.old = [a.incrementOf];
        const prevText = a.old.length
          ? get().view.points.filter(p => a.old.includes(p.id)).map(p => p.meaning).join('; ')
          : 'No prior recorded value';

        const compareBox = el('div', { class: 'proposal-compare' }, [
          el('div', null, [node('p', 'Previous recorded value', 'tagline'), p(prevText)]),
          el('div', null, [node('p', 'Proposed value (' + B.STATUS_WORD[a.point.status] + ')', 'tagline'), node('strong', a.point.meaning)])
        ]);
        const evLine = p('Reply quote: “' + a.point.quotes[0] + '”' + (a.point.reasons?.length ? ' · ' + a.point.reasons.join(' ') : ''));
        card.append(head, compareBox, evLine, label);

        if (a.old.length && a.point.status === 'confirmed') {
          const replace = node('label', null, 'check');
          a.replace = el('input', { type: 'checkbox', checked: !!a.incrementOf, disabled: !!a.incrementOf });
          replace.append(a.replace, document.createTextNode('Supersede earlier evidence for this decision'));
          card.append(replace);
        }
        if (!a.unknown && a.point.status === 'confirmed') {
          card.append(el('div', { class: 'row' }, [button('Approve this change', () => applySelectedProposals([a]))]));
        }
        $('proposals').append(card);
      }
      $('apply').hidden = !preview.some(a => !a.unknown);
      msg(preview.length ? 'Inspect valid vs invalid answers below. Invalid or ambiguous answers remain Unclear and do not inflate readiness.' : 'No answers parsed. Check numbering against the saved round or write a complete sentence.');
    }

    function draw(v) {
      generation++; invalidate(); $('delta').replaceChildren();
      $('pdf-status').textContent = 'Ready to generate locally from structured decisions.';
      $('project').value = current().selection;
      $('project').options[0].text = 'Automatic · ' + B.types[B.detect(v.text)];
      if ($('project-title') && !current().title) {
        $('project-title').value = v.text === B.demo ? 'Studio booking website' : B.types[v.type];
      }
      for (const id of ['guide', 'demo-reply', 'demo-change']) if ($(id)) $(id).hidden = v.text !== B.demo;
      $('percent').textContent = v.score.percent + '%'; $('meter').value = v.score.percent;
      $('fraction').textContent = v.score.confirmed + ' of ' + v.score.total + ' applicable decisions resolved';
      $('readiness').textContent = v.score.remaining.length ? 'Outstanding · ' + v.score.remaining.join(', ') : 'All applicable decisions resolved.';
      showRows(v); showQuestions(v); showRounds(); showCriteria(); renderProtectionGuide(); history(v); showApproval(v);
    }

    if ($('protection-toggle')) {
      $('protection-toggle').addEventListener('change', () => {
        const prot = current().protection || (current().protection = B.Projects.sanitizeProtection(null));
        prot.enabled = !!$('protection-toggle').checked;
        renderProtectionGuide();
        if (get().view) { renderDocPreview(get().view); if (!get().briefDirty && $('brief')) $('brief').value = B.buildBrief(get().view, { protection: prot }); }
        save();
      });
    }

    $('apply').onclick = () => {
      const selected = preview.filter(a => a.select.checked && !a.unknown);
      if (!preview.some(a=>!a.unknown && a.point.status==='confirmed'))return msg('No valid changes selected. Correct the unclear answers and preview again.');
      if (!selected.length) return msg('Select at least one proposal.');
      applySelectedProposals(selected);
    };

    if ($('criteria-filters')) {
      $('criteria-filters').addEventListener('click', e => {
        const b = e.target.closest('[data-crit-filter]');
        if (!b) return;
        criteriaFilter = b.getAttribute('data-crit-filter');
        showCriteria();
      });
    }

    $('project').append(option('auto', 'Automatic'), ...Object.entries(B.types).map(([k, t]) => option(k, t)));
    $('project').onchange = () => { current().selection = $('project').value; render(); };
    if ($('project-title')) {
      $('project-title').addEventListener('input', () => {
        current().title = $('project-title').value;
        if (get().view) { generation++; showApproval(get().view); dashboard(get().view); }
        save();
      });
    }
    $('project-title').addEventListener('change', () => { if (get().view) render(); });
    $('sensitive').addEventListener('input', () => { if (get().view) renderDocPreview(get().view); });
    document.addEventListener('briefready:tabchange', e => {
      if (!get().view) return;
      if (e.detail.tab === 'export') renderDocPreview(get().view);
      if (e.detail.tab === 'overview') dashboard(get().view);
    });
    B.attachClientForm({$,get,saveRound,propose,showRounds,save,invalidate});
    $('snapshot').onclick = saveRound;
    $('round').onchange = () => { current().round = Number($('round').value); showRounds(); invalidate(); save(); };
    $('reply').oninput = () => { invalidate(); save(); };
    $('preview').onclick = propose;
    $('demo-reply').onclick = () => { $('reply').value = 'Budget Rs 12000. Deadline is 15 March. Done when we approve the final delivery.'; propose(); };
    $('approve').onclick = () => {
      if (!get().view || $('approve').disabled) return;
      current().baseline = clone({ time: stamp(), key: approvalKey(), points: confirmed(), approved: approved() });
      render(); say('Scope approved locally.');
    };

    $('check-change').onclick = () => {
      const box = $('delta'), r = B.review($('change').value), base = current().baseline;
      if (!base) { box.replaceChildren(p('Approve scope locally first to create a baseline.')); return; }
      const changes = B.delta(base.points, r.points);
      const flags = B.changeImpact ? B.changeImpact(changes) : [];
      box.replaceChildren();
      if (!changes.length && !r.notUnderstood.length) {
        box.append(p('No recognized changes against the current approved baseline.'));
        return;
      }
      if (flags.length) {
        box.append(el('div', { class: 'notice' }, [
          el('strong', { text: 'Renegotiation & impact advisory (proposed only · never auto-approved): ' }),
          document.createTextNode(flags.join(' '))
        ]));
      }
      for (const d of changes) {
        const label = d.point.status !== 'confirmed' ? 'Uncertain · clarify first' : d.explicit ? 'Proposed removal' : d.changeType === 'quantity_increase' ? 'Quantity increase' : d.changeType === 'possible_refinement' ? 'Possible refinement / addition' : d.kind;
        const cls = 'delta-card kind-' + d.kind;
        const card = el('div', { class: cls });
        card.append(el('div', { class: 'pt-head' }, [node('span', label, 'badge'), node('strong', d.point.meaning)]));
        if (d.before) card.append(p('Before in baseline: ' + d.before.meaning + ' (“' + (d.before.quotes.join(' / ') || 'Local') + '”)'));
        if (d.refinementOf) card.append(p('Related baseline item kept intact: ' + d.refinementOf.meaning + ' — confirm whether to add or replace.'));
        const evPts = d.evidencePoint ? d.evidencePoint.quotes : d.rawPoint ? d.rawPoint.quotes : d.point.quotes;
        if (evPts.length) card.append(p('New client quote: “' + evPts.join(' / ') + '”'));
        box.append(card);
      }
      for (const c of r.notUnderstood) {
        box.append(el('div', { class: 'delta-card' }, [node('span', 'Uncertain / Unrecognized', 'badge'), p('“' + c.text + '” — Review manually.')]));
      }
      if (changes.length) box.append(button('Review as client reply', () => {
        current().round = -1; showRounds(); $('reply').value = $('change').value; propose(); save();
        if (B.ui?.setTab) B.ui.setTab('clarify');
        $('update').scrollIntoView({block:'start'});
      }));
    };

    $('change').oninput = () => { $('delta').replaceChildren(); save(); };
    $('demo-change').onclick = () => { $('change').value = 'Add online payments. Budget Rs 15000. Deliver by 30 March.'; $('check-change').click(); };
    $('version').onchange = compare;
    $('restore').onclick = () => triggerRestore(Number($('version').value));
    if ($('undo-restore')) {
      $('undo-restore').onclick = () => {
        if (!undoSnapshot) return;
        const snap = undoSnapshot; undoSnapshot = null;
        $('undo-restore').hidden = true;
        const x = current();
        for (const k of ['selection', 'title', 'overrides', 'criteria', 'rounds', 'replies', 'round', 'baseline', 'protection']) x[k] = snap[k];
        if (snap.source) {
          const {text, ai, aiModel, aiStats, sent} = snap.source;
          get().review = Object.assign(B.review(text, ai && clone(ai)), {aiRaw: ai, aiModel, aiStats, sent});
          if(snap.source.mode) get().review.mode = snap.source.mode;
        }
        get().edits = snap.edits; get().nextAdd = snap.nextAdd;
        cancel(); restoreWorking(snap); $('restore-status').textContent = 'Undid last version restore.'; say('Version restore undone.');
      };
    }

    $('pdf').onclick = async () => {
      const seq = generation;
      $('pdf').disabled=true;
      $('pdf-status').textContent = 'Preparing A4 pages locally…';
      try {
        const bytes = await B.makePDF(get().view, approved(), signed(), current().versions.at(-1).number, { projectTitle: projectTitle(), protection: current().protection });
        if (seq !== generation) return;
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        const a = el('a', { href: url, download: 'BriefReady-v' + current().versions.at(-1).number + '.pdf' });
        a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
        $('pdf-status').textContent = 'A4 PDF generated cleanly in browser. Review quotes before external sharing.';
      } catch {
        if (seq === generation) $('pdf-status').textContent = 'PDF export failed. Verify bundled pdf-lib and retry.';
      } finally { $('pdf').disabled=false; }
    };

    if ($('download-md')) {
      $('download-md').onclick = () => {
        const v = get().view; if (!v) return;
        const ver = current().versions.at(-1)?.number || 1;
        const md = B.buildMarkdownBrief(v, {
          title: projectTitle(),
          version: ver,
          approvedLocally: signed(),
          importedBaseline: !!current().baseline?.importedRecord,
          criteria: criteria(),
          workingBrief: get().briefDirty ? $('brief').value : '',
          protection: current().protection
        });
        const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
        const a = el('a', { href: url, download: 'BriefReady-v' + ver + '.md' });
        a.click(); setTimeout(() => URL.revokeObjectURL(url), 15000);
        $('pdf-status').textContent = 'Markdown (.md) brief generated locally. Review client quotations before sharing.';
        say('Markdown brief downloaded.');
      };
    }

    if ($('print-spec-btn')) {
      $('print-spec-btn').onclick = () => {
        const v = get().view; if (!v) return;
        renderPrintSpec(v);
        $('pdf-status').textContent = 'Opening A4 print development specification dialog…';
        window.print();
      };
    }

    return { draw, reset, saveRound, signed, restoreNow: applyRestoreByIndex, renderPrintSpec, renderProtectionGuide };
  };
})(globalThis.BR);
