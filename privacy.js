/* Shared by browser and Worker. Masking is best effort. */
(function(root){
  const B=root.BR=root.BR||{};
  B.redactText=(input,terms='')=>{
    let s=String(input);
    s=s.replace(/\b(?:AIza[\w-]{20,}|sk-[\w-]{12,}|gh[pousr]_\w{15,}|github_pat_\w+|AKIA[0-9A-Z]{16}|eyJ[\w-]+\.[\w-]+\.[\w-]+)\b/g,'[KEY]')
     .replace(/(?<!\[)\b(?:client[_ -]?secret|refresh[_ -]?token|password|pwd|passcode|passwd|api[_ -]?key|access[_ -]?token|secret|token|authorization|bearer|otp)\b["']?\s*(?:is\s+|[:=]\s*)?(?:(?:basic|bearer)\s+)?(?:"[^"\n]*"|'[^'\n]*'|[^\s,;]+)/gi,'[SECRET]')
     .replace(/\b(?:aadhaar|aadhar|pan(?=\s*(?:is\b|[:=#-]|[\w-]*\d))|passport|(?:user|client|customer|account|order|employee)?[ _-]?id)\b\s*(?:is\s+|[:=#-]\s*)?[\w-]{3,}/gi,'[ID]')
     .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g,'[ID]')
     .replace(/\b(?:address|residence|shipping address|home address)\s*(?:is|[:=-])?\s*[^\n;]+/gi,'[ADDRESS]')
     .replace(/\b\d+[\w/-]*\s+(?:[\w.-]+\s+){1,5}(?:road|rd|street|st|lane|avenue|ave|nagar|colony|drive)\b[^\n;]*/gi,'[ADDRESS]')
     .replace(/\b(?:flat|apt|apartment|unit|plot|house|room)\s*(?:no\.?|#)?\s*[\d][\w/-]*\b[^\n;]*/gi,'[ADDRESS]')
     .replace(/https?:\/\/\S+|www\.\S+/gi,'[LINK]')
     .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,'[EMAIL]')
     .replace(/\+?\d[\d\s().-]{7,}\d/g,m=>m.replace(/\D/g,'').length>=10?'[PHONE]':m);
    for(const term of terms.split(/[,\n]/).map(x=>x.trim()).filter(Boolean).sort((a,b)=>b.length-a.length))
      s=s.replace(new RegExp(term.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&'),'gi'),'[PRIVATE]');
    return s;
  };
})(globalThis);
