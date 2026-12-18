// One continuous illustration. The anonymous neighborhood is schematic. The named
// relationships come from the paper's Fulham Town Hall example.

function createEvidenceDrawing(figure, idPrefix = '') {
  const svg = figure.querySelector('.graph-drawing');
  const ns = svg.namespaceURI;
  const openingOffset = 2;
  // Scale the four hops together, including the cue lead and the stagger between paths.
  const traceScale = .50;
  const traceStart = 28.15, hopInterval = 1.7 * traceScale;
  const traceCueStart = traceStart - .6 * traceScale;
  const enrichmentStart = traceStart + 4 * hopInterval;
  const probeDuration = 5.2;
  const firstContextClaim = enrichmentStart + 3.1;
  const secondContextClaim = enrichmentStart + probeDuration + .2;
  const revealGraph = secondContextClaim + 2.6;
  // Reserve seven seconds for the final reveal and reading the completed graph.
  const filmSeconds = Math.round(openingOffset + revealGraph + 7);
  const narrow = window.matchMedia('(max-width: 600px)');
  function element(parent, tag, attrs = {}) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    parent.append(node);
    return node;
  }
  function text(parent, x, y, value, cls, align = 'middle') {
    const node = element(parent, 'text', {x, y, class: cls, 'text-anchor': align});
    node.textContent = value;
    return node;
  }
  function move(el, [x,y], scale = 1) {
    el.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + scale + ')');
  }
  function fade(el, alpha) {
    el.setAttribute('opacity', alpha.toFixed(3));
  }
  const clamp = value => Math.max(0, Math.min(1, value));
  const range = (s, a, b) => clamp((s-a)/(b-a));
  function ease(s,a,b) {
    const u = range(s,a,b);
    return u*u*(3-2*u);
  }
  const mix = (a,b,u) => [a[0]+(b[0]-a[0])*u, a[1]+(b[1]-a[1])*u];
  const length = (a,b) => Math.hypot(b[0]-a[0],b[1]-a[1]);
  const defs = element(svg,'defs');
  function wash(name,top,bottom,radial=false) {
    const id=idPrefix+'evidence-'+name;
    const grad=element(defs,radial?'radialGradient':'linearGradient',
      radial?{id}:{id,x1:0,y1:0,x2:'.85',y2:1});
    element(grad,'stop',{offset:0,'stop-color':top,'stop-opacity':radial?0:1});
    if(radial)element(grad,'stop',{offset:'.66','stop-color':top,'stop-opacity':'.05'});
    element(grad,'stop',{offset:1,'stop-color':bottom,'stop-opacity':radial?'.29':1});
    svg.style.setProperty('--'+name,'url(#'+id+')');
  }
  wash('cue-fill','#345c7d','#193450');
  wash('neighbor-pulse','#92c4d6','#6eaec4',true);
  const pageIcon = element(defs,'g',{id:idPrefix+'film-page',fill:'none','stroke-linejoin':'round','stroke-linecap':'round'});
  element(pageIcon,'path',{d:'M-9 -12 H3 L9 -6 V12 H-9 Z M3 -12 V-6 H9',fill:'var(--page-fill,white)',stroke:'currentColor','stroke-width':1.4});
  element(pageIcon,'path',{d:'M-5 -2 H3 M-5 2 H5 M-5 6 H1',stroke:'currentColor','stroke-width':1.1});
  function pageGlyph(group) {
    return element(group,'use',{href:'#'+pageIcon.id});
  }
  const center=[260,183];
  const map=element(svg,'g',{class:'neighborhood-map'});
  const rings=element(map,'g',{class:'hop-rings'});
  const tracks=[43,86,126].map(r=>element(rings,'circle',{cx:center[0],cy:center[1],r,fill:'none'}));
  const front=element(rings,'circle',{cx:center[0],cy:center[1],r:1,class:'hop-front',fill:'none'});
  const wires=element(map,'g'), marks=element(map,'g'), labels=element(map,'g');
  const drawFolders=createAnchorFolderScene(svg,center,element,idPrefix);
  const focus=element(map,'g',{class:'selected-anchor'});
  move(focus,center);
  const anchorLabel=element(focus,'g',{class:'anchor-label'});
  element(anchorLabel,'path',{d:'M-7 13 L-16 26 H-21'});
  text(anchorLabel,-24,30,'Anchor','anchor-word','end');
  // Radius is hyperlink distance (all directions for collection). Same-ring
  // links and shared neighbors make this a subgraph, rather than a sampled tree.
  const nodes=[], edges=[];
  function node(position,depth,parent,start,order=0) {
    const group=element(marks,'g',{class:'map-page'});
    const halo=element(group,'circle',{r:10,class:'arrival-halo'});
    const page=element(group,'g',{class:'neighborhood-page',transform:'scale(.61)'});
    pageGlyph(page);
    const n={position,depth,parent,start,order,group,halo,page,point:position};
    nodes.push(n);
    return n;
  }
  const openArrow='M-4 -2.3 L0 0 L-4 2.3';
  const pathArrow='M-5.7 -3.25 L.45 0 L-5.7 3.25 Z';
  function edge(a,b,from=a,to=b) {
    const group=element(wires,'g');
    const line=element(group,'path',{class:'network-line',fill:'none'});
    const arrow=element(group,'path',{class:'network-arrow',d:openArrow,fill:'none'});
    const e={from,to,a,b,group,line,arrow};
    edges.push(e);
    return e;
  }
  const anchor=node(center,0,null,4.4);
  const bearings=[[-40,71,189],[-67,-14,36,89,137,172,218],[-84,-54,-23,4,32,61,93,125,158,188,218,246]];
  const distances=[43,86,126];
  const waveStarts=[6.15,7.5,8.9];
  const shells=[[anchor]];
  for(const [i,angles] of bearings.entries()) {
    const previous=shells[i];
    const shell=angles.map((deg,j)=>{
      const rad=deg*Math.PI/180, r=distances[i];
      const xy=[center[0]+r*Math.cos(rad),center[1]+r*Math.sin(rad)];
      const parent=previous.reduce((best,n)=>length(n.position,xy)<length(best.position,xy)?n:best);
      const n=node(xy,i+1,parent,waveStarts[i]+(j%3)*.13,j);
      if(j%2) edge(parent,n,parent,n);
      else edge(parent,n,n,parent);
      return n;
    });
    shells.push(shell);
  }
  const [,one,two,three]=shells;
  for(const [a,b] of [[one[0],one[1]],[one[1],two[4]],[two[0],two[6]],[two[2],two[3]],[two[5],three[8]],[three[1],three[2]],[three[6],three[7]]]){
    edge(a,b);
  }
  const pathCueStart=9.95;
  const firstPath=pathCueStart+.65;
  function extend(start, coordinates, offset) {
    let parent=start;
    return coordinates.map((point,i)=>{
      const n=node(point,4+i,parent,firstPath+offset+i*.60,i);
      edge(parent,n,i%2?parent:n,i%2?n:parent);
      parent=n;
      return n;
    });
  }
  const east=extend(three[2],[[422,114],[467,77],[511,95]],0);
  extend(three[9],[[100,188],[69,217],[42,207]],.30);
  extend(three[10],[[132,85],[103,96],[82,72]],.15);
  extend(three[7],[[158,299],[125,285]],.42);
  const southeast=extend(three[4],[[405,231],[452,240],[481,217]],.25);
  const architect=one[0], hall=two[1], kingwell=two[0], broom=three[2], banks=east[0];
  const boundaryMarks=[three[2],three[9],three[10],three[7],three[4]].map(n=>{
    const circle=element(marks,'circle',{cx:n.position[0],cy:n.position[1],r:9,class:'sampled-boundary',fill:'none'});
    return circle;
  });
  const alternatives=element(wires,'g',{class:'candidate-extensions'});
  for(const [origin,tip] of [[three[6],[234,340]],[three[11],[166,42]]]) {
    element(alternatives,'path',{d:'M'+origin.position.join(' ')+' L'+tip.join(' ')});
    element(alternatives,'circle',{cx:tip[0],cy:tip[1],r:4});
  }
  // Preserve node and edge identities through the three representations. The archived
  // example supplies the architecture and photography relationships.
  const church=two[6], wenham=three[10], johanna=east[1], werner=east[2];
  const irene=three[1], lallie=two[2], rita=three[4];
  const sideA=three[11], sideB=two[4], sideC=one[2], sideD=two[3], sideE=three[6];
  // Entity identities stay attached to their page coordinates. Only the
  // paths selected for the final illustration have a separate reading layout.
  const entities=[
    [wenham,['John Wenham'],[84,27]], [church,["St Paul’s Church,",'Hadley Wood'],[84,112]],
    [kingwell,['Albert Kingwell'],[84,195]], [architect,['George Edwards'],[84,275]],
    [werner,['Werner Kissling'],[287,27]], [johanna,['Johanna Kissling'],[287,112]],
    [banks,['Violet Banks'],[287,195]], [broom,['Christina Broom'],[287,275]],
    [hall,['Fulham Town Hall'],[189,361]], [irene,['Irene Barclay'],[475,322]],
    [lallie,['Lallie Charles'],[475,185]], [rita,['Rita Martin'],[475,83]],
    [sideA,[]], [sideB,[]], [sideC,[]], [sideD,[]], [sideE,[]]
  ];
  const namedOrFeatured=new Set(entities.map(([n])=>n));
  const otherPages=nodes.filter(n=>!namedOrFeatured.has(n));
  for(const n of otherPages)entities.push([n,[]]);
  for(const [n,lines,final] of entities) {
    n.final=final;
    n.lines=lines;
    n.card=element(marks,'g',{class:'entity-card','data-entity':lines.join(' ')});
    n.plate=element(n.card,'rect',{class:'entity-plate',rx:9});
    n.names=lines.map((line,i)=>text(n.card,n===hall?11:0,5+(i-(lines.length-1)/2)*17,line,'node-title'));
  }
  const answerIcon=element(hall.card,'g',{class:'answer-icon','aria-hidden':'true'});
  element(answerIcon,'circle',{r:6.2,fill:'none'});
  element(answerIcon,'circle',{r:2.5,stroke:'none',fill:'currentColor'});

  // depth is measured backward from the selected answer. Context edges remain
  // in the relationship graph while incoming paths are being traced.
  const relations=[];
  function relationship(from,to,word,depth,lane,finalLabel) {
    const link=edges.find(e=>(e.a===from&&e.b===to)||(e.a===to&&e.b===from))||edge(from,to);
    link.from=from; link.to=to;
    link.fact={depth,lane,finalLabel};
    if(finalLabel)link.label=text(labels,0,0,word,'relation-name',finalLabel[2]);
    if(lane!==undefined){
      from.card.setAttribute('data-path',lane);
      link.group.setAttribute('data-path',lane);
      link.label.setAttribute('data-path',lane);
    }
    link.trail=element(link.group,'path',{class:'backtrace-line',fill:'none',pathLength:1});
    link.dot=element(labels,'circle',{class:'backtrace-tip',r:4.1});
    if(lane!==undefined)link.dot.setAttribute('data-path',lane);
    relations.push(link);
    return link;
  }
  relationship(wenham,church,'served as curate at',4,0,[100,66,'start']);
  relationship(church,kingwell,'was designed by',3,0,[100,155,'start']);
  relationship(kingwell,architect,'was apprenticed to',2,0,[100,235,'start']);
  const proofEdge=relationship(architect,hall,'designed',1,0,[119,328,'end']);
  relationship(werner,johanna,'is the son of',4,1,[300,69,'start']);
  for(const [from,to,depth,y] of [[johanna,banks,3,154],[banks,broom,2,227]]){
    const link=relationship(from,to,'in GLEAN with',depth,1,[298,y,'start']);
    element(link.group,'title').textContent='Their work appeared in the GLEAN photography exhibition.';
  }
  relationship(broom,hall,'was photographed at',1,1,[254,329,'start']);
  // These are the first- and second-order context claims in the paper's example.
  // Discovery can travel against an arrow; the arrow always follows the claim.
  function supportingClaim(from,to,word,finalLabel,origin,at){
    const link=relationship(from,to,word,undefined,undefined,finalLabel);
    const neighbor=from===origin?to:from;
    link.context={origin,neighbor,at};
    link.contextStroke=element(link.group,'path',{class:'context-stroke',fill:'none'});
    link.group.dataset.context='true';
    link.label.classList.add('context-label');
    neighbor.card.dataset.context='true';
    neighbor.contextAt=at;
    return link;
  }
  supportingClaim(lallie,broom,'contemporary of',[442,241,'middle'],broom,firstContextClaim);
  const plaque=supportingClaim(broom,irene,'honored alongside',[433,281,'middle'],broom,firstContextClaim);
  element(plaque.group,'title').textContent='Christina Broom and Irene Barclay each received a blue plaque in 2024.';
  const sisters=supportingClaim(rita,lallie,'worked for',[463,139,'end'],lallie,secondContextClaim);
  element(sisters.group,'title').textContent='Rita Martin worked for her sister, Lallie Charles.';
  // These unlabeled branches illustrate the larger neighborhood. They are
  // never presented as named claims in the final illustration.
  for(const [a,b] of [[sideA,wenham],[church,sideA],[sideA,irene],[sideA,sideB],
                       [sideB,kingwell],[sideB,broom],[sideC,sideB],[sideC,sideD],
                       [sideD,architect],[sideD,sideE],[sideE,lallie],[rita,sideE]]) {
    const link=edges.find(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a))||edge(a,b);
    link.schematic=true;
  }
  // Some additional links in the anonymous neighborhood stand for supported
  // relations too. Keep the outlying branches visible in the same footprint.
  for(const e of edges){
    const onBranch=e.a.parent===e.b||e.b.parent===e.a;
    if(onBranch&&(otherPages.includes(e.a)||otherPages.includes(e.b)))e.schematic=true;
  }
  for(const edge of edges){
    if(edge.fact||edge.schematic){
      edge.claimStroke=element(edge.group,'path',{class:'claim-stroke',fill:'none',pathLength:1,'stroke-dasharray':1});
    }
  }
  // Every non-answer entity on the two paths is a root for context expansion.
  const roots=new Set(relations.filter(e=>e.fact.depth).map(e=>e.from));
  const probeLayer=element(map,'g',{class:'neighborhood-probes'});
  marks.before(probeLayer);
  const probes=[];
  for(const root of roots){
    const group=element(probeLayer,'g');
    const ring=element(group,'circle',{cx:root.position[0],cy:root.position[1],class:'probe-ring'});
    const nearby=edges.filter(e=>(e.context||e.schematic)&&(e.a===root||e.b===root)&&e.a!==hall&&e.b!==hall);
    const links=nearby.slice(0,2).map(e=>{
      const tip=(e.a===root?e.b:e.a).position;
      const ray=element(group,'path',{d:'M'+root.position.join(' ')+' L'+tip.join(' '),pathLength:1,class:'probe-ray'});
      const mark=element(group,'circle',{cx:tip[0],cy:tip[1],r:5.5,class:'probe-neighbor'});
      return {ray,mark};
    });
    probes.push({group,ring,links});
  }
  const sourcesOfAnswer=relations.filter(e=>e.fact.depth===1);
  const answerHalo=element(marks,'circle',{class:'answer-halo',fill:'none',r:0});
  move(answerHalo,hall.position);
  for(const link of sourcesOfAnswer) {
    link.incoming=element(labels,'circle',{r:4.1,class:'incoming-signal'});
    link.approach=element(link.group,'path',{class:'incoming-path',fill:'none',pathLength:1,'stroke-dasharray':1});
  }
  function measureEntities() {
    for(const [n] of entities) {
      const width=n.names.length?Math.ceil(Math.max(...n.names.map(label=>label.getComputedTextLength())))+18:10;
      n.half=[width/2+(n===hall?12:0),n.lines.length===1?14:21.5];
    }
  }
  function createLinkInspector() {
    const edgeFrame=element(map,'g',{class:'edge-frame'});
    marks.before(edgeFrame);
    const gap=length(architect.position,hall.position);
    const angle=Math.atan2(hall.position[1]-architect.position[1],hall.position[0]-architect.position[0])*180/Math.PI;
    edgeFrame.setAttribute('transform','translate('+architect.position.join(' ')+') rotate('+angle+')');
    element(edgeFrame,'rect',{x:-12,y:-12,width:gap+24,height:24,rx:5});
    // The highlighted original stays in the map while a copy opens below it.
    const leader=element(svg,'path',{class:'edge-leader',fill:'none','stroke-dasharray':'3 3'});
    const dock=element(svg,'g',{class:'edge-inspector'});
    element(dock,'rect',{x:24,y:255,width:512,height:62,rx:13,class:'document-paper'});
    const closeup=element(svg,'g',{class:'edge-closeup'});
    const enlargedLine=element(closeup,'path',{class:'closeup-arrow',fill:'none'});
    const claimSignal=element(closeup,'circle',{r:3.2,class:'claim-signal'});
    const hyperlink=element(closeup,'g',{class:'closeup-hyperlink'});
    const hyperlinkText=text(hyperlink,0,0,'hyperlink','hyperlink-label','start');
    const chain=element(hyperlink,'g',{fill:'none',stroke:'currentColor','stroke-width':1.6});
    element(chain,'rect',{x:-8,y:-3,width:10,height:6,rx:3});
    element(chain,'rect',{x:-2,y:-3,width:10,height:6,rx:3});
    const verbLabel=text(closeup,0,0,'designed','closeup-verb');
    const copies=[architect,hall].map(n=>{
      const g=element(closeup,'g',{class:'copied-endpoint'});
      const plate=element(g,'rect',{class:'closeup-plate',rx:7});
      const glyph=element(g,'g',{class:'closeup-page'});
      pageGlyph(glyph);
      const symbol=element(g,'rect',{x:-4.8,y:-4.8,width:9.6,height:9.6,rx:1.8,fill:'#66889a'});
      const name=text(g,8,5,n.lines[0],'closeup-name');
      return {g,plate,glyph,symbol,name};
    });

    let hyperlinkHalfWidth=0,verbHalfWidth=0;
    function measure() {
      const linkWidth=hyperlinkText.getComputedTextLength();
      hyperlinkHalfWidth=(linkWidth+21)/2;
      verbHalfWidth=verbLabel.getComputedTextLength()/2;
      const linkLeft=-hyperlinkHalfWidth;
      hyperlinkText.setAttribute('x',linkLeft+21);
      chain.setAttribute('transform',`translate(${linkLeft+8} -5) rotate(-40)`);
      copies.forEach(c=>{c.width=c.name.getComputedTextLength()/2+22;});
    }
    function draw(s,inspect,extract) {
      const closeInspector=ease(s,22.55,23.8);
      const dockIn=ease(s,13.35,14.75);
      const dockY=84+10*(1-dockIn);
      move(dock,[0,dockY]);
      fade(dock,dockIn*(1-closeInspector));
      const zoom=ease(s,13.75,15.2);
      const picking=inspect*(1-closeInspector);
      fade(edgeFrame,picking);
      fade(closeup,ease(s,13.72,14.12)*(1-closeInspector));
      const startPoints=[architect.position,hall.position];
      const ends=copies.map((copy,i)=>{
        const point=mix(startPoints[i],[i?438:120,286+dockY],zoom);
        // Grow a duplicate of each page symbol into a readable named endpoint.
        const width=8+(copy.width-8)*zoom;
        move(copy.g,point);
        copy.plate.setAttribute('x',-width); copy.plate.setAttribute('width',2*width);
        copy.plate.setAttribute('y',-13); copy.plate.setAttribute('height',26);
        fade(copy.plate,zoom);
        const inset=[(-width+13)*zoom,0];
        move(copy.glyph,inset,.60+.1*zoom);
        move(copy.symbol,inset);
        const entity=(i?hall:architect).semantic;
        fade(copy.glyph,1-entity); fade(copy.symbol,entity);
        fade(copy.name,ease(zoom,.58,1));
        return {point,width};
      });
      const [left,right]=ends;
      const span=length(left.point,right.point);
      const begin=mix(left.point,right.point,left.width/span);
      const end=mix(right.point,left.point,right.width/span);
      const heading=Math.atan2(end[1]-begin[1],end[0]-begin[0]);
      const wing=t=>[end[0]-6*Math.cos(heading+t),end[1]-6*Math.sin(heading+t)].join(' ');
      enlargedLine.setAttribute('d','M'+begin.join(' ')+' L'+end.join(' ')+' M'+wing(.5)+' L'+end.join(' ')+' L'+wing(-.5));
      const readAlong=ease(s,16.85,18.25);
      move(claimSignal,mix(begin,end,readAlong));
      fade(claimSignal,Math.sin(Math.PI*readAlong));
      const mid=mix(begin,end,.5);
      move(hyperlink,[mid[0],mid[1]-6]);
      positionText(verbLabel,mid[0],mid[1]-6);
      fade(hyperlink,zoom*(1-ease(extract,0,.52)));
      fade(verbLabel,zoom*ease(extract,.48,1));
      const pin=mix(startPoints[0],startPoints[1],.5);
      const tip=[mid[0],mid[1]-22];
      leader.setAttribute('d','M'+pin.join(' ')+' C'+(pin[0]+74)+' '+(pin[1]+22)+' '+(tip[0]+70)+' '+(tip[1]-26)+' '+tip.join(' '));
      fade(leader,picking*zoom);
      const originalTip=mix(mid,end,.64*zoom);
      originalTip[1]-=2*zoom;
      const reading=ease(s,14.35,15.2)*(1-ease(s,18.98,19.83));
      const morph=ease(s,17.1,17.65);
      const labelHalfWidth=hyperlinkHalfWidth+(verbHalfWidth-hyperlinkHalfWidth)*morph;
      return {
        position:mix([435,101],[437,319],zoom),
        target:mix(originalTip,[mid[0]+labelHalfWidth+4,mid[1]-9.2],reading)
      };
    }
    return {measure,draw};
  }
  const usingMarginNotes=figure.classList.contains('margin-notes-film');
  const linkInspector=usingMarginNotes?null:createLinkInspector();

  // One persistent caption moves between stages and fits each new label.
  const guide=element(svg,'g',{class:'action-guide'});
  const guideLine=element(guide,'path',{class:'caption-leader'});
  const guideHalo=element(guide,'circle',{r:6.7,class:'caption-halo'});
  const guidePoint=element(guide,'circle',{r:3.3,class:'caption-point'});
  const caption=element(guide,'g',{class:'action-badge'});
  const plate=element(caption,'rect',{class:'action-badge-back',y:-19.5,height:28.5,rx:8});
  const guideText=text(caption,0,0,'','graph-cue');
  let captionHalfWidth=0;

  const claimMidpoint=mix(architect.position,hall.position,.5);
  const claimLabel=[claimMidpoint[0],claimMidpoint[1]-17];
  const claimCue=[claimLabel[0],claimLabel[1]-37];
  const claimTip=[claimLabel[0],claimLabel[1]-22];
  function createMarginNotes() {
    const notes=element(svg,'g',{class:'edge-notes','aria-hidden':true});
    guide.insertBefore(notes,guideHalo);
    for(const [node,dx,dy,width,align] of [
      [architect,-26,43,-85,'end'],[hall,22,52,83,'start']
    ]) {
      const [x,y]=node.position;
      element(notes,'path',{class:'note-rule',d:`M${x} ${y} l${dx} ${dy} h${width}`});
      text(notes,x+dx+Math.sign(dx)*4,y+dy-6,node.lines[0],'note-entity',align);
    }
    const predicate=text(notes,...claimLabel,'hyperlink','note-relation');
    const underline=element(notes,'line',{class:'note-underline',y1:claimLabel[1]+3,y2:claimLabel[1]+3,pathLength:1,'stroke-dasharray':1});
    // Keep the two selected marks and their edge at full contrast as the rest of the map fades.
    [proofEdge.group,architect.group,hall.group,architect.card,hall.card].forEach((mark,i)=>{
      mark.id=idPrefix+'claim-mark-'+i;
      element(notes,'use',{href:'#'+mark.id});
    });
    return (seconds,extracted)=>{
      const amount=ease(seconds,13.2,14.7)*(1-ease(seconds,22.2,23.6));
      fade(notes,amount);
      svg.style.setProperty('--note-map-opacity',1-.68*amount);
      svg.style.setProperty('--note-folder-opacity',1-.6*amount);
      const label=extracted>.5?proofEdge.label.textContent:'hyperlink';
      if(predicate.textContent!==label){
        predicate.textContent=label;
        const halfWidth=predicate.getComputedTextLength()/2;
        underline.setAttribute('x1',claimLabel[0]-halfWidth);
        underline.setAttribute('x2',claimLabel[0]+halfWidth);
      }
      underline.setAttribute('stroke-dashoffset',1-ease(extracted,.5,1));
      fade(underline,extracted>.5?1-ease(seconds,18.55,18.95):0);
    };
  }
  const drawNotes=usingMarginNotes?createMarginNotes():null;

  function drawGuide(s,stages) {
    let i=0;
    while(i+1<stages.length && s>=stages[i+1].at)i++;
    const current=stages[i], previous=stages[Math.max(0,i-1)];
    const travel=ease(s,current.at+.18,current.at+current.travel);
    const position=mix(previous.position,current.position,travel);
    const target=mix(previous.target,current.target,travel);
    const change=ease(s,current.at,current.at+.32);
    const label=change<.5?previous.label:current.label;
    if(guideText.textContent!==label || !captionHalfWidth){
      guideText.textContent=label;
      captionHalfWidth=guideText.getComputedTextLength()/2+12.5;
      plate.setAttribute('x',-captionHalfWidth);
      plate.setAttribute('width',2*captionHalfWidth);
    }
    const x=Math.max(captionHalfWidth+8,Math.min(svg.viewBox.baseVal.width-captionHalfWidth-8,position[0]));
    move(caption,[x,position[1]]);
    fade(guideText,i===0?1:1-.2*Math.sin(Math.PI*change));

    // The opaque caption masks its end of the leader, keeping the join flush
    // with the rounded edge at every angle.
    const y=position[1]-5.25;
    const reach=(target[0]-x)*.42;
    guideLine.setAttribute('d',`M${x} ${y} C${x+reach} ${y},${target[0]-reach*.45} ${target[1]},${target[0]} ${target[1]}`);
    move(guideHalo,target);
    guidePoint.setAttribute('cx',target[0]);
    guidePoint.setAttribute('cy',target[1]);
  }

  const keyframes=[
    [0,'Wikipedia pages','','page','none'],
    [5.85,'Web page','Hyperlink','page','link'],
    [19.35,'Entity','Hyperlink','entity','link'],
    [20.95,'Entity','Supported relationship','entity','claim']
  ];
  const legend=figure.querySelector('.graph-legend');
  const evidenceKey=figure.querySelector('.evidence-key');
  const contextKey=evidenceKey.querySelector('[data-context-key]');
  const nodeMeaning=legend.querySelector('[data-node-key]'), edgeMeaning=legend.querySelector('[data-edge-key]');
  const updateText=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
  function positionText(el,x,y) {el.setAttribute('x',x);el.setAttribute('y',y);}
  function traceTiming(link,seconds) {
    if(!link.fact.depth)return 0;
    const begins=traceStart+(link.fact.depth-1)*hopInterval+link.fact.lane*.1*traceScale;
    return ease(seconds,begins,begins+1.1*traceScale);
  }
  const furthestHop=Math.max(...relations.map(e=>e.fact.depth||0));
  const hopLabel=n=>n===1?'1 hop':n+' hops';
  function trimEdge(n,unit) {
    // Slide the arrow attachment from the page glyph onto the boundary of the entity card.
    const extent=n.half || [0,0];
    const inset=Math.min((extent[0]+3)/Math.max(.001,Math.abs(unit[0])),
                         (extent[1]+3)/Math.max(.001,Math.abs(unit[1])));
    return 8+(inset-8)*n.cardScale;
  }
  let lastPhase=-1, lastProgress=0;
  function draw(progress) {
    lastProgress=progress;
    const elapsed=filmSeconds*progress;
    // The approved folder opening gets its full draw and landing before the first hop.
    const s=elapsed-openingOffset;
    let phase=0;
    while(phase+1<keyframes.length&&s>=keyframes[phase+1][0])phase++;
    if(lastPhase!==phase) {
      const [,node,edge,nodeIcon,edgeIcon]=keyframes[phase];
      nodeMeaning.textContent=node; edgeMeaning.textContent=edge;
      legend.dataset.node=nodeIcon; legend.dataset.edge=edgeIcon;
      lastPhase=phase;
    }

    const inspect=ease(s,13.15,14.65);
    const extract=ease(s,17.1,17.65);
    const conversion=ease(s,19.2,21);
    // Two incoming claims converge before the shared target is selected.
    const converge=ease(s,23,23.65)*(1-ease(s,26.1,27.5));
    const choose=ease(s,25.3,26.05);
    const settle=ease(s,25.28,26.64);
    answerHalo.setAttribute('r',8+13*settle);
    fade(answerHalo,Math.sin(Math.PI*settle));
    const isolate=ease(s,revealGraph-.35,revealGraph+1.55);
    const compose=ease(s,revealGraph+.15,revealGraph+3.15);
    // Use the playhead for the color change so seeking and pausing keep the same frame.
    const washProgress=ease(s,revealGraph-.1,revealGraph+1.9);
    marks.style.setProperty('--node-wash', (100*washProgress).toFixed(2)+'%');
    const roleKeyVisible=s>=traceCueStart;
    svg.classList.toggle('show-edge-roles',roleKeyVisible);
    legend.hidden=roleKeyVisible;
    evidenceKey.hidden=!roleKeyVisible;
    contextKey.hidden=s<=firstContextClaim;
    const openingCue=drawFolders(elapsed,conversion);
    fade(focus,ease(s,5.35,5.9)*(1-conversion));
    const pathCue=ease(s,pathCueStart,pathCueStart+.18)*(1-ease(s,13.2,13.65));
    const extending=pathCue*ease(s,firstPath-.24,firstPath+.04);
    for(const mark of boundaryMarks)fade(mark,extending);
    fade(alternatives,extending*(1-.72*ease(s,11.5,12.85)));

    for(const [i,track] of tracks.entries()) {
      fade(track,ease(s,waveStarts[i]-.35,waveStarts[i]+.35)*(1-conversion));
    }
    const waveIndex=s<waveStarts[1]-.32?0:s<waveStarts[2]-.32?1:2;
    const wave=range(s,waveStarts[waveIndex]-.32,waveStarts[waveIndex]+.75);
    const previousRadius=waveIndex?distances[waveIndex-1]:8;
    const radius=previousRadius+(distances[waveIndex]-previousRadius)*wave;
    front.setAttribute('r',radius);
    fade(front,Math.sin(Math.PI*wave)*.76);
    for(const n of nodes) {
      const grow=n===anchor?1:ease(s,n.start,n.start+.75);
      const normal=n.parent?mix(n.parent.position,n.position,grow):center;
      n.point=normal;
      const onset=19.05+n.position[0]/700;
      n.semantic=ease(s,onset,onset+.98);
      if(n.final)n.point=mix(n.point,n.final,compose);
      const arrival=Math.sin(Math.PI*range(s,n.start,n.start+.94));
      move(n.group,n.point);
      fade(n.group,n===anchor?0:grow*(1-n.semantic));
      fade(n.halo,arrival*.65);
      n.halo.setAttribute('r',6+6*arrival);
      n.group.setAttribute('class','map-page '+(n.depth>3?'remote':'local'));
      n.cardScale=0;
      if(!n.card)continue;
      // Reveal names only after the selected paths have spread into reading order.
      n.cardScale=n.final?compose:0;
      move(n.card,n.point);
      const background=1-.53*ease(s,traceStart,enrichmentStart);
      const contextEmphasis=n.contextAt?ease(s,n.contextAt,n.contextAt+.95):1;
      const visibility=n.final?background+(1-background)*contextEmphasis:(1-isolate)*background;
      const feedsAnswer=n===hall||n===architect||n===broom;
      fade(n.card,n.semantic*visibility*(feedsAnswer?1:1-.42*converge));
      const isAnswer=n===hall;
      const base=isAnswer?4.8+2.4*choose:4.8;
      const w=base+(n.half[0]-base)*n.cardScale, h=base+(n.half[1]-base)*n.cardScale;
      n.plate.setAttribute('rx',1.8+14.2*n.cardScale);
      n.plate.setAttribute('x',-w); n.plate.setAttribute('y',-h);
      n.plate.setAttribute('width',2*w); n.plate.setAttribute('height',2*h);
      const nameOpacity=ease(n.cardScale,.55,1);
      for(const label of n.names)fade(label,nameOpacity);
      if(isAnswer){
        move(answerIcon,[18-w,0]);
        fade(answerIcon,nameOpacity);
      }
      n.card.classList.toggle('is-answer',isAnswer&&choose>0);
    }
    const following=ease(s,27.8,28.48);
    const traceDepth=Math.min(furthestHop,1+Math.floor(Math.max(0,s-traceStart)/hopInterval));
    for(const e of edges) {
      const start=e.from.point,end=e.to.point;
      const distance=length(start,end);
      const unit=distance>0?[(end[0]-start[0])/distance,(end[1]-start[1])/distance]:[0,0];
      const near=trimEdge(e.from,unit),far=trimEdge(e.to,unit);
      const startTime=Math.max(e.a.start,e.b.start);
      const isProof=e===proofEdge;
      const edgeStart=20.65+(e.from.position[0]+e.to.position[0])/1800;
      const semantic=ease(s,edgeStart,edgeStart+1.1);
      const documented=e.fact!==undefined;
      const keep=documented?1:e.schematic?1-isolate:1-semantic;
      const opacity=ease(s,startTime,startTime+.7)*keep*(e.incoming?1:1-.66*converge);
      fade(e.group,distance<near+far+1?0:opacity);
      const a=mix(start,end,Math.min(.49,near/(distance||1)));
      const b=mix(end,start,Math.min(.49,far/(distance||1)));
      const d='M'+a.join(' ')+' L'+b.join(' ');
      e.line.setAttribute('d',d);
      if(e.claimStroke){
        e.claimStroke.setAttribute('d',d);
        e.claimStroke.setAttribute('stroke-dashoffset',1-semantic);
        fade(e.claimStroke,Math.sin(Math.PI*semantic));
      }
      e.arrow.setAttribute('transform','translate('+b.join(' ')+') rotate('+Math.atan2(unit[1],unit[0])*180/Math.PI+')');
      const asClaim=(documented||e.schematic)&&(semantic>.35||isProof&&extract>.55);
      const traced=documented?traceTiming(e,s):0;
      const direct=documented&&e.fact.depth===1;
      const emphasis=traced>0||direct&&choose>.15;
      const remote=Math.max(e.a.depth,e.b.depth)>3;
      const inspecting=isProof&&inspect>.1&&s<22.85;
      const converging=direct&&converge>.5&&s>=25.32;
      e.group.setAttribute('class','map-edge '+(asClaim?'fact':remote?'remote':'local')+(emphasis?' emphasized':'')+(inspecting?' inspecting':'')+(converging?' converging':''));
      if(e.schematic){
        const ink=1-semantic*(.25+.4*following);
        fade(e.line,ink); fade(e.arrow,ink);
      }
      if(!documented)continue;
      const midway=mix(a,b,.5);
      const f=e.fact;
      const discovery=e.context?ease(s,e.context.at,e.context.at+.95):0;
      if(e.context){
        const {origin,neighbor}=e.context;
        const [source,tip]=e.from===origin?[a,b]:[b,a];
        e.contextStroke.setAttribute('d','M'+source.join(' ')+' L'+mix(source,tip,discovery).join(' '));
        fade(e.contextStroke,discovery>0?1:0);
        e.group.classList.toggle('context-kept',discovery>0);
        neighbor.card.classList.toggle('context-kept',discovery>.6);
      }
      if(e.label){
        positionText(e.label,...mix(midway,f.finalLabel,compose));
        fade(e.label,ease(compose,.76,1));
      }
      e.trail.setAttribute('d','M'+b.join(' ')+' L'+a.join(' '));
      e.trail.setAttribute('stroke-dasharray','1');
      e.trail.setAttribute('stroke-dashoffset',1-traced);
      fade(e.trail,traced>0?1:0);
      // Keep the arrowheads facing the answer. The colored overlay grows in reverse.
      const unvisited=1-following*(1-traced)*.62;
      fade(e.line,unvisited*(1-discovery)*(1-traced));
      fade(e.arrow,Math.max(unvisited,discovery));
      if(f.lane!==undefined) {
        e.from.card.classList.toggle('is-traced',traced>.75);
        const highlighted=roleKeyVisible&&emphasis;
        e.group.classList.toggle('is-traced',highlighted);
        e.arrow.setAttribute('d',highlighted?pathArrow:openArrow);
      }
      if(direct){
        const start=23.45+f.lane*.28;
        const arrival=ease(s,start,start+1.55);
        e.approach.setAttribute('d',d);
        e.approach.setAttribute('stroke-dashoffset',1-arrival);
        fade(e.approach,converge);
        move(e.incoming,mix(a,b,arrival));
        fade(e.incoming,Math.sin(Math.PI*arrival));
      }
      const traceTip=mix(b,a,traced);
      move(e.dot,traceTip);
      fade(e.dot,Math.sin(Math.PI*traced)>.01?1:0);
    }
    const probeProgress=range(s,enrichmentStart,enrichmentStart+probeDuration);
    const probeLight=ease(probeProgress,0,.09)*(1-ease(probeProgress,.83,1));
    // Repeat the outward pulse while the neighboring links stay visible.
    const pulse=(probeProgress*2)%1;
    const ringOpacity=ease(pulse,0,.12)*(1-ease(pulse,.78,1));
    for(const probe of probes){
      fade(probe.group,probeLight*.72);
      if(probeLight===0)continue;
      probe.ring.setAttribute('r',7+8*ease(pulse,0,1));
      probe.ring.style.opacity=ringOpacity;
      for(const {ray,mark} of probe.links){
        ray.setAttribute('stroke-dashoffset',1-ease(probeProgress,.04,.48));
        fade(mark,ease(probeProgress,.24,.48));
      }
    }
    const detail=linkInspector?.draw(s,inspect,extract);
    if(drawNotes)drawNotes(s,extract);
    // Keep the caption near the work. The three readings of the enlarged edge
    // use one stationary position; only the tip moves to the relevant mark.
    // Follow the ring once it clears the anchor page's top edge.
    const cueRadius=Math.max(23,radius);
    const ringTip=[center[0]+cueRadius*.24,center[1]-cueRadius*.97];
    const branchTip=east.reduce((tip,n)=>mix(tip,n.position,ease(s,n.start,n.start+.75)),three[2].position);
    const inspector=usingMarginNotes?claimCue:[437,319];
    const closeupEdge=detail?.target??claimTip;
    const entityTip=usingMarginNotes?hall.point:southeast[1].point;
    const relationTip=usingMarginNotes?claimMidpoint:mix(southeast[0].point,southeast[1].point,.55);
    const answerTip=hall.point;
    const selectionTip=[answerTip[0]+13,answerTip[1]+2];
    const contextTarget=mix(broom.point,lallie.point,ease(s,firstContextClaim,firstContextClaim+.95));
    const lowerRight=[438,297];
    drawGuide(s,[
      {at:-2, travel:.5, label:'Sample one Wikipedia page', ...openingCue},
      {at:.35, travel:.45, label:'Select an anchor', ...openingCue},
      {at:3.3, travel:.45, label:'Anchor page', ...openingCue},
      {at:5.32, travel:1.1, label:`Follow hyperlinks to grow the ego graph · ${hopLabel(waveIndex+1)}`,
        position:[center[0]+68,center[1]-cueRadius-32], target:ringTip},
      {at:pathCueStart-.18, travel:.65, label:'Sample longer paths', position:[434,50], target:branchTip},
      {at:12.64, travel:.82, label:'Inspect this hyperlink',
        position:detail?.position??inspector, target:closeupEdge},
      {at:usingMarginNotes?16.05:16.65, travel:.55, label:'Extract a factual claim', position:inspector, target:closeupEdge},
      {at:18.95, travel:.95, label:'Pages become entities', position:inspector, target:[entityTip[0],entityTip[1]+6]},
      {at:20.67, travel:.55, label:'Links become relationships', position:inspector, target:relationTip},
      {at:usingMarginNotes?23.8:22.6, travel:.9, label:'Select a reference answer', position:lowerRight, target:selectionTip},
      {at:traceCueStart, travel:.8, label:`Trace backward · ${hopLabel(traceDepth)}`, position:lowerRight, target:answerTip},
      {at:enrichmentStart-.24, travel:.8, label:'Explore neighboring entities', position:[368,343], target:contextTarget},
      {at:firstContextClaim-.16, travel:.8, label:'Add supporting context', position:[368,343], target:contextTarget},
      {at:revealGraph, travel:1.26, label:'Evidence graph',
        position:mix([368,343],[280,406],compose),
        target:mix(contextTarget,[answerTip[0],answerTip[1]+hall.half[1]+3],compose)}
    ]);
    // During traceback both illuminated paths are equally relevant.
    const tracing=ease(s,27.2,27.65)*(1-ease(s,enrichmentStart+.35,enrichmentStart+.85));
    const leaderOpacity=(1-compose)*(1-tracing);
    fade(guideLine,leaderOpacity);
    fade(guideHalo,leaderOpacity);
    fade(guidePoint,leaderOpacity);
  }
  svg.removeAttribute('hidden');figure.querySelector('.graph-poster').hidden=true;
  function remeasure(){
    if (!svg.getClientRects().length) return;
    measureEntities();
    captionHalfWidth=0;
    linkInspector?.measure();
    draw(lastProgress);
  }
  remeasure();
  document.fonts.ready.then(remeasure);
  narrow.addEventListener('change',remeasure);
  new ResizeObserver(remeasure).observe(svg);
  return {duration:filmSeconds, draw};
}

