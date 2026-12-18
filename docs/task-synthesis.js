function filmTime(seconds) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

// Both clicks and drags seek by time. Chapter jumps belong to the buttons above the track.
function bindTimeline(slider, seek) {
  const thumbRadius = 6; // The timeline thumb is 12 CSS pixels wide.
  const max = Number(slider.max);
  let gesture;
  function scrub(x, resume) {
    const {left, width, offset} = gesture;
    const fraction = Math.max(0, Math.min(1, (x - left - offset) / width));
    slider.valueAsNumber = fraction * max;
    gesture.value = slider.valueAsNumber;
    seek(gesture.value, resume && gesture.value < max);
  }
  slider.addEventListener('input', () => {
    // Touch browsers can also emit a native range update after pointermove.
    // Keep the preview and release on the same frame.
    if (gesture) slider.valueAsNumber = gesture.value;
    else seek(slider.valueAsNumber, false);
  });
  slider.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || gesture) return;
    // Own the drag so the browser cannot also seek on release.
    event.preventDefault();
    slider.setPointerCapture(event.pointerId);
    slider.focus({preventScroll:true});
    const box = slider.getBoundingClientRect();
    const left = box.left + thumbRadius, width = box.width - 2 * thumbRadius;
    const offset = event.clientX - (left + width * slider.valueAsNumber / max);
    const onThumb = Math.abs(offset) <= thumbRadius + 1;
    gesture = {id:event.pointerId, left, width, offset:onThumb ? offset : 0};
    scrub(event.clientX, false);
  });
  function move(event) {
    if (gesture?.id !== event.pointerId) return;
    const released = event.type === 'pointerup';
    scrub(event.clientX, released);
    if (released) gesture = null;
  }
  slider.addEventListener('pointermove', move);
  slider.addEventListener('pointerup', move);
  function cancel(event) {
    if (gesture?.id === event.pointerId) gesture = null;
  }
  slider.addEventListener('pointercancel', cancel);
  slider.addEventListener('lostpointercapture', cancel);
}

// Each clock advances only while its figure is on screen.
function playFigure(figure, duration, draw, {repeat = true, still = 0, watch = figure, minVisible = 0} = {}) {
  const controls = figure.querySelector('.figure-controls');
  const button = controls.querySelector('[data-play]');
  const figureName = figure.getAttribute('aria-label') || figure.querySelector('h3').textContent.trim();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const slider = figure.querySelector('input[type="range"]');
  const time = figure.querySelector('[data-time]');
  let elapsed = reduced.matches ? still * duration : 0;
  let playing = !reduced.matches;
  let visible = false;
  let previous = null;
  let frame;
  function paint() {
    const progress = elapsed / duration;
    draw(progress);
    if (slider) {
      slider.value = Math.round(progress * 1000);
      const seconds = Math.floor(elapsed / 1000);
      const clock = filmTime(seconds);
      if (time.textContent !== clock) time.textContent = clock;
      const valueText = seconds + ' seconds of ' + Math.round(duration / 1000);
      if (slider.getAttribute('aria-valuetext') !== valueText) slider.setAttribute('aria-valuetext', valueText);
    }
  }
  function tick(now) {
    if (previous !== null) elapsed += Math.min(100, now - previous);
    previous = now;
    if (elapsed >= duration) {
      if (!repeat) {
        elapsed = duration;
        playing = false;
        refresh();
        return;
      }
      elapsed %= duration;
    }
    paint();
    frame = requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    previous = null;
    button.textContent = playing ? 'Pause' : 'Play';
    button.setAttribute('aria-label', button.textContent + ' ' + figureName);
    const running = playing && visible && !figure.inert && !document.hidden;
    figure.classList.toggle('is-playing', running);
    paint();
    if (running) frame = requestAnimationFrame(tick);
  }
  button.addEventListener('click', () => {
    if (elapsed >= duration) elapsed = 0;
    playing = !playing;
    refresh();
  });
  controls.querySelector('[data-replay]')?.addEventListener('click', () => { elapsed = 0; playing = true; refresh(); });
  if (slider) bindTimeline(slider, (value, resume) => {
    elapsed = value / Number(slider.max) * duration;
    playing = resume && !reduced.matches;
    refresh();
  });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= minVisible;
    refresh();
  }, {threshold: minVisible || .08});
  observer.observe(watch);
  reduced.addEventListener('change', () => {
    playing = !reduced.matches;
    if (reduced.matches) elapsed = still * duration;
    refresh();
  });
  document.addEventListener('visibilitychange', refresh);
  controls.hidden = false;
  figure.classList.add('is-enhanced');
  refresh();
  return {
    refresh,
    jumpTo(seconds) {
      elapsed = seconds * 1000;
      if (!reduced.matches) playing = true;
      refresh();
    }
  };
}

// Named chapters share the same timeline in the graph and scheduler animations.
function bindFilmChapters(figure,filmSeconds,jumpTo) {
  const slider=figure.querySelector('.film-timeline input');
  const strip=figure.querySelector('.film-chapters');
  const chapters=[...strip.querySelectorAll('button')];
  const starts=chapters.map(button=>Number(button.dataset.start));
  const hint=document.createElement('span');
  hint.className='module-hint';
  hint.hidden=true;
  strip.append(hint);
  let activeChapter;
  const endOf=i=>starts[i+1]??filmSeconds;
  const timestamp=s=>filmTime(s)+(Number.isInteger(s)?'':s.toFixed(1).slice(-2));
  function jump(i) {
    hint.hidden=true;
    jumpTo(starts[i]);
  }
  function preview(i) {
    const range=timestamp(starts[i])+'–'+timestamp(endOf(i));
    hint.textContent=chapters[i].textContent+'  ·  '+range;
    hint.hidden=false;
    const half=hint.offsetWidth/2;
    const middle=strip.clientWidth*(starts[i]+endOf(i))/(2*filmSeconds);
    hint.style.left=Math.max(half,Math.min(strip.clientWidth-half,middle))+'px';
  }
  chapters.forEach((button,i)=>{
    button.style.flexGrow=endOf(i)-starts[i];
    button.setAttribute('aria-label',chapters[i].textContent+', '+timestamp(starts[i])+'–'+timestamp(endOf(i)));
    button.addEventListener('click',()=>jump(i));
    button.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')preview(i);});
    button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))preview(i);});
    button.addEventListener('blur',()=>{hint.hidden=true;});
  });
  strip.addEventListener('pointerleave',()=>{hint.hidden=true;});
  const indexAt=x=>{
    const bounds=strip.getBoundingClientRect();
    const time=Math.max(0,(x-bounds.left)/bounds.width)*filmSeconds;
    return starts.findLastIndex(start=>time>=start);
  };
  slider.addEventListener('pointerdown',()=>{hint.hidden=true;});
  slider.addEventListener('pointermove',e=>{
    if(e.pointerType!=='touch'&&!e.buttons)preview(indexAt(e.clientX));
  });
  slider.addEventListener('pointerleave',()=>{hint.hidden=true;});
  function showChapter(elapsed) {
    const i=starts.findLastIndex(start=>elapsed>=start);
    const chapter=chapters[i];
    if(chapter!==activeChapter){
      activeChapter?.removeAttribute('aria-current');
      chapter.setAttribute('aria-current','step');
      chapters.forEach((button,j)=>button.classList.toggle('passed',j<i));
      activeChapter=chapter;
    }
    chapter.style.setProperty('--played',100*(elapsed-starts[i])/(endOf(i)-starts[i])+'%');
    return i;
  }
  return showChapter;
}

