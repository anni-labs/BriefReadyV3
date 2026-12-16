/* Standalone client questionnaire. Only display text and a round identifier
   leave the workspace. Replies are drafts until the owner approves them. */
(function(B){
  'use strict';
  const escape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const roundKey=round=>B.key(round.time+'\n'+round.text);
  function questionnaire(){
    const $=id=>document.getElementById(id), fields=[...document.querySelectorAll('fieldset')];
    function update(){
      const lines=[];
      for(const f of fields){
        const v=f.querySelector('input[type=text]').value.trim()||f.querySelector(':checked')?.value;
        if(v) lines.push(f.dataset.number+': '+v);
      }
      $('count').textContent=lines.length+' of '+fields.length+' answered';
      $('progress').value=lines.length;
      $('output').value=lines.join('\n');
      $('status').textContent='';
      const oversize=$('output').value.length>6000;
      if(oversize)$('status').textContent='Please shorten your answers to 6,000 characters in total.';
      $('download').disabled=$('copy').disabled=oversize||!lines.length;
    }
    document.addEventListener('input',e=>{
      const group=e.target.closest('fieldset');
      if(!group)return;
      if(e.target.type==='radio')group.querySelector('input[type=text]').value='';
      else group.querySelectorAll('input[type=radio]').forEach(n=>n.checked=false);
      update();
    });
    $('download').onclick=()=>{
      const data='BriefReady round '+document.body.dataset.round+'\n'+$('output').value;
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));
      a.download='BriefReady-reply.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
      $('status').textContent='Send the downloaded text file back to the person who shared this form.';
    };
    $('copy').onclick=async()=>{
      try{await navigator.clipboard.writeText($('output').value);$('status').textContent='Copied. Paste the answers into your reply.';}
      catch{$('output').select();$('status').textContent='Copy the selected text and paste it into your reply.'}
    };
    update();
  }
  B.clientForm=round=>{
    const fields=round.items.map(q=>{
      const num=escape(q.num);
      const options=Object.entries(q.options).map(([key,value])=>
        '<label class="choice"><input type="radio" name="q'+num+'" value="'+escape(key)+'">'+escape(value)+'</label>').join('');
      return '<fieldset data-number="'+num+'"><legend><span>'+num+'</span>'+escape(q.ask)+'</legend>'+options+
        '<label class="write">'+(options?'Or write your own answer':'Your answer')+'<input type="text" maxlength="1000" autocomplete="off"></label></fieldset>';
    }).join('');
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<title>BriefReady · Project questions</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f6f2e9;color:#201b13;font:16px/1.55 system-ui,sans-serif}
main{max-width:750px;margin:auto;padding:24px 18px 60px}header{display:flex;align-items:center;justify-content:space-between;gap:12px;font-weight:730}
header b:before{content:'✓';background:#ffbd28;border-radius:100%;padding:4px 8px;margin-right:8px}
h1{font-size:clamp(32px,6vw,53px);letter-spacing:-.05em;line-height:1.08;margin-bottom:10px}
progress{accent-color:#227048;width:100%;height:9px}fieldset,section{border:1px solid #d5cebf;border-radius:15px;margin:28px 0;padding:20px;background:#fffdf7;min-width:0}
legend{font-weight:720;background:#fffdf7;border:1px solid #d5cebf;border-radius:10px;padding:9px 12px;max-width:100%;overflow-wrap:anywhere}
legend span{color:#775000;margin-right:12px;font-variant-numeric:tabular-nums}
label{display:block}label.choice{padding:10px;background:#f6f2e9;border-radius:6px;margin-bottom:6px;cursor:pointer;overflow-wrap:anywhere}
input[type=radio]{margin-right:12px;accent-color:#21754b}.write{font-size:14px;font-weight:600;margin-top:10px}
input[type=text],textarea{font:16px/1.5 system-ui;display:block;color:#201b13;width:100%;padding:11px;border:1px solid #988f7d;border-radius:7px;margin-top:6px;background:white}
button{font:inherit;font-weight:650;background:#ffbd28;border:1px solid #c79000;padding:10px 14px;border-radius:8px;margin:12px 6px 0 0;cursor:pointer}
button+button{background:transparent;border-color:#988f7d}button:disabled{opacity:.6;cursor:default}h2{margin-top:0}#status{color:#195738}
</style></head><body data-round="${roundKey(round)}"><main>
<header><b>BriefReady</b><span id="count"></span></header><progress id="progress" aria-label="Questions answered" max="${round.items.length}"></progress>
<h1>Let’s clarify your project.</h1>
<p>Answer what you know and skip anything you’re unsure about. Nothing is sent automatically. Download your answers or copy them before closing this page.</p>
${fields}
<section><h2>Your reply</h2><label>Check the answers below, then return them to your project contact.<textarea readonly rows="5" id="output"></textarea></label>
<button id="download" type="button">Download reply</button><button id="copy" type="button">Copy answers</button>
<p id="status" role="status"></p></section></main><script>(${questionnaire.toString()})();</scr`+'ipt></body></html>';
  };
  B.attachClientForm=({$,get,saveRound,propose,showRounds,save,invalidate})=>{
    const note=$('form-note');
    $('make-form').onclick=()=>{
      const x=get().extra;
      try{
        const doc=B.snapshot($('questions').value,get().view?.questions||[]);
        if(!doc.items.length || doc.items.length>30 || doc.text.length>6000 || doc.items.some(q=>!q.ask||!/^[1-9]\d{0,2}$/.test(q.num)))throw Error('Use 1–30 questions numbered 1–999. Keep the round under 6,000 characters.');
        if(x.rounds[x.round]?.text!==doc.text && !saveRound())throw Error('Save the question round first.');
        const html=B.clientForm(x.rounds[x.round]);
        const a=document.createElement('a');
        a.download='BriefReady-questions-'+(x.round+1)+'.html';
        a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),15000);
        note.textContent='Round '+(x.round+1)+' saved. Open the downloaded form to check the questions before sharing. Keep this project to match the reply.';
      }catch(e){note.textContent=e.message;}
    };
    $('reply-file').onchange=async event=>{
      const file=event.target.files[0];event.target.value='';
      if(!file)return;
      const s=get(),x=s.extra,before=$('reply').value;
      try{
        if(file.size>26000)throw Error('Choose a downloaded BriefReady reply under 26 KB.');
        const raw=(await file.text()).replace(/\r\n?/g,'\n');
        if(s!==get() || before!==$('reply').value)return;
        const [header,...lines]=raw.split('\n'),text=lines.join('\n').trim();
        const index=x.rounds.findIndex(round=>header==='BriefReady round '+roundKey(round));
        if(index<0||!text||text.length>6000)throw Error('No matching saved round or the reply is invalid. Open the original project and try again.');
        const preview=()=>{
          if(s!==get())return;
          x.round=index;showRounds();invalidate();$('reply').value=text;save();propose();
        };
        if(before.trim())B.ui.confirm('Replace draft reply?','Preview the returned answers in place of your current reply text.','Preview file',preview);
        else preview();
      }catch(e){if(s===get())$('answer-note').textContent=e.message;}
    };
  };
})(globalThis.BR);
