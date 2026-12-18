(() => {
  const ns = 'http://www.w3.org/2000/svg';
  function el(parent,tag,attrs={}) {
    const node = document.createElementNS(ns,tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    parent.append(node);
    return node;
  }
  const cycle = document.querySelector('.training-feedback-loop');
  const steps = [...cycle.querySelectorAll('.cycle-step')];
  let hovered, focused, pinned;
  function showCycleNote() {
    const active = hovered || focused || pinned;
    for (const step of steps) {
      const open = step === active;
      step.querySelector('.cycle-note').hidden = !open;
      step.querySelector('button').setAttribute('aria-expanded', String(open));
    }
  }
  function clearCycleNote() { hovered = focused = pinned = null; showCycleNote(); }
  for (const step of steps) {
    const button = step.querySelector('button');
    step.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch') { hovered = step; showCycleNote(); }
    });
    step.addEventListener('pointerleave', () => {
      if (hovered === step) { hovered = null; showCycleNote(); }
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) { focused = step; showCycleNote(); }
    });
    button.addEventListener('blur', () => {
      if (pinned === step) pinned = null;
      focused = null;
      showCycleNote();
    });
    button.addEventListener('click', () => {
      pinned = pinned === step ? null : step;
      hovered = focused = null;
      showCycleNote();
    });
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (hovered || focused || pinned)) clearCycleNote();
  });
  document.addEventListener('pointerdown', event => {
    if (pinned && !cycle.contains(event.target)) clearCycleNote();
  });

  // Only training checkpoints have measurements. Place them over the matching stages
  // and leave synthesis stages as unscored milestones on the same categorical axis.
  const run = document.querySelector('.run-chart');
  const timeline = [...run.querySelectorAll('.run-stages li')];
  const line = run.querySelector('.run-trend');
  const measured = [];
  timeline.forEach((stage, index) => {
    const value = stage.querySelector('.run-value');
    if (!value) return;
    const accuracy = parseFloat(value.textContent);
    stage.style.setProperty('--rise', 'calc(var(--plot-height) * ' + accuracy / 100 + ')');
    measured.push([2 * index + 1, 100 - accuracy]);
  });
  const extent = 2 * timeline.length;
  line.setAttribute('viewBox', '0 0 ' + extent + ' 100');
  const gradient = el(el(line, 'defs'), 'linearGradient', {id:'training-trend-fill', x2:'0%', y2:'100%'});
  el(gradient,'stop',{offset:'0%', 'stop-color':'var(--trend)', 'stop-opacity':'.12'});
  el(gradient,'stop',{offset:'100%', 'stop-color':'var(--trend)', 'stop-opacity':'.01'});
  for (const y of [25,50,75]) {
    el(line,'line',{x1:1,x2:extent-1,y1:y,y2:y,stroke:'#e7edf3','vector-effect':'non-scaling-stroke'});
  }
  el(line,'polygon',{points:[...measured,[extent-1,100],[1,100]].join(' '),fill:'url(#training-trend-fill)'});
  el(line,'polyline',{points:measured.join(' '),fill:'none',stroke:'var(--trend)','stroke-width':2.5,'vector-effect':'non-scaling-stroke'});
  run.classList.add('is-plotted');

  // Follow one unfinished search through an update, then examine its policy tokens.
  const card = document.querySelector('[data-training="async"]');
  const get = selector => card.querySelector(selector);
  const demo = get('.async-demo');
  const overview = get('.async-update');
  const detail = get('.async-history');
  const controls = get('.async-controls');
  const play = get('.async-playback');
  const slider = get('input');
  const duration = Number(slider.max);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Illustrative sizes. Each buffer transfer contributes to the same training
  // batch. Only the completed batch triggers a model update.
  const transfers = [
    {depart:16.6, land:18.2},
    {depart:33.2, land:34.8}
  ];
  const updateAt = 36, syncAt = 37.7, resumeAt = 40;
  const historyAt = 46.3, agesAt = 49.5, maskAt = 56.1;
  const ageLimit = 4;
  const stages = [
    {at:0, chapter:'Rollouts & buffer', short:'Rollouts', caption:'Questions A through F start in parallel. Each row counts completed rollouts out of four. The model starts at version 8.'},
    {at:4, caption:'All four searches for A have finished. A enters the first slot.'},
    {at:6.8, caption:'C and D finish next. B’s fourth search is still running.'},
    {at:12.2, caption:'E fills the last slot. B and F are still searching.'},
    {at:transfers[0].depart, chapter:'Training batch', short:'Batch', caption:'A, C, D and E contribute the first four questions to the training batch. The model stays at version 8.'},
    {at:19.5, caption:'G, H and I start while B and F continue searching.'},
    {at:21.3, caption:'F and G finish and enter the buffer for the same training batch.'},
    {at:26.6, caption:'H and I fill the last two buffer slots while B keeps searching.'},
    {at:transfers[1].depart, chapter:'Model update', short:'Update', caption:'Four more questions complete the eight-question batch. The model updates once, from version 8 to version 9.'},
    {at:syncAt, caption:'B’s last search pauses to load v9 and resumes with its earlier results.'},
    {at:42.2, caption:'B’s four searches are complete. B enters the buffer for the next update.'},
    {at:historyAt, chapter:'Token age', short:'Age', caption:'We count how many model updates have passed since each part of B’s fourth search was generated.'},
    {at:maskAt, chapter:'Masking', short:'Mask', caption:'In this example, tokens more than four updates old are masked. At v9, this covers v0 through v4.'}
  ];
  const clamp = x => Math.min(1, Math.max(0, x));
  const mix = (a, b, u) => a + (b - a) * u;
  function ease(t, start, end) {
    const x = clamp((t - start) / (end - start));
    return x * x * (3 - 2 * x);
  }
  function append(parent, tag, name) {
    const element = document.createElement(tag);
    if (name) element.className = name;
    parent.appendChild(element);
    return element;
  }
  function fill(node, text) {
    if (node.textContent !== String(text)) node.textContent = text;
  }
  // A row is reused only after its first question has gone into training.
  // Completion, travel and buffer order all come from this same schedule.
  const rows = Array.from({length:6},()=>{
    const row = append(get('.async-attempts'),'div','async-question');
    const letter = append(row,'span','async-letter');
    const tracks = append(row,'div','async-tracks');
    const bars = Array.from({length:4},()=>append(tracks,'i'));
    return {row,letter,bars,total:append(row,'b')};
  });
  const questions = [
    {name:'A', row:0, ends:[2.3,4,3.4,2.7], depart:4.8, land:6.35},
    {name:'C', row:2, ends:[4.9,3.6,6.8,4.4], depart:7.55, land:9.1},
    {name:'D', row:3, ends:[5.5,9.5,4.1,7.4], depart:10.25, land:11.8},
    {name:'E', row:4, ends:[12.2,5.4,8.3,10.6], depart:12.95, land:14.55},
    {name:'F', row:5, ends:[8.3,15.2,21.3,6.5], depart:22.1, land:23.6},
    {name:'G', row:0, start:19.5, ends:[22.7,24,21.8,23.3], depart:24.7, land:26.2},
    {name:'H', row:2, start:19.7, ends:[24.8,22.6,26.6,25.3], depart:27.3, land:28.8},
    {name:'I', row:3, start:19.9, ends:[29.2,24.2,27.6,26.3], depart:29.9, land:31.4},
    {name:'B', row:1, slow:3, ends:[3.8,2.5,4.7,42.2], depart:43.15, land:44.7}
  ];
  const slowQuestion = questions.find(q=>q.slow!==undefined);
  rows[slowQuestion.row].bars[slowQuestion.slow].classList.add('slow');
  const slots = Array.from({length:4},()=>append(get('.async-slots'),'i'));
  const waiting = get('[data-waiting]'), ring = get('[data-ring]');
  // Each arriving question keeps its letter and position through the transfer.
  const bufferLoads = Array.from({length:transfers.length+1},()=>[]);
  for (const q of questions) {
    const load = bufferLoads[transfers.filter(b=>b.depart<q.land).length];
    q.slot = load.length;
    load.push(q);
  }
  transfers.forEach((transfer,i)=>{ transfer.questions = bufferLoads[i]; });
  const batchSize = transfers.reduce((sum,transfer)=>sum+transfer.questions.length,0);
  ring.setAttribute('pathLength',batchSize);
  const inBuffer = t => bufferLoads[transfers.filter(b=>b.depart<=t).length].filter(q=>q.land<=t);
  const history = get('.async-tokens');
  const updatedVersion = 9;
  const spans = Array.from({length:updatedVersion+1}, (_,version) => {
    const item = append(history, 'div', 'async-span');
    const label = append(item, 'b');
    label.textContent = 'v' + version;
    const strip = append(item, 'div', 'async-strip');
    const age = append(item, 'span');
    const tokenAge = updatedVersion - version;
    age.textContent = tokenAge;
    return {version, tokenAge, item, label, strip, age};
  });
  const maskedCount = spans.filter(span=>span.tokenAge>ageLimit).length;
  const count = get('[data-count]'), policy = get('[data-policy]');
  const clock = get('.async-time b');
  const stageAt = t => stages.findLastIndex(stage => t >= stage.at);

  // The letter that leaves a row also appears in its buffer slot. The model
  // meter counts questions already used, independently of buffer occupancy.
  const svg = get('.async-journey');
  const defs = el(svg, 'defs');
  const cueFill = el(defs, 'linearGradient', {id:'async-cue-fill', x2:'.85', y2:'1'});
  el(cueFill, 'stop', {offset:0, 'stop-color':'#345c7d'});
  el(cueFill, 'stop', {offset:1, 'stop-color':'#193450'});
  const leader = el(svg, 'path', {class:'guide-line'});
  const pin = el(svg, 'g');
  el(pin, 'circle', {r:9, fill:'#639bb52b'});
  el(pin, 'circle', {r:4.5, fill:'#2b688a', stroke:'white', 'stroke-width':1.6});
  const pulse = el(svg, 'circle', {fill:'#6eaec425', stroke:'#5898b6', 'stroke-width':2});
  const packet = el(svg,'g',{class:'lifted'});
  const packetTiles = slots.map((_,i)=>{
    const x = (i%2)*18-9, y = Math.floor(i/2)*18-9;
    el(packet,'rect',{x:x-8,y:y-8,width:16,height:16,rx:3,fill:'#326686',stroke:'white','stroke-width':.65});
    return el(packet,'text',{x,y:y+2.8,class:'packet-label'});
  });
  const ticket = el(svg,'g',{class:'lifted'});
  el(ticket,'rect',{x:-19,y:-19,width:38,height:38,rx:8,fill:'#326686',stroke:'white','stroke-width':2});
  const ticketLabel = el(ticket,'text',{class:'policy-badge',y:7});
  const weights = el(svg,'g',{class:'lifted'});
  el(weights,'circle',{r:25,fill:'#316687',stroke:'#fff','stroke-width':2.5});
  el(weights,'text',{class:'policy-badge',y:7}).textContent = 'v' + updatedVersion;
  const cue = el(svg,'g',{class:'lifted'});
  const plate = el(cue,'rect',{fill:'url(#async-cue-fill)',rx:18,y:-18,height:36});
  const cueText = el(cue,'text',{class:'cue-text',y:5.5});
  function move(node,x,y,scale=1) {
    node.setAttribute('transform','translate('+x+' '+y+') scale('+scale+')');
  }
  const fade = (node, amount) => node.setAttribute('opacity',clamp(amount));
  let layout, cueWidth = 0;
  function measure() {
    const bounds = svg.getBoundingClientRect();
    if (!bounds.width) return;
    // Always measure the opening diagram and the fully expanded history.
    // Restore the current frame before painting, even on a mid-zoom resize.
    overview.style.transform = detail.style.transform = '';
    function box(node) {
      const r = node.getBoundingClientRect();
      return {x:r.left-bounds.left+r.width/2, y:r.top-bounds.top+r.height/2, w:node.offsetWidth, h:node.offsetHeight};
    }
    const cells = spans.map(({label})=>box(label));
    const top = box(overview);
    const base = top.y + top.h/2 + 7;
    const bars = rows.map(row=>box(row.total));
    const slow = box(rows[slowQuestion.row].bars[slowQuestion.slow]);
    const buffer = box(get('.async-slots'));
    const learner = box(policy);
    const compact = learner.y>buffer.y+buffer.h;
    const detailTop = cells[0].y-cells[0].h/2;
    const lift = top.y-top.h/2-16;
    const scale = Math.min(compact ? .76 : .70, (detailTop-98)/top.h);
    const openingMid = (base+bounds.height)/2;
    const detailMid = (16+scale*top.h+detailTop)/2;
    layout = {
      cells, bars, buffer, learner, slots:slots.map(box), base,
      width:bounds.width, lift, scale, openingMid, detailMid,
      compact, aisle:box(get('.async-flow')).x, slow, questions:box(get('.async-questions'))
    };
    cueWidth = 0;
    drawScene(position);
  }

  // Drive both views from the seekable clock so the zoom also works backwards.
  function focusSearch(t) {
    const shrink = ease(t,historyAt,agesAt-.3);
    const grow = ease(t,historyAt+1.2,agesAt);
    overview.style.transform = shrink
      ? 'translateY('+(-layout.lift*shrink)+'px) scale('+mix(1,layout.scale,shrink)+')'
      : '';
    overview.style.opacity = 1-.19*shrink;
    detail.style.transform = grow<1
      ? 'translateY('+(30*(1-grow))+'px) scale('+mix(.54,1,grow)+')'
      : '';
    detail.style.opacity = grow;
    layout.mid = mix(layout.openingMid,layout.detailMid,shrink);
  }

  // The caption follows the space between the two views.
  function guide(label, x, y, center=x, strength=1) {
    if (cueText.textContent !== label || !cueWidth) {
      fill(cueText,label);
      cueWidth = cueText.getComputedTextLength() + 30;
      plate.setAttribute('x',-cueWidth/2);
      plate.setAttribute('width',cueWidth);
    }
    const cx = Math.max(cueWidth/2, Math.min(layout.width-cueWidth/2,center));
    const cy = layout.mid;
    move(cue,cx,cy);
    const mid = (y+cy)/2;
    leader.setAttribute('d','M'+cx+' '+cy+' C'+cx+' '+mid+' '+x+' '+mid+' '+x+' '+y);
    move(pin,x,y);
    fade(pin,strength);
    fade(leader,strength);
  }

  function arrive(point, t, start) {
    const u = ease(t,start,start+1.1);
    pulse.setAttribute('cx',point.x);
    pulse.setAttribute('cy',point.y);
    pulse.setAttribute('r',point.w * (.4+.4*u));
    fade(pulse, Math.sin(Math.PI*u)*.9);
  }
  function drawSearches(t) {
    rows.forEach(({row,letter,bars,total},i)=>{
      const q = questions.findLast(q=>q.row===i && t>=(q.start??0));
      const next = questions.find(q=>q.row===i && t<q.start);
      const start = q.start ? q.start+.55 : .65;
      let done = 0;
      fill(letter,q.name);
      bars.forEach((bar,j)=>{
        const end = q.ends[j];
        const progress = j === q.slow
          ? .18 + .42*ease(t,start,13) + .22*ease(t,13,updateAt) + .18*ease(t,resumeAt,end)
          : .06 + .94*clamp((t-start)/(end-start));
        bar.style.setProperty('--progress',progress);
        bar.classList.toggle('done',t>=end);
        if (t>=end) done++;
      });
      fill(total,done+'/'+bars.length);
      row.classList.toggle('complete',done===bars.length);
      const enter = q.start ? ease(t,q.start,start) : 1;
      const leave = next ? 1-ease(t,next.start-.35,next.start) : 1;
      row.style.opacity = (1-.53*ease(t,q.depart,q.land))*enter*leave;
    });
  }

  function drawBuffer(t) {
    const received = transfers.filter(transfer=>t>=transfer.land);
    const used = t>=syncAt ? 0 : received.reduce((sum,transfer)=>sum+transfer.questions.length,0);
    fill(count,used+' / '+batchSize+' questions');
    const progress = transfers.reduce((sum,{questions,land})=>sum+questions.length*ease(t,land-.35,land+.35),0);
    ring.style.opacity = progress>0 ? 1-ease(t,syncAt-.65,syncAt) : 0;
    ring.setAttribute('stroke-dasharray',progress+' '+batchSize);
    const pending = inBuffer(t);
    slots.forEach((slot,i)=>fill(slot,pending[i]?.name??''));
    fill(waiting,pending.length+' / '+slots.length+' questions');
  }

  // Phone layout stacks the buffer and model. Follow the aisle between
  // columns to keep the moving tiles away from the labels.
  function across(t,source,dest) {
    const {compact,aisle} = layout;
    if (!compact) return {
      x:mix(source.x,dest.x,t),
      y:mix(source.y,dest.y,t)-Math.sin(Math.PI*t)*13
    };
    return {
      x:mix(source.x,aisle,ease(t,0,.26))+(dest.x-aisle)*ease(t,.74,1),
      y:mix(source.y,dest.y,ease(t,.19,.81))
    };
  }

  function passQuestion(t,q) {
    const {bars,slots,compact} = layout;
    const source = bars[q.row], dest = slots[q.slot];
    const u = ease(t,q.depart,q.land);
    const {x,y} = across(u,source,dest);
    const scale = compact ? mix(.61,dest.w/38,ease(u,.72,1)) : mix(.62,dest.w/38,u)+.25*Math.sin(Math.PI*u);
    fill(ticketLabel,q.name);
    move(ticket,x,y,scale);
    fade(ticket,ease(t,q.depart,q.depart+.2)*(1-ease(t,q.land-.07,q.land+.07)));
    arrive(dest,t,q.land);
  }

  function transferQuestions(t,transfer) {
    const {buffer,learner,base,compact} = layout;
    const u = ease(t,transfer.depart,transfer.land);
    const {x,y} = across(u,buffer,learner);
    packetTiles.forEach((letter,i)=>fill(letter,transfer.questions[i].name));
    const scale = compact ? mix(buffer.w/34,.83,ease(u,0,.22)) : mix(buffer.w/34,.55,u);
    move(packet,x,y,scale);
    fade(packet,1-ease(u,.8,1));
    arrive(learner,t,transfer.land-.12);
    guide(transfer===transfers[0]?'First 4 of 8 questions':'Last 4 of 8 questions',x,base,x,compact?0:1);
  }
  function drawSync(t) {
    // Bring the new model directly back to the one bar still in progress.
    const {learner,slow,compact,base} = layout;
    const dest = slow.x + .32*slow.w;
    const u = ease(t,syncAt,resumeAt);
    const {x,y} = compact ? across(1-u,{x:dest,y:slow.y},learner) : {
      x:mix(learner.x,dest,u), y:mix(learner.y,slow.y,u)-24*Math.sin(Math.PI*u)
    };
    const scale = mix(learner.w/50,.66,compact ? ease(u,0,.25) : u);
    const handoff = ease(u,0,.055)*(1-ease(u,.87,1));
    const separation = Math.hypot(learner.x-x,learner.y-y);
    const departure = handoff*(1-ease(separation,compact?23:36,compact?34:47));
    policy.style.color = 'rgba(255,255,255,'+(1-departure)+')';
    move(weights,x,y,scale);
    fade(weights,handoff);
    guide('B continues with v9',x,base,x,compact ? 1-u : 1);
  }

  function drawAges(t) {
    const {cells} = layout;
    // At v9, tokens from v9 are age zero and those from v0 are age nine.
    const last = cells.length-1;
    const step = clamp((t-agesAt-.45)/5.7)*last;
    const index = Math.floor(step);
    const column = last - index - ease(step-index,.35,1);
    const x = mix(cells[0].x,cells[last].x,column/last);
    guide(t<agesAt+1 ? 'B used several model versions' : 'Token age in model updates',x,cells[0].y-cells[0].h/2-6);
    spans.forEach(({age,item},i)=>{
      const reveal = clamp((i-column+.25)*4);
      age.style.opacity = reveal;
      const focus = clamp(1-Math.abs(column-i));
      item.style.setProperty('--focus',focus);
      age.style.transform = 'scale('+(1+.32*focus)+')';
    });
  }
  function drawMask(t) {
    const {cells} = layout;
    const edge = maskedCount * ease(t,maskAt+.6,duration-2);
    // Keep the leader on an excluded span, never between it and an eligible one.
    const column = Math.max(0, edge - 1);
    const x = mix(cells[0].x,cells.at(-1).x,column/(cells.length-1));
    guide('Mask if age > '+ageLimit, x, cells[0].y-cells[0].h/2-6);
    spans.forEach(({item},i)=>{
      item.style.setProperty('--mask',clamp(edge-i));
      item.style.setProperty('--focus',clamp(1-Math.abs(column-i))*.85);
    });
  }

  function drawScene(t) {
    if (!layout) return;
    const {questions:area,base,learner,buffer,cells,compact} = layout;
    const b = slowQuestion;
    const updated = t>=updateAt;
    fill(policy,'v'+(updated ? updatedVersion : updatedVersion-1));
    policy.classList.toggle('updated',updated);
    policy.style.color = '';
    for (const node of [packet,ticket,weights,pulse]) fade(node,0);
    drawSearches(t);
    drawBuffer(t);
    focusSearch(t);
    const tail = spans.at(-1);
    tail.item.style.setProperty('--written',ease(t,historyAt+1.9,agesAt+.45));
    tail.label.style.opacity = .3+.7*ease(t,historyAt+1.6,agesAt);
    for (const {item,age} of spans) {
      age.style.opacity = t>=maskAt ? 1 : 0;
      age.style.transform = '';
      item.style.setProperty('--focus',0);
      item.style.setProperty('--mask',0);
    }
    const moving = questions.find(q=>t>=q.depart && t<q.land+1);
    if (moving) passQuestion(t,moving);
    if (t<transfers[0].depart) {
      const x = mix(area.x,buffer.x,ease(t,questions[0].depart,questions[0].land));
      const text = t<4 ? 'Example · 8 questions per batch' : t<7 ? 'A · 4/4 rollouts finished'
        : t<13 ? 'B · 3/4 rollouts finished' : 'Four questions fill the buffer';
      guide(text,x,base,x,compact?ease(t,5,6.35):1);
    } else if (t<19.5) {
      transferQuestions(t,transfers[0]);
    } else if (t<transfers[1].depart) {
      const x = mix(learner.x,area.x,ease(t,19.5,21))+(buffer.x-area.x)*ease(t,22.1,23.6);
      const text = t<22.1 ? 'G, H and I start searching' : t<28.8 ? 'B is still searching' : 'The buffer fills again';
      guide(text,x,base,x,compact?ease(t,22.1,23.6):1);
    } else if (t<transfers[1].land) {
      transferQuestions(t,transfers[1]);
    } else if (t<syncAt) {
      guide('One full batch, one update',learner.x,base);
      arrive(learner,t,updateAt);
    } else if (t<resumeAt) drawSync(t);
    else if (t<b.ends[b.slow]) {
      const {slow} = layout;
      const x = slow.x + (.32+.18*ease(t,resumeAt,b.ends[b.slow]))*slow.w;
      guide('B continues with v9',x,base,x,compact?0:1);
      arrive({...slow,x,w:28},t,resumeAt-.1);
    } else if (t<historyAt) {
      const x = mix(layout.slow.x+layout.slow.w/2,buffer.x,ease(t,b.depart,b.land));
      guide('B joins the next batch',x,base,x,compact ? ease(t,b.depart,b.land) : 1);
    } else if (t<agesAt) {
      const dest = cells.at(-1);
      const x = mix(buffer.x,dest.x,ease(t,historyAt+1,agesAt));
      const pinOffset = mix(base-layout.openingMid,dest.y-dest.h/2-6-layout.detailMid,ease(t,historyAt,agesAt));
      const strength = 1-ease(t,historyAt,historyAt+.6)+ease(t,agesAt-.65,agesAt);
      guide('B used several model versions',x,layout.mid+pinOffset,x,strength);
    } else if (t<maskAt) drawAges(t);
    else drawMask(t);
  }

  // Chapter starts follow the actual transfers, model update and token history.
  const chapters = stages.filter(stage => stage.chapter);
  const strip = get('.film-chapters');
  for (const {at, chapter, short} of chapters) {
    const button = append(strip, 'button');
    button.type = 'button';
    button.dataset.start = at;
    button.dataset.short = short;
    button.textContent = chapter;
  }
  const showChapter = bindFilmChapters(card, duration, t => seek(t, true));
  let position = 0, visible = false, playing = !reduced.matches;
  function render(t) {
    const index = stageAt(t);
    drawScene(t);
    position = t;
    const currentChapter = showChapter(t);
    fill(clock, filmTime(t));
    slider.value = t;
    slider.setAttribute('aria-valuetext', filmTime(t) + ' of ' + filmTime(duration) + '. ' +
      chapters[currentChapter].chapter + '. ' + stages[index].caption);
  }

  let frame, previousTime;
  function tick(now) {
    const elapsed = Math.max(0, now - previousTime) / 1000;
    previousTime = now;
    if (position + elapsed >= duration) return seek(duration);
    render(position + elapsed);
    frame = requestAnimationFrame(tick);
  }
  function syncPlayback() {
    cancelAnimationFrame(frame);
    fill(play, playing ? 'Pause' : 'Play');
    play.setAttribute('aria-label', play.textContent + ' animation');
    if (playing && visible && !document.hidden) {
      previousTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function seek(t, resume = false) {
    playing = resume && !reduced.matches;
    render(t);
    syncPlayback();
  }
  play.addEventListener('click', () => {
    if (playing) return seek(position);
    if (position === duration) render(0);
    playing = true;
    syncPlayback();
  });
  bindTimeline(slider, seek);
  reduced.addEventListener('change', () => {
    if (reduced.matches) seek(position);
  });
  get('.async-caption').classList.add('visually-hidden');
  demo.hidden = controls.hidden = false;
  measure();
  const resize = new ResizeObserver(measure);
  for (const node of [demo,overview,detail]) resize.observe(node);
  document.fonts.ready.then(measure);
  render(0);
  syncPlayback();
  // Scrolling through the preceding training chart must not play the demo off screen.
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .5;
    syncPlayback();
  }, {threshold: .5}).observe(card);
  document.addEventListener('visibilitychange', syncPlayback);
})();