// The two films share playback controls. Their drawings are independent and scrub
// deterministically: the same timestamp always reconstructs the same draft.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const blue = '#3471a4', green = '#227460', amber = '#99571f';
  function add(parent, tag, attrs = {}) {
    const el = document.createElementNS(NS, tag);
    for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
    parent.append(el);
    return el;
  }
  const group = (parent,cls) => add(parent,'g',cls ? {class:cls} : {});
  const rect = (parent,x,y,width,height,rx,attrs={}) => add(parent,'rect',{x,y,width,height,rx,...attrs});
  const path = (parent,d,attrs={}) => add(parent,'path',{d,fill:'none',...attrs});
  function label(parent,x,y,value,cls,align='start') {
    const el=add(parent,'text',{x,y,class:cls,'text-anchor':align});
    el.textContent=value;
    return el;
  }
  const clamp = n => Math.min(1, Math.max(0,n));
  const ramp = (t,a,b) => clamp((t-a)/(b-a));
  function ease(t,a,b) { const v=ramp(t,a,b); return v*v*(3-2*v); }
  const mix = (a,b,v) => a+(b-a)*v;
  function opacity(el,v) { el.setAttribute('opacity',v); }
  function place(el,x,y,rotation=0) { el.setAttribute('transform','translate('+x+' '+y+') rotate('+rotation+')'); }
  function content(el,value) { if(el.textContent!==value)el.textContent=value; }
  function inkLine(el,p) {
    el.setAttribute('stroke-dashoffset',1-p);
    opacity(el,p>0?1:0);
  }
  function trace(parent,d,color,width=2) {
    return path(parent,d,{stroke:color,'stroke-width':width,'stroke-linecap':'round',pathLength:1,'stroke-dasharray':1});
  }
  function check(parent,x,y,color) {
    return trace(parent,'M'+x+' '+y+' l3 3 6 -7',color,2);
  }
  // Icons use the same round strokes as the role symbols in the loop.
  const sceneSymbols={
    stack:'M-7 -3 L0 -7 7 -3 0 1 Z M-7 1 L0 5 7 1 M-7 5 L0 9 7 5',
    search:'M3.2 3.2 l4.5 4.5 M4.6 -.8 a5.4 5.4 0 1 1 -10.8 0 a5.4 5.4 0 1 1 10.8 0',
    source:'M-5.5 -7 H2 L6 -3 V7 H-5.5 Z M2 -7 V-3 H6 M-2 0 H3 M-2 3 H2',
    compare:'M-7 -3 H6 M2 -7 l4 4 -4 4 M7 4 H-6 M-2 0 l-4 4 4 4',
    revise:'M-6 2 H2 A5 5 0 0 0 2 -8 M-6 2 l4 -4 M-6 2 l4 4',
    check:'M-6 .5 l4 4.2 8 -8.5'
  };
  function sceneIcon(parent,name,x,y) {
    const icon=group(parent,'scene-icon');
    place(icon,x,y);
    path(icon,sceneSymbols[name],{stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round'});
    return icon;
  }
  function sceneHeader(parent,name,title,rightNote,x,right) {
    const header=group(parent);
    sceneIcon(header,name,x+9,28);
    label(header,x+28,34,title,'desk-label');
    if(rightNote)label(header,right,33,rightNote,'desk-meta','end');
    return header;
  }
  // A highlight is anchored to its phrase, including after a responsive redraw.
  function phraseBand(parent,text,phrase,color) {
    const start=text.textContent.indexOf(phrase);
    const x=text.getStartPositionOfChar(start).x-2;
    const width=text.getSubStringLength(start,phrase.length)+4;
    const band=rect(parent,x,Number(text.getAttribute('y'))-13,0,17,3,{fill:color});
    parent.insertBefore(band,text);
    return amount=>band.setAttribute('width',width*amount);
  }
  function evidenceLink(parent,d,color) {
    const wire=trace(parent,d,color,1.7);
    const length=wire.getTotalLength();
    const tip=add(parent,'circle',{r:2.6,fill:color});
    return (progress,visibility,reverse=false)=>{
      inkLine(wire,progress);
      if(reverse)wire.setAttribute('stroke-dashoffset',progress-1);
      opacity(wire,progress>0?visibility:0);
      if(!visibility||progress<=0||progress>=1) {
        opacity(tip,0);
        return;
      }
      const pt=wire.getPointAtLength(length*(reverse?1-progress:progress));
      tip.setAttribute('cx',pt.x);tip.setAttribute('cy',pt.y);
      opacity(tip,visibility*Math.sin(Math.PI*progress));
    };
  }

  const referenceLabel='Reference answer: Harbor Hall';
  function makeBatch(scene,compact) {
    const width=compact?360:500, pad=compact?15:24, inner=width-2*pad;
    const firstY=53, gap=50, rowHeight=43;
    const batchHeader=sceneHeader(scene,'stack','Draft batch',referenceLabel,pad,width-pad);
    const revisedHeader=sceneHeader(scene,'revise',compact?'New batch':'Revised batch',referenceLabel,pad,width-pad);
    const searchHeader=sceneHeader(scene,'search','Blind search','',pad,width-pad);
    const search=group(scene,'search-session');
    const searchPanel=rect(search,pad,firstY,inner,221,11,{class:'scene-panel'});
    const sessionRule=trace(search,'M'+(pad+24)+' 135 v96',blue,1.6);
    const blueWash='#d9e9fa',greenWash='#d6eee6';
    const actions=['Clock orientation','Clock catalogue · east face','Halls on the river','Municipal archive · riverbank'];
    const logs=actions.map((action,i)=>{
      const row=group(search,'search-entry');
      const y=124+i*32;
      add(row,'circle',{cx:pad+24,cy:y-1,r:8.5,class:'tool-disc'});
      const icon=sceneIcon(row,i%2?'source':'search',pad+24,y-1);
      icon.setAttribute('transform','translate('+(pad+24)+' '+(y-1)+') scale(.6)');
      label(row,pad+43,y+4,i%2?'Visit':'Search','tool-word');
      const value=label(row,pad+108,y+4,action,'entry-word');
      const highlight=i===1?phraseBand(row,value,'east face',blueWash):
                      i===3?phraseBand(row,value,'riverbank',greenWash):null;
      return {row,value,highlight};
    });
    const query='“moon wheel” clock hall';
    content(logs[0].value,query);
    const queryMatch=phraseBand(logs[0].row,logs[0].value,'moon wheel',blueWash);
    const queryX=pad+108+logs[0].value.getSubStringLength(0,6);
    const rows=[
      ['“Harbor Hall” and its clock','“Harbor Hall” on the quay','“Harbor Hall” by the river'],
      ['Which hall borders a river?','Which hall borders the quay?','Which hall faces the river?'],
      ['Which hall has an old clock?','Which hall has a “moon wheel”?'],
      ['Which hall faces a bridge?','Which hall has a carved crest?','Which hall has a bronze bell?']
    ];
    const screeningReasons=['Reveals the answer',null,null,'No supporting source'];
    const criticReasons=[null,'Many halls border rivers','Old clocks are common',null];
    const tickets=rows.map((versions,i)=>{
      const sheet=group(scene,'draft-ticket');
      const face=rect(sheet,0,0,inner,rowHeight,8,{class:'draft-face'});
      const id=group(sheet,'draft-id');
      rect(id,10,10,25,23,5,{class:'draft-counter'});
      label(id,22.5,26,String(i+1).padStart(2,'0'),'draft-number','middle');
      const line=group(sheet);
      const title=label(line,45,27,versions[0],'draft-line');
      const mark=group(sheet);
      const badge=add(mark,'circle',{cx:inner-18,cy:21,r:9});
      const symbol=label(mark,inner-18,25,'','ticket-symbol','middle');
      const reason=label(mark,compact?45:inner-34,compact?36:26,
                         screeningReasons[i]||criticReasons[i],'draft-reason',compact?'start':'end');
      reason.setAttribute('fill',amber);
      reason.setAttribute('font-size',compact?14:15);
      reason.setAttribute('font-weight',700);
      const lengths=versions.map(text=>{
        content(title,text);
        return Math.min(inner-86,title.getComputedTextLength());
      });
      content(title,versions[0]);
      const strike=trace(line,'M44 21 h'+lengths[0],amber,1.5);
      const rank=group(sheet,'draft-rank');
      rect(rank,inner-42,10,34,23,6,{fill:i===2?'#dcebf9':'#edf2f6'});
      const order=label(rank,inner-25,26,i===2?'1st':'2nd','draft-number','middle');
      order.setAttribute('font-weight','700');
      return {sheet,face,id,line,title,mark,badge,symbol,reason,strike,lengths,rank};
    });
    const chosen=tickets[2];
    scene.append(chosen.sheet);
    const lens=sceneIcon(chosen.sheet,'search',22,21);
    const alternateBands=rows[1].map((text,i)=>{
      content(tickets[1].title,text);
      return phraseBand(tickets[1].line,tickets[1].title,i===1?'quay':'river',i?'#e9eff4':'#f7dfc8');
    });
    const vague=phraseBand(chosen.line,chosen.title,'old clock','#f7dfc8');
    content(chosen.title,rows[2][1]);
    const giveaway=phraseBand(chosen.line,chosen.title,'moon wheel',blueWash);
    const clueIndex=rows[2][1].indexOf('moon wheel');
    const clueStart=chosen.title.getStartPositionOfChar(clueIndex).x;
    const clueWidth=chosen.title.getSubStringLength(clueIndex,'moon wheel'.length);
    const clueX=pad+clueStart+clueWidth/2;
    const queryLink=evidenceLink(search,'M'+clueX+' 98 C'+clueX+' 109 '+queryX+' 99 '+queryX+' 111',blue);
    const feedbackLine=trace(chosen.sheet,'M'+clueStart+' 21 h'+clueWidth,amber,1.7);
    const revised=group(chosen.sheet,'revised-question');
    const location=label(revised,45,24,'Which riverside hall has','draft-line');
    const clock=label(revised,45,46,'an east-facing clock?','draft-line');
    const locationBand=phraseBand(revised,location,'riverside',greenWash);
    const clockBand=phraseBand(revised,clock,'east-facing',blueWash);
    const result=group(scene,'solver-verdict');
    const resultBand=rect(result,pad,246,inner,32,7,{});
    const outcome=label(result,pad+34,268,'','desk-verdict');
    const returned=sceneIcon(result,'revise',pad+16,262), accepted=sceneIcon(result,'check',pad+16,262);

    return t=>{
      // The two revised batches use the same sequence: screen, rank, then
      // lift the winner. Restore 03 to its row before revealing the next batch.
      const batch=t<11.27?0:t<22.35?1:2, finalPass=batch===2;
      const review=finalPass?t-11.35:t;
      const rankIn=ease(review,15.2,15.7);
      const rankOut=ease(review,16.65,17.15);
      const lift=ease(t,17.05,18.18)-ease(t,21.78,22.74)+ease(t,28.4,29.45);
      const isolate=ease(t,16.48,17.1)-ease(t,22.76,23.44)+ease(t,27.83,28.45);
      const rewrite=ease(t,10.85,11.27)*(1-ease(t,11.27,11.77));
      const firstSearch=ease(t,18.18,19.18)*(1-ease(t,21.18,21.78));
      const finalSearch=ease(t,29.45,30.5);
      const searching=firstSearch+finalSearch;
      opacity(batchHeader,1-ease(t,10.85,11.27));
      opacity(revisedHeader,ease(t,11.27,11.77)*(1-ease(t,18.18,18.68))+
                            ease(t,21.72,22.35)*(1-ease(t,29.45,29.98)));
      opacity(searchHeader,ease(t,18.68,19.18)*(1-ease(t,21.25,21.72))+ease(t,29.98,30.5));
      opacity(search,searching);
      const expand=ease(t,22.66,23.25);
      const height=rowHeight+16*expand;
      chosen.face.setAttribute('height',height);
      searchPanel.setAttribute('height',mix(height,finalPass?231:145,searching));
      place(chosen.id,0,8*expand);
      place(chosen.mark,0,8*expand);
      place(chosen.rank,0,8*expand);
      place(lens,22,21+8*expand);
      opacity(lens,searching);

      const riverCheck=ease(t,6.65,7.15)*(1-ease(t,9.95,10.85));
      const clockCheck=ease(t,7.05,7.65)*(1-ease(t,9.95,10.85));
      tickets.forEach(({sheet,face,id,line,title,mark,badge,symbol,reason,strike,lengths,rank},i)=>{
        const selected=i===2, eligible=!screeningReasons[i];
        const born=i===0?1:ease(t,i*.72,i*.72+.82);
        const screened=batch?ease(review,13.1+i*.2,13.62+i*.2):
                             ease(t,4.45+i*.18,5.11+i*.18)*(1-ease(t,9.95,10.85));
        const critique=selected?clockCheck:riverCheck;
        const rejected=eligible&&critique>0;
        const pass=eligible&&!rejected;
        opacity(sheet,selected?born:born*(1-isolate));
        place(sheet,pad,firstY+gap*i*(selected?1-lift:1)+(i===3?16*expand:0)+10*(1-born));
        face.setAttribute('class','draft-face'+(rejected?' returned':selected&&review>=16.4?' picked':''));
        opacity(id,selected?1-searching:1);
        content(title,rows[i][selected&&finalPass?1:batch]);
        opacity(title,(1-rewrite)*(selected?1-ease(t,22.66,22.94):1)*(eligible?1:1-.36*screened));
        content(symbol,pass?'✓':'×');
        badge.setAttribute('fill',pass?'#e3f1ed':'#f5e9de');
        symbol.setAttribute('fill',pass?green:amber);
        opacity(mark,eligible?screened*(1-ease(review,14.95,15.2)):screened);
        opacity(rank,eligible?rankIn*(1-rankOut):0);
        opacity(reason,eligible?critique:1);
        // Move the words and their highlight together to make room on mobile.
        if(compact)place(line,0,-9*(eligible?critique:screened));
        if(!eligible)strike.setAttribute('d','M44 21 h'+lengths[batch]);
        inkLine(strike,eligible?0:screened);
      });
      const compare=batch?ease(review,14.7,15.1):riverCheck;
      alternateBands.forEach((band,i)=>band(i===batch?compare:0));
      vague(clockCheck);
      giveaway(ease(t,14.95,15.35)*(1-ease(t,22.66,22.94)));
      inkLine(feedbackLine,ease(t,20.75,21.55)*(1-ease(t,22.66,22.94)));
      opacity(revised,ease(t,22.94,23.28));
      locationBand(ease(t,26.15,26.55));
      clockBand(ease(t,26.45,26.85));

      // One query exposes the shortcut. On the second pass, reveal a search
      // and its supporting page for each clue, in matching colors.
      const firstLog=ease(t,19.18,19.67)*(1-ease(t,21.18,21.78));
      queryMatch(firstLog);
      queryLink(ease(t,19.18,19.67),firstLog);
      content(logs[0].value,finalPass?actions[0]:query);
      logs.forEach(({row,highlight},i)=>{
        const start=30.5+i*.51;
        const visible=finalPass?ease(t,start,start+.29):i===0?firstLog:0;
        highlight?.(ease(t,start+.23,start+.5));
        place(row,8*(1-visible),finalPass?12:0);opacity(row,visible);
      });
      inkLine(sessionRule,ease(t,30.6,32.15));
      const done=finalPass?ease(t,32.6,33.7):ease(t,19.85,20.25)*(1-ease(t,21.18,21.78));
      opacity(result,done);place(result,0,(finalPass?6:-80)+4*(1-done));
      resultBand.setAttribute('fill',finalPass?'#dfefe8':'#f7e8da');
      opacity(returned,finalPass?0:1);opacity(accepted,finalPass?1:0);
      content(outcome,finalPass?'Harbor Hall · accepted':'Harbor Hall · shortcut');
    };
  }

  function makeVerification(scene,compact) {
    const width=compact?360:500, pad=compact?15:24,inner=width-2*pad;
    const wires=group(scene);
    const compareHeader=sceneHeader(scene,'compare','Candidate answers','',pad,width-pad);
    const sourceHeader=sceneHeader(scene,'source','Source passages','',pad,width-pad);
    place(compareHeader,0,130);place(sourceHeader,0,130);

    const sheet=group(scene,'proof-sheet');
    const questionHeader=sceneHeader(sheet,'source','Draft question','',pad,width-pad);
    const questionTitle=questionHeader.querySelector('.desk-label');
    const reference=label(questionHeader,width-pad,33,referenceLabel,'desk-meta','end');
    if(compact)questionTitle.style.fontSize='18px';
    rect(sheet,pad,48,inner,78,10,{class:'scene-panel'});
    const questionX=pad+15;
    const first=label(sheet,questionX,78,'Which riverside hall','question-type');
    const old=label(sheet,questionX,105,'has a public clock?','question-type');
    const opening=label(sheet,questionX,78,'Which hall …','question-type');
    const rewritten=label(sheet,questionX,105,'has an east-facing clock?','question-type');
    const firstBand=phraseBand(sheet,first,'riverside','#dcebf8');
    const oldBand=phraseBand(sheet,old,'public clock','#dcebf8');
    const newBand=phraseBand(sheet,rewritten,'east-facing','#d6eee6');
    const fullText=rewritten.textContent;
    const start=old.getStartPositionOfChar(old.textContent.indexOf('public')).x;
    const oldWidth=old.getSubStringLength(old.textContent.indexOf('public'),'public clock'.length);
    const strike=trace(sheet,'M'+start+' 98 h'+oldWidth,amber,2);
    const sourceTop=177,cardGap=11,half=(inner-cardGap)/2;
    const records=[
      ['Site description','“The hall stands on the riverbank.”','Harbor Hall','Reference answer'],
      ['Clock catalogue','“A public clock on its east face.”','Market Hall','Alternative answer']
    ].map(([source,quote,name,kind],i)=>{
      const y=sourceTop+59*i;
      const card=group(scene,'evidence-record');
      rect(card,0,0,inner,53,8,{class:'scene-panel'});
      label(card,14,19,source,'record-source');
      const excerpt=label(card,14,40,quote,'source-quote');
      const original=phraseBand(card,excerpt,i?'public clock':'riverbank','#dcebf8');
      const revised=i?phraseBand(card,excerpt,'east face','#d6eee6'):null;
      const sourceCheck=check(card,inner-26,18,green);
      const edge=width-pad, lane=edge+8, from=75+i*27, to=y+27;
      const passageLink=evidenceLink(wires,'M'+(edge-1)+' '+from+' Q'+lane+' '+from+' '+lane+' '+(from+9)+' V'+(to-9)+' Q'+lane+' '+to+' '+(edge-1)+' '+to, i?green:blue);

      const candidate=group(scene,'candidate-record');
      const face=rect(candidate,0,0,half,112,9,{class:'scene-panel'});
      label(candidate,12,20,kind,'record-source');
      label(candidate,12,43,name,'candidate-name');
      path(candidate,'M12 52 h'+(half-24),{stroke:'#d8e3ed'});
      const fields=['Riverside','Public clock'].map((word,j)=>{
        const line=group(candidate), y=69+24*j;
        const wash=rect(line,7,y-10,half-14,22,4,{fill:'transparent'});
        const glyph=label(line,19,y+5,'✓','ticket-symbol','middle');
        const needle=j===1?path(line,'M-6 0 H6 M2 -4 L6 0 2 4',{stroke:green,'stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round'}):null;
        const text=label(line,33,y+5,word,'match-word');
        return {line,wash,glyph,needle,y,text};
      });
      return {y,card,original,revised,sourceCheck,passageLink,candidate,face,fields};
    });
    // Keep the feedback beside the draft. The sources slide down just far
    // enough to make room for the two reviews, then return for verification.
    const checks=group(scene,'draft-checks');
    rect(checks,pad,133,inner,32,7,{fill:'#edf6f3'});
    const reviews=['No answer revealed','Clear wording'].map((text,i)=>{
      const x=pad+14+i*inner*.54;
      const mark=check(checks,x,149,green);
      const note=label(checks,x+18,154,text,'proof-verdict');
      note.setAttribute('fill',green);
      return {mark,note};
    });

    // A verifier starts with the answer. A blind solver starts with only the
    // question. Use the same visual vocabulary for their search and visit calls.
    function searchLog(title,entries) {
      const log=group(scene,'search-session');
      const heading=sceneHeader(log,'search',title,'',pad,width-pad);
      place(heading,0,130);
      rect(log,pad,sourceTop,inner,112,9,{class:'scene-panel'});
      const count=entries.length, firstY=sourceTop+(count===2?23:17);
      const gap=count===2?32:26;
      const rule=trace(log,'M'+(pad+23)+' '+firstY+' v'+gap*(count-1),'#96b7d4',1.5);
      const rows=entries.map(([action,match,color],i)=>{
        const row=group(log,'search-entry'), y=firstY+i*gap;
        add(row,'circle',{cx:pad+23,cy:y,r:8.5,class:'tool-disc'});
        const icon=sceneIcon(row,i%2?'source':'search',0,0);
        icon.setAttribute('transform','translate('+(pad+23)+' '+y+') scale(.6)');
        label(row,pad+41,y+5,i%2?'Visit':'Search','tool-word');
        const text=label(row,pad+96,y+5,action,'entry-word');
        const band=match&&phraseBand(row,text,match,color);
        return {row,band};
      });
      // One unit per call. Draw the connection only as the next call arrives.
      return (visibility,progress)=>{
        opacity(log,visibility);
        if(!visibility)return;
        inkLine(rule,clamp((progress-.6)/(count-1)));
        rows.forEach(({row,band},i)=>{
          const v=ease(progress,i,i+.46);
          opacity(row,v);place(row,0,4*(1-v));
          if(band)band(ease(progress,i+.32,i+.8));
        });
      };
    }
    const alternatives=[
      searchLog('Search for another hall',[
        ['riverside hall “public clock”'],
        ['City guide · Market Hall','Market Hall','#dcebf8']
      ]),
      searchLog('Check Market Hall',[
        ['“Market Hall” clock direction'],
        ['Clock catalogue · west face','west face','#f7e3d0']
      ])
    ];
    const findings=['By the river, with a public clock.','The clock faces west.'].map((text,i)=>{
      const note=label(scene,pad+96,270,text,'proof-verdict');
      note.setAttribute('fill',i?amber:blue);
      return note;
    });
    const blind=searchLog('Blind search',[
      ['hall with an east-facing clock'],
      ['Clock catalogue · Harbor Hall','Harbor Hall','#d6eee6'],
      ['“Harbor Hall” location'],
      ['Municipal archive · riverbank','riverbank','#dcebf8']
    ]);
    const audit=group(scene,'verification-record');
    place(sceneHeader(audit,'source','Final audit','',pad,width-pad),0,130);
    rect(audit,pad,sourceTop,inner,112,9,{class:'scene-panel'});
    path(audit,'M'+(pad+17)+' '+(sourceTop+56)+' h'+(inner-34),{stroke:'#d8e3ed'});
    const auditRows=[
      ['Reference answer','Harbor Hall matches both clues.'],
      ['Alternative answer','Market Hall’s clock faces west, not east.']
    ].map(([kind,finding],i)=>{
      const row=group(audit), y=sourceTop+56*i;
      label(row,pad+43,y+20,kind,'record-source');
      label(row,pad+43,y+41,finding,'entry-word');
      return {row,mark:check(row,pad+17,y+30,green)};
    });
    const answer=group(scene,'accepted-answer');
    place(sceneHeader(answer,'check','Reference answer','',pad,width-pad),0,130);
    rect(answer,pad,sourceTop,inner,57,9,{class:'scene-panel confirmed'});
    const answerName=label(answer,questionX,sourceTop+36,'Harbor Hall','question-type');
    const answerCheck=check(answer,width-pad-29,sourceTop+29,green);
    const outcome=group(scene,'proof-outcome');
    const band=rect(outcome,pad,295,inner,34,7,{});
    const resultIcon=sceneIcon(outcome,'check',pad+15,312);
    const reviseIcon=sceneIcon(outcome,'revise',pad+15,312);
    const verdict=label(outcome,pad+33,318,'','proof-verdict');

    // The cue ranges below are shared by playback and the scrubbed examples.
    // Derive every state from the current cue so jumping backward also works.
    return t=>{
      const changed=t>=14.45;
      const writeFirst=ease(t,-4.17,-3.78), writeSecond=ease(t,-3.48,-3.02);
      const replace=ease(t,14,14.6), writing=ease(t,14.68,15.77);
      const screen=changed?ease(t,16.2,16.38):ease(t,-2.5,-2.05);
      const critique=changed?ease(t,16.8,17.07):ease(t,-1.25,-.75);
      const reviewOut=changed?ease(t,17.3,17.6):ease(t,-.3,0);
      const review=screen*(1-reviewOut);
      const sourceIn=changed?ease(t,14.45,14.9):1;
      const graph=changed?ramp(t,17.6,20.9):ramp(t,0,6.8);
      const search=t-(changed?21.2:7.6);
      const sources=sourceIn*(1-ease(search,-.28,.04));
      const compare=ease(search,1.72,2.04)*(1-(changed?ease(t,25.18,25.4):ease(t,14,14.45)));
      const solve=ease(t,25.4,25.58)*(1-ease(t,27.82,28));
      const auditIn=ease(t,28,28.27)*(1-ease(t,30.23,30.5));
      const accepted=ease(t,30.5,30.86);
      const showReference=1-ease(search,1.5,1.75);

      content(questionTitle,t>=30.5?'Accepted question':
        t>=25.4?'Question':changed?(compact?'Revised draft':'Revised question'):'Draft question');
      opacity(reference,showReference*sourceIn);
      opacity(opening,1-ease(t,-4.41,-4.17));
      opacity(first,writeFirst);place(first,0,5*(1-writeFirst));
      opacity(old,writeSecond*(1-replace));place(old,0,5*(1-writeSecond));
      inkLine(strike,ease(t,12.12,12.95)*(1-replace));
      content(rewritten,fullText.slice(0,Math.ceil(fullText.length*writing)));

      // During generation the passages lead to the question. During the graph
      // check each clue leads back to its source, in the opposite direction.
      const fromDraft=1-screen;
      const river=ease(graph,.02,.42), clock=ease(graph,.45,.86);
      const clearForSolver=1-ease(t,25.18,25.4);
      firstBand(Math.max(writeFirst*fromDraft,river*clearForSolver,
        ease(t,26.96,27.23)*(1-accepted)));
      oldBand(Math.max(writeSecond*fromDraft,clock)*(1-replace));
      newBand(Math.max(ease(writing,.28,.77)*fromDraft,clock*clearForSolver*writing,
        ease(t,25.65,25.94)*(1-accepted)));

      opacity(checks,review);
      content(reviews[1].note,changed?'More specific':'Clear wording');
      reviews.forEach(({mark,note},i)=>{
        const done=i?critique:screen;
        inkLine(mark,done);opacity(note,done);
      });
      const drop=38*review;
      place(sourceHeader,0,130+drop);opacity(sourceHeader,sources);
      opacity(compareHeader,compare);
      records.forEach((r,i)=>{
        const fromSource=changed?(i?ease(t,14.65,15.35):sourceIn):ease(t,-4.5+i*.72,-4+i*.72);
        const verify=i?clock:river;
        const highlight=Math.max(fromSource*fromDraft,verify);
        place(r.card,pad,r.y+drop);opacity(r.card,sources);
        r.original(changed&&i?0:highlight);
        if(r.revised)r.revised(changed?highlight:0);
        inkLine(r.sourceCheck,ease(verify,.65,1));
        r.passageLink(highlight,sources*(1-review)*(1-.65*highlight),!reviewOut);

        place(r.candidate,pad+i*(half+cardGap),sourceTop+6*(1-compare));
        opacity(r.candidate,compare);
        const contradicted=changed&&i===1;
        const proved=changed&&search>=3.28;
        r.face.setAttribute('class','scene-panel'+(contradicted&&search>=3.08?' returned':proved?' confirmed':''));
        r.fields.forEach(({line,wash,glyph,needle,y,text},j)=>{
          // Reveal the same clue on both candidates before moving to the next.
          const at=2.02+i*.15+j*.61;
          const v=ease(search,at,at+.34);
          const direction=changed&&j===1;
          const wrong=direction&&contradicted;
          content(text,j===0?'Riverside':direction?(wrong?'Faces west':'Faces east'):'Public clock');
          opacity(glyph,direction?0:1);glyph.setAttribute('fill',green);
          if(needle){
            opacity(needle,direction?1:0);
            place(needle,19,y,wrong?180:0);
            needle.setAttribute('stroke',wrong?amber:green);
          }
          const flagged=!changed&&j===1?ease(t,12,12.65):0;
          wash.setAttribute('fill',direction?(wrong?'#f6e4d6':'#e2f0e9'):'#f7e8da');
          wash.setAttribute('width',(half-14)*(direction?v:flagged));
          place(line,4*(1-v),0);opacity(line,v);
        });
      });

      const looking=ease(search,0,.21)*(1-ease(search,1.47,1.74));
      alternatives.forEach((log,i)=>{
        const visible=Number(changed)===i?looking:0;
        log(visible,search*2.1);
        opacity(findings[i],visible*ease(search,.82,1.08));
      });
      blind(solve,(t-25.52)*2.2);
      opacity(audit,auditIn);
      auditRows.forEach(({row,mark},i)=>{
        const start=28.04+i*.85;
        opacity(row,ease(t,start,start+.32));
        inkLine(mark,ease(t,start+.24,start+.56));
      });

      const ambiguity=compare*ease(search,3.17,3.47);
      const solved=solve*ease(t,27.28,27.54);
      const passed=auditIn*ease(t,29.58,29.9);
      const show=Math.max(ambiguity,solved,passed);
      opacity(outcome,show);place(outcome,0,4*(1-show));
      band.setAttribute('fill',changed?'#dfefe8':'#f7e8da');
      opacity(reviseIcon,changed?0:1);opacity(resultIcon,changed?1:0);
      content(verdict,t>=28?'Both checks passed.':t>=25.4?'The solver found Harbor Hall.':
        changed?'The clock rules out Market Hall.':t>=12?'Both halls have a public clock.':'Both halls match the clues.');
      verdict.setAttribute('fill',changed?green:amber);
      opacity(answer,accepted);opacity(answerName,ease(t,30.65,31.06));
      inkLine(answerCheck,ease(t,31.03,31.39));
      place(sheet,0,30*accepted);place(answer,0,30*accepted);
    };
  }

  // Angular positions from the Figure 7 TikZ source.
  const paperAngles = {
    generator:145, screening:110, critic:70, selected:0, graph:35, search:-35, solver:-90, audit:-145
  };
  const paperNames = {
    generator:'Generator', screening:'Proposal screening', critic:'Quality critic', selected:'Selected draft',
    graph:'Graph verifier', search:'Search verifier', solver:'Blind solver', audit:'Final audit',
    revision:'Return for revision', accepted:'Accepted QA pair'
  };
  const labelPositions = {
    generator:[-69,-49,'middle'], screening:[-13,-74,'end'], critic:[13,-74,'start'],
    selected:[81,22,'middle'], graph:[71,-49,'middle'], search:[79,53,'middle'],
    solver:[0,82,'middle'], audit:[-78,53,'middle']
  };
  // Each stop drives one node, its incoming arrow and the corresponding action
  // on the right. Keep each review separate, including after a solver retry.
  const paperStops = {
    // Role, playback seconds, illustration cues, title and accessible detail.
    throughput: [
      ['generator', [0,3.45],      [0,3.45],      'Draft four questions',
        'All four questions have the same intended answer, Harbor Hall.'],
      ['screening', [4.15,5.95],   [4.45,5.65],   'Screen out flawed drafts',
        'Draft 01 names the answer. Draft 04 has no source.'],
      ['critic',    [6.65,8.6],    [6.65,7.9],    'Check the remaining clues',
        'A river and an old clock could each describe many halls.'],
      ['revision',  [9.35,10.5],   [8.95,9.95],   'Return both drafts for revision',
        'Neither draft is specific enough to send to the solver.'],
      ['generator', [11.2,13.45],  [10.95,12.1],  'Rewrite the clock clue',
        'In the new batch, draft 03 replaces “old clock” with “moon wheel.”'],
      ['screening', [14.15,15.95], [13.1,14.25],  'Screen out flawed drafts',
        'Draft 01 reveals the answer. No source supports the crest in draft 04.'],
      ['critic',    [16.65,18.85], [14.7,15.95],  'Rate and rank the drafts',
        'The critic ranks “moon wheel” above the more general clue about a quay.'],
      ['selected',  [19.6,21.45],  [16.4,18.18],  'Select the top-ranked draft',
        'The top-ranked question goes to the blind solver without its reference answer.'],
      ['solver',    [22.25,25.75], [19.18,20.75], 'Search for the answer',
        'One search identifies Harbor Hall. The clue gives too much away.'],
      ['generator', [27.55,30.15], [22.35,23.45], 'Remove the shortcut',
        'Draft 03 now asks about a riverside hall with an east-facing clock.'],
      ['screening', [30.85,32.65], [24.45,25.6],  'Screen out flawed drafts',
        'Draft 01 reveals the answer. No source supports the bell in draft 04.'],
      ['critic',    [33.35,35.55], [26.05,27.3],  'Rate and rank the drafts',
        'The critic prefers the question that combines the location of the hall with the direction of its clock.'],
      ['selected',  [36.3,38.15],  [27.75,29.45], 'Select the top-ranked draft',
        'The solver receives the revised question, with both clues.'],
      ['solver',    [38.95,43.95], [30.5,32.6],   'Search using both clues',
        'The clock clue leads to the catalogue and the river clue to the municipal archive.'],
      ['accepted',  [44.85,47],    [33.7,35],     'Accept the revised question',
        'The solver finds Harbor Hall using both sources.']
    ],
    verification: [
      ['generator', [0,3.3],       [-4.5,-2.8],   'Draft a question from two clues',
        'The riverbank and the public clock are clues to the reference answer, Harbor Hall.'],
      ['screening', [4,6.25],      [-2.5,-1.55],  'Check for answer leakage',
        'The question does not name Harbor Hall.'],
      ['critic',    [7,9.25],      [-1.25,-.3],   'Evaluate the draft',
        'The wording is clear, but the clues still need verification.'],
      ['graph',     [10,14.25],    [0,6.8],        'Check clues against sources',
        'The site description confirms the riverside location. The clock catalogue confirms a public clock.'],
      ['search',    [15,22.2],     [7.6,11.4],     'Search for alternative answers',
        'Searching for a riverside hall with a public clock turns up Market Hall. It also fits both clues.'],
      ['revision',  [23,25.25],    [12,13.5],      'Flag the ambiguous clue',
        'Both halls have a public clock. Send this clue back to the generator.'],
      ['generator', [26,29.25],    [14,15.9],      'Rewrite the clock clue',
        'The clock catalogue says that the clock at Harbor Hall faces east. Use that detail in the question.'],
      ['screening', [30,32.25],    [16.2,16.58],   'Check for answer leakage',
        'The revised question still leaves out the reference answer.'],
      ['critic',    [33,35.25],    [16.8,17.3],    'Evaluate the draft',
        'The revised clue specifies which way the clock faces.'],
      ['graph',     [36,40.25],    [17.6,20.9],    'Check clues against sources',
        'The site description and the clock catalogue support both revised clues.'],
      ['search',    [41,48.2],     [21.2,25],      'Check for alternative answers',
        'A search shows that the clock at Market Hall faces west. It fails the revised clue.'],
      ['solver',    [49,55.25],    [25.4,27.8],    'Solve from the question alone',
        'Without the reference answer, the solver finds Harbor Hall in the clock catalogue and checks its location in the municipal archive.'],
      ['audit',     [56,60.25],    [28,30.1],      'Audit the answer and evidence',
        'Confirm that Harbor Hall satisfies both clues and that the evidence rules out Market Hall.'],
      ['accepted',  [61,64],       [30.5,32],      'Accept the revised question',
        'The accepted pair consists of the revised question and its reference answer, Harbor Hall.']
    ]
  };
  // The two SVGs use the ellipse, role glyphs and return branches of the
  // TikZ source. Each connection has one path; its arrowhead is part of it.
  function onRing(degrees) {
    const a=degrees*Math.PI/180;
    return [79*Math.cos(a),-58*Math.sin(a)];
  }
  function ringArc(from,to) {
    const start=paperAngles[from], end=paperAngles[to]-(paperAngles[to]>=start?360:0);
    const clearance=angle=>{
      const a=angle*Math.PI/180;
      return 180/Math.PI*14.7/Math.hypot(79*Math.sin(a),58*Math.cos(a));
    };
    const a=start-clearance(start), b=end+clearance(end);
    return progress=>'M'+onRing(a).join(' ')+' A79 58 0 0 1 '+onRing(mix(a,b,progress)).join(' ');
  }
  function bezier(start,c1,c2,end) {
    const between=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
    return t=>{
      const a=between(start,c1,t), b=between(c1,c2,t), c=between(c2,end,t);
      const d=between(a,b,t), e=between(b,c,t);
      return 'M'+start.join(' ')+' C'+a.join(' ')+' '+d.join(' ')+' '+between(d,e,t).join(' ');
    };
  }
  const paperBranches={
    'screening-revision':bezier([-23,-41],[-21,-31],[-15,-24],[-14,-12]),
    'critic-revision':bezier([23,-41],[21,-31],[15,-24],[14,-12]),
    'graph-revision':bezier([55,-26],[49,-20],[45,-13],[40,-8]),
    'search-revision':bezier([55,26],[49,20],[45,13],[40,8]),
    'solver-revision':bezier([0,45],[0,37],[0,22],[0,12]),
    'revision-generator':bezier([-40,-2],[-47,-4],[-52,-12],[-58,-23]),
    'solver-critic':bezier([8,48],[51,44],[65,-17],[33,-43]),
    'solver-accepted':bezier([-13,58],[-28,62],[-41,64],[-49,66]),
    'audit-accepted':bezier([-71,43],[-74,49],[-80,57],[-83,64])
  };
  const nodeColor={
    generator:'#315f92', screening:'#764e73', critic:'#764e73', selected:'#4b697e',
    graph:'#965d32', search:'#965d32', solver:'#315f92', audit:'#965d32',
    revision:'#92552f', accepted:'#277662'
  };
  function paperNode(layer,role) {
    const node=group(layer,'workflow-node');
    node.dataset.paperRole=role;
    node.style.setProperty('--role-ink',nodeColor[role]);
    add(node,'title').textContent=paperNames[role];
    const terminal=role==='accepted', central=role==='revision';
    if(central||terminal){
      place(node,terminal?-77:0,terminal?76:0);
      const w=terminal?85:78;
      rect(node,-w/2,-9,w,18,central?5:9,{class:'workflow-face'});
      label(node,terminal?6:0,3.6,paperNames[role],'workflow-pill-text','middle');
      if(terminal)path(node,'M-36 0 l2.6 2.8 5 -5.7',{class:'terminal-tick'});
      return {node};
    }
    const [x,y]=onRing(paperAngles[role]);
    place(node,x,y);
    add(node,'circle',{r:10.3,class:'workflow-face'});
    const glyph=group(node,'workflow-glyph');
    const line=(d)=>path(glyph,d);
    let detail;
    switch(role) {
      case 'generator':
        rect(glyph,-5.5,-5.8,7.8,9.5,1);
        detail=group(glyph);rect(detail,-2.8,-3.4,8,9.1,1);
        path(detail,'M-.6 -.5 h3.8 M-.6 2.2 h2.4');
        break;
      case 'screening': line('M-5.9 -4.4 H5.9 L1.6 .8 V4.3 L-1.6 5.7 V.8 Z');break;
      case 'critic':
        for(const [dy,w] of [[-3.8,7.6],[0,5.8],[3.8,4.1]]){
          add(glyph,'circle',{cx:-4.6,cy:dy,r:.85,class:'ink-dot'});line('M-1.8 '+dy+' h'+w);
        }
        break;
      case 'selected': line('M-4.6 -6.2 H1 L4.8 -2.6 V6.2 H-4.6 Z M1 -6.2 V-2.6 H4.8 M-2.3 0 h4.6 M-2.3 3 h3.1');break;
      case 'graph':
        line('M-4.8 3 L0 -4.5 L4.8 3');
        for(const [cx,cy] of [[-4.8,3],[0,-4.5],[4.8,3]])add(glyph,'circle',{cx,cy,r:1.65});
        break;
      case 'search':
        add(glyph,'circle',{r:5.7});detail=add(glyph,'circle',{r:2.8});
        add(glyph,'circle',{r:.9,class:'ink-dot'});break;
      case 'solver':
        add(glyph,'circle',{cx:-1.4,cy:-1.4,r:3.95});line('M1.6 1.6 l4.15 4.15');break;
      case 'audit':
        rect(glyph,-4.7,-5.5,9.4,11,1.2);detail=line('M-2.7 0 l1.8 2 3.6 -4');break;
    }
    const [lx,ly,align]=labelPositions[role];
    label(node,lx-x,ly-y,paperNames[role],'workflow-role-text',align);
    return {node,glyph,detail};
  }
  function makePaperMap(figure,method) {
    const guide=figure.querySelector('.workflow-guide');
    const svg=guide.querySelector('svg');
    const step=guide.querySelector('[data-workflow-step]');
    const fast=method==='throughput';
    const order=fast?['generator','screening','critic','selected','solver']:
                     ['generator','screening','critic','graph','search','solver','audit'];
    const headID=figure.id+'-head';
    // The shaft ends inside the solid head, leaving the tip as the leading point.
    const marker=add(add(svg,'defs'),'marker',{id:headID,viewBox:'0 0 8 8',refX:3.5,refY:4,
      markerWidth:6.4,markerHeight:6.4,orient:'auto',markerUnits:'userSpaceOnUse'});
    add(marker,'path',{d:'M.4 .25 L7.8 4 L.4 7.75 Z',fill:'context-stroke',stroke:'none'});
    const wires=group(svg), icons=group(svg);
    const edges=new Map(), nodes=new Map();
    function connect(from,to,type) {
      const key=from+'-'+to;
      const shape=paperBranches[key]||ringArc(from,to);
      const full=shape(1);
      const line=path(wires,full,{class:'workflow-edge '+type,'marker-end':'url(#'+headID+')'});
      line.dataset.edge=key;
      add(line,'title').textContent=paperNames[from]+' → '+paperNames[to];
      edges.set(key,{line,shape,full,type});
    }
    order.slice(1).forEach((role,i)=>connect(order[i],role,'forward'));
    const last=order[order.length-1];
    connect(last,'generator','outer-return');
    connect(last,'accepted','accept');
    const sources=fast?['screening','critic']:['screening','critic','graph','search','solver'];
    for(const role of sources)connect(role,'revision','feedback');
    connect('revision','generator','feedback');
    if(fast)connect('solver','critic','feedback');
    for(const role of [...order,'revision','accepted'])nodes.set(role,paperNode(icons,role));
    let previousRole;
    const stops=paperStops[method].map(([role,[arrival,departure],cues],i)=>{
      nodes.get(role).firstStop ??= i;
      const incoming=previousRole&&edges.get(previousRole+'-'+role);
      if(previousRole)incoming.firstArrival ??= i;
      previousRole=role;
      return {role,arrival,departure,cues,incoming};
    });
    guide.hidden=false;
    let previousEdge, previousStop;
    return t=>{
      let i=0;
      while(i+1<stops.length&&t>=stops[i+1].arrival)i++;
      const {role,arrival,departure,cues,incoming}=stops[i], next=stops[i+1];
      const moving=next&&t>departure;
      const edge=moving?next.incoming:null;
      const u=moving?ramp(t,departure,next.arrival):0;
      if(i!==previousStop||edge!==previousEdge){
        for(const connection of edges.values()){
          connection.line.classList.toggle('visited',i>=(connection.firstArrival??Infinity));
          connection.line.classList.toggle('arrived',!moving&&connection===incoming);
        }
        for(const {node,firstStop} of nodes.values())node.classList.toggle('visited',i>=(firstStop??Infinity));
        previousStop=i;
      }
      if(previousEdge&&previousEdge!==edge){
        previousEdge.line.setAttribute('d',previousEdge.full);
        previousEdge.line.classList.remove('flowing');
      }
      if(edge){
        edge.line.classList.add('flowing');
        edge.line.setAttribute('d',edge.shape(Math.max(.002,u)));
      }
      previousEdge=edge;
      const kind=edge?(edge.type==='accept'?'accepted':edge.type==='forward'?'forward':'feedback'):
                     role==='accepted'?'accepted':role==='revision'?'feedback':'forward';
      for(const [name,{node,glyph,detail}] of nodes){
        node.classList.toggle('working',name===role);
        if(!glyph)continue;
        // The role symbol performs its own action on arrival, then settles.
        const pulse=name===role?Math.sin(Math.PI*ramp(t,arrival,Math.min(arrival+.75,departure))):0;
        glyph.setAttribute('transform',name==='solver'?'rotate('+(-17*pulse)+' -1 -1)':'scale('+(1+.09*pulse)+')');
        if(name==='generator')detail.setAttribute('transform','translate('+(1.65*pulse)+' '+(-1.65*pulse)+')');
        if(name==='search')detail.setAttribute('r',2.8+1.35*pulse);
        if(name==='audit')detail.setAttribute('stroke-width',1.55+.65*pulse);
      }
      guide.dataset.kind=kind;
      content(step,paperNames[role]);
      return moving?mix(cues[1],next.cues[0],u):mix(cues[0],cues[1],ramp(t,arrival,departure));
    };
  }

  const films={throughput:makeBatch,verification:makeVerification};
  const original=document.querySelector('.synthesis-player');
  if (!original) return; // Standalone evidence films only use the shared playback clock.
  const playerTemplate=original.cloneNode(true);
  window.createPaperSynthesisMap = makePaperMap;
  window.createScrollableSynthesisLoop = function(host, svg, method) {
    const drawMap = makePaperMap(host, method);
    let drawExample = window.createSynthesisScene(svg, method, true);
    const stops = paperStops[method].map(([roles, [start, end]]) => ({
      roles: [roles].flat(), start, end
    }));
    return {
      stops,
      draw(seconds) { drawExample(drawMap(seconds)); },
      measure() { drawExample = window.createSynthesisScene(svg, method, true); }
    };
  };
  // Both the clock and the reader-driven walkthrough draw the same example.
  window.createSynthesisScene = function(svg, method, compact) {
    svg.querySelector('.synthesis-art')?.remove();
    svg.setAttribute('viewBox','0 0 '+(compact ? 360 : 500)+' 336');
    return films[method](group(svg,'synthesis-art'), compact);
  };
  function moduleTimeline(figure,method,duration,jumpTo) {
    const strip=figure.querySelector('.loop-scrubber');
    if(!strip)return ()=>{};
    const steps=strip.querySelector('.module-steps');
    const slider=strip.querySelector('input');
    const hint=strip.querySelector('.module-hint');
    const picker=figure.querySelector('.module-picker select');
    const current=figure.querySelector('[data-module-name]');
    const stops=paperStops[method];
    const starts=stops.map(([, [time]])=>time);
    const prompt=new Option('Jump to a module','');
    prompt.disabled=true;
    picker.add(prompt);
    const chapters=stops.map(([role],i)=>{
      const start=starts[i],end=starts[i+1]??duration;
      const occurrences=stops.filter(([r])=>r===role);
      const visit=occurrences.indexOf(stops[i])+1;
      const name=paperNames[role]+(occurrences.length>1?' ('+visit+'/'+occurrences.length+')':'');
      const range=filmTime(start)+'–'+filmTime(end);
      picker.add(new Option(range+'   '+name,String(i)));
      const button=document.createElement('button');
      button.type='button';
      button.dataset.module=role;
      button.setAttribute('aria-label',name+', '+range);
      button.style.flexGrow=end-start;
      const icon=add(button,'svg',{viewBox:'-8 -8 16 16','aria-hidden':'true'});
      const glyph=figure.querySelector('[data-paper-role="'+role+'"] .workflow-glyph');
      if(glyph)icon.append(glyph.cloneNode(true));
      else sceneIcon(icon,role==='accepted'?'check':'revise',0,0);
      steps.append(button);
      button.addEventListener('click',()=>go(i));
      button.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')preview(i);});
      button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))preview(i);});
      button.addEventListener('blur',()=>{hint.hidden=true;});
      return {name,start,end,range,button};
    });
    picker.selectedIndex=0;
    function go(i) {
      hint.hidden=true;
      // Land just inside the interval, avoiding rounding to the prior node.
      jumpTo(chapters[i].start+.001);
    }
    picker.addEventListener('change',()=>{
      go(Number(picker.value));
      picker.selectedIndex=0;
    });
    function preview(i) {
      const {name,range,start,end}=chapters[i];
      content(hint,name+'  ·  '+range);
      hint.hidden=false;
      const half=hint.offsetWidth/2;
      const middle=strip.clientWidth*(start+end)/(2*duration);
      hint.style.left=Math.max(half,Math.min(strip.clientWidth-half,middle))+'px';
    }
    strip.addEventListener('pointerleave',()=>{hint.hidden=true;});
    const indexAt=x=>{
      const box=steps.getBoundingClientRect();
      const seconds=clamp((x-box.left)/box.width)*duration;
      return starts.findLastIndex(start=>start<=seconds);
    };
    slider.addEventListener('pointermove',e=>{
      if(e.pointerType!=='touch'&&!e.buttons)preview(indexAt(e.clientX));
    });
    slider.addEventListener('pointerdown',()=>{hint.hidden=true;});
    let active;
    function showModule(elapsed) {
      const i=starts.findLastIndex(start=>elapsed>=start);
      const chapter=chapters[i];
      if(active!==i){
        chapters.forEach(({button},j)=>{
          button.classList.toggle('passed',j<i);
          if(j===i)button.setAttribute('aria-current','step');
          else button.removeAttribute('aria-current');
        });
        content(current,chapter.name);
        active=i;
      }
      const fraction=ramp(elapsed,chapter.start,chapter.end);
      chapter.button.style.setProperty('--played',fraction*100+'%');
    }
    return showModule;
  }
  function initializePlayer(player) {
    const tabs=[...player.querySelectorAll('[role="tab"]')];
    const refreshPlayback=new Map();
    for(const method of Object.keys(films)) {
      const stops=paperStops[method];
      const seconds=stops.at(-1)[1][1];
      const figure=player.querySelector('.synthesis-loop[data-method="'+method+'"]');
      const svg=figure.querySelector('.synthesis-drawing');
      const mobile=matchMedia('(max-width: 560px)');
      svg.removeAttribute('hidden');
      const captionBox=figure.querySelector('.synthesis-caption');
      // Reserve the natural height of the longest wrapped cue, even on small screens.
      const captions=stops.map(([,,,title,detail])=>{
        const cue=document.createElement('div');
        cue.className='synthesis-cue';
        const heading=document.createElement('strong');
        heading.textContent=title;
        const description=document.createElement('span');
        description.className='visually-hidden';
        description.textContent=detail;
        cue.append(heading,description);
        cue.setAttribute('aria-hidden','true');
        return cue;
      });
      captionBox.replaceChildren(...captions);
      let activeCaption;
      const drawPaperMap=makePaperMap(figure,method);
      let render,last=0,compact;
      function layout() {
        if(!svg.getClientRects().length)return;
        compact=mobile.matches;
        render=window.createSynthesisScene(svg,method,compact);
        render(last);
      }
      layout();mobile.addEventListener('change',layout);
      // A preview may be hidden while the viewport crosses the mobile breakpoint.
      new ResizeObserver(()=>{if(compact!==mobile.matches)layout();}).observe(svg);
      if(document.fonts.status==='loading')document.fonts.ready.then(layout);
      figure.querySelector('.film-timeline').hidden=false;
      figure.querySelector('.film-duration').textContent=filmTime(seconds);
      const showModule=moduleTimeline(figure,method,seconds,time=>playback.jumpTo(time));
      const playback=playFigure(figure,Math.round(seconds*1000),fraction=>{
        const elapsed=fraction*seconds;
        showModule(elapsed);
        const caption=captions[stops.findLastIndex(([, [start]])=>elapsed>=start)];
        if(caption!==activeCaption){
          activeCaption?.setAttribute('aria-hidden','true');
          caption.setAttribute('aria-hidden','false');
          activeCaption=caption;
        }
        last=drawPaperMap(elapsed);
        render(last);
      },{still:1,watch:svg,minVisible:.6});
      refreshPlayback.set(figure,playback.refresh);
    }
    function selectTab(selected) {
      for(const tab of tabs) {
        const active=tab===selected;
        const panel=document.getElementById(tab.getAttribute('aria-controls'));
        tab.setAttribute('aria-selected',String(active));
        tab.tabIndex=active?0:-1;
        panel.inert=!active;
        refreshPlayback.get(panel)();
      }
    }
    tabs.forEach((tab,i)=>{
      const panel=document.getElementById(tab.getAttribute('aria-controls'));
      panel.setAttribute('role','tabpanel');
      panel.setAttribute('aria-labelledby',tab.id);
      tab.addEventListener('click',()=>selectTab(tab));
      tab.addEventListener('keydown',event=>{
        const next={ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,
                    Home:0,End:tabs.length-1}[event.key];
        if(next===undefined)return;
        event.preventDefault();
        selectTab(tabs[next]);
        tabs[next].focus();
      });
    });
    function linkedTab() {
      return tabs.find(tab=>tab.getAttribute('aria-controls')===location.hash.slice(1));
    }
    player.classList.add('is-tabbed');
    selectTab(linkedTab()||tabs[0]);
    player.querySelector('.synthesis-picker').hidden=false;
    if(player===original)window.addEventListener('hashchange',()=>{
      const tab=linkedTab();
      if(tab)selectTab(tab);
    });
  }
  window.initializeSynthesisPlayer = initializePlayer;
  if (!original.closest('dialog')) initializePlayer(original);

  // Each layout preview has independent playback, keyboard focus and SVG markers.
  window.mountSynthesisPlayer=function(host, prefix) {
    const player=playerTemplate.cloneNode(true);
    const ids=new Map([...player.querySelectorAll('[id]')].map(el=>[el.id,prefix+'-'+el.id]));
    for(const el of player.querySelectorAll('[id],[aria-controls],[aria-labelledby]')){
      if(el.id)el.id=ids.get(el.id);
      for(const attr of ['aria-controls','aria-labelledby']){
        if(el.hasAttribute(attr))el.setAttribute(attr,el.getAttribute(attr).split(' ').map(id=>ids.get(id)||id).join(' '));
      }
    }
    host.append(player);
    initializePlayer(player);
  };
})();
