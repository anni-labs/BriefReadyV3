/* projects.js - multi-project snapshots, 5 templates, optional protection terms, and validated Team Share JSON import/export. */
(function (root) {
  'use strict';
  var BR = root.BR = root.BR || {};

  var FORMAT_ID = 'briefready-workspace';
  var SCHEMA_VERSION = 1;
  var MAX_IMPORT_BYTES = 1024 * 1024;
  var MAX_PROJECTS = 250;
  var MAX_TEXT = 6000;
  var FORBIDDEN_KEYS = { '__proto__': 1, constructor: 1, prototype: 1 };

  BR.PROJECT_TEMPLATES = [
    {
      id: 'business-site',
      name: 'Business Website',
      title: 'Business Website Project',
      selection: 'business',
      description: 'Responsive company site with Home/About/Services/Contact, contact form, WhatsApp button, photos/text ownership, budget, and approval criteria.',
      text: 'Need a responsive business website. Pages: Home, About, Services, Contact. Contact form and WhatsApp button required. Client will send photos and page text. Budget is Rs 25,000. Delivery by 25 March. Done when client approves the final version.'
    },
    {
      id: 'ecommerce',
      name: 'Online Store / E-Commerce',
      title: 'Online Storefront',
      selection: 'shop',
      description: 'Product storefront (~40 products) with cart, checkout, online payments via Razorpay, order tracking, and explicit blog exclusion.',
      text: 'Build an online store with about 40 products. Pages: Home, Shop, Cart, Contact. Cart and checkout, online payment through Razorpay, and order tracking needed. No blog for now. Client will send product details and photos. Budget Rs 55,000. Ready in 6 weeks.'
    },
    {
      id: 'portfolio',
      name: 'Portfolio & Resume Site',
      title: 'Personal Portfolio Website',
      selection: 'business',
      description: 'Dark-theme personal portfolio showcasing projects, skills, education, contact form, and preserved existing logo.',
      text: 'Create a portfolio website on dark theme with projects, skills, education, and contact form. Mobile-friendly. Keep the existing logo as it is. Client will provide page text and screenshots. Budget Rs 12,000. Delivery in 2 weeks.'
    },
    {
      id: 'mobile-app',
      name: 'Mobile Booking App',
      title: 'Mobile Booking App',
      selection: 'mobile',
      description: 'Android & iOS booking app with slot reservations, in-app payment, admin dashboard, and push alerts.',
      text: 'Need a mobile app for Android and iOS where users can book appointment slots and pay online. Admin dashboard and push notifications needed. Client will provide the logo. Budget 1.2 lakh. Launch in 2 months. Done when client approves the final build.'
    },
    {
      id: 'brand-kit',
      name: 'Logo & Brand Identity',
      title: 'Logo & Brand Kit',
      selection: 'brand',
      description: 'Logo and colour palette deliverables with concept options, brand colour guidance, no stock photos, and PNG/SVG handoff formats.',
      text: 'Need a logo and colour palette for a new cafe. Two or three options please. Brand colours are brown and cream. Do not use stock photos. Final files in PNG and SVG. Budget Rs 8,000. Ready in 7 days.'
    }
  ];

  BR.PROTECTION_DEFAULTS = [
    { id: 'advance', label: 'Advance payment', text: 'Advance payment: 40% to 50% advance before project kickoff; remaining balance before final deployment or source handover.', selected: true },
    { id: 'milestones', label: 'Payment milestones', text: 'Payment milestones: Link milestone releases to agreed wireframe/staging approvals rather than open-ended dates.', selected: true },
    { id: 'revisions', label: 'Revision limits', text: 'Revision limits: Scope covers up to 2 rounds of revisions on approved deliverables; extra rounds billed separately.', selected: true },
    { id: 'outofscope', label: 'Additional work outside agreed scope', text: 'Out-of-scope additions: Any newly requested pages, features, or integrations after sign-off require a separate estimate.', selected: true },
    { id: 'assets', label: 'Client asset delivery', text: 'Client asset delivery: Agreed delivery dates assume client supplies photos, copy, and feedback on schedule.', selected: true },
    { id: 'changes', label: 'Change approval', text: 'Change approval: Proposed scope or timeline modifications take effect only after explicit approval from both parties.', selected: false },
    { id: 'acceptance', label: 'Delivery acceptance', text: 'Delivery acceptance: Formal client sign-off within the agreed review window marks milestone acceptance complete.', selected: false }
  ];

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function sanitizeProtection(raw) {
    var base = BR.PROTECTION_DEFAULTS.map(function (c) { return clone(c); });
    if (!raw || typeof raw !== 'object') return { enabled: false, clauses: base };
    var enabled = !!raw.enabled;
    var byId = {};
    if (Array.isArray(raw.clauses)) {
      raw.clauses.forEach(function (c) {
        if (c && typeof c.id === 'string' && typeof c.text === 'string') {
          byId[c.id] = { selected: !!c.selected, text: c.text.slice(0, 400).trim() };
        }
      });
    }
    var merged = base.map(function (c) {
      var custom = byId[c.id];
      return custom ? { id: c.id, label: c.label, text: custom.text || c.text, selected: custom.selected } : c;
    });
    return { enabled: enabled, clauses: merged };
  }

  function sanitizeEdits(raw) {
    var out = { removed: {}, meanings: {}, added: [], priorities: {}, updated: {} };
    if (!raw || typeof raw !== 'object') return out;
    if (raw.removed && typeof raw.removed === 'object' && !Array.isArray(raw.removed)) {
      Object.keys(raw.removed).forEach(function (k) { if (raw.removed[k] === true && /^[\w-]{1,40}$/.test(k)) out.removed[k] = true; });
    }
    if (raw.meanings && typeof raw.meanings === 'object' && !Array.isArray(raw.meanings)) {
      Object.keys(raw.meanings).forEach(function (k) {
        if (/^[\w-]{1,40}$/.test(k) && typeof raw.meanings[k] === 'string') out.meanings[k] = raw.meanings[k].slice(0, 200);
      });
    }
    if (raw.priorities && typeof raw.priorities === 'object' && !Array.isArray(raw.priorities)) {
      Object.keys(raw.priorities).forEach(function (k) {
        var v = raw.priorities[k];
        if (/^[\w-]{1,40}$/.test(k) && v && typeof v === 'object' && BR.PRIORITIES && BR.PRIORITIES.indexOf(v.value) !== -1) {
          out.priorities[k] = { value: v.value, confirmed: !!v.confirmed };
        }
      });
    }
    if (raw.updated && typeof raw.updated === 'object' && !Array.isArray(raw.updated)) {
      Object.keys(raw.updated).forEach(function (k) {
        if (/^[\w-]{1,40}$/.test(k) && typeof raw.updated[k] === 'number' && isFinite(raw.updated[k])) out.updated[k] = raw.updated[k];
      });
    }
    if (Array.isArray(raw.added)) {
      out.added = raw.added.slice(0, 120).filter(function (a) {
        return a && typeof a === 'object' && typeof a.id === 'string' && typeof a.meaning === 'string' && typeof a.category === 'string'
          && (!BR.CATEGORIES || BR.CATEGORIES.indexOf(a.category) !== -1);
      }).map(function (a) {
        var validSrc = a.source === 'reply' ? 'reply' : 'user';
        var item = Object.assign({}, a, {
          id: String(a.id).slice(0, 40),
          meaning: String(a.meaning).slice(0, 240),
          source: validSrc,
          status: validSrc === 'reply' && a.status === 'unclear' ? 'unclear' : 'confirmed',
          quotes: Array.isArray(a.quotes) ? a.quotes.slice(0, 8).map(function (q) { return String(q).slice(0, 300); }) : [],
          reasons: Array.isArray(a.reasons) ? a.reasons.slice(0, 8).map(function (r) { return String(r).slice(0, 240); }) : [],
          locs: [],
          evidence: validSrc === 'reply' && Array.isArray(a.evidence) ? a.evidence.slice(0, 6).map(function (e) {
            return {
              message: String(e?.message || 'reply').slice(0, 32),
              quote: String(e?.quote || '').slice(0, 300),
              start: Number(e?.start) || 0,
              end: Number(e?.end) || 0,
              clause: Number(e?.clause) || 1,
              question: String(e?.question || '').slice(0, 240),
              context: String(e?.context || '').slice(0, 400),
              method: 'reply'
            };
          }) : []
        });
        delete item.__proto__;
        return item;
      });
    }
    return out;
  }

  function sanitizeExtra(raw) {
    var base = BR.initial ? BR.initial() : { selection: 'auto', title: '', overrides: {}, criteria: {}, rounds: [], replies: [], baseline: null, versions: [], round: -1 };
    if (!raw || typeof raw !== 'object') { base.protection = sanitizeProtection(null); return base; }
    base.selection = typeof raw.selection === 'string' && (raw.selection === 'auto' || (BR.types && BR.types[raw.selection])) ? raw.selection : 'auto';
    base.title = typeof raw.title === 'string' ? raw.title.slice(0, 120) : '';
    if (raw.overrides && typeof raw.overrides === 'object' && !Array.isArray(raw.overrides)) {
      Object.keys(raw.overrides).forEach(function (k) {
        if (/^[\w-]{1,40}$/.test(k) && typeof raw.overrides[k] === 'boolean') base.overrides[k] = raw.overrides[k];
      });
    }
    if (raw.criteria && typeof raw.criteria === 'object' && !Array.isArray(raw.criteria)) {
      Object.keys(raw.criteria).forEach(function (k) {
        var c = raw.criteria[k];
        if (/^[\w-]{1,50}$/.test(k) && c && typeof c.text === 'string' && ['Approved', 'Suggested', 'Rejected'].indexOf(c.status) !== -1) {
          base.criteria[k] = { text: c.text.slice(0, 1200), status: c.status };
        }
      });
    }
    if (Array.isArray(raw.rounds)) {
      base.rounds = raw.rounds.slice(0, 30).filter(function (r) { return r && typeof r.text === 'string' && Array.isArray(r.items); })
        .map(function (r) { return clone({ text: r.text.slice(0, MAX_TEXT), items: r.items.slice(0, 30), time: String(r.time || '') }); });
    }
    if (Array.isArray(raw.replies)) {
      base.replies = raw.replies.slice(0, 50).filter(function (r) { return r && typeof r.text === 'string'; })
        .map(function (r) { return { round: Number(r.round), text: r.text.slice(0, MAX_TEXT), time: String(r.time || '') }; });
    }
    base.round = typeof raw.round === 'number' && isFinite(raw.round) ? raw.round : -1;
    if (base.round >= base.rounds.length) base.round = base.rounds.length - 1;
    if (raw.baseline && typeof raw.baseline === 'object' && Array.isArray(raw.baseline.points)) {
      base.baseline = clone({
        time: String(raw.baseline.time || ''),
        key: String(raw.baseline.key || ''),
        importedRecord: !!raw.baseline.importedRecord,
        points: raw.baseline.points.slice(0, 120).map(function (p) {
          return {
            id: String(p?.id || ''), category: String(p?.category || ''), meaning: String(p?.meaning || '').slice(0, 240),
            item: p?.item || null, source: p?.source || 'rule', status: String(p?.status || ''),
            priority: p?.priority || 'unassigned', quotes: Array.isArray(p?.quotes) ? p.quotes.slice(0, 6) : []
          };
        }),
        approved: Array.isArray(raw.baseline.approved) ? raw.baseline.approved.slice(0, 120) : []
      });
    }
    if (Array.isArray(raw.versions)) {
      base.versions = raw.versions.slice(-30).filter(function (v) { return v && typeof v.number === 'number' && v.source && typeof v.source.text === 'string'; })
        .map(function (v) { return clone(v); });
    }
    base.protection = sanitizeProtection(raw.protection);
    return base;
  }

  function makeId() {
    if (root.crypto && typeof root.crypto.randomUUID === 'function') return 'prj-' + root.crypto.randomUUID();
    return 'prj-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function hasForbiddenKey(obj, depth) {
    if (depth > 25) return true;
    if (!obj || typeof obj !== 'object') return false;
    if (Array.isArray(obj)) {
      for (var i = 0; i < obj.length; i++) if (hasForbiddenKey(obj[i], depth + 1)) return true;
      return false;
    }
    var keys = Object.getOwnPropertyNames(obj);
    for (var j = 0; j < keys.length; j++) {
      if (FORBIDDEN_KEYS[keys[j]]) return true;
      if (hasForbiddenKey(obj[keys[j]], depth + 1)) return true;
    }
    return false;
  }

  function computeMetrics(srcText, aiRaw, edits, extra) {
    var safeAi = Array.isArray(aiRaw) ? aiRaw : null;
    var rev = BR.review(srcText, safeAi ? clone(safeAi) : null);
    var view = BR.scope(BR.makeView(rev, edits), extra.selection, extra.overrides);
    var latestVer = extra.versions && extra.versions.length ? extra.versions[extra.versions.length - 1].number : 1;
    var approvedLocally = !!(extra.baseline && !extra.baseline.importedRecord && extra.baseline.time && extra.baseline.key === JSON.stringify([extra.title, view.type, view.points.filter(p=>p.status==='confirmed' && p.category!=='other'), BR.criteria(view,extra.criteria).filter(c=>c.status==='Approved'),extra.overrides,view.questions.map(q=>[q.key,q.status,q.evidence])]));
    return {
      view: view,
      projectType: view.type,
      readinessPercent: view.score.percent,
      blockersCount: view.blockers.length,
      approvedLocally: approvedLocally,
      latestVersion: latestVer
    };
  }

  BR.Projects = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    FORMAT_ID: FORMAT_ID,
    MAX_PROJECTS: MAX_PROJECTS,
    MAX_IMPORT_BYTES: MAX_IMPORT_BYTES,
    makeId: makeId,
    sanitizeProtection: sanitizeProtection,
    sanitizeEdits: sanitizeEdits,
    sanitizeExtra: sanitizeExtra,

    buildRecord: function (opts) {
      opts = opts || {};
      var id = typeof opts.id === 'string' && /^[\w-]{3,50}$/.test(opts.id) ? opts.id : makeId();
      var draft = String(opts.draft || '').slice(0, MAX_TEXT);
      var edits = sanitizeEdits(opts.edits);
      var extra = sanitizeExtra(opts.extra);
      var reviewed = opts.reviewed && typeof opts.reviewed.text === 'string'
        ? {
            text: opts.reviewed.text.slice(0, MAX_TEXT),
            mode: opts.reviewed.mode === 'ai' ? 'ai' : 'rules',
            ai: Array.isArray(opts.reviewed.ai) ? clone(opts.reviewed.ai) : null,
            model: typeof opts.reviewed.model === 'string' ? opts.reviewed.model.slice(0, 80) : '',
            stats: opts.reviewed.stats && typeof opts.reviewed.stats === 'object' ? clone(opts.reviewed.stats) : null,
            sent: Array.isArray(opts.reviewed.sent) ? clone(opts.reviewed.sent) : null
          }
        : null;
      var derived = reviewed ? computeMetrics(reviewed.text, reviewed.ai, edits, extra) : null;
      var title = (opts.title || extra.title || '').trim() || (derived ? ((BR.types[derived.projectType] || 'Project')) : 'Untitled project');
      extra.title = title;
      return {
        schemaVersion: SCHEMA_VERSION,
        id: id,
        title: title.slice(0, 120),
        updatedAt: opts.updatedAt || new Date().toISOString(),
        isTemplateSample: !!opts.isTemplateSample,
        projectType: derived ? derived.projectType : (extra.selection !== 'auto' ? extra.selection : 'general'),
        readinessPercent: derived ? derived.readinessPercent : 0,
        blockersCount: derived ? derived.blockersCount : 0,
        approvedLocally: derived ? derived.approvedLocally : false,
        importedRecord: !!(extra.baseline && extra.baseline.importedRecord),
        latestVersion: derived ? derived.latestVersion : 1,
        v: 9,
        draft: draft,
        reviewed: reviewed,
        extra: extra,
        edits: edits,
        nextAdd: Math.max(1, Number(opts.nextAdd) || 1),
        reply: String(opts.reply || '').slice(0, MAX_TEXT),
        change: String(opts.change || '').slice(0, MAX_TEXT),
        brief: typeof opts.brief === 'string' ? opts.brief.slice(0, MAX_TEXT * 3) : undefined,
        questions: typeof opts.questions === 'string' ? opts.questions.slice(0, MAX_TEXT * 2) : undefined
      };
    },

    redactRecord: function (rec, sensitiveTerms) {
      // Allowlist only the masked intake. Never copy the revision tree, free-form
      // edits, approval key, custom clauses, raw replies or provider transcript.
      if (!BR.redactText) throw Error('Masking unavailable. No file created.');
      const title = BR.redactText(rec.title,sensitiveTerms||'');
      const draft = BR.redactText(rec.draft,sensitiveTerms||'');
      if(draft.length>MAX_TEXT) throw Error('Masked intake is longer than 6,000 characters. Shorten it first.');
      return {id:makeId(),title,draft,reviewed:rec.reviewed && rec.reviewed.text===rec.draft ? {text:draft,mode:'rules'} : null};
    },

    exportBundle: function (records, opts) {
      opts = opts || {};
      var list = (Array.isArray(records) ? records : []).map(function (r) {
        var clean = BR.Projects.buildRecord(r);
        return opts.redactSensitive ? BR.Projects.redactRecord(clean, opts.sensitiveTerms) : clean;
      });
      return JSON.stringify({
        format: FORMAT_ID,
        schemaVersion: SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        redacted: !!opts.redactSensitive,
        note: opts.redactSensitive ? 'Masked intake only. Review for remaining personal details.' : 'Private workspace. May contain sensitive history and client messages.',
        projects: list
      }, null, 2);
    },

    // Every downloaded part fits the importer. Never silently drop records.
    partitionBundle: function(json) {
      const encoder=new TextEncoder();
      const parts=[];
      function divide(raw){
        const bundle=JSON.parse(raw);
        if(bundle.projects.length<=MAX_PROJECTS && encoder.encode(raw).length<=MAX_IMPORT_BYTES){parts.push(raw);return;}
        if(bundle.projects.length===1){
          const compact=JSON.stringify(bundle);
          if(encoder.encode(compact).length<=MAX_IMPORT_BYTES){parts.push(compact);return;}
          throw Error('One project exceeds the 1 MB import limit. No file was created. Export its masked intake or Markdown separately.');
        }
        const half=Math.ceil(bundle.projects.length/2);
        for(const projects of [bundle.projects.slice(0,half),bundle.projects.slice(half)])divide(JSON.stringify({...bundle,projects}));
      }
      divide(json);return parts;
    },

    validateImport: function (rawText, existingIds) {
      if (typeof rawText !== 'string' || !rawText.trim()) return { ok: false, error: 'File is empty.' };
      if (rawText.length > MAX_IMPORT_BYTES || (typeof TextEncoder!=='undefined' && new TextEncoder().encode(rawText).length>MAX_IMPORT_BYTES)) return { ok: false, error: 'Import file exceeds the 1 MB size limit.' };
      var parsed;
      try { parsed = JSON.parse(rawText); } catch (e) { return { ok: false, error: 'File is not valid JSON.' }; }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ok: false, error: 'Expected a JSON workspace object.' };
      if (hasForbiddenKey(parsed, 0)) return { ok: false, error: 'Import rejected: unsafe object key detected.' };
      if (parsed.format !== FORMAT_ID) return { ok: false, error: 'Unrecognized format (expected "' + FORMAT_ID + '").' };
      if (parsed.schemaVersion !== SCHEMA_VERSION) return { ok: false, error: 'Unsupported workspace schemaVersion: ' + parsed.schemaVersion + '.' };
      if (!Array.isArray(parsed.projects) || !parsed.projects.length) return { ok: false, error: 'No projects found in workspace file.' };
      if (parsed.projects.length > MAX_PROJECTS) return { ok: false, error: 'Too many projects in one file (max ' + MAX_PROJECTS + ').' };

      var existingSet = new Set(Array.isArray(existingIds) ? existingIds : []);
      var seenIds = new Set();
      var normalized = [];
      for (var i = 0; i < parsed.projects.length; i++) {
        var raw = parsed.projects[i];
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'Project #' + (i + 1) + ' is malformed.' };
        if (typeof raw.title !== 'string' || typeof raw.draft !== 'string') return { ok: false, error: 'Project #' + (i + 1) + ' is missing required title or draft.' };
        if (raw.draft.length > MAX_TEXT) return { ok: false, error: 'Project #' + (i + 1) + ' exceeds 6000-character limit.' };
        var id = typeof raw.id === 'string' && /^[\w-]{3,50}$/.test(raw.id) ? raw.id : makeId();
        var idCollision = existingSet.has(id) || seenIds.has(id);
        seenIds.add(id);

        // Always strip credentials & re-run deterministic verification on source quotes
        var extra = sanitizeExtra(raw.extra);
        if (extra.baseline) { extra.baseline.importedRecord = true; extra.baseline.key = ''; }
        for (const version of extra.versions) {
          version.signed=false;
          if (version.baseline) {version.baseline.importedRecord=true;version.baseline.key='';}
        }
        var edits = sanitizeEdits(raw.edits);
        var revSpec = null;
        if (raw.reviewed) {
          if (typeof raw.reviewed.text !== 'string' || raw.reviewed.text.length > MAX_TEXT) {
            return { ok: false, error: 'Project #' + (i + 1) + ' contains invalid reviewed text.' };
          }
          revSpec = {
            text: raw.reviewed.text,
            mode: raw.reviewed.mode === 'ai' ? 'ai' : 'rules',
            ai: Array.isArray(raw.reviewed.ai) ? clone(raw.reviewed.ai.slice(0, 60)) : null,
            model: typeof raw.reviewed.model === 'string' ? raw.reviewed.model.slice(0, 80) : '',
            stats: null,
            sent: Array.isArray(raw.reviewed.sent) ? raw.reviewed.sent.slice(0, 50).map(function (s) { return String(s).slice(0, 400); }) : null
          };
        }
        var rec = BR.Projects.buildRecord({
          id: id,
          title: raw.title,
          updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
          isTemplateSample: !!raw.isTemplateSample,
          draft: raw.draft,
          reviewed: revSpec,
          extra: extra,
          edits: edits,
          nextAdd: raw.nextAdd,
          reply: raw.reply,
          change: raw.change,
          brief: raw.brief,
          questions: raw.questions
        });
        var reviewCheck = rec.reviewed ? BR.review(rec.reviewed.text, rec.reviewed.ai) : null;
        normalized.push({
          record: rec,
          idCollision: idCollision,
          rejectedAiCount: reviewCheck ? reviewCheck.rejected.length : 0,
          pointsCount: reviewCheck ? reviewCheck.points.length : 0
        });
      }
      return { ok: true, redacted: !!parsed.redacted, projects: normalized };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
