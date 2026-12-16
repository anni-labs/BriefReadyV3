/* rules.js - splits a request into clauses and finds points using plain rules (local rules mode).
   Owner: Member 1 (team lead and validator).
   Nothing here talks to an AI. The same checks in validator.js run on everything this file finds. */
(function (root) {
  var BR = root.BR = root.BR || {};

  function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  BR.escapeRe = escapeRe;

  /* ---------- dates and budgets ---------- */
  var MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  var NUM = '(?:\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|ek|do|teen|char|chaar|paanch|panch|chhe|saat|aath|nau|das|barah|pandrah|bees|tees)';
  var UNIT = '(?:days?|weeks?|months?|din|dino|hafte|hafta|mahine|mahina)';
  var DATE_SOURCES = [
    '\\b\\d{4}-\\d{2}-\\d{2}\\b',
    '\\b\\d{1,2}(?:st|nd|rd|th)?\\s*(?:of\\s+)?' + MONTH + '\\b(?:\\s*,?\\s*\\d{4})?',
    '\\b' + MONTH + '\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:\\s*,?\\s*\\d{4})?',
    '\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?\\b',
    '\\b\\d{1,2}\\.\\d{1,2}\\.\\d{2,4}\\b',
    '\\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri)\\b',
    '\\b(?:today|tomorrow|tonight|day after tomorrow|aaj|kal|parso|(?:end|start|beginning|middle) of (?:the |this |next )?(?:week|month|year)|next (?:week|month|weekend)|this (?:week|weekend|month)|month[- ]end)\\b',
    '\\b(?:in|within)\\s+(?:a|an|one)\\s+(?:week|month|day|fortnight)\\b',
    '\\b' + NUM + '\\s*(?:-|\\s)?' + UNIT + '\\b'
  ];
  BR.findDates = function (text) {
    var found = [];
    DATE_SOURCES.forEach(function (src) {
      var re = new RegExp(src, 'ig'), m;
      while ((m = re.exec(text))) {
        found.push({ index: m.index, end: m.index + m[0].length });
        if (m[0].length === 0) re.lastIndex++;
      }
    });
    found.sort(function (a, b) { return a.index - b.index || (b.end - b.index) - (a.end - a.index); });
    var out = [];
    found.forEach(function (f) {
      var last = out[out.length - 1];
      if (last && f.index < last.end) { if (f.end > last.end) last.end = f.end; return; }
      out.push({ index: f.index, end: f.end });
    });
    return out.map(function (f) {
      var before = text.slice(0, f.index), after = text.slice(f.end);
      var pre = /(?:\bby|\bbefore|\btill|\buntil|\bwithin|\bin|\bon|\bfrom)\s+$/i.exec(before);
      if (pre) f.index -= pre[0].length;
      var post = /^\s+(?:tak|ke andar)\b/i.exec(after);
      if (post) f.end += post[0].length;
      return { index: f.index, end: f.end, text: text.slice(f.index, f.end) };
    });
  };
  BR.BUDGET_RE_SRC = '(?:₹|\\b(?:rs|inr|usd)\\.?|\\$|€)\\s*-?\\d[\\d,]*(?:\\.\\d+)?\\s*(?:k|lakhs?|lacs?|thousand|crore)?\\b'
    + '|\\b-?\\d[\\d,]*(?:\\.\\d+)?\\s*(?:k|lakhs?|lacs?|thousand)?\\s*(?:rs|rupees?|inr|usd|dollars?)\\b'
    + '|\\bbudget\\b[^.,;!?]{0,25}?-?\\d[\\d,]*(?:\\.\\d+)?\\s*(?:k|lakhs?|lacs?|thousand)?';

  var MONTH_RE_KEYS = 'january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec';
  var MONTH_MAP = { jan:1, january:1, feb:2, february:2, mar:3, march:3, apr:4, april:4, may:5, jun:6, june:6, jul:7, july:7, aug:8, august:8, sep:9, sept:9, september:9, oct:10, october:10, nov:11, november:11, dec:12, december:12 };
  function daysInMonth(m, y) {
    if (m === 2) {
      if (y == null) return 29;
      return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28;
    }
    return [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m] || 0;
  }
  function validCalendar(y, m, d) {
    return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(m, y);
  }
  BR.hasInvalidDate = function (text) {
    var s = String(text || '');
    var iso = /\b(\d{4})-(\d{2})-(\d{2})\b/g, m;
    while ((m = iso.exec(s))) {
      if (!validCalendar(Number(m[1]), Number(m[2]), Number(m[3]))) return true;
    }
    var dm = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?(' + MONTH_RE_KEYS + ')\\b(?:\\s*,?\\s*(\\d{4}))?', 'ig');
    while ((m = dm.exec(s))) {
      var mon = MONTH_MAP[m[2].toLowerCase()];
      if (!mon || !validCalendar(m[3] ? Number(m[3]) : null, mon, Number(m[1]))) return true;
    }
    var md = new RegExp('\\b(' + MONTH_RE_KEYS + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:\\s*,?\\s*(\\d{4}))?', 'ig');
    while ((m = md.exec(s))) {
      var mon2 = MONTH_MAP[m[1].toLowerCase()];
      if (!mon2 || !validCalendar(m[3] ? Number(m[3]) : null, mon2, Number(m[2]))) return true;
    }
    if (/\b0+\s*(?:days?|weeks?|months?|din|hafte|mahine)\b/i.test(s)) return true;
    // Remove ISO dates before considering hyphenated day/month pairs.
    s = s.replace(iso, ' ');
    var slash = /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/g;
    while ((m = slash.exec(s))) {
      var a = Number(m[1]), b = Number(m[2]);
      var y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : null;
      if (!validCalendar(y, b, a) && !validCalendar(y, a, b)) return true;
    }
    return false;
  };

  var CURRENCY_OR_SCALE_RE = /(?:₹|\$|€|£|\b(?:rs\.?|inr|usd|eur|gbp|rupees?|dollars?|euros?|pounds?|k|lakhs?|lacs?|crore|hazaar|hazar|thousand)\b)/i;
  var SAFE_BUDGET_WORD_RE = /^(?:rs|inr|usd|eur|gbp|rupee|rupees|dollar|dollars|euro|euros|pound|pounds|k|lakh|lakhs|lac|lacs|crore|hazaar|hajar|hazar|thousand|only|max|maximum|min|minimum|approx|approximately|around|roughly|total|budget|hai|he|h|tak|ke|ka|andar|se|zyada|jyada|jyaada|nahi|nahin|nhi|not|no|or|ya|to|and|aur|for|per|with|in|on|at|is|was|will|be|approx\.?)$/i;
  BR.validateBudgetText = function (value, contextText) {
    var v = String(value || '').trim();
    var ctx = String(contextText || v).trim();
    if (!v) return { ok: false, reason: 'No budget amount provided.' };
    if (BR.UNCERTAIN_REPLY_RE && BR.UNCERTAIN_REPLY_RE.test(v)) return { ok: false, reason: 'Budget is stated as uncertain or undecided.' };
    if (BR.CONDITIONAL_REPLY_RE && BR.CONDITIONAL_REPLY_RE.test(v)) return { ok: false, reason: 'Budget is conditional on approval or external events.' };
    if (/[?%]/.test(ctx) || /\b(?:day|week|month|year|hour)s?\s+\d/i.test(v) ||
        /\d(?!(?:k|lakhs?|lacs?|crore|thousand|rs|inr|usd)\b)[a-z]|\d+\.\d+\.|\d\s*\/\s*(?:rs|inr|usd|₹|\$|€|£|\d)/i.test(v))
      return {ok:false,reason:'State a positive monetary amount or a clear range.'};
    var strippedRange = ctx.replace(/(\d[\d,.]*(?:\s*(?:k|lakhs?|lacs?|crore|hazaar|hazar|thousand))?)\s*(?:-|–|to|se)\s*((?:₹|\$|€|£|\b(?:rs|inr|usd|eur|gbp)\.?\s*)?\d)/ig, '$1 ~ $2');
    if (/[-−]\s*(?:(?:₹|\$|€|£|rs\.?|inr|usd)\s*)?\d|\bminus\s+\d/i.test(strippedRange)) {
      return { ok: false, reason: 'Negative budget amounts are invalid.' };
    }
    var nums = v.match(/\d[\d,]*(?:\.\d+)?/g);
    if (!nums || !nums.length) return { ok: false, reason: 'Budget must include a positive numeric amount.' };
    if (nums.some(n=>!Number.isFinite(Number(n.replace(/,/g,''))) || Number(n.replace(/,/g,''))<=0 ||
        !/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?$/.test(n)))
      return {ok:false,reason:'Check the amount and digit grouping.'};
    if(nums.length>2 || (nums.length===2 && !/~/.test(strippedRange) && !/\bbetween\b.*\band\b/i.test(v)))
      return {ok:false,reason:'Multiple amounts need an explicit range or a single choice.'};
    if(nums.length===2){
      const amounts=[...v.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k\b|lakhs?|lacs?|crore|hazaar|hazar|thousand)?/ig)];
      const scale=i=>amounts[i][2]||amounts[1-i][2]||'';
      const money=i=>Number(amounts[i][1].replace(/,/g,'')) * (/^l/i.test(scale(i))?1e5:/^c/i.test(scale(i))?1e7:scale(i)?1000:1);
      if(money(0)>money(1))return {ok:false,reason:'The lower bound must come first.'};
    }
    var hasCurrency = CURRENCY_OR_SCALE_RE.test(ctx);
    var dates = BR.findDates(ctx);
    if (!hasCurrency && dates.length) {
      var nMatch = /\d[\d,]*(?:\.\d+)?/.exec(ctx);
      if (nMatch && dates.some(function (d) { return nMatch.index >= d.index && nMatch.index < d.end; })) {
        return { ok: false, reason: 'Value appears to be a date or duration rather than a monetary budget.' };
      }
    }
    var afterNum = /\d[\d,]*(?:\.\d+)?(?:\s*(?:k|lakhs?|lacs?|crore|hazaar|hazar|thousand))?\s*(?:\s*(?:to|~|-|–)\s*(?:₹|\$|€|£|\b(?:rs|inr|usd|eur|gbp)\.?\s*)?\d[\d,]*(?:\.\d+)?(?:\s*(?:k|lakhs?|lacs?|crore|hazaar|hazar|thousand))?)?\s+([A-Za-z]+)/ig, am;
    while ((am = afterNum.exec(strippedRange))) {
      var word = am[1];
      if (!SAFE_BUDGET_WORD_RE.test(word)) {
        return { ok: false, reason: 'Unsupported unit “' + word + '” for budget; state a monetary amount and currency.' };
      }
    }
    return { ok: true };
  };

  /* ---------- helpers ---------- */
  BR.isFiller = function (text) {
    var tokens = String(text).toLowerCase().match(/[a-zऀ-ॿ']+/g) || [];
    if (!tokens.length) return !/\d/.test(text);
    return tokens.every(function (t) { return BR.FILLER.indexOf(t) !== -1; });
  };
  // "not only X, also Y", "not more than", "no problem" are not exclusions
  BR.hasNegation = function (text) {
    var t = String(text)
      .replace(/\bnot only\b|\bnot just\b|\bnahi sirf\b|\bno problem\b|\bno worries\b|\bwhy not\b/gi, ' ');
    if (BR.CAP_NEG_RE) t = t.replace(BR.CAP_NEG_RE, ' ');
    if (BR.PRESERVE_RE && BR.PRESERVE_RE.test(t)) return false;
    return BR.NEGATION_RE.test(t) || /नको|नाही|नहीं|मत\s/.test(t);
  };
  BR.findVague = function (text) {
    var out = [];
    BR.VAGUE.forEach(function (v) {
      var re = new RegExp(v.re.source, 'ig'), m;
      while ((m = re.exec(text))) { out.push({ word: m[0], group: v.group, index: m.index, end: m.index + m[0].length }); }
    });
    return out;
  };
  BR.isPageText = function (text) {
    return BR.KEYWORDS.some(function (k) { return k.page && new RegExp(k.re.source, 'i').test(text); });
  };

  /* Does a negation or explicit removal sit right next to this keyword ("no logo", "Remove booking", "logo nahi chahiye")? */
  function hasExplicitRemoval(text) {
    if (BR.retraction.test(text.trim())) return true;
    if (!BR.REMOVAL_VERB_RE || !BR.REMOVAL_VERB_RE.test(text)) return false;
    if (/\b(?:users?|customers?|clients?|members?|admins?|editors?|patients?|students?)\s+(?:can|may|should|will|be able to)\s+/i.test(text)) return false;
    if (/\bdrag\s+and\s+drop\b/i.test(text)) return false;
    return /^(?:please\s+|kindly\s+|we\s+want\s+to\s+|want\s+to\s+|need\s+to\s+)?(?:remove|drop|cancel|delete|cut|hatao|hata\s+do|nikal\s+do)\b/i.test(text.trim())
      || /\b(?:hatao|hata\s+do|nikal\s+do)\b\s*$/i.test(text.trim());
  }
  BR.hasExplicitRemoval = hasExplicitRemoval;
  function negatesDirectly(text, k) {
    var before = text.slice(0, k.index), after = text.slice(k.end);
    return /\b(?:no need for|no|not|without|never|don'?t need|dont need|do not need|remove|drop|cancel)\s+(?:(?:a|an|the|any|ek|koi)\s+)?$/i.test(before)
      || /^\s*(?:nahi|nahin|nhi|nako|nakoy|not needed|not required|bilkul nahi|hatao|hata do|nikal do)\b/i.test(after);
  }

  /* ---------- finding points inside one piece of text ---------- */
  BR.retraction=/^(?:(?:actually|please|now|on second thought)\s+)*(?:forget(?: about)?|scrap|ditch|remove|drop|cancel)\s+(?!to\b)/i;
  BR.incidentalCost = text => /\b(?:tickets?|fares?|train|bus|taxi|flight|travel|lunch|dinner|groceries|rent|salary|spent|invoice|previous (?:site|project)|last project|old (?:site|project))\b/i.test(text);
  BR.analyse = function (text) {
    var pts = [], claimed = [];
    function claim(a, b) {
      for (var i = 0; i < claimed.length; i++) { if (a < claimed[i][1] && b > claimed[i][0]) return false; }
      claimed.push([a, b]);
      return true;
    }
    const special = (category,meaning,quote) => ({category,meaning,quotes:[quote],pos:text.indexOf(quote)});
    const list = /^(?:pages?|screens?)(?:\s+(?:needed|required|chahiye|will be|are))?\s*:\s*(.+)$/i.exec(text);
    if(list) return list[1].split(/\s*(?:,|\/|\band\b|\baur\b)\s*/i)
      .map(x=>x.trim()).filter(x=>x.length>=2 && !/\b\d+\s+(?!(?:pages?|screens?|step)\b)[a-z]+\b/i.test(x))
      .map(x=>({...special('feature', x+' '+(/screen/i.test(text)?'screen':'page'),x),item:'pages'}));
    if (BR.PRESERVE_RE && BR.PRESERVE_RE.test(text)) {
      var trimmedKeep = text.replace(/^[\s,.;:!?"'()\-–—]+|[\s,.;:!?"'()\-–—]+$/g, '');
      var keepKws = [], keepSeen = {};
      BR.KEYWORDS.forEach(function (def) {
        var re = new RegExp(def.re.source, 'ig'), km;
        while ((km = re.exec(text))) {
          if (!km[0].length || keepSeen[def.label]) continue;
          if (!claim(km.index, km.index + km[0].length)) continue;
          keepSeen[def.label] = true;
          keepKws.push({ def: def, text: km[0], index: km.index });
        }
      });
      if (keepKws.length) {
        return keepKws.map(function (k) {
          var rawName = (k.def.withQuote ? k.text.toLowerCase() : k.def.label.toLowerCase()).replace(/^(?:keep|preserve|use)\s+/i, '');
          return { category: 'constraint', meaning: 'Keep ' + rawName + ' as it is', quotes: [trimmedKeep], pos: k.index };
        });
      }
      return [special('constraint', trimmedKeep, trimmedKeep)];
    }
    const range=/(?:₹|\$|€|\b(?:rs\.?|inr|usd)\s*)\s*\d[\d,.]*\s*(?:k|lakhs?)?\s*(?:-|–|to|se)\s*(?:(?:rs\.?|inr|usd|₹|\$|€)\s*)?\d[\d,.]*(?:\s*(?:k|lakhs?|hazaar|hajar))?/i.exec(text);
    const limit = /\b(?:budget\s*(?:is|of|:)?\s*(?:(?:under|up to|between|max(?:imum)?|at most|no more than|not more than)\s*)?|(?:up to|max(?:imum)?|under|at most|less than|no more than|not more than)\s+)(?:(?:rs\.?|inr|usd|₹|\$)\s*)?-?[\d,.]+\s*(?:k\b|lakhs?|hazaar|hajar|thousand)?(?:\s*(?:-|–|to|se|and)\s*(?:(?:rs\.?|inr|usd|₹|\$)\s*)?[\d,.]+\s*(?:k|lakhs?|hazaar|hajar|thousand)?)?(?:\s+(?:ke andar|se (?:zyada|jyada|jyaada) nahi))?/i.exec(text);
    if(!limit && range){
      const q=range[0];claim(range.index,range.index+q.length);
      pts.push(special('budget','Budget: '+q,q));
    }
    if(limit && !/^(?:under|up to|max|at most|less than|no more)/i.test(limit[0]) || limit && /rs|inr|usd|₹|\$|\dk/i.test(limit[0])){
      const q=(limit[0]+(/^\s*ke andar\b/i.exec(text.slice(limit.index+limit[0].length))?.[0]||'')).trim();
      pts.push(special('budget','Budget: '+q.replace(/^budget\s*(?:is|of|:)?\s*/i,''),q));
      claim(limit.index,limit.index+q.length);
    }
    var neg = BR.hasNegation(text) || hasExplicitRemoval(text);
    if (neg) {
      // "Not a blog, just my projects and a contact form": the negation covers what comes before "just", not what comes after it
      var pivot = /\b(?:just|only|sirf|but|lekin|magar|instead|rather)\b/i.exec(text), negAt = BR.NEGATION_RE.exec(text);
      if (pivot && negAt && pivot.index > negAt.index) {
        var head = BR.analyse(text.slice(0, pivot.index)), tail = BR.analyse(text.slice(pivot.index));
        tail.forEach(function (p) { p.pos += pivot.index; });
        return head.concat(tail);
      }
    }
    var trimmed = text.replace(/^[\s,.;:!?"'()\-–—]+|[\s,.;:!?"'()\-–—]+$/g, '');

    // keywords: deliverables, pages, functions, constraints
    var kws = [], seenLabels = {};
    BR.KEYWORDS.forEach(function (def) {
      var re = new RegExp(def.re.source, 'ig'), m;
      while ((m = re.exec(text))) {
        if (m[0].length === 0) { re.lastIndex++; continue; }
        if (seenLabels[def.label] && (def.singleInClause || (!def.withQuote && !def.generic))) continue;
        if (!claim(m.index, m.index + m[0].length)) continue;
        seenLabels[def.label] = true;
        kws.push({ def: def, text: m[0], index: m.index, end: m.index + m[0].length });
      }
    });

    var hasDeliverable = kws.some(function (k) { return k.def.cat === 'deliverable'; });
    kws.forEach(function (k) {
      if (k.def.generic) {
        var name = k.text.replace(/^\w/, function (c) { return c.toUpperCase(); });
        var asDeliverable = !hasDeliverable && BR.MAKE_VERB_RE.test(text);
        k.def = { cat: asDeliverable ? 'deliverable' : 'feature', label: name, page: true, web: asDeliverable };
      } else if (k.def.featureAfter && k.def.featureAfter.test(text.slice(0, k.index))) {
        k.def = { cat: 'feature', label: k.def.label, re: k.def.re };
      }
    });

    // Hindi "definition of done" ("jab tak aap test na kar lo, kaam khatam nahi maana jayega") counts whether or not the clause has a negation
    var doneHi = BR.DONE_HI_RE.test(text);

    if(neg && /\b(?:budget|deadline)\b/i.test(text) && !/se (?:zyada|jyada|jyaada) nahi/i.test(text) && /\d/.test(text)){
      return [special('vague',text,text)].map(p=>({...p,group:/budget/i.test(text)?'budget':'time'}));
    }
    if (neg) {
      // a negated clause: what it names is NOT wanted. The quote is the whole clause, so it holds both the negation and the thing.
      var forNow = BR.FOR_NOW_RE.test(text);
      kws.forEach(function (k) {
        if (k.def.keepNeg) {
          pts.push({ category: k.def.cat, meaning: k.def.withQuote ? k.text.replace(/^\w/, function (c) { return c.toUpperCase(); }) : k.def.label, quotes: [trimmed], pos: k.index, web: !!k.def.web });
          return;
        }
        if (k.def.cat === 'deliverable' && !negatesDirectly(text, k)) return; // "Not a big website" is not "no website"
        var name = /^payments?$/i.test(k.text)?'payment':k.def.withQuote ? k.text.toLowerCase() : k.def.label.toLowerCase();
        pts.push({ category: 'exclusion', meaning: 'No ' + name + (forNow ? ' for now' : ''), quotes: [trimmed], pos: 0 });
      });
      if (doneHi) pts.push({ category: 'done', meaning: 'Definition of done: ' + trimmed, quotes: [trimmed], pos: 0 });
    } else {
      var deliverable = null;
      kws.forEach(function (k) {
        var meaning = k.def.label;
        if (k.def.withQuote) meaning = k.def.label === 'Page count' ? k.text.replace(/^\w/, function (c) { return c.toUpperCase(); }) : k.def.label + ': ' + k.text;
        if(k.def.label==='Online payment' && /^payments?$/i.test(k.text))meaning='Payment';
        if(k.def.withQuote && k.def.label.toLowerCase()===k.text.toLowerCase())meaning=k.def.label;
        var pt = { category: k.def.cat, meaning: meaning, quotes: [k.text], pos: k.index, web: !!k.def.web };
        if (k.def.cat === 'deliverable' && !deliverable) deliverable = { pt: pt, k: k };
        pts.push(pt);
      });
      // "bakery ke liye" / "for a bakery": who or what the deliverable is for
      if (deliverable) {
        var hi = /\b([a-z]+(?:\s+[a-z]+)?)\s+(?:ke|ki|ka)\s+liye\b/i.exec(text);
        var en = /\bfor\s+(?:a|an|my|our|the)?\s*([a-z]+(?:\s+[a-z]+){0,2})(?=\s*(?:[,.;:!?]|$|\bwith\b|\bthat\b|\bwhich\b|\bwhere\b|\bwho\b))/i.exec(text);
        var span = null, label = null;
        if (hi) {
          var words = hi[1].split(/\s+/), skip = 0;
          while (words.length > 1 && (BR.FILLER.indexOf(words[0].toLowerCase()) !== -1 || BR.PURPOSE_SKIP.indexOf(words[0].toLowerCase()) !== -1)) { words.shift(); skip++; }
          var phrase = words.join(' ');
          var start = hi.index + hi[0].indexOf(phrase);
          span = [start, hi.index + hi[0].length]; label = phrase;
        } else if (en && !/\d/.test(en[1]) && !BR.TIME_WORDS_RE.test(en[1])) {
          span = [en.index, en.index + en[0].length]; label = en[1];
        }
        if (span && claim(span[0], span[1])) {
          var q = text.slice(span[0], span[1]);
          deliverable.pt.meaning = deliverable.pt.meaning + ' for ' + label.toLowerCase();
          deliverable.pt.quotes = deliverable.k.index < span[0] ? [deliverable.k.text, q] : [q, deliverable.k.text];
          deliverable.pt.pos = Math.min(deliverable.k.index, span[0]);
        }
      }
      if (/animation about (?:our|an) app/i.test(text)) pts=pts.filter(p=>p.meaning!=='Mobile app');
      // dates
      BR.findDates(text).forEach(function (d) {
        if (!claim(d.index, d.end)) return;
        var isDeadline = BR.DEADLINE_CUE_RE.test(text);
        pts.push({ category: 'date', meaning: (isDeadline ? 'Deadline: ' : 'Date mentioned: ') + d.text.trim(), quotes: [d.text.trim()], pos: d.index });
      });
      // budget
      var bre = new RegExp(BR.BUDGET_RE_SRC, 'ig'), bm;
      while ((bm = bre.exec(text))) {
        if (bm[0].length && claim(bm.index, bm.index + bm[0].length)) {
          var amount = bm[0].replace(/^budget\b\s*(?:is|of|:)?\s*/i, '').trim() || bm[0].trim();
          pts.push({ category: 'budget', meaning: 'Budget: ' + amount, quotes: [bm[0].trim()], pos: bm.index });
        }
      }
      // definition of done: the whole clause, so the quote says what must be true
      if (BR.DONE_RE.test(text) || doneHi) {
        pts.push({ category: 'done', meaning: 'Definition of done: ' + trimmed, quotes: [trimmed], pos: 0 });
      }
      // who provides what
      var owner = BR.OWNER_CLIENT_RE.test(text) ? 'client' : (BR.OWNER_BUILDER_RE.test(text) ? 'builder' : null);
      if (owner) {
        var cue = (owner === 'client' ? BR.OWNER_CLIENT_RE : BR.OWNER_BUILDER_RE).exec(text);
        Object.keys(BR.ITEMS).forEach(function (key) {
          var it = BR.ITEMS[key], im = new RegExp(it.re.source, 'i').exec(text);
          if (!im) return;
          var a = Math.min(im.index, cue.index), b = Math.max(im.index + im[0].length, cue.index + cue[0].length);
          if (b - a > 90) return;
          pts.push({ category: 'responsibility', meaning: (owner === 'client' ? 'Client' : 'Builder') + ' provides ' + it.label,
            quotes: [text.slice(a, b)], pos: a });
        });
      }
    }

    // Keep currencies and billing periods with the amount instead of implying a flat fee.
    for(const p of pts.filter(x=>x.category==='budget')){
      const tail=/^\s+(?:(?:rupees?|inr|usd|dollars?|euros?)\b\s*)?(?:per\s+(?:hour|day|week|month|year|page|screen)\b|monthly\b|annually\b)?/i.exec(text.slice(p.pos+p.quotes[0].length));
      const suffix=tail?.[0].trimEnd();
      if(suffix){p.meaning+=suffix;p.quotes[0]+=suffix;}
    }

    // vague words are flagged whether or not the clause is negated
    var seenVague = {};
    BR.findVague(text).forEach(function (v) {
      var key = v.group + ':' + v.word.toLowerCase();
      if (seenVague[key]) return;
      var inside = claimed.some(function (c) { return v.index >= c[0] && v.end <= c[1]; });
      if (inside) return;
      seenVague[key] = true;
      claimed.push([v.index, v.end]);
      var meaning = { style: 'Visual style: to be confirmed', time: 'Deadline: to be confirmed', amount: 'Amount or size: to be confirmed',
        budget: 'Budget: to be confirmed', quality: 'Quality: to be confirmed' }[v.group];
      pts.push({ category: 'vague', group: v.group, meaning: meaning, quotes: [text.slice(v.index, v.end)], pos: v.index });
    });
    // a phone number, email or link was hidden by the redactor: note that one was shared, never what it was
    var hid = /\[(?:PHONE|EMAIL|LINK|KEY)\]/.exec(text);
    if (hid) pts.push({ category: 'other', meaning: 'Contact detail or link shared (hidden for privacy)', quotes: [hid[0]], pos: hid.index });
    if (BR.incidentalCost(text)) {
      pts=pts.filter(p=>p.category!=='budget'||/\bbudget\b/i.test(p.quotes[0])||
        /\b(?:budget|project cost|quote for (?:the )?project)\s*(?:is|of|:|=)?\s*$/i.test(text.slice(0,p.pos)));
    }
    for(const p of pts){
      if(p.meaning==='Order tracking'){
        const via=/\b(?:using|via|through|with)\s+(?:(?:an?|the|their)\s+)?(?:(?:unique|private|email|sms|tracking|order)\s+)?(?:link|code|number|id|url)\b/i.exec(text);
        if(via){ p.meaning+=' '+via[0];p.quotes.push(via[0]); }
      }
      if(/^Length:/i.test(p.meaning) && /\b(?:build|make|develop|complete|deliver|finish|launch|ship|ready|deadline|due)\b/i.test(text)
         && !/\b(?:video|animation|reel|film|audio|podcast|ad|trailer)\b/i.test(text)){
        const rush=/\b(?:in|within|by|under)\s+\d+\s*(?:mins?|minutes?|secs?|seconds?)\b/i.exec(text);
        if(rush){p.category='vague';p.group='time';p.meaning='Check feasibility of delivery '+rush[0];p.quotes=[rush[0]];p.pos=rush.index;}
      }
    }
    return pts;
  };

  /* ---------- splitting a request into clauses ---------- */
  var ABBREV = ['rs', 'no', 'approx', 'etc', 'vs', 'mr', 'mrs', 'dr', 'st', 'pvt', 'ltd', 'inc', 'e.g', 'i.e'];
  function sentenceSpans(text) {
    var spans = [], start = 0, n = text.length;
    for (var i = 0; i < n; i++) {
      var ch = text[i], cut = false;
      if (ch === '!' || ch === '?' || ch === ';' || ch === '\n' || ch === '।') cut = true;
      else if (ch === '.') {
        var next = text[i + 1];
        if (next === undefined || /\s/.test(next)) {
          var w = /([A-Za-z.]+)$/.exec(text.slice(Math.max(0, i - 6), i));
          cut = !(w && ABBREV.indexOf(w[1].toLowerCase()) !== -1);
        }
      }
      if (cut) { spans.push([start, i]); start = i + 1; }
    }
    spans.push([start, n]);
    return spans;
  }
  function meaningful(seg) { return BR.analyse(BR.redactText(seg)).length > 0; }

  // "wo hum bhej denge", "hum denge": only says who provides something, so it stays with the clause before it
  function ownerOnly(seg) {
    var t = seg.trim();
    return t.split(/\s+/).length <= 5 && (BR.OWNER_CLIENT_RE.test(t) || BR.OWNER_BUILDER_RE.test(t)) && !meaningful(t);
  }

  function subdivide(text, a, b) {
    var piece = text.slice(a, b);
    const contrast=/\s+पण\s+/.exec(piece);
    if(contrast)return subdivide(text,a,a+contrast.index).concat(subdivide(text,a+contrast.index+contrast[0].length,b));
    // Split before an exclusion, retaining both source offsets.
    const without = /\s+(?=without\s+)/i.exec(piece);
    if(without && !BR.hasNegation(piece.slice(0,without.index)) &&
        /\b(?:website|site|app|store|logo|page|platform|portal|dashboard|software|design)\b/i.test(piece.slice(0,without.index))){
      const cut=a+without.index;
      return subdivide(text,a,cut).concat(subdivide(text,cut+without[0].length,b));
    }
    var re = /\s+(with|and|aur)\s+(?=(?:no|without|not|exclude)\b)|(?:\s*,\s*|\s+)(but|lekin|magar|however|though|pan(?=\s+(?:login|log in|payment|booking|website|app|checkout|online|admin)\b)|aur|and)\s+|\s*,\s*/gi, m, segs = [], delims = [], last = 0;
    while ((m = re.exec(piece))) {
      if(m[0]===',' && /\d/.test(piece[m.index-1]) && /\d/.test(piece[re.lastIndex]))continue;
      segs.push([a + last, a + m.index]);
      delims.push((m[1]?'contrast':m[2] || ',').toLowerCase());
      last = m.index + m[0].length;
    }
    segs.push([a + last, b]);
    var out = [], cur = segs[0];
    for (var i = 1; i < segs.length; i++) {
      var left = text.slice(cur[0], cur[1]), right = text.slice(segs[i][0], segs[i][1]), w = delims[i - 1], split;
      if (/^\s*(?:if|unless|agar|provided|depending on|in case|subject to|jab)\b/i.test(left)) split=false;
      else if ((w==='and'||w==='aur') && /^(?:deadline|budget|due|timeline)\b/i.test(right.trim()) && meaningful(left)) split=true;
      else if (w===',' && /^(?:not |no |without )/i.test(right.trim()) && meaningful(left)) split=true;
      else if (/^(?:pages?|screens?)(?:\s+(?:needed|required|chahiye|will be|are))?\s*:/i.test(left) && !BR.CUE_RE.test(right) && !BR.hasNegation(right)) split=false;
      else if (/^do not touch/i.test(left.trim()) && /keep working/i.test(right)) split=false;
      else if (/between\s+[^,]+$/i.test(left) && w==='and' && /\d/.test(right)) split=false;
      else if (w === ',') split = (meaningful(right) || BR.CUE_RE.test(right)) && !ownerOnly(right);
      else if (w === 'and' || w === 'aur') {
        split = meaningful(left) && meaningful(right) && BR.CUE_RE.test(right) && (!BR.hasNegation(left) || BR.CUE_RE.test(left));
      } else split = true;
      if (split) { out.push(cur); cur = segs[i]; } else { cur = [cur[0], segs[i][1]]; }
    }
    out.push(cur);
    return out;
  }

  BR.splitClauses = function (text) {
    text = String(text);
    var clauses = [];
    sentenceSpans(text).forEach(function (s) {
      subdivide(text, s[0], s[1]).forEach(function (c) {
        var raw = text.slice(c[0], c[1]);
        var lead = /^[\s,.;:!?"'“”‘’()\-–—]+/.exec(raw);
        if (/^\s*[-−]\s*(?:₹|\$|€|£|\d|rs\b|inr\b|usd\b)/i.test(raw)) lead = /^\s*/.exec(raw);
        var start = c[0] + (lead ? lead[0].length : 0);
        var rest = text.slice(start, c[1]), tail = /[\s,.;:!?"'“”‘’()\-–—]+$/.exec(rest);
        var end = c[1] - (tail ? tail[0].length : 0);
        if (end <= start) return;
        var t = text.slice(start, end);
        clauses.push({ id: clauses.length + 1, start: start, end: end, text: t, question: text[c[1]] === '?', redacted: BR.redactText(t) });
      });
    });
    return clauses;
  };

  /* ---------- local rules mode: every clause goes through analyse() ---------- */
  BR.localPoints = function (clauses) {
    var out = [];
    clauses.forEach(function (cl) {
      if (BR.isFiller(cl.text)) return;
      BR.analyse(cl.redacted).forEach(function (p) {
        out.push({ clause: cl.id, category: p.category, meaning: p.meaning, quotes: p.quotes.slice(), source: 'rule', item:p.item, offset:p.pos, group: p.group, web: p.web });
      });
    });
    return out;
  };

  BR.locateText = function(text,q,offset=0){
    const start=text.indexOf(q,offset);
    return start<0?null:{start,end:start+q.length};
  };
  BR.locate = function(cl,q,offset=0){
    const hit=BR.locateText(cl.text,q,offset);
    return hit && {start:cl.start+hit.start,end:cl.start+hit.end};
  };
})(typeof window !== 'undefined' ? window : globalThis);
