/* Browser-only A4 typesetting. Lines outside WinAnsi use locally rendered glyphs. */
(function(B){
  'use strict';
  let loading;
  function loadLibrary(){
    if(globalThis.PDFLib)return Promise.resolve();
    if(!loading) loading=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='vendor/pdf-lib.min.js';
      script.onload=()=>globalThis.PDFLib?resolve():reject(Error('PDF library unavailable'));
      script.onerror=()=>reject(Error('Missing PDF library'));
      document.head.append(script);
    }).catch(error=>{loading=null;throw error;});
    return loading;
  }
  B.makePDF=async(v,tests,approved,version,meta={})=>{
    await loadLibrary();
    const {PDFDocument,StandardFonts,rgb}=globalThis.PDFLib;
    const doc=await PDFDocument.create(),date=new Date().toLocaleDateString('sv-SE');
    const projectTitle=(meta.projectTitle||'').trim()||(B.types[v.type]+' Project');
    const title='BriefReady / '+projectTitle;
    doc.setTitle(title);doc.setCreator('BriefReady 10');doc.setAuthor('BriefReady');
    const regular=await doc.embedFont(StandardFonts.Helvetica);
    const bold=await doc.embedFont(StandardFonts.HelveticaBold);
    const serif=await doc.embedFont(StandardFonts.TimesRomanItalic);
    const ink=rgb(.11,.095,.075),muted=rgb(.32,.31,.28),green=rgb(.07,.36,.25),rule=rgb(.82,.8,.75);
    const w=595.28,h=841.89,x=46,width=w-2*x;
    let page,y;
    const line=pos=>page.drawLine({start:{x,y:pos},end:{x:w-x,y:pos},thickness:.7,color:rule});
    const write=(s,px,py,font,size,color=ink)=>page.drawText(s,{x:px,y:py,font,size,color});
    function next(){
      page=doc.addPage([w,h]);y=h-90;
      write('BRIEFREADY',x,h-48,bold,12);
      write('PROJECT BRIEF   /   V'+version+'   /   '+date,w-248,h-48,regular,9,muted);
      line(h-61);line(48);
      write(approved?'Approved locally   /   Confirmed scope only (not legal signature)':'Draft   /   Pending local scope review',x,30,regular,9,muted);
    }
    const room=n=>{if(y-n<57)next();};
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    const fontName='Inter, "Nirmala UI", sans-serif';
    await document.fonts.ready;
    async function paragraph(value,indent=0,size=10.5,color=ink,font=regular){
      const span=width-indent,step=size*1.48;
      for(const raw of String(value).split(/\r?\n/)){
        const t=raw.replace(/[\u0000-\u001f\u007f]/g,' ');
        let image=false;
        try{font.encodeText(t);}catch{image=true;}
        ctx.font=size+'px '+fontName;
        const measure=s=>image?ctx.measureText(s).width:font.widthOfTextAtSize(s,size);
        const lines=[];let part='';
        for(const word of t.split(/(\s+)/)){
          if(measure(part+word)<=span){part+=word;continue;}
          if(part.trim())lines.push(part.trimEnd());
          part='';
          for(const ch of word.trimStart()){
            if(measure(part+ch)>span){lines.push(part);part='';}
            part+=ch;
          }
        }
        if(part)lines.push(part);
        for(const text of lines){
          room(step);
          if(!image)write(text,x+indent,y,font,size,color);
          else{
            canvas.width=Math.ceil((span+2)*3);canvas.height=Math.ceil(step*3);
            ctx.clearRect(0,0,canvas.width,canvas.height);
            ctx.scale(3,3);ctx.font=size+'px '+fontName;ctx.fillStyle='#201e19';ctx.textBaseline='alphabetic';
            ctx.fillText(text,1,size*1.08,span);
            const png=await doc.embedPng(canvas.toDataURL('image/png'));
            page.drawImage(png,{x:x+indent-1,y:y-size*.4,width:canvas.width/3,height:canvas.height/3});
          }
          y-=step;
        }
      }
      y-=4;
    }
    let index=0;
    async function section(name,items){
      room(70);y-=8;line(y+4);y-=17;
      write(String(++index).padStart(2,'0'),x,y,bold,9,green);
      write(name,x+27,y,bold,13);y-=21;
      if(!items.length)items=['None recorded'];
      for(const item of items)await paragraph(item,27);
    }
    next();
    await paragraph(projectTitle,0,24,ink,serif);
    write(B.types[v.type]+'   /   '+v.score.percent+'% ready   /   '+v.score.confirmed+' of '+v.score.total+' applicable decisions resolved',x,y,bold,11,green);y-=22;
    await paragraph(approved
      ?'Local approval recorded for confirmed scope, explicit exclusions and approved criteria. Open decisions stay outside approval; no remote client approval or legal signature is implied.'
      :'Working draft generated locally for review. Local scope approval is pending.');
    const points=v.points.filter(p=>p.status==='confirmed'&&p.category!=='other');
    const priTag=p=>p.priority&&p.priority!=='unassigned'?' ['+(B.PRIORITY_WORD[p.priority]||p.priority)+']':'';
    const list=(...cats)=>points.filter(p=>cats.includes(p.category)).map(p=>p.meaning+(['deliverable','feature','constraint','exclusion'].includes(p.category)?priTag(p):''));
    const missingItems=v.checklist.filter(r=>r.status==='missing').map(r=>r.label+' — Not mentioned in request (missing information, not excluded)');
    const unclearItems=v.checklist.filter(r=>r.status==='unclear').map(r=>r.label+' — Needs clarification: '+r.why);
    await section('Project overview',list('deliverable').length?list('deliverable'):[B.types[v.type]]);
    await section('Confirmed scope and constraints',list('feature','constraint','done'));
    await section('Explicit exclusions (ruled out by client)',list('exclusion').length?list('exclusion'):['No explicit exclusions confirmed']);
    const pending=key=>v.checklist.some(r=>r.key===key&&r.status==='unclear')?'Unresolved — clarification required':'Missing — not specified yet';
    const deadlines=points.filter(p=>p.item==='deadline'&&p.category==='date').map(p=>p.meaning);
    await section('Budget',list('budget').length?list('budget'):[pending('budget')]);
    await section('Timeline',deadlines.length?deadlines:[pending('deadline')]);
    await section('Responsibilities',list('responsibility'));
    await section('Approved acceptance criteria',tests.map(c=>c.text));
    await section('Open and missing decisions (distinct from exclusions)',[...unclearItems,...missingItems].length?[...unclearItems,...missingItems]:['No open or missing decisions remaining']);
    await section('Confirmed requirements and supporting evidence',points.map(p=>p.meaning+'  /  '+B.sources[p.source]+'\n'+
      (p.evidence?.map(e=>e.message+' · clause '+e.clause+'   “'+e.quote+'”'+(e.question? '   '+e.question:'')).join('\n')||'Manually approved local decision without client quote.')));
    await section('Questions for the client',v.questions.length?v.questions.map((q,i)=>(i+1)+'. '+q.ask):['No open questions recorded.']);
    const prot=meta.protection;
    if(prot&&prot.enabled&&Array.isArray(prot.clauses)){
      const sel=prot.clauses.filter(c=>c.selected&&c.text&&c.text.trim());
      if(sel.length){
        await section('Suggested commercial terms (subject to agreement)',[
          'Optional commercial suggestions only — not client-confirmed requirements or legal advice.',
          ...sel.map(c=>'- '+c.text.trim())
        ]);
      }
    }
    doc.getPages().forEach((p,i)=>p.drawText('Page '+(i+1)+' / '+doc.getPageCount(),{x:w-106,y:30,font:regular,size:9,color:muted}));
    return doc.save();
  };
})(globalThis.BR);
