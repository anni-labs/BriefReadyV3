/* api.js - the optional AI step in the browser.
   Owner: Member 3 (AI connection and questions).

   The flow when "Use AI" is ticked:
     1. Code splits the request into clauses and hides phone numbers, emails and links (rules.js).
     2. Only the hidden-details clauses are sent to our serverless function (worker.js), which asks Gemini.
     3. The reply goes through the same checks as every other point (validator.js): format, exact quotes, negation, labels.
     4. Code adds its own vague-word flags, so a word the AI forgot is still flagged.
     5. If anything fails, local rules mode runs instead. The page never ends up empty. */
(function (root) {
  var BR = root.BR = root.BR || {};
  var AI = BR.AI = {};

  var CALL_TIMEOUT_MS = 36000;

  AI.NOTES = {
    daily_quota:'Daily AI quota reached. Local rules were used.',
    configuration:'The Worker requires configuration. Local rules were used.',
    challenge:'Verification failed. Local rules were used.',
    timeout: 'The AI took too long, so local rules were used instead.',
    busy: 'The AI is busy right now (free limit reached), so local rules were used instead.',
    key_rejected: 'The AI server could not use its key, so local rules were used instead.',
    no_key: 'The AI server has no key yet, so local rules were used instead.',
    origin_not_allowed: 'The AI server does not accept requests from this address, so local rules were used instead.',
    slow_down: 'Too many requests in a minute, so local rules were used instead. Wait a little before using AI again.',
    network: 'The AI could not be reached, so local rules were used instead.',
    bad_format: 'The AI reply was not in the right format, so local rules were used instead.',
    nothing_usable: 'Nothing the AI said passed the checks, so local rules were used instead.',
    default: 'The AI step did not work this time, so local rules were used instead.'
  };

  AI.configured = function () { return !!(BR.CONFIG && typeof BR.CONFIG.workerUrl === 'string' && /^https:\/\//i.test(BR.CONFIG.workerUrl)); };
  AI.enabled = function () {
    var box = root.document && root.document.getElementById('use-ai');
    return !!(box && box.checked && !box.disabled && AI.configured());
  };

  let current;
  AI.cancel=()=>{if(current) current.abort();current=null;};
  function post(url, payload) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    AI.cancel(); current=ctl;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, CALL_TIMEOUT_MS);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      signal: ctl ? ctl.signal : undefined, redirect:'error', cache: 'no-store', credentials: 'omit' })
      .then(function (res) {
        return res.json().then(function (d) { return d; }, function () { return { ok: false, error: 'bad_format' }; })
          .then(function (d) { d = d || {}; d.httpStatus = res.status; return d; });
      })
      .then(function (d) { clearTimeout(timer); return d; }, function (e) { clearTimeout(timer); throw { error: ctl && ctl.signal.aborted ? 'timeout' : 'network', cause: e }; });
  }

  // Keep all independent rules until both paths have been validated.
  AI.mergeCodeFlags = (aiPoints,clauses)=>BR.localPoints(clauses).concat(aiPoints);
  function clean(points) {
    return points.map(function (p) { return { clause: p.clause, category: p.category, meaning: p.meaning, quotes: p.quotes.slice(), source: p.source, group: p.group, item:p.item, unsent:p.unsent, offset:p.offset, web:p.web }; });
  }

  /* Turns an AI reply (already received) into a review. Used by the page and by the tests. */
  AI.reviewFromReply = function (text, clauses, replyText, model, sent) {
    var parsed = BR.parseAiReply(replyText);
    if (!parsed.ok) return { error: 'bad_format', detail: parsed.error };
    if(sent)for(const p of parsed.points)if(!sent[p.clause-1]?.text.includes(p.quotes[0]))p.unsent=true;
    var merged = AI.mergeCodeFlags(parsed.points, clauses);
    // Validation merges points in place. Persist only the original independent inputs.
    var candidates = clean(merged);
    var review = BR.review(text, merged);
    var fromAi = review.rejected.filter(function (r) { return r.point.source === 'ai'; }).length;
    var keptAi = parsed.points.length - fromAi;
    if (!keptAi) { review.mode='rules'; review.note=AI.NOTES.nothing_usable; }
    review.aiRaw = candidates;
    review.aiModel = model || '';
    review.aiStats = { proposed: parsed.points.length, kept:keptAi, unsupported:review.points.filter(p=>p.unverified).length, rejected: fromAi };
    return { review: review };
  };

  AI.payload=(text,terms='',token='')=>{
    // Redact before splitting so secrets spanning delimiters stay masked.
    const clauses=BR.splitClauses(BR.redactText(text,terms)).map(c=>({text:c.redacted}));
    return JSON.stringify(token?{clauses,challenge:token}:{clauses});
  };
  let token='',consent='';
  const get=id=>document.getElementById(id);
  const preview=()=>AI.payload(get('request').value,get('sensitive').value,token);
  AI.connection = { status: 'local-only', label: 'Local-only (no Worker configured)' };
  AI.verifyConnection = async function () {
    if (!AI.configured()) {
      AI.connection = { status: 'local-only', label: 'Local-only (no Worker configured)' };
      AI.updateBadges();
      return AI.connection;
    }
    AI.connection = { status: 'checking', label: 'Checking Worker…' };
    AI.updateBadges();
    try {
      const res = await fetch(BR.CONFIG.workerUrl, { method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(5000) });
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.ok === true && data.configured === true) {
        AI.connection = { status: 'connected', label: 'Worker verified (opt-in)', challenge: !!data.challenge };
      } else if (res.ok && data && data.ok === true) {
        AI.connection = { status: 'misconfigured', label: 'Worker reachable · Gemini key/quota unconfigured' };
      } else {
        AI.connection = { status: 'unreachable', label: 'Worker check failed (' + res.status + ')' };
      }
    } catch {
      AI.connection = { status: 'unreachable', label: 'Worker configured · connection unverified/unreachable' };
    }
    AI.updateBadges();
    return AI.connection;
  };
  AI.updateBadges = function () {
    const pill = root.document && get('ws-ai-pill');
    const detail = root.document && get('ai-health-detail');
    const c = AI.configured() ? (AI.connection.status === 'local-only' ? { status: 'unverified', label: 'Worker URL set · unverified (click Verify)' } : AI.connection) : { status: 'local-only', label: 'Local-only (no AI endpoint)' };
    if (pill) { pill.textContent = AI.enabled() ? 'AI opt-in active · ' + c.label : c.label; pill.setAttribute('data-state', c.status); }
    if (detail) detail.textContent = c.label;
  };
  AI.limitMessage=payload=>{
    const clauses=JSON.parse(payload).clauses;
    if(!clauses.length)return 'Enter a request first.';
    if(clauses.length>80 || clauses.some(c=>c.text.length>600) || clauses.reduce((n,c)=>n+c.text.length,0)>6000 || new TextEncoder().encode(payload).length>40000)
      return 'This request exceeds the AI limit of 80 clauses, 600 characters per clause or 6,000 characters in total. Use local analysis or shorten the message.';
    return '';
  };
  AI.refresh=()=>{
    consent='';const con=get('consent'),pp=get('preview-panel'),pl=get('payload'),ep=get('endpoint');
    if(con)con.checked=false;
    if(pp)pp.hidden=!AI.enabled();
    if(pl)pl.textContent=AI.enabled()?preview():'';
    const limit=get('cloud-limit');
    if(limit){limit.textContent=AI.enabled()?AI.limitMessage(preview()):'';limit.hidden=!limit.textContent;if(con)con.disabled=!!limit.textContent;}
    if(ep)ep.textContent=BR.CONFIG.workerUrl||'Not configured (runs 100% locally in your browser)';
    AI.updateBadges();
  };
  AI.allowed=()=>!AI.enabled()||!!consent && consent===preview() && !AI.limitMessage(consent) && (!BR.CONFIG.turnstileSiteKey||!!token);
  BR.reviewHook=async text=>{
    AI.cancel();
    const local=code=>Object.assign(BR.review(text),{note:AI.NOTES[code]||AI.NOTES.default});
    if(!AI.enabled() || !AI.allowed() || get('request').value!==text)return BR.review(text);
    const payload=JSON.parse(consent);
    token='';AI.refresh();
    if(root.turnstile)root.turnstile.reset();
    const clauses=BR.splitClauses(text);
    try{
      const data=await post(BR.CONFIG.workerUrl,payload);
      const result=data.httpStatus===200&&data.ok&&typeof data.reply==='string'?
        AI.reviewFromReply(text,clauses,data.reply,data.model,payload.clauses):{error:data.error||'bad_format'};
      const r=result.review||local(result.error);
      r.sent=[JSON.stringify(payload.clauses)];return r;
    }catch(e){return local(e.error);}
  };
  AI.init=()=>{
    const box=get('use-ai');
    if(!box)return;
    box.checked=false;box.disabled=!AI.configured();
    get('ai-status').textContent=box.disabled?'No Gemini Worker endpoint is configured in config.js. All analysis and reply parsing runs locally in your browser.':'Optional Gemini mode is configured. Review the masked payload and approve each request.';
    for(const id of ['use-ai','request','sensitive']){const n=get(id);if(n)n.addEventListener('input',AI.refresh);}
    const con=get('consent');if(con)con.onchange=()=>{consent=con.checked?preview():'';};
    const chk=get('check-ai-health');if(chk)chk.onclick=AI.verifyConnection;
    if(BR.CONFIG.turnstileSiteKey){
      get('challenge').hidden=false;
      get('challenge').onclick=()=>{
        const script=document.createElement('script');
        script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.onload=()=>root.turnstile.render('#widget',{sitekey:BR.CONFIG.turnstileSiteKey,
          callback:t=>{token=t;AI.refresh();},'expired-callback':()=>{token='';AI.refresh();}});
        script.onerror=()=>get('ai-status').textContent='Verification unavailable. Switch off AI to continue.';
        document.head.append(script);get('challenge').disabled=true;
      };
    }
    AI.refresh();
  };
  if(root.document)document.addEventListener('DOMContentLoaded',AI.init);
})(globalThis);