function playEvidenceFilm(figure,idPrefix='') {
  const {duration:filmSeconds,draw}=createEvidenceDrawing(figure,idPrefix);
  figure.querySelector('.film-duration').textContent=filmTime(filmSeconds);
  figure.querySelector('.film-timeline').hidden=false;
  const showChapter=bindFilmChapters(figure,filmSeconds,t=>playback.jumpTo(t+.001));
  const playback=playFigure(figure,filmSeconds*1000,progress=>{
    showChapter(filmSeconds*progress);
    draw(progress);
  },{repeat:false,still:figure.classList.contains('margin-notes-film')?0:1});
}
const originalFilm = document.getElementById('graph-film-title');
for (const filmHost of document.querySelectorAll('[data-overview-film], [data-short-film]')) {
  const film = originalFilm.cloneNode(true);
  film.removeAttribute('id');
  filmHost.replaceChildren(film);
  if (filmHost.hasAttribute('data-short-film')) playEvidenceFilm(film, 'short-pipeline-');
}
const graphStageHost = document.querySelector('[data-graph-stages]');
if (graphStageHost) {
  const graph = originalFilm.cloneNode(true);
  graph.removeAttribute('id');
  graph.querySelector('.film-timeline').remove();
  graphStageHost.prepend(graph);
}
const notesHost=document.getElementById('evidence-margin-notes');
if(notesHost){
  // Clone before initializing the original so each player owns its SVG IDs and clock.
  const notesFilm=originalFilm.cloneNode(true);
  notesFilm.id='margin-notes-film';
  notesFilm.classList.add('margin-notes-film');
  notesFilm.setAttribute('aria-label','Evidence graph construction with margin notes');
  notesHost.append(notesFilm);
  notesHost.hidden=false;
  playEvidenceFilm(notesFilm,'notes-');
}
if (originalFilm && !originalFilm.closest('dialog')) playEvidenceFilm(originalFilm);
