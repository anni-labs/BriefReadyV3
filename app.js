/* app.js - workspace orchestration: intake, requirements filtering/sorting, evidence inspector, brief & storage. */
(function () {
  'use strict';
  var BR = window.BR;
  var STORE_KEY = 'briefready.v7', PROJECTS_KEY = 'briefready.projects.v9', workspace, pendingKey = null;
  var MAX_CHARS = 6000;

  var EXAMPLES = [
    { label: 'Hinglish bakery', text: 'Bhai bakery ke liye ek modern website chahiye, jaldi. Menu page aur contact form hona chahiye. Photos hum denge. Online payment abhi nahi.' },
    { label: 'Two deadlines', text: 'Need a simple site by Friday, but launch can be Monday, and no payment needed.' },
    { label: 'Change of scope', text: 'Website. Initially 5 pages. Now change to 3 pages. Add login. Actually forget login, use guest checkout only. Budget Rs 18000.' },
    { label: 'Two projects', text: 'Project A: Website for a bakery. Budget Rs 20000. Deadline Friday. Project B: Logo for a cafe. Budget Rs 3000. Deadline Tuesday.' },
    { label: 'Gym logo', text: 'We need a logo for our gym. Budget is Rs 5000. Please deliver by 20 December. Colors we will decide later.' },
    { label: 'Vague restaurant', text: 'Hi, we are a small restaurant and want a nice website, something simple and quick. Please call us on 98765 43210.' }
  ];

  var ADD_TYPES = [
    { v: 'deliverable', label: 'Something to deliver', cat: 'deliverable', ph: 'for example: Website for a bakery' },
    { v: 'page', label: 'A page', cat: 'feature', item: 'pages', ph: 'for example: Menu page' },
    { v: 'feature', label: 'A feature', cat: 'feature', ph: 'for example: Contact form' },
    { v: 'deadline', label: 'Deadline', cat: 'date', item: 'deadline', prefix: 'Deadline: ', ph: 'for example: 20 December' },
    { v: 'budget', label: 'Budget', cat: 'budget', item: 'budget', prefix: 'Budget: ', ph: 'for example: Rs 5000' },
    { v: 'content', label: 'Who writes the page text', cat: 'responsibility', item: 'content', ph: 'for example: Client provides page text' },
    { v: 'done', label: 'Definition of done', cat: 'done', item: 'done', prefix: 'Definition of done: ', ph: 'for example: Client approves the final version' },
    { v: 'exclusion', label: 'Not included', cat: 'exclusion', ph: 'for example: No online payment' },
    { v: 'constraint', label: 'Limit or condition', cat: 'constraint', ph: 'for example: Must work on mobile' },
    { v: 'responsibility', label: 'Who does what', cat: 'responsibility', ph: 'for example: Client provides photos' }
  ];
  var ROW_TO_TYPE = { pages: 'page', deadline: 'deadline', content: 'content', done: 'done', budget: 'budget' };
  var ICON = { confirmed: '✓', unclear: '!', missing: '✕', 'not-understood': '?' };

  var state = null;
  var savedProjects = [], privateProjects = [], selectedExportIds = new Set(), projectsLastStored = null, pendingImport = null, renamingProjectId = null;
  var reqFilter = { query: '', status: 'all', category: 'all', source: 'all', priority: 'all', sort: 'attention', compact: false };
  var selectedPointId = null;
  var replacedBackup = null;

  function freshState(projectId) {
    return {
      projectId: projectId || (BR.Projects ? BR.Projects.makeId() : 'prj-default'),
      savedAt: null,
      isTemplateSample: false,
      extra: BR.initial(), review: null,
      edits: { removed: {}, meanings: {}, added: [], priorities: {}, updated: {} }, nextAdd: 1, editingId: null,
      briefDirty: false, questionsDirty: false, coverageOpen: false, view: null
    };
  }
  state = freshState();

  function $(id) { return document.getElementById(id); }
  function el(tag, props, kids) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v == null || v === false) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function clear(n) { if (n) n.replaceChildren(); }
  function say(msg) { var l = $('live'); if (!l) return; l.textContent = ''; setTimeout(function () { l.textContent = msg; }, 30); }
  function chip(status) {
    return el('span', { class: 'chip chip-' + status }, [el('span', { class: 'ico', 'aria-hidden': 'true', text: ICON[status] || '•' }), BR.STATUS_WORD[status] || status]);
  }
  function reduceMotion() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function flash(node) {
    if (!node) return;
    node.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
    node.classList.remove('flash'); void node.offsetWidth; node.classList.add('flash');
    setTimeout(function () { node.classList.remove('flash'); }, 1500);
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  /* ---------- browser storage ---------- */
  function remembering() { var b = $('remember'); return !b || b.checked; }
  let libraryBlocked=false;
  function updateSavePill() {
    if($('intake-storage')) $('intake-storage').textContent = remembering() ? 'Draft autosave on · Anyone using this browser profile can see saved data.' : 'Private session · New work stays in this tab until you close or reload it.';
    if($('private-toggle')) $('private-toggle').textContent = remembering() ? 'Use private session' : 'Enable autosave';
    if($('save-project-btn')) $('save-project-btn').textContent=activeLibrary().some(p=>p.id===state.projectId)?'Update in library':'Add to library';
    var pill = $('ws-save-pill');
    if (!pill) return;
    if (!remembering()) {
      pill.textContent = 'Private session';
      pill.setAttribute('data-state', 'private');
    } else {
      pill.textContent = state.review || $('request').value ? 'Draft autosaved' : 'Autosave on';
      pill.setAttribute('data-state', '');
    }
  }
  function storageError(message) {
    $('ws-save-pill').textContent = 'Storage error';
    $('ws-save-pill').setAttribute('data-state', 'attention');
    $('storage-message').textContent = message;
    $('storage-warning').hidden = false;
    $('storage-warning').textContent = message;
  }
  let lastStored = null;
  function pauseSaving() {
    $('remember').checked = false;
    updateSavePill();
    $('storage-message').textContent = 'Saving paused in this tab because another tab changed or cleared the project. Reload to use the saved state, or enable saving here to replace it.';
    $('storage-warning').textContent = $('storage-message').textContent;
    $('storage-warning').hidden = false;
  }
  function activeLibrary() { return remembering() ? savedProjects : privateProjects; }
  function libraryError(message) {
    $('projects-library-note').textContent=message;
    $('library-alert').textContent=message;
    $('library-alert').hidden=false;
    say(message);
    return false;
  }

  function save() {
    clearSharePreview();
    $('export-edits').hidden=!state.briefDirty;
    updateSavePill();
    if (!remembering()) return;
    try {
      // A storage event can arrive after an input event. Check synchronously too.
      if (localStorage.getItem('briefready.remember') === 'off' || localStorage.getItem(STORE_KEY) !== lastStored) {
        pauseSaving();
        return;
      }
      var data = { v: 9, projectId: state.projectId, isTemplateSample: !!state.isTemplateSample, draft: $('request').value };
      if (state.review) {
        data.reviewed = { text: state.review.text, mode: state.review.mode, ai: state.review.aiRaw || null, model: state.review.aiModel || '', stats: state.review.aiStats || null, sent: state.review.sent || null };
        data.extra = state.extra; data.reply = $('reply').value; data.change = $('change').value; data.edits = state.edits; data.nextAdd = state.nextAdd;
        if (state.briefDirty) data.brief = $('brief').value;
        if (state.questionsDirty) data.questions = $('questions').value;
      }
      const raw = JSON.stringify(data);
      if (raw !== lastStored) localStorage.setItem(STORE_KEY, raw);
      lastStored = raw;
      if (!$('storage-warning').hidden) $('storage-message').textContent = 'Local saving resumed.';
      $('storage-warning').hidden = true;
    } catch (e) { storageError('Draft could not be saved. Storage may be full or blocked. Keep this tab open and copy your work.'); }
  }
  function load() {
    try {
      var raw = lastStored = localStorage.getItem(STORE_KEY);
      if (!raw) {
        var prior = JSON.parse(localStorage.getItem('briefready.v1') || 'null');
        if (typeof prior?.draft === 'string') {
          if ($('storage-message')) $('storage-message').textContent = 'Recovered earlier draft input.';
          return { draft: prior.draft.slice(0, MAX_CHARS) };
        }
        return null;
      }
      var d = JSON.parse(raw);
      if ((d.v !== 7 && d.v !== 9) || typeof d.draft !== 'string' || d.draft.length > MAX_CHARS) throw Error();
      if (d.reviewed && !(d.edits?.removed && d.edits?.meanings && Array.isArray(d.edits.added) && d.extra && Array.isArray(d.extra.versions)
        && Array.isArray(d.extra.rounds) && Array.isArray(d.extra.replies) && typeof d.reviewed.text === 'string')) throw Error();
      return d;
    } catch (e) {
      if ($('storage-message')) $('storage-message').textContent = 'The saved draft is unreadable. Start a new review to replace it.';
      return null;
    }
  }
  function loadProjectsLibrary() {
    if (!remembering() || !BR.Projects) return;
    try {
      var raw = projectsLastStored = localStorage.getItem(PROJECTS_KEY);
      if (!raw) { savedProjects = []; return; }
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.v !== 9 || !Array.isArray(parsed.projects)) throw Error('Unknown library format');
      savedProjects = parsed.projects.map(function (p) { return BR.Projects.buildRecord(p); });
    } catch (e) {
      savedProjects = [];
      libraryBlocked=true;
      libraryError('Your saved library could not be read. Writes are paused to protect the original. Download a recovery copy before clearing storage.');
      $('recover-library').hidden=false;
    }
  }
  function commitLibrary(list) {
    clearSharePreview();
    if (!remembering()) { privateProjects=list; return true; }
    if(libraryBlocked) return libraryError('Saved data is unreadable. Download a recovery copy first.');
    try {
      if (localStorage.getItem('briefready.remember') === 'off' || localStorage.getItem(PROJECTS_KEY) !== projectsLastStored) {
        pauseSaving(); return false;
      }
      const payload = JSON.stringify({ v: 9, projects: list });
      if (payload !== projectsLastStored) localStorage.setItem(PROJECTS_KEY, payload);
      projectsLastStored=payload;
      savedProjects=list;
      $('library-alert').hidden=true;
      return true;
    } catch (e) {
      return libraryError('Library change not saved. Storage may be full or unavailable. Your previous library is intact. Export a copy before leaving.');
    }
  }
  function wipe() {
    try {
      localStorage.removeItem(STORE_KEY); localStorage.removeItem('briefready.v1'); lastStored = null;
      $('storage-warning').hidden = true;
      return true;
    } catch (e) { storageError('Could not erase browser storage. Check site permissions and clear site data.'); return false; }
  }
  function wipeAllStorage() {
    try {
      localStorage.removeItem(STORE_KEY);
      localStorage.removeItem('briefready.v1');
      localStorage.removeItem(PROJECTS_KEY);
      lastStored = null;
      projectsLastStored = null; libraryBlocked=false;
      $('recover-library').hidden=true; $('library-alert').hidden=true;
      savedProjects = [];
      privateProjects = [];
      selectedExportIds.clear();
      $('storage-warning').hidden = true;
      return true;
    } catch (e) { storageError('Could not erase browser storage. Check site permissions and clear site data.'); return false; }
  }

  /* ---------- review execution ---------- */
  function runReview(text, restore) {
    return Promise.resolve().then(function () {
      if (restore?.loading && !restore.ai) return BR.review(text);
      if (restore && restore.ai) {
        var r = BR.review(text, structuredClone(restore.ai));
        if (restore.mode) r.mode = restore.mode;
        r.aiRaw = restore.ai; r.aiModel = restore.model || ''; r.aiStats = restore.stats || null; r.sent = restore.sent || null;
        return r;
      }
      return BR.reviewHook ? BR.reviewHook(text) : BR.review(text);
    }).catch(function () {
      var r = BR.review(text); r.note = 'The AI step failed, so local rules were used instead.'; return r;
    });
  }

  var reviewSeq = 0, activeProjectToken = 0;
  function cancelReview() {
    reviewSeq++; activeProjectToken++; BR.AI.cancel();
    var btn = $('review-btn');
    if (btn) { btn.disabled = false; btn.textContent = 'Analyse request'; }
  }

  function hasSubstantiveWork() {
    return !!(state.review || ($('request')?.value || '').trim());
  }

  function showRecoveryBanner(show, msgText) {
    var b = $('recovery-banner');
    if (!b) return;
    b.hidden = !show;
    if (show && $('recovery-text')) $('recovery-text').textContent = msgText || 'Previous project backed up.';
  }

  function startReview(text, restore) {
    reviewSeq++;
    BR.AI.cancel();
    var mySeq = reviewSeq;
    var myProj = state.projectId;
    var myToken = activeProjectToken;
    var btn = $('review-btn');
    btn.disabled = true; btn.textContent = 'Analysing…';
    say('Analysing the client request.');

    return runReview(text, restore).then(function (review) {
      if (mySeq !== reviewSeq || myToken !== activeProjectToken) return;
      if (!restore && state.review && state.review.text === text) {
        restore = { projectId: state.projectId, isTemplateSample: state.isTemplateSample, edits: state.edits, nextAdd: state.nextAdd, mode: review.mode, extra: state.extra, brief: state.briefDirty ? $('brief').value : undefined, questions: state.questionsDirty ? $('questions').value : undefined };
      }
      if (!restore && state.review && text.startsWith(state.review.text) && state.review.text.trim().length) {
        var edits = structuredClone(state.edits);
        var ids = new Set(review.points.map(function (p) { return p.id; }));
        Object.keys(edits.meanings).forEach(function (key) { if (!ids.has(key)) delete edits.meanings[key]; });
        restore = { projectId: state.projectId, isTemplateSample: state.isTemplateSample, edits: edits, nextAdd: state.nextAdd, mode: review.mode, extra: state.extra, brief: state.briefDirty ? $('brief').value : undefined, questions: state.questionsDirty ? $('questions').value : undefined };
      }
      if (!restore) {
        if (hasSubstantiveWork() && state.review) {
          replacedBackup = structuredClone({
            projectId: state.projectId, isTemplateSample: state.isTemplateSample,
            draft: state.review.text, extra: state.extra, mode: state.review.mode, ai: state.review.aiRaw,
            model: state.review.aiModel, stats: state.review.aiStats, sent: state.review.sent,
            brief: state.briefDirty ? $('brief').value : undefined, questions: state.questionsDirty ? $('questions').value : undefined,
            change: $('change').value,
            edits: state.edits, nextAdd: state.nextAdd, reply: $('reply')?.value || ''
          });
          showRecoveryBanner(true, 'Previous project kept in this tab until reload, replacement or clearing.');
        } else {
          replacedBackup = null; showRecoveryBanner(false);
        }
        workspace.reset(); resetFilters(); pendingKey = null;
        $('add-text').value = ''; $('add-details').open = false;
        if (!state.review && $('project-title').value !== 'Untitled project') review.initialTitle = $('project-title').value;
        if (!state.review && state.extra.selection && state.extra.selection !== 'auto') review.initialSelection = state.extra.selection;
      }
      var keep = restore && restore.edits && (review.mode === restore.mode || restore.fromSnapshot);
      var preservedSample = restore ? !!restore.isTemplateSample : !!state.isTemplateSample;
      var targetId = (!restore && hasSubstantiveWork() && state.review && BR.Projects) ? BR.Projects.makeId() : (restore?.projectId || myProj);
      state = freshState(targetId);
      state.isTemplateSample = preservedSample;
      state.review = review;
      if (review.initialTitle) state.extra.title = review.initialTitle;
      if (review.initialSelection) state.extra.selection = review.initialSelection;
      state.coverageOpen = review.notUnderstood.length > 0;
      if (keep) {
        state.extra = BR.Projects ? BR.Projects.sanitizeExtra(restore.extra) : (restore.extra || BR.initial());
        state.edits = BR.Projects ? BR.Projects.sanitizeEdits(restore.edits) : restore.edits;
        state.nextAdd = restore.nextAdd || 1;
        if (typeof restore.brief === 'string') state.briefDirty = true;
        if (typeof restore.questions === 'string') state.questionsDirty = true;
      }
      if ($('project-title') && state.extra.title) $('project-title').value = state.extra.title;
      if ($('sample-template-banner')) $('sample-template-banner').hidden = !state.isTemplateSample;
      selectedPointId = null;
      $('results').hidden = false;
      renderAll(restore);
      if (!restore || !restore.loading) {
        say('Analysis finished. ' + plural(state.view.points.length, 'requirement', 'requirements') + ' extracted.');
      }
    }).catch(function () {
      if (mySeq !== reviewSeq || myToken !== activeProjectToken) return;
      state = freshState(); workspace.reset(); $('results').hidden = true; $('ws-content').classList.add('is-empty');
      $('request-error').textContent = 'Review could not be restored. Your input is still safe to re-analyse.';
      $('request-error').hidden = false;
    }).then(function () {
      if (mySeq === reviewSeq && myToken === activeProjectToken) { btn.disabled = false; btn.textContent = 'Analyse request'; }
    });
  }

  /* ---------- Rendering ---------- */
  function renderAll(restore) {
    var view = state.view = BR.scope(BR.makeView(state.review, state.edits), state.extra.selection, state.extra.overrides);
    $('ws-content').classList.remove('is-empty');
    $('save-receipt').textContent='';
    renderMode(); renderAiInfo(); renderSummary(view); renderDecisions(view);
    renderBrief(view, restore); renderQuestions(view, restore);
    renderRequest(view); workspace.draw(view); renderOverviewDashboard(view); renderPoints(view);
    renderInspector(view); renderCoverage(view); updateDraftStatus(); renderProjectsView();
    save();
  }

  function renderMode() {
    var m = $('mode'), r = state.review, ai = r && r.mode === 'ai';
    if (m) {
      m.textContent = ai ? 'AI opt-in · Checked locally' : 'Local rules mode';
      m.className = 'mode' + (ai ? ' ai' : '');
    }
    var n = $('notice');
    if (r && r.note) { n.textContent = r.note; n.hidden = false; } else { n.hidden = true; }
  }

  function renderAiInfo() {
    var r = state.review, st = r && r.aiStats, p = $('ai-stats');
    if (st && p) {
      p.textContent = 'AI proposed ' + plural(st.proposed, 'point', 'points') + '. Validator kept ' + st.kept + ' for review (' + (st.unsupported || 0) + ' unsupported held as Unclear' + (st.rejected ? ', ' + st.rejected + ' rejected' : '') + ').'
        + (r.aiModel ? ' Model: ' + r.aiModel + '.' : '');
      p.hidden = false;
    } else if (p) { p.hidden = true; }
    var sent = r && r.sent;
    if ($('sent-details')) $('sent-details').hidden = !sent;
    if (sent && $('sent')) $('sent').textContent = sent.map(function (t, i) { return (i + 1) + '. ' + t; }).join('\n');
  }

  function renderSummary(view) {
    var s = $('summary'); clear(s);
    var conf = view.points.filter(function (p) { return p.status === 'confirmed'; }).length;
    var unc = view.points.filter(function (p) { return p.status === 'unclear'; }).length;
    var miss = view.checklist.filter(function (r) { return r.status === 'missing'; }).length;
    var nu = view.notUnderstood.length;
    [['confirmed', conf], ['unclear', unc], ['missing', miss], ['not-understood', nu]].forEach(function (t) {
      s.appendChild(el('div', { class: 'stat stat-' + t[0] }, [
        el('span', { class: 'num', text: String(t[1]) }),
        el('span', { class: 'lab' }, [el('span', { 'aria-hidden': 'true', text: ICON[t[0]] + ' ' }), BR.STATUS_WORD[t[0]]])
      ]));
    });
    var rd = BR.readiness(view.checklist), rn = $('readiness');
    if (rn) rn.textContent = 'Readiness: ' + rd.percent + '% (' + rd.confirmed + ' of ' + rd.total + ' applicable decisions resolved)' + (rd.remaining.length ? ' · Open: ' + rd.remaining.join(', ') + '.' : '.');
    var red = BR.redactText(view.text);
    var ph = (red.match(/\[PHONE\]/g) || []).length, em = (red.match(/\[EMAIL\]/g) || []).length, ln = (red.match(/\[LINK\]/g) || []).length, ky = (red.match(/\[KEY\]/g) || []).length;
    if ($('redaction')) {
      $('redaction').textContent = (ph + em + ln + ky)
        ? 'Redacted before analysis: ' + [ph && plural(ph, 'phone', 'phones'), em && plural(em, 'email', 'emails'), ln && plural(ln, 'link', 'links'), ky && plural(ky, 'key', 'keys')].filter(Boolean).join(', ') + '.'
        : 'Privacy note: review client quotes before sharing exported PDFs externally.';
    }
  }

  function renderDecisions(view){
    const split=$('split-box'), list=$('split-list'), trail=$('decision-trail'), box=$('decision-list');
    clear(list);clear(trail);clear(box);
    split.hidden=!view.parts.length;
    $('split-save').disabled=!view.parts.length || view.parts.some(x=>!x.text);
    $('split-status').textContent='';
    for(const section of view.parts)list.append(el('p',{class:'split-part'},[el('strong',{text:section.title}),el('span',{text:section.text||'Missing text'})]));
    $('split-save').onclick=()=>{
      if($('request').value!==view.text){$('split-status').textContent='Reanalyse your changes first.';return;}
      const fresh=view.parts.map(x=>BR.Projects.buildRecord({title:x.title,draft:x.text,reviewed:{text:x.text,mode:'rules'},extra:{title:x.title}}));
      if(!commitLibrary(fresh.concat(activeLibrary())))return;
      $('split-save').disabled=true;
      renderProjectsView();
      $('split-status').textContent='Added '+fresh.length+' projects'+(remembering()?' to the library.':' to this private tab.');
      $('split-status').append(el('button',{class:'link',type:'button',text:'Open projects →',onclick:()=>BR.ui.setTab('projects')}));
    };
    for(const change of state.review.revisions||[]){
      trail.append(el('p',{class:'decision-note',text:'Revision in message · '+change.before+' → '+change.after+' (“'+view.clauses[change.clause-1].text+'”)'}));
    }
    const excludedCost=view.clauses.find(c=>BR.incidentalCost(c.redacted)&&/\d/.test(c.redacted)&&!view.points.some(p=>p.clause===c.id && p.category==='budget'));
    if(excludedCost)trail.append(el('p',{class:'decision-note',text:'Left out of budget · “'+excludedCost.redacted+'” looks like a separate expense. Check this with the client.'}));
    const rank=p=>p.conflicts?.length?0:p.category==='exclusion'?1:p.category==='budget'||p.category==='date'?2:p.status==='unclear'?3:4;
    const choices=view.points.filter(p=>p.category!=='other').sort((a,b)=>rank(a)-rank(b)).slice(0,4);
    $('decisions').hidden=!choices.length&&!trail.childElementCount;
    for(const p of choices){
      const key=p.status==='unclear'?'Check':p.category==='exclusion'?'Excluded':BR.sources[p.source]||'Inferred';
      const words=p.evidence?.[0]?.context||p.quotes.join(' / ');
      const button=el('button',{type:'button',class:'decision-line',onclick:()=>{BR.ui.setTab('evidence');jumpTo(p.id);}},[
        el('span',{class:'decision-kind '+(p.status==='unclear'?'check-it':'supported'),text:key}),
        el('strong',{text:p.meaning}),el('span',{class:'decision-source',text:words?'“'+words+'”':'Manual decision'}),
        el('span',{'aria-hidden':'true',text:'↗'})
      ]);
      box.append(button);
    }
  }

  function renderOverviewDashboard(view) {
    var conflicts = view.points.filter(function (p) { return p.conflicts && p.conflicts.length; }).length;
    var openQs = view.questions.length;
    var ver = (state.extra.versions.at(-1)?.number) || 1;
    var hasBaseline = workspace.signed();

    if ($('badge-reqs')) $('badge-reqs').textContent = String(view.points.length);
    if ($('badge-qs')) $('badge-qs').textContent = String(openQs);
    if ($('badge-scope')) $('badge-scope').textContent = view.score.percent + '%';
    if ($('badge-version')) $('badge-version').textContent = 'V' + ver;
    if ($('overview-version')) $('overview-version').textContent = 'Version V' + ver + ' · ' + BR.types[view.type];
    if ($('overview-approval')) $('overview-approval').textContent = hasBaseline ? 'Baseline active (' + new Date(state.extra.baseline.time).toLocaleDateString() + ')' : state.extra.baseline ? 'Changed since approval · review again' : 'Draft · local approval pending';

    var stPill = $('ws-status-pill');
    if (stPill) {
      stPill.textContent = hasBaseline ? (openQs ? 'Partial approval · ' : 'Approved · ') + view.score.percent + '%' : (openQs ? 'Needs clarification · ' + view.score.percent + '%' : 'Ready to approve · ' + view.score.percent + '%');
      stPill.setAttribute('data-state', hasBaseline ? 'approved' : (conflicts || openQs ? 'attention' : 'approved'));
    }

    // Contextual next action (V8 Section 5)
    var titleEl = $('next-action-title'), descEl = $('next-action-desc'), btnEl = $('next-action-btn');
    if (titleEl && descEl && btnEl) {
      var targetTab = 'brief', actTitle = 'Review final brief & approve locally', actDesc = 'No unresolved decisions remain. Confirm scope locally and export A4 PDF.';
      if(view.parts.length){
        targetTab='projects'; actTitle='Separate the project scopes';actDesc='Save the sections above, then open each project from the library.';
      } else if (conflicts > 0) {
        targetTab = 'requirements';
        actTitle = 'Resolve ' + plural(conflicts, 'conflicting requirement', 'conflicting requirements');
        actDesc = 'Conflicting values remain Unclear and prevent local scope approval until resolved.';
      } else if (openQs && $('reply')?.value?.trim() && !$('apply').hidden) {
        targetTab = 'clarify';
        actTitle = 'Validate drafted client reply';
        actDesc = 'Preview the reply proposals and approve valid answers into your scope.';
      } else if (openQs > 0) {
        targetTab = 'clarify';
        actTitle = 'Send ' + Math.min(5, openQs) + ' clarification question' + (openQs === 1 ? '' : 's');
        actDesc = openQs + ' applicable decision' + (openQs === 1 ? ' remains' : 's remain') + ' open (' + view.questions.slice(0, 3).map(function (q) { return q.label; }).join(', ') + ').';
      } else if (!hasBaseline) {
        targetTab = 'brief';
        actTitle = 'Approve scope locally';
        actDesc = 'Confirm criteria and record your local baseline before tracking future scope changes.';
      } else {
        targetTab = 'export';
        actTitle = 'Export PDF brief or check scope changes';
        actDesc = 'All decisions resolved and baseline recorded. Ready for A4 download or new requests.';
      }
      titleEl.textContent = actTitle;
      descEl.textContent = actDesc;
      btnEl.textContent = 'Continue to ' + targetTab.charAt(0).toUpperCase() + targetTab.slice(1) + ' →';
      btnEl.onclick = function () { if (BR.ui) BR.ui.setTab(targetTab); };
    }

    // Priority unresolved list
    var blkBox = $('overview-blockers');
    if (blkBox) {
      clear(blkBox);
      if (!view.questions.length && !view.notUnderstood.length) {
        blkBox.appendChild(el('p', { class: 'hint', text: 'No unresolved decisions or critical blockers found.' }));
      } else {
        view.questions.slice(0, 4).forEach(function (q) {
          var item = el('div', { class: 'record' }, [
            el('div', { class: 'row between' }, [
              el('div', null, [
                el('div', { class: 'pt-head' }, [el('span', { class: 'badge', text: q.priority }), chip(q.status), el('strong', { text: q.label })]),
                el('p', { class: 'hint', text: q.ask + ' — ' + q.reason })
              ]),
              el('div', { class: 'row' }, [
                q.pointIds.length ? el('button', { type: 'button', class: 'btn small', text: 'Inspect', onclick: function () { jumpTo(q.pointIds[0]); if (BR.ui) BR.ui.setTab('evidence'); } }) : null,
                el('button', { type: 'button', class: 'btn small primary', text: 'Clarify', onclick: function () { if (BR.ui) BR.ui.setTab('clarify'); } })
              ].filter(Boolean))
            ])
          ]);
          blkBox.appendChild(item);
        });
      }
    }
  }

  /* ---------- Interactive Evidence Highlighting & Synchronized Inspector ---------- */
  function pointById(view, id) {
    if (!view) return null;
    for (var i = 0; i < view.points.length; i++) if (view.points[i].id === id) return view.points[i];
    return null;
  }

  function renderRequest(view) {
    var box = $('request-view'); clear(box);
    var text = view.text, n = text.length, rank = new Array(n), ids = new Array(n), clauseOf = new Array(n), i;
    for (i = 0; i < n; i++) { rank[i] = 0; ids[i] = []; clauseOf[i] = 0; }
    view.points.forEach(function (p) {
      if (p.source === 'user' || p.source === 'reply') return;
      var r = p.status === 'unclear' ? 3 : 2;
      (p.locs || []).forEach(function (l) {
        for (var k = l.start; k < l.end && k < n; k++) {
          if (r > rank[k]) rank[k] = r;
          if (ids[k].indexOf(p.id) === -1) ids[k].push(p.id);
        }
      });
    });
    view.notUnderstood.forEach(function (c) {
      for (var k = c.start; k < c.end && k < n; k++) if (rank[k] === 0) { rank[k] = 1; clauseOf[k] = c.id; }
    });
    var runStart = 0;
    function key(k) { return rank[k] + '|' + ids[k].join(',') + '|' + clauseOf[k]; }
    function flush(end) {
      if (end <= runStart) return;
      var chunk = text.slice(runStart, end), r = rank[runStart];
      if (!r) box.appendChild(document.createTextNode(chunk));
      else {
        var cls = r === 3 ? 'unclear' : (r === 2 ? 'confirmed' : 'nu');
        var word = r === 3 ? 'Unclear' : (r === 2 ? 'Confirmed' : 'Not understood');
        var first = ids[runStart][0], target = first || ('c' + clauseOf[runStart]);
        var names = ids[runStart].map(function (id) { return pointById(view, id); }).filter(Boolean).map(function (p) { return p.meaning; });
        var label = chunk + ' · ' + word + (names.length ? ': ' + names.join('; ') : '') + '. Press Enter to inspect.';
        box.appendChild(el('mark', {
          class: 'hl hl-' + cls + (first && first === selectedPointId ? ' selected' : ''),
          tabindex: '0', role: 'button', title: label, 'aria-label': label,
          'data-points': ids[runStart].join(','), 'data-clause': clauseOf[runStart] || null,
          onclick: function () { jumpTo(target); },
          onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jumpTo(target); } }
        }, [chunk]));
      }
      runStart = end;
    }
    for (i = 1; i < n; i++) if (key(i) !== key(i - 1)) flush(i);
    flush(n);
  }

  function renderInspector(view) {
    var sel = $('inspector-select'), body = $('inspector-body');
    if (!sel || !body) return;
    clear(sel); clear(body);
    if (!view || !view.points.length) {
      body.appendChild(el('p', { class: 'hint', text: 'Analyse a request to inspect requirement quotations, clauses, validation outcomes, and provenance.' }));
      return;
    }
    view.points.forEach(function (p) {
      sel.appendChild(el('option', { value: p.id, text: '[' + BR.STATUS_WORD[p.status] + '] ' + p.meaning }));
    });
    if (!selectedPointId || !pointById(view, selectedPointId)) selectedPointId = view.points[0].id;
    sel.value = selectedPointId;
    var p = pointById(view, selectedPointId);
    if (!p) return;

    var prov = p.source === 'user' ? 'User-approved manual decision (never falsely attributed to client quote)'
      : p.source === 'reply' ? 'Client clarification reply (validated locally)'
      : p.unverified ? 'AI interpretation held unverified — requires human decision'
      : p.source === 'ai' ? 'AI interpretation validated against local clause'
      : p.source === 'both' ? 'Agreed by both deterministic rules and AI check'
      : 'Deterministic local rule interpretation';

    body.appendChild(el('div', { class: 'pt-head' }, [chip(p.status), el('span', { class: 'badge', text: BR.CATEGORY_WORD[p.category] || p.category }), el('span', { class: 'badge', text: BR.sources[p.source] })]));
    body.appendChild(el('h4', { text: p.meaning, style: 'margin:4px 0;font-size:1.05rem' }));
    body.appendChild(el('div', { class: 'ev-box' }, [
      el('p', { class: 'tagline', text: 'Approval & extraction provenance' }),
      el('p', { class: 'hint', text: prov })
    ]));

    if (p.evidence && p.evidence.length) {
      p.evidence.forEach(function (e, idx) {
        body.appendChild(el('div', { class: 'ev-box' }, [
          el('p', { class: 'tagline', text: 'Evidence ' + (idx + 1) + ' · ' + e.message + ' · clause ' + e.clause + ' · span ' + e.start + '–' + e.end + ' · ' + BR.sources[e.method] }),
          el('p', { text: 'Exact quotation: “' + e.quote + '”', style: 'font-weight:700;margin:4px 0' }),
          el('p', { class: 'hint', text: 'Source passage: ' + e.context })
        ]));
      });
    } else {
      body.appendChild(el('div', { class: 'ev-box' }, [
        el('p', { class: 'tagline', text: 'Quotations' }),
        el('p', { class: 'hint', text: 'No client quotation attached (manual/edited entry marked User-approved).' })
      ]));
    }

    body.appendChild(el('div', { class: 'ev-box' }, [
      el('p', { class: 'tagline', text: 'Validation outcome' }),
      el('p', { class: 'hint', text: p.reasons && p.reasons.length ? p.reasons.join(' · ') : (p.source === 'user' ? 'User-approved entry.' : 'Passed strict quotation, negation, and semantic alignment checks.') })
    ]));

    if (p.conflicts && p.conflicts.length) {
      body.appendChild(el('div', { class: 'error' }, [
        el('strong', { text: 'Conflicting evidence: ' }),
        document.createTextNode(p.conflicts.join(' | '))
      ]));
    }

    var btns = el('div', { class: 'row' });
    if (p.source !== 'user' && p.source !== 'reply') {
      btns.appendChild(el('button', { type: 'button', class: 'btn small', text: 'Highlight in request', onclick: function () { showPointInRequest(p.id); } }));
    }
    btns.appendChild(el('button', { type: 'button', class: 'btn small primary', text: 'Manage in Requirements →', onclick: function () {
      if (!$('card-' + p.id)) { resetFilters(); renderPoints(state.view); }
      if (BR.ui) BR.ui.setTab('requirements');
      setTimeout(function () { flash($('card-' + p.id)); }, 50);
    } }));
    body.appendChild(btns);
  }

  function jumpTo(target) {
    if (String(target).charAt(0) === 'c') {
      var cov = $('coverage-details'); if (cov) cov.open = true;
      var cnode = $('cov-' + String(target).slice(1));
      if (cnode) { flash(cnode); if (!cnode.hasAttribute('tabindex')) cnode.setAttribute('tabindex', '-1'); cnode.focus({ preventScroll: true }); }
      return;
    }
    selectedPointId = String(target);
    if (state.view) { renderRequest(state.view); renderInspector(state.view); }
    var card = $('card-' + target);
    if (card && BR.ui?.currentTab() === 'requirements') {
      flash(card);
      if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '-1');
      card.focus({ preventScroll: true });
    } else if (BR.ui?.currentTab() === 'evidence') {
      var insp = $('evidence-inspector');
      if (insp) { flash(insp); if (!insp.hasAttribute('tabindex')) insp.setAttribute('tabindex', '-1'); insp.focus({ preventScroll: true }); }
    } else if (card) {
      flash(card);
    }
  }

  function showInRequest(selector) {
    if (BR.ui) BR.ui.setTab('evidence');
    setTimeout(function () { var node = document.querySelector(selector); if (node) flash(node); }, 40);
  }
  function showPointInRequest(id) {
    selectedPointId = id;
    if (state.view) { renderRequest(state.view); renderInspector(state.view); }
    var marks = document.querySelectorAll('#request-view mark');
    for (var i = 0; i < marks.length; i++) {
      if ((marks[i].getAttribute('data-points') || '').split(',').indexOf(id) !== -1) { flash(marks[i]); return; }
    }
    say('This item originates from a manual edit or client reply rather than initial intake.');
  }

  /* ---------- Requirements Sorting, Filtering, Prioritization & Rendering ---------- */
  function resetFilters() {
    reqFilter.query = $('req-search').value = '';
    for (const key of ['category', 'status', 'source', 'priority']) {
      reqFilter[key] = 'all';
      if ($('req-filter-' + key)) $('req-filter-' + key).value = 'all';
    }
    reqFilter.sort = $('req-sort').value = 'attention';
  }

  function sortPointsList(list) {
    var mode = reqFilter.sort;
    var indexed = list.map(function (p, idx) { return { p: p, idx: idx }; });
    var statusRank = { unclear: 0, confirmed: 1 };
    var moscowOrder = { must: 0, should: 1, could: 2, unassigned: 3 };
    var priRank = function (p) {
      return moscowOrder[p.priority || 'unassigned'] ?? 3;
    };
    var suggRank = function (p) {
      return moscowOrder[p.suggestedPriority || 'should'] ?? 2;
    };
    indexed.sort(function (a, b) {
      var pa = a.p, pb = b.p;
      if (mode === 'attention') {
        var ac = pa.conflicts?.length ? 0 : (pa.status === 'unclear' ? 1 : (pa.unverified ? 2 : 3));
        var bc = pb.conflicts?.length ? 0 : (pb.status === 'unclear' ? 1 : (pb.unverified ? 2 : 3));
        return ac - bc || (a.idx - b.idx);
      }
      if (mode === 'priority') return priRank(pa) - priRank(pb) || suggRank(pa) - suggRank(pb) || (a.idx - b.idx);
      if (mode === 'status') return (statusRank[pa.status] ?? 2) - (statusRank[pb.status] ?? 2) || (a.idx - b.idx);
      if (mode === 'category') return String(pa.category).localeCompare(String(pb.category)) || (a.idx - b.idx);
      if (mode === 'order') return (pa.pos ?? 1e9) - (pb.pos ?? 1e9) || (a.idx - b.idx);
      if (mode === 'recent') return (pb.updated || 0) - (pa.updated || 0) || Number(['reply', 'user'].includes(pb.source)) - Number(['reply', 'user'].includes(pa.source)) || b.idx - a.idx;
      return a.idx - b.idx;
    });
    return indexed.map(function (x) { return x.p; });
  }

  function quoteLine(p) {
    return p.quotes && p.quotes.length ? p.quotes.map(function (q) { return '“' + q + '”'; }).join(' + ') : '';
  }

  function pointCard(p, removed) {
    var mine = p.source === 'user';
    var pri = p.priority || 'unassigned';
    var priLabel = (BR.PRIORITY_WORD && BR.PRIORITY_WORD[pri]) || 'Unassigned';
    var head = [
      chip(p.status),
      el('span', { class: 'cat', text: BR.CATEGORY_WORD[p.category] || p.category }),
      el('span', { class: 'badge', text: BR.sources[p.source] }),
      el('span', { class: 'pri-badge pri-' + pri, text: priLabel })
    ];
    if (p.edited) head.push(el('span', { class: 'badge', text: 'Edited' }));
    if (p.conflicts && p.conflicts.length) head.push(el('span', { class: 'chip chip-missing', text: 'Conflict' }));
    var evHint = mine ? 'Manual decision (no client quote)' : (p.evidence?.[0] ? 'Clause ' + p.evidence[0].clause + ' · “' + p.evidence[0].quote + '”' : (quoteLine(p) || 'Local reading'));

    var body = [el('div', { class: 'pt-head' }, head)];

    if (state.editingId === p.id && !removed) {
      var input = el('input', { type: 'text', id: 'edit-input', maxlength: '160', value: p.meaning, 'aria-label': 'Edit requirement wording' });
      input.addEventListener('keydown', function (e) {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === 'Enter') { e.preventDefault(); commitEdit(p, input.value); }
        if (e.key === 'Escape') { state.editingId = null; renderPoints(state.view); focusSoon('edit-' + p.id); }
      });
      body.push(el('div', { class: 'pt-edit' }, [input]));
      body.push(el('div', { class: 'pt-actions' }, [
        el('button', { type: 'button', class: 'btn small primary', text: 'Approve edit', onclick: function () { commitEdit(p, input.value); } }),
        el('button', { type: 'button', class: 'btn small', text: 'Cancel', onclick: function () { state.editingId = null; renderPoints(state.view); focusSoon('edit-' + p.id); } })
      ]));
    } else {
      body.push(el('p', { class: 'pt-meaning', text: p.meaning }));
      body.push(el('p', { class: 'pt-quote', text: evHint }));
      if (p.reasons && p.reasons.length) body.push(el('p', { class: 'pt-why', text: 'Reason: ' + p.reasons.join('; ') }));
      if (!removed) {
        var priSel = el('select', { class: 'pri-select', 'aria-label': 'Priority for ' + p.meaning },
          ['unassigned', 'must', 'should', 'could'].map(function (k) {
            return el('option', { value: k, selected: pri === k, text: BR.PRIORITY_WORD[k] });
          })
        );
        priSel.addEventListener('change', function (e) {
          var val = e.target.value;
          (state.edits.priorities ||= {})[p.id] = { value: val, confirmed: val !== 'unassigned' };
          (state.edits.updated ||= {})[p.id] = Date.now();
          renderAll();
          say('Priority set to ' + BR.PRIORITY_WORD[val] + ' for ' + p.meaning);
        });
        var priKids = [priSel];
        if (!p.priorityConfirmed && p.suggestedPriority) {
          var sWord = BR.PRIORITY_WORD[p.suggestedPriority] || 'Should have';
          priKids.push(el('button', {
            type: 'button', class: 'btn small', text: 'Approve suggested (' + sWord + ')',
            onclick: function () {
              (state.edits.priorities ||= {})[p.id] = { value: p.suggestedPriority, confirmed: true };
              (state.edits.updated ||= {})[p.id] = Date.now();
              renderAll();
              say('Approved suggested priority ' + sWord);
            }
          }));
        } else if (p.priorityConfirmed) {
          priKids.push(el('span', { class: 'hint', style: 'margin:0', text: 'Priority confirmed' }));
        }
        body.push(el('div', { class: 'pt-priority-bar' }, priKids));
      }
      var acts = [];
      if (removed) {
        acts.push(el('button', { type: 'button', class: 'btn small', text: 'Restore', onclick: function () { delete state.edits.removed[p.id]; renderAll(); say('Restored: ' + p.meaning); focusSoon('card-' + p.id); } }));
      } else {
        acts.push(el('button', { type: 'button', class: 'btn small', text: 'Inspect', onclick: function () {
          selectedPointId = p.id;
          if (state.view) { renderRequest(state.view); renderInspector(state.view); }
          if (BR.ui) BR.ui.setTab('evidence');
        } }));
        acts.push(el('button', { type: 'button', id: 'edit-' + p.id, class: 'btn small', text: 'Edit wording', onclick: function () { state.editingId = p.id; renderPoints(state.view); focusSoon('edit-input'); } }));
        acts.push(el('button', { type: 'button', class: 'btn small', text: 'Reject', onclick: function () { rejectPoint(p); } }));
      }
      body.push(el('div', { class: 'pt-actions' }, acts));
    }
    return el('li', { class: 'point status-' + p.status + (mine ? ' mine' : '') + (removed ? ' gone' : '') + (reqFilter.compact ? ' compact' : ''), id: 'card-' + p.id }, body);
  }
  function focusSoon(id) { setTimeout(function () { var n = $(id); if (n) n.focus(); }, 0); }

  function commitEdit(p, value) {
    var v = String(value).trim();
    const issues = BR.manualIssues(p.item || p.category, v);
    if (issues.length && v !== p.meaning) {
      const input = $('edit-input');
      input.setCustomValidity(issues[0]); input.reportValidity();
      input.oninput = () => input.setCustomValidity('');
      return;
    }
    state.editingId = null;
    if (v && v !== p.meaning) {
      (state.edits.updated ||= {})[p.id] = Date.now();
      if (state.edits.added.some(function (a) { return a.id === p.id; })) {
        state.edits.added.forEach(function (a) {
          if (a.id === p.id) Object.assign(a, { meaning: v, decision: a.decision, status: 'confirmed', _hardUnclear: false, reasons: [], source: 'user', quotes: [], evidence: [], locs: [], item: a.item || BR.review(v).points[0]?.item || null });
        });
      } else { state.edits.meanings[p.id] = v; }
    }
    renderAll(); focusSoon('edit-' + p.id); say('Wording saved as User-approved.');
  }
  function rejectPoint(p) {
    state.edits.removed[p.id] = true;
    renderAll(); say('Rejected: ' + p.meaning);
    var h = $('points'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
  }

  function renderPoints(view) {
    if (!view) return;
    var ul = $('points'); clear(ul);
    var qText = reqFilter.query.trim().toLowerCase();
    var filtered = view.points.filter(function (p) {
      if (reqFilter.status !== 'all' && p.status !== reqFilter.status) return false;
      if (reqFilter.category !== 'all' && p.category !== reqFilter.category) return false;
      if (reqFilter.source !== 'all' && p.source !== reqFilter.source) return false;
      if (reqFilter.priority === 'suggested' && p.priorityConfirmed) return false;
      if (['must', 'should', 'could', 'unassigned'].includes(reqFilter.priority) && (p.priority || 'unassigned') !== reqFilter.priority) return false;
      if (qText) {
        var hay = (p.meaning + ' ' + p.category + ' ' + (p.quotes || []).join(' ') + ' ' + (BR.sources[p.source] || '')).toLowerCase();
        if (hay.indexOf(qText) === -1) return false;
      }
      return true;
    });
    var ordered = sortPointsList(filtered);
    var countEl = $('req-filter-count');
    if (countEl) {
      var attn = ordered.filter(function (p) { return p.status === 'unclear' || (p.conflicts && p.conflicts.length); }).length;
      countEl.textContent = 'Showing ' + ordered.length + ' of ' + view.points.length + ' requirements' + (attn ? ' (' + attn + ' need attention)' : '');
    }
    if (!ordered.length) {
      ul.appendChild(el('li', { class: 'hint', text: view.points.length ? 'No requirements match the active search or filters.' : 'No requirements extracted yet. Use Overview to analyse a request or add one manually.' }));
    } else {
      ordered.forEach(function (p) { ul.appendChild(pointCard(p, false)); });
    }

    var rm = $('removed'); clear(rm);
    view.removedPoints.forEach(function (p) { rm.appendChild(pointCard(Object.assign({}, p, { edited: false }), true)); });
    $('removed-count').textContent = String(view.removedPoints.length);
    $('removed-details').hidden = !view.removedPoints.length;

    var ck = $('checker'); clear(ck);
    (view.rejected || []).forEach(function (r) {
      ck.appendChild(el('li', null, [el('strong', { text: (r.point.meaning || 'Proposal') + ': ' }), r.reason]));
    });
    $('checker-count').textContent = String((view.rejected || []).length);
    $('checker-details').hidden = !(view.rejected || []).length;
  }

  function renderCoverage(view) {
    var ul = $('coverage'); clear(ul);
    var real = view.coverage.filter(function (c) { return c.state !== 'skipped'; });
    var ok = real.filter(function (c) { return c.state === 'understood'; }).length;
    var nu = real.length - ok;
    $('coverage-summary').textContent = real.length
      ? ok + ' of ' + plural(real.length, 'non-greeting clause', 'non-greeting clauses') + ' understood' + (nu ? ', ' + nu + ' not understood.' : '.')
      : 'Nothing to show yet.';
    view.coverage.forEach(function (c) {
      var cls = c.state === 'not-understood' ? 'nu' : '';
      var status = c.state === 'understood'
        ? el('span', { class: 'chip chip-confirmed' }, [el('span', { class: 'ico', 'aria-hidden': 'true', text: '✓' }), 'Understood (' + plural(c.count, 'point', 'points') + ')'])
        : (c.state === 'skipped' ? el('span', { class: 'chip chip-skipped', text: 'Skipped (greeting)' }) : chip('not-understood'));
      var kids = [status, el('span', { class: 'ctext', text: c.clause.text })];
      if (c.state === 'not-understood') {
        kids.push(el('button', { type: 'button', class: 'btn small', text: 'Show in request', onclick: function () { showInRequest('mark[data-clause="' + c.clause.id + '"]'); } }));
        kids.push(el('p', { class: 'chint', text: 'Not understood automatically — clarify with the client or add a requirement.' }));
      }
      ul.appendChild(el('li', { class: cls, id: 'cov-' + c.clause.id }, kids));
    });
    $('coverage-details').open = state.coverageOpen;
  }

  function renderBrief(view, restore) {
    var fresh = BR.buildBrief(view, { protection: state.extra.protection }), ta = $('brief');
    if (restore && typeof restore.brief === 'string') ta.value = restore.brief;
    else if (!state.briefDirty) ta.value = fresh;
    $('brief-note').hidden = !(state.briefDirty && ta.value !== fresh);
  }
  function renderQuestions(view, restore) {
    var q = BR.questionMessage(view), ta = $('questions'), note = $('q-note');
    if (restore && typeof restore.questions === 'string') ta.value = restore.questions;
    else if (!state.questionsDirty) ta.value = q.text;
    note.hidden = false;
    if (!q.count) note.textContent = 'Nothing to ask: every applicable decision is resolved and every clause understood.';
    else if (q.extra) note.textContent = plural(q.extra, 'more open decision is', 'more open decisions are') + ' queued for a follow-up message.';
    else note.hidden = true;
    $('questions-note').hidden = !(state.questionsDirty && ta.value !== q.text);
    $('copy-questions').disabled = !ta.value.trim();
  }

  function openAdd(typeValue) {
    pendingKey = typeValue || null;
    typeValue = ROW_TO_TYPE[typeValue] || (typeValue === 'deliverable' ? 'deliverable' : 'feature');
    var d = $('add-details'); d.open = true;
    if (typeValue) { $('add-type').value = typeValue; syncPlaceholder(); }
    d.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
    setTimeout(function () { $('add-text').focus(); }, 60);
  }
  function syncPlaceholder() {
    var t = ADD_TYPES.filter(function (a) { return a.v === $('add-type').value; })[0];
    $('add-text').placeholder = t ? t.ph : '';
  }

  function copyFrom(id, btn, what) {
    var ta = $(id), text = ta.value, old = btn.textContent;
    function done(ok) {
      btn.textContent = ok ? 'Copied ✓' : 'Could not copy';
      say(ok ? what + ' copied.' : 'Could not copy automatically. Select and copy manually.');
      if (!ok) { ta.focus(); ta.select(); }
      setTimeout(function () { btn.textContent = old; }, 2000);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      try { ta.focus(); ta.select(); done(document.execCommand('copy')); } catch (e) { done(false); }
    }
  }

  function resetActiveWorkspace(preserveLibrary) {
    cancelReview();
    activeProjectToken++;
    clearSharePreview(); $('save-receipt').textContent=''; pendingImport=null;
    $('share-import-text').value=''; $('share-import-file').value=''; $('share-import-preview').replaceChildren();
    $('share-import-status').textContent=''; $('share-export-status').textContent='';
    for(const id of ['decision-list','decision-trail','split-list','split-status'])clear($(id));
    $('split-save').onclick=null;$('cloud-help').hidden=true;
    $('share-redact').checked=true;$('share-redact').dispatchEvent(new Event('change'));
    $('request').value = ''; updateCount(); state = freshState(); pendingKey = null; replacedBackup = null;
    showRecoveryBanner(false);
    if ($('sample-template-banner')) $('sample-template-banner').hidden = true;
    workspace.reset(); resetFilters();
    $('ws-content').classList.add('is-empty');
    $('draft-warning').hidden = true;
    $('notice').hidden = true;
    $('guide').hidden = true;
    $('ai-stats').hidden = true; $('ai-stats').textContent = '';
    $('sent-details').hidden = true; $('add-error').hidden = true; $('add-error').textContent = '';
    $('round').replaceChildren();
    $('summary').replaceChildren();
    $('export-sensitivity-warn').textContent = '';
    $('overview-approval').textContent = '';
    $('next-action-desc').textContent = '';
    $('next-action-btn').onclick = null;
    $('storage-message').textContent = '';
    const erased = preserveLibrary ? wipe() : wipeAllStorage();
    if ($('use-ai')) $('use-ai').checked = false;
    if ($('sensitive')) $('sensitive').value = '';
    if ($('project-title')) $('project-title').value = 'Untitled project';
    BR.AI.refresh();
    for (const id of ['request-view', 'points', 'removed', 'checker', 'coverage', 'sent', 'ranked', 'later', 'tests-list', 'final-review', 'version', 'history-timeline', 'checklist', 'blockers', 'readiness', 'approval-status', 'baseline', 'doc-preview', 'overview-blockers', 'inspector-select', 'print-spec', 'protection-list']) {
      if ($(id)) $(id).replaceChildren();
    }
    if ($('protection-toggle')) $('protection-toggle').checked = false;
    if ($('inspector-body')) $('inspector-body').replaceChildren(el('p', { class: 'hint', text: 'Analyse a request to inspect requirement quotations and provenance.' }));
    if ($('add-text')) $('add-text').value = '';
    $('results').hidden = true; $('request-error').hidden = true;
    $('brief').value = ''; $('questions').value = '';
    if ($('badge-reqs')) $('badge-reqs').textContent = '0';
    if ($('badge-qs')) $('badge-qs').textContent = '0';
    if ($('badge-scope')) $('badge-scope').textContent = '—';
    if ($('badge-version')) $('badge-version').textContent = 'V1';
    if ($('ws-status-pill')) { $('ws-status-pill').textContent = 'No brief loaded'; $('ws-status-pill').setAttribute('data-state', 'idle'); }
    renderProjectsView();
    if (erased) { updateSavePill(); say(preserveLibrary ? 'Active workspace cleared. Saved library preserved.' : 'Workspace and saved projects cleared.'); }
    return erased;
  }

  function clearWorkspaceAll() { return resetActiveWorkspace(true); }

  function buildActiveRecord(overrideId) {
    if (!BR.Projects) return null;
    var ext = structuredClone(state.extra);
    ext.title = ($('project-title')?.value || '').trim() || ext.title || 'Untitled project';
    var rev = state.review ? {
      text: state.review.text, mode: state.review.mode, ai: state.review.aiRaw || null,
      model: state.review.aiModel || '', stats: state.review.aiStats || null, sent: state.review.sent || null
    } : null;
    return BR.Projects.buildRecord({
      id: overrideId || state.projectId,
      title: ext.title,
      isTemplateSample: !!state.isTemplateSample,
      draft: $('request')?.value || '',
      reviewed: rev,
      extra: ext,
      edits: state.edits,
      nextAdd: state.nextAdd,
      reply: $('reply')?.value || '',
      change: $('change')?.value || '',
      brief: state.briefDirty ? $('brief').value : undefined,
      questions: state.questionsDirty ? $('questions').value : undefined
    });
  }

  function hasUnsavedChanges() {
    if (!hasSubstantiveWork()) return false;
    var lib = activeLibrary();
    var existing = lib.find(function (p) { return p.id === state.projectId; });
    if (!existing) return true;
    var cur = buildActiveRecord();
    if (!cur) return false;
    var stripTs = function (r) { var c = structuredClone(r); delete c.updatedAt; return JSON.stringify(c); };
    return stripTs(cur) !== stripTs(existing);
  }

  function saveCurrentProject() {
    if (!hasSubstantiveWork()) {
      say('Enter or analyse a client request first.');
      if ($('projects-library-note')) $('projects-library-note').textContent = 'Enter or analyse a request first before saving into the library.';
      return false;
    }
    var rec = buildActiveRecord();
    if (!rec) return false;
    var list = [rec].concat(activeLibrary().filter(function (p) { return p.id !== rec.id; }));
    if(!commitLibrary(list)) return false;
    renderProjectsView(); updateSavePill();
    {
      var modeNote = remembering() ? 'Saved locally in browser project library.' : 'Saved in private RAM session only (not stored to disk).';
      if ($('projects-library-note')) $('projects-library-note').textContent = 'Saved “' + rec.title + '” (' + list.length + ' total) · ' + modeNote;
      $('save-receipt').textContent=remembering()?'Library updated · '+new Date().toLocaleTimeString():'Saved in this tab only';
      say('Saved project: ' + rec.title);
    }
    return true;
  }

  function openProjectRecord(rec, opts) {
    opts = opts || {};
    var proceed = function () {
      cancelReview();
      activeProjectToken++;
      replacedBackup = null;
      showRecoveryBanner(false);
      workspace.reset();
      resetFilters();
      pendingKey = null;
      var newId = opts.mintNewId ? BR.Projects.makeId() : rec.id;
      var cleanExtra = BR.Projects.sanitizeExtra(rec.extra);
      var cleanEdits = BR.Projects.sanitizeEdits(rec.edits);
      if (opts.clearSampleFlag) rec.isTemplateSample = false;
      $('project-title').value = rec.title || cleanExtra.title || 'Untitled project';
      $('request').value = rec.draft || '';
      updateCount();
      if ($('reply')) $('reply').value = rec.reply || '';
      if ($('change')) $('change').value = rec.change || '';
      if ($('sample-template-banner')) $('sample-template-banner').hidden = !rec.isTemplateSample;
      if (rec.reviewed && rec.reviewed.text) {
        state = freshState(newId);
        state.isTemplateSample = !!rec.isTemplateSample;
        startReview(rec.reviewed.text, {
          projectId: newId,
          isTemplateSample: !!rec.isTemplateSample,
          fromSnapshot: true,
          loading: true,
          draft: rec.draft,
          mode: rec.reviewed.mode,
          ai: rec.reviewed.ai,
          model: rec.reviewed.model,
          stats: rec.reviewed.stats,
          sent: rec.reviewed.sent,
          extra: cleanExtra,
          edits: cleanEdits,
          nextAdd: rec.nextAdd || 1,
          brief: rec.brief,
          questions: rec.questions
        });
      } else {
        resetActiveWorkspace(true);
        state.projectId = newId;
        state.isTemplateSample = !!rec.isTemplateSample;
        state.extra = cleanExtra;
        state.edits = cleanEdits;
        $('project-title').value = rec.title || cleanExtra.title || 'Untitled project';
        $('request').value = rec.draft || '';
        updateCount();
        renderProjectsView();
      }
      if (BR.ui && !opts.stayHere) BR.ui.openWorkspace('overview');
    };
    if (!opts.force && rec.id !== state.projectId && hasUnsavedChanges() && BR.ui?.confirm) {
      BR.ui.confirm('Switch active project?', 'Opening “' + rec.title + '” will replace unsaved edits in the current workspace. Save your current project first if you want to keep changes.', 'Switch project', proceed);
      return;
    }
    proceed();
  }

  function renderProjectsView() {
    var lib = activeLibrary();
    if($('save-project-btn')) $('save-project-btn').textContent=lib.some(p=>p.id===state.projectId)?'Update in library':'Add to library';
    if ($('badge-projects')) $('badge-projects').textContent = String(lib.length);
    if ($('projects-count')) $('projects-count').textContent = plural(lib.length, 'saved project', 'saved projects') + (remembering() ? '' : ' (RAM only)');
    var box = $('projects-list');
    if (!box) return;
    clear(box);
    var q = ($('projects-search')?.value || '').trim().toLowerCase();
    var sortBy = $('projects-sort')?.value || 'modified';
    var filtered = lib.filter(function (p) {
      if (!q) return true;
      var hay = (p.title + ' ' + (BR.types[p.projectType] || '') + ' ' + (p.draft || '')).toLowerCase();
      return hay.indexOf(q) !== -1;
    }).slice().sort(function (a, b) {
      if (sortBy === 'name') return a.title.localeCompare(b.title);
      if (sortBy === 'readiness') return (b.readinessPercent || 0) - (a.readinessPercent || 0) || b.updatedAt.localeCompare(a.updatedAt);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
    if (!filtered.length) {
      box.appendChild(el('p', { class: 'hint', text: lib.length ? 'No saved projects match your search.' : 'No saved projects yet. Analyse a request or load a template, then click “Save current project”.' }));
      return;
    }
    filtered.forEach(function (proj) {
      var active = proj.id === state.projectId;
      var cb = el('input', { type: 'checkbox', checked: selectedExportIds.has(proj.id), 'aria-label': 'Select ' + proj.title + ' for export' });
      cb.addEventListener('change', function () {
        if (cb.checked) selectedExportIds.add(proj.id); else selectedExportIds.delete(proj.id);
      });
      var appLabel = proj.importedRecord ? 'Imported baseline' : proj.approvedLocally ? 'Approved locally' : 'Draft';
      var card = el('article', { class: 'proj-card' + (active ? ' active' : '') });
      var meta = el('div', { class: 'proj-meta' }, [
        el('span', { class: 'badge', text: BR.types[proj.projectType] || 'Project' }),
        el('span', { class: 'badge', text: (proj.readinessPercent || 0) + '% ready' }),
        el('span', { class: 'badge', text: plural(proj.blockersCount || 0, 'blocker', 'blockers') }),
        el('span', { class: 'badge', text: 'V' + (proj.latestVersion || 1) + ' · ' + appLabel })
      ]);
      if (proj.isTemplateSample) meta.appendChild(el('span', { class: 'badge', text: 'Sample template' }));
      var headKids = [el('label', { class: 'check', style: 'font-weight:700' }, [cb, el('span', { text: proj.title })])];
      if (renamingProjectId === proj.id) {
        var rInput = el('input', { type: 'text', value: proj.title, maxlength: 90, 'aria-label': 'Rename project ' + proj.title });
        headKids.push(el('div', { class: 'row', style: 'margin-top:6px' }, [
          rInput,
          el('button', { type: 'button', class: 'btn small primary', text: 'Save name', onclick: function () {
            var nt = rInput.value.trim(); if (!nt) return;
            const renamed=structuredClone(proj);
            renamed.title=nt; renamed.extra.title=nt; renamed.updatedAt=new Date().toISOString();
            if(!commitLibrary(activeLibrary().map(x=>x.id===proj.id ? BR.Projects.buildRecord(renamed) : x)))return;
            if (proj.id === state.projectId && $('project-title')) { $('project-title').value = nt; state.extra.title = nt; }
            renamingProjectId = null; if(proj.id===state.projectId && state.review)renderAll();else renderProjectsView(); say('Project renamed to ' + nt);
          } }),
          el('button', { type: 'button', class: 'btn small', text: 'Cancel', onclick: function () { renamingProjectId = null; renderProjectsView(); } })
        ]));
      }
      var top = el('div', null, headKids.concat([meta, el('p', { class: 'hint', style: 'margin:6px 0 0', text: 'Updated ' + new Date(proj.updatedAt).toLocaleString() })]));
      var acts = el('div', { class: 'row' }, [
        el('button', { type: 'button', class: 'btn small' + (active ? ' primary' : ''), text: active ? 'Active' : 'Open', onclick: function () { openProjectRecord(proj, {}); } }),
        el('button', { type: 'button', class: 'btn small', text: 'Rename', onclick: function () { renamingProjectId = proj.id; renderProjectsView(); } }),
        el('button', { type: 'button', class: 'btn small', text: 'Duplicate', onclick: function () {
          var dup = BR.Projects.buildRecord(Object.assign({}, structuredClone(proj), { id: BR.Projects.makeId(), title: proj.title + ' (copy)', updatedAt: new Date().toISOString() }));
          dup.extra.title = dup.title;
          if(!commitLibrary([dup].concat(activeLibrary())))return; renderProjectsView(); say('Duplicated project ' + dup.title);
        } }),
        el('button', { type: 'button', class: 'btn small', text: 'Delete', onclick: function () {
          var doDel = function () {
            if(!commitLibrary(activeLibrary().filter(x=>x.id!==proj.id)))return;
            selectedExportIds.delete(proj.id);
            if (state.projectId === proj.id) {state.projectId = BR.Projects.makeId();save();}
            $('save-receipt').textContent=''; renderProjectsView(); say('Deleted saved project ' + proj.title);
          };
          if (BR.ui?.confirm) BR.ui.confirm('Delete saved project?', 'Remove “' + proj.title + '” from your saved workspace library? The active draft stays in the workspace. To erase it too, use Clear draft.', 'Delete project', doDel);
          else doDel();
        } })
      ]);
      card.appendChild(top); card.appendChild(acts);
      box.appendChild(card);
    });
  }

  function renderTemplatesGrid() {
    var grid = $('templates-grid');
    if (!grid || !BR.PROJECT_TEMPLATES) return;
    clear(grid);
    BR.PROJECT_TEMPLATES.forEach(function (tpl) {
      var card = el('article', { class: 'tpl-card' });
      var meta = el('div', { class: 'proj-meta' }, [
        el('span', { class: 'badge', text: (BR.types && BR.types[tpl.selection]) || tpl.selection }),
        el('span', { class: 'badge', text: 'Sample intake' })
      ]);
      var info = el('div', null, [
        el('h4', { text: tpl.name, style: 'margin-bottom:6px' }),
        meta,
        el('p', { class: 'hint', style: 'margin:8px 0 0', text: tpl.description })
      ]);
      var btn = el('button', {
        type: 'button', class: 'btn small primary', text: 'Use template',
        onclick: function () {
          var runTpl = function () {
            cancelReview(); activeProjectToken++;
            workspace.reset(); resetFilters(); pendingKey = null;
            state = freshState();
            state.isTemplateSample = true;
            state.extra.selection = tpl.selection || 'auto';
            state.extra.title = tpl.title;
            if ($('project-title')) $('project-title').value = tpl.title;
            $('request').value = tpl.text; updateCount();
            if ($('use-ai')) $('use-ai').checked = false;
            BR.AI.refresh();
            if ($('sample-template-banner')) $('sample-template-banner').hidden = false;
            if (BR.ui) BR.ui.openWorkspace('overview');
            startReview(tpl.text);
          };
          if (hasSubstantiveWork() && BR.ui?.confirm) {
            BR.ui.confirm('Load sample template?', 'Loading the “' + tpl.name + '” template replaces the current workspace draft with sample text for you to edit.', 'Use template sample', runTpl);
          } else {
            runTpl();
          }
        }
      });
      card.appendChild(info); card.appendChild(el('div', { class: 'row' }, [btn]));
      grid.appendChild(card);
    });
  }

  function clearSharePreview(){
    $('share-preview').replaceChildren();$('share-preview').hidden=true;
    $('share-parts').replaceChildren();$('share-export-status').textContent='';
  }
  function triggerJsonDownload(filename, jsonString) {
    var blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = el('a', { href: url, download: filename });
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 15000);
  }

  function renderImportPreview() {
    var box = $('share-import-preview'), status = $('share-import-status');
    if (!box || !status) return;
    clear(box);
    if (!pendingImport) return;
    if (!pendingImport.ok) {
      status.textContent = pendingImport.error;
      box.appendChild(el('p', { class: 'error', text: pendingImport.error }));
      return;
    }
    var privNote = remembering() ? '' : ' Private session active: imported projects stay strictly in RAM.';
    status.textContent = 'Verified ' + plural(pendingImport.projects.length, 'project', 'projects') + ' (schema V1 · ' + (pendingImport.redacted ? 'Redacted' : 'Unredacted — contains client text') + ').' + privNote;
    pendingImport.projects.forEach(function (entry) {
      var rec = entry.record;
      var card = el('div', { class: 'delta-card' });
      var badges = [
        el('span', { class: 'badge', text: (BR.types[rec.projectType] || 'Project') }),
        el('span', { class: 'badge', text: rec.readinessPercent + '% verified readiness' }),
        el('span', { class: 'badge', text: plural(rec.blockersCount, 'blocker', 'blockers') }),
        el('span', { class: 'badge', text: plural(entry.pointsCount, 'point', 'points') })
      ];
      if (entry.rejectedAiCount) badges.push(el('span', { class: 'chip chip-missing', text: entry.rejectedAiCount + ' AI quote(s) rejected' }));
      if (entry.idCollision) badges.push(el('span', { class: 'chip chip-unclear', text: 'ID collision — new ID on add' }));
      if (rec.importedRecord) badges.push(el('span', { class: 'badge', text: 'Imported baseline record' }));
      card.appendChild(el('strong', { text: rec.title }));
      card.appendChild(el('div', { class: 'pt-head' }, badges));
      card.appendChild(el('p', { class: 'hint', text: 'Source excerpt: ' + (rec.draft.slice(0, 140) || '(Empty)') }));
      card.appendChild(el('div', { class: 'row' }, [
        el('button', { type: 'button', class: 'btn small primary', text: 'Import as new project', onclick: function () {
          var fresh = BR.Projects.buildRecord(Object.assign({}, structuredClone(rec), { id: BR.Projects.makeId(), updatedAt: new Date().toISOString() }));
          if(!commitLibrary([fresh].concat(activeLibrary())))return; renderProjectsView();
          say('Imported “' + fresh.title + '”' + (remembering() ? ' to project library.' : ' into RAM session only.'));
          status.textContent = 'Added “' + fresh.title + '” as a new project' + (remembering() ? '.' : ' (RAM-only private session).');
        } }),
        el('button', { type: 'button', class: 'btn small', text: 'Open in active workspace', onclick: function () {
          openProjectRecord(rec, { mintNewId: entry.idCollision });
          status.textContent = 'Loaded “' + rec.title + '” into active workspace.';
        } })
      ]));
      box.appendChild(card);
    });
  }

  function processImportText(rawText) {
    if (!BR.Projects) return;
    pendingImport = BR.Projects.validateImport(rawText, activeLibrary().map(function (p) { return p.id; }));
    renderImportPreview();
  }

  function updateDraftStatus() {
    $('draft-warning').hidden = !state.review || $('request').value === state.review.text;
  }
  function updateCount() { if ($('count') && $('request')) $('count').textContent = $('request').value.length + ' / ' + MAX_CHARS; }

  /* ---------- Initialization ---------- */
  function init() {
    var req = $('request');
    workspace = BR.workspace({ $, el, get: function () { return state; }, save: save, say: say, render: renderAll, add: openAdd, jump: jumpTo, cancel: cancelReview, dashboard: renderOverviewDashboard });

    try { $('remember').checked=localStorage.getItem('briefready.remember')!=='off'; } catch { $('remember').checked=false; }
    $('recover-library').onclick=()=>triggerJsonDownload('BriefReady-private-recovery.json',projectsLastStored||'');
    $('private-toggle').onclick=()=>{
      const change=()=>{ $('remember').click(); updateSavePill(); renderProjectsView(); };
      if(remembering())BR.ui.confirm('Use a private session?', 'This erases the autosaved draft and keeps current work in memory. Saved library entries stay on this device. Reloading ends this private session.', 'Use private session',change);
      else BR.ui.confirm('Save drafts on this device?', 'The active draft will be stored in this browser. Export any other private projects before switching back.', 'Enable autosave',change);
    };
    loadProjectsLibrary();
    renderTemplatesGrid();
    renderProjectsView();

    $('judge').onclick = function () {
      if (BR.ui) BR.ui.openWorkspace('overview');
      state.isTemplateSample = false;
      if ($('sample-template-banner')) $('sample-template-banner').hidden = true;
      req.value = BR.demo; updateCount();
      if ($('use-ai')) $('use-ai').checked = false;
      BR.AI.refresh(); startReview(req.value);
    };
    ['use-ai', 'sensitive'].forEach(function (id) { if ($(id)) $(id).addEventListener('input', cancelReview); });
    $('add-type').addEventListener('change', function () { pendingKey = null; });

    $('new-request').onclick = function () {
      var openNew = function () {
        cancelReview();
        if (BR.ui) BR.ui.openWorkspace('overview');
        $('paste').open = true;
        req.value = ''; updateCount(); updateDraftStatus(); BR.AI.refresh(); req.focus();
      };
      if (hasSubstantiveWork() && BR.ui?.confirm) {
        BR.ui.confirm('Start a new request?', 'The current review remains active until you analyse a replacement. Undo is available in this tab until you reload or clear it.', 'Continue to intake', openNew);
      } else {
        openNew();
      }
    };

    if ($('undo-replace-btn')) {
      $('undo-replace-btn').onclick = function () {
        if (!replacedBackup) return;
        var b = replacedBackup; replacedBackup = null;
        showRecoveryBanner(false);
        workspace.reset(); resetFilters();
        req.value = b.draft; updateCount(); BR.AI.refresh(); $('change').value = b.change || '';
        if ($('reply')) $('reply').value = b.reply || '';
        startReview(b.draft, { ...b, loading: true });
      };
    }

    EXAMPLES.forEach(function (ex) {
      $('examples').appendChild(el('button', {
        type: 'button', class: 'btn small', text: ex.label,
        onclick: function () {
          req.value = ex.text; BR.AI.refresh(); updateCount(); $('request-error').hidden = true;
          startReview(ex.text);
        }
      }));
    });
    ADD_TYPES.forEach(function (t) { $('add-type').appendChild(el('option', { value: t.v, text: t.label })); });
    syncPlaceholder();
    $('add-type').addEventListener('change', syncPlaceholder);

    req.addEventListener('input', function () { updateCount(); updateDraftStatus(); cancelReview(); save(); });
    req.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        $('paste-form').requestSubmit ? $('paste-form').requestSubmit() : $('review-btn').click();
      }
    });

    $('local-only').onclick=()=>{ $('use-ai').checked=false; BR.AI.refresh(); $('paste-form').requestSubmit(); };
    $('paste-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var text = req.value, err = $('request-error');
      if (!text.trim()) { err.textContent = 'Paste a client request first.'; err.hidden = false; req.focus(); return; }
      $('cloud-help').hidden=BR.AI.allowed();
      if (!BR.AI.allowed()) { err.textContent = 'Open Settings and approve the masked AI payload, or switch off AI.'; err.hidden = false; return; }
      err.hidden = true;
      startReview(text);
    });

    $('clear-btn').addEventListener('click', function () { clearWorkspaceAll(); req.focus(); });
    if ($('clear-settings-btn')) $('clear-settings-btn').addEventListener('click', function () { if (resetActiveWorkspace(true) && $('storage-message')) $('storage-message').textContent = 'Active workspace cleared. Saved library preserved.'; });
    if ($('clear-all-projects-btn')) {
      $('clear-all-projects-btn').addEventListener('click', function () {
        var doWipeAll = function () { if (resetActiveWorkspace(false) && $('storage-message')) $('storage-message').textContent = 'All saved projects and active workspace erased.'; };
        if (BR.ui?.confirm) BR.ui.confirm('Clear all saved projects?', 'This permanently erases the entire saved project library and the active workspace from browser storage.', 'Erase all projects', doWipeAll);
        else doWipeAll();
      });
    }
    if ($('projects-clear-all-btn')) $('projects-clear-all-btn').addEventListener('click', function () { $('clear-all-projects-btn')?.click(); });
    if ($('save-project-btn')) $('save-project-btn').addEventListener('click', saveCurrentProject);
    if ($('projects-save-btn')) $('projects-save-btn').addEventListener('click', saveCurrentProject);
    if ($('projects-new-btn')) {
      $('projects-new-btn').addEventListener('click', function () {
        var makeNew = function () {
          resetActiveWorkspace(true);
          state.projectId = BR.Projects ? BR.Projects.makeId() : 'prj-new';
          if (BR.ui) BR.ui.openWorkspace('overview');
          req.focus();
        };
        if (hasUnsavedChanges() && BR.ui?.confirm) BR.ui.confirm('Create new blank project?', 'Unsaved edits in the current workspace will be replaced. Save your current project first if needed.', 'New blank project', makeNew);
        else makeNew();
      });
    }
    if ($('projects-search')) $('projects-search').addEventListener('input', renderProjectsView);
    if ($('projects-sort')) $('projects-sort').addEventListener('change', renderProjectsView);
    if ($('projects-export-sel-btn')) $('projects-export-sel-btn').addEventListener('click', function () { BR.ui.setTab('share'); $('share-redact').focus(); });
    const shareStatus=$('share-export-status');
    $('share-redact').onchange=()=>{
      clearSharePreview();
      $('share-explain').textContent=$('share-redact').checked ?
        'Masking can miss names and addresses. Preview the file and add sensitive terms in Settings before sharing.' :
        'Full backup includes raw messages, replies and history. Keep this file private.';
    };
    $('sensitive').addEventListener('input',clearSharePreview);
    $('share-preview-btn').onclick=()=>prepareShare('current',true);
    $('share-export-active').onclick=()=>prepareShare('current',false);
    $('share-export-selected').onclick=()=>prepareShare('selected',false);
    $('share-export-all').onclick=()=>prepareShare('library',false);
    function prepareShare(target,preview) {
      const records=target==='current'?(hasSubstantiveWork()?[buildActiveRecord()]:[]):activeLibrary().filter(p=>target==='library'||selectedExportIds.has(p.id));
      clearSharePreview();
      if(!records.length){shareStatus.textContent=target==='selected'?'Select projects using the checkboxes in Projects.':'No project available for this download.';return;}
      const masked=$('share-redact').checked;
      try{
        const json=BR.Projects.exportBundle(records,{redactSensitive:masked,sensitiveTerms:$('sensitive').value});
        const parts=BR.Projects.partitionBundle(json);
        const label=masked?'Masked-intake':'Private-backup';
        if(preview){
          $('share-preview').textContent=json;$('share-preview').hidden=false;
          shareStatus.textContent='Preview of this snapshot. Check every field before sharing.';return;
        }
        function download(){
          const filename=i=>'BriefReady-'+label+'-'+(i+1)+'-of-'+parts.length+'.json';
          if(parts.length===1)triggerJsonDownload(filename(0),parts[0]);
          else parts.forEach((part,i)=>$('share-parts').append(el('button',{class:'btn small',type:'button',text:'Download part '+(i+1)+' of '+parts.length,onclick:()=>triggerJsonDownload(filename(i),part)})));
          shareStatus.textContent=(parts.length>1?'Download every part above. ':'Download requested. ')+plural(records.length,'project','projects')+(masked?' · Masked intake only':' · Full private backup');
        }
        if(masked)download();
        else BR.ui.confirm('Download private data?', 'This file contains unmasked text and project history. Anyone with the file can read it.', 'Download private backup',download);
      }catch(error){shareStatus.textContent=error.message;}
    }
    if ($('share-import-file')) {
      $('share-import-file').addEventListener('change', function () {
        var file = this.files && this.files[0];
        if (!file) return;
        if (file.size > BR.Projects.MAX_IMPORT_BYTES) {
          pendingImport = { ok: false, error: 'Selected file exceeds 1 MB limit.' };
          renderImportPreview();
          return;
        }
        var reader = new FileReader();
        reader.onload = function () { processImportText(String(reader.result || '')); };
        reader.onerror = function () { pendingImport = { ok: false, error: 'Could not read selected file.' }; renderImportPreview(); };
        reader.readAsText(file);
      });
    }
    if ($('share-import-parse-btn')) {
      $('share-import-parse-btn').addEventListener('click', function () {
        processImportText($('share-import-text')?.value || '');
      });
    }

    $('req-reset').onclick = function () { resetFilters(); renderPoints(state.view); };
    // Requirement filtering & sorting listeners
    if ($('req-search')) $('req-search').addEventListener('input', function () { reqFilter.query = this.value; renderPoints(state.view); });
    if ($('req-filter-status')) $('req-filter-status').addEventListener('change', function () { reqFilter.status = this.value; renderPoints(state.view); });
    if ($('req-filter-category')) $('req-filter-category').addEventListener('change', function () { reqFilter.category = this.value; renderPoints(state.view); });
    if ($('req-filter-source')) $('req-filter-source').addEventListener('change', function () { reqFilter.source = this.value; renderPoints(state.view); });
    if ($('req-filter-priority')) $('req-filter-priority').addEventListener('change', function () { reqFilter.priority = this.value; renderPoints(state.view); });
    if ($('req-sort')) $('req-sort').addEventListener('change', function () { reqFilter.sort = this.value; renderPoints(state.view); });
    if ($('req-density-btn')) {
      $('req-density-btn').addEventListener('click', function () {
        reqFilter.compact = !reqFilter.compact;
        this.setAttribute('aria-pressed', reqFilter.compact ? 'true' : 'false');
        this.textContent = reqFilter.compact ? 'Detailed view' : 'Compact view';
        renderPoints(state.view);
      });
    }
    if ($('inspector-select')) {
      $('inspector-select').addEventListener('change', function () {
        selectedPointId = this.value;
        if (state.view) { renderRequest(state.view); renderInspector(state.view); }
      });
    }

    $('add-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var t = ADD_TYPES.filter(function (a) { return a.v === $('add-type').value; })[0];
      var v = $('add-text').value.trim(), err = $('add-error');
      if (!v) { err.textContent = 'Write the details of the requirement first.'; err.hidden = false; $('add-text').focus(); return; }
      const issues = BR.manualIssues(t.item, v);
      if (issues.length) { err.textContent = issues[0]; err.hidden = false; $('add-text').focus(); return; }
      err.hidden = true;
      var meaning = (t.prefix && v.toLowerCase().indexOf(t.prefix.toLowerCase().trim()) !== 0 ? t.prefix : '') + v;
      state.edits.added.push({
        id: 'u' + state.nextAdd++, updated: Date.now(), clause: 0, category: t.cat, meaning: meaning, quotes: [], source: 'user', status: 'confirmed',
        decision: pendingKey, item: t.item || null, reasons: ['Manually approved'], locs: [], pos: 1e9
      });
      pendingKey = null; $('add-text').value = '';
      renderAll(); say('Added: ' + meaning); $('add-text').focus();
    });

    $('brief').addEventListener('input', function () { state.briefDirty = true; $('brief-note').hidden = !state.view || $('brief').value === BR.buildBrief(state.view, { protection: state.extra.protection }); save(); });
    $('questions').addEventListener('input', function () { state.questionsDirty = true; $('copy-questions').disabled = !$('questions').value.trim(); save(); });
    $('brief-rebuild').addEventListener('click', function () { state.briefDirty = false; renderBrief(state.view); save(); say('Brief rebuilt from structured points.'); });
    $('questions-rebuild').addEventListener('click', function () { state.questionsDirty = false; renderQuestions(state.view); save(); say('Questions rebuilt from structured scope.'); });
    $('copy-brief').addEventListener('click', function () { copyFrom('brief', $('copy-brief'), 'Brief'); });
    if ($('copy-export-text')) $('copy-export-text').addEventListener('click', function () { copyFrom('brief', $('copy-export-text'), 'Brief'); });
    $('copy-questions').addEventListener('click', function () { if (workspace.saveRound()) copyFrom('questions', $('copy-questions'), 'Questions'); });
    $('coverage-details').addEventListener('toggle', function () { state.coverageOpen = $('coverage-details').open; });

    var rem = $('remember');
    if (rem) {
      try { rem.checked = localStorage.getItem('briefready.remember') !== 'off'; } catch (e) {}
      rem.addEventListener('change', function () {
        selectedExportIds.clear();clearSharePreview(); $('save-receipt').textContent='';
        cancelReview();
        try {
          localStorage.setItem('briefready.remember', rem.checked ? 'on' : 'off');
          if (rem.checked) { lastStored = localStorage.getItem(STORE_KEY); loadProjectsLibrary(); }
          else { privateProjects = []; }
        } catch (e) {
          rem.checked = false;
          wipe();
          storageError('Storage is blocked. Saving is off for this tab. Check site permissions before reloading.');
          return;
        }
        if (rem.checked) save(); else { if (!wipe()) return; updateSavePill(); }
        renderProjectsView();
        if (!$('storage-warning').hidden) return;
        if ($('storage-message')) $('storage-message').textContent = rem.checked ? 'Local draft saving enabled.' : 'Private session active. Active drafts & private projects remain in RAM only.';
      });
    }

    window.addEventListener('storage', e => {
      if (!remembering()) return;
      if ((e.key === 'briefready.remember' && e.newValue === 'off') ||
          ((e.key === STORE_KEY || e.key === null) && localStorage.getItem(STORE_KEY) !== lastStored) ||
          ((e.key === PROJECTS_KEY || e.key === null) && localStorage.getItem(PROJECTS_KEY) !== projectsLastStored)) pauseSaving();
    });
    var saved = remembering() ? load() : null;
    if (saved && typeof saved.projectId === 'string') state.projectId = saved.projectId;
    if (saved) state.isTemplateSample = !!saved.isTemplateSample;
    if (saved && typeof saved.draft === 'string') req.value = saved.draft;
    updateCount(); updateSavePill();
    if (saved?.reviewed) {
      if ($('reply')) $('reply').value = saved.reply || '';
      $('change').value = saved.change || '';
      startReview(saved.reviewed.text, { ...saved, ...saved.reviewed, loading: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
