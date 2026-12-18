// Opening scene of the evidence film. All poses are functions of the playhead
// so the same article can be followed into the graph, including on a seek.
function createAnchorFolderScene(svg,center,el){
  const scene=el(svg,'g',{class:'anchor-folders'});
  const subjects=[
    {x:102,name:'Gaming',type:'Publication',border:'#c3cbed',ink:'#53699a'},
    {x:280,name:'Architecture',type:'Person',border:'#aecfeb',ink:'#386b99'},
    {x:458,name:'Mathematics',type:'Person',border:'#abd9d5',ink:'#377c80'}
  ];
  const g=(p,x=0,y=0,a=0,s=1)=>el(p,'g',{transform:'translate('+x+' '+y+') rotate('+a+') scale('+s+')'});
  const box=(p,x,y,width,height,rx,fill,stroke='none',sw=1.3)=>el(p,'rect',{x,y,width,height,rx,fill,stroke,'stroke-width':sw});
  const path=(p,d,fill='none',stroke='none',sw=1.6)=>el(p,'path',{d,fill,stroke,'stroke-width':sw,'stroke-linejoin':'round','stroke-linecap':'round'});
  const line=(p,d,c,w=1.6)=>path(p,d,'none',c,w);
  const dot=(p,cx,cy,r,fill,stroke='none',sw=1.3)=>el(p,'circle',{cx,cy,r,fill,stroke,'stroke-width':sw});
  function label(p,y,value,cls){
    const n=el(p,'text',{x:0,y,class:cls,'text-anchor':'middle'});
    n.textContent=value;
    return n;
  }
  function pose(n,x,y,scale=1){n.setAttribute('transform','translate('+x+' '+y+') scale('+scale+')')}
  function fade(n,value){n.setAttribute('opacity',value)}
  function ease(t,a,b){const u=Math.min(1,Math.max(0,(t-a)/(b-a)));return u*u*(3-2*u)}
  function pulse(t,a,b,c){return ease(t,a,b)*(1-ease(t,b,c))}
  function mix(a,b,u){return a+(b-a)*u}

  function game(p,c,fill='none'){
    path(p,'M-24 8 Q-21 -4 -19 -9 C-16 -16 -9 -16 -5 -12 L5 -12 C10 -16 17 -16 20 -8 Q23 0 24 9 C25 16 19 18 15 13 L10 7 H-10 L-16 14 C-21 18 -26 15 -24 8Z',fill,c,2.25);
    line(p,'M-15.6 -2.2h9.4 M-10.9 -6.9v9.4',c,2.25);dot(p,10,.4,1.95,c);dot(p,15,-4.6,1.95,c);
  }
  function lines(p,x,y,widths,dy=7,c='#becee0',h=2.75){
    widths.forEach((w,j)=>box(p,x,y+j*dy,w,h,h/2,c));
  }
  // Small, original vector illustrations for each subject.
  function cover(p,i){
    const pal=[
      ['#efeffd','#d8d9f6','#a3ade5','#606cb6','#344779'],
      ['#e6f3ff','#b9ddfb','#6fafe4','#347bb5','#183f69'],
      ['#e0f5f3','#b5e5df','#73c2bb','#2c8b88','#185a61']][i];
    const [wash,light,mid,dark,deep]=pal;
    box(p,-44,-30,88,60,5,wash);
    if(i===0){
      dot(p,0,0,26,light);
      line(p,'M-33 -20v7m-3.5 -3.5h7M33 14v6m-3 -3h6',mid,1.7);
      dot(p,31,-14,2.5,mid);dot(p,-32,12,1.8,mid);
      const pad=g(p,0,0,-10,1.03);
      game(pad,deep,'#fff');
      line(pad,'M-4 2h3 M2 2h3',mid,1.5);
    }else if(i===1){
      dot(p,19,-11,12,light);
      path(p,'M-37 26V10L-7 -6V26Z',light);
      path(p,'M-20 26V-9L7 -24V26Z',dark);path(p,'M7 -24L23 -14V26H7Z',mid);
      for(let i=0;i<4;i++)line(p,'M'+(-16+6*i)+' '+(-8-i*3.3)+' V25',wash,1.4);
      for(let i=0;i<2;i++)line(p,'M'+(12+6*i)+' '+(-17+i*3.6)+' V25',dark,1.3);
      path(p,'M-2 26V11 L28 -2V26Z',light);path(p,'M28 -2L37 3V26H28Z',dark);
      for(let i=0;i<4;i++)line(p,'M'+(3+6*i)+' '+(12-i*2.5)+' V26',dark,1.25);
      line(p,'M-39 26H39',deep,1.65);
    }else{
      for(let i=-3;i<=3;i++)line(p,'M'+(10*i)+' -23v46',light,.68);
      for(let i=-2;i<=2;i++)line(p,'M-37 '+i*10+'h74',light,.68);
      line(p,'M-38 0H38M-19 -23V23',mid,1.2);
      line(p,'M-37 -13C-19 -13 -21 17 -3 17 S14 -17 36 -17',mid,2.6);
      line(p,'M-37 18C-21 18 -19 -17 -3 -17 S13 14 35 14',deep,2.35);
      dot(p,-3,-17,3,'#fff',deep,1.9);dot(p,23,11,2.35,deep);
    }
  }

  const pool=g(scene);
  const origin=el(scene,'g',{fill:'none',stroke:'#a7c2d0','stroke-width':.92});
  const halo=el(origin,'circle',{'stroke-dasharray':'1.84 4.6'});
  dot(origin,0,0,27.6,'#edf4f7','#d7e5eb',.92);

  const stacks=subjects.map(({x,name,type,border,ink},i)=>{
    const stack=g(pool,x);
    const sheets=[2,1].map(j=>{
      const sheet=g(stack,-8*j,206+6*j);
      box(sheet,-50,-61,104,126,9,j===2?'#f6f9fc':'#fff',border,1.25);
      lines(sheet,-37,-41,[45,71,59,31],9);
      box(sheet,-37,-1,75,40,3,'#edf4fb');
      return sheet;
    });
    label(stack,313,name,'article-subject');
    label(stack,334,type,'article-type');

    // Keep the selected article outside the pool so it survives the fade.
    const top=el(i===1?scene:stack,'g',{'data-paper':''});
    const face=g(top);
    const rim=box(face,-53,-64,106,128,9,'#fff',border,1.4);
    const content=g(face);
    cover(g(content,0,-25),i);
    lines(content,-43,15,[58],6,ink,4.5);
    lines(content,-43,28,[86,75,46],8,'#c7d7e5',3.2);
    return {stack,sheets,top,face,rim,content};
  });

  const chosen=stacks[1];
  chosen.top.setAttribute('class','drawn-page');
  const articleIcon=g(chosen.top);
  path(articleIcon,'M-41 -58 H27 L45 -40 V54 Q45 59 40 59 H-40 Q-45 59 -45 54 V-54 Q-45 -58 -41 -58 Z','white','#4c7b94',3.65);
  path(articleIcon,'M27 -57 V-42 Q27 -40 29 -40 H44','#e3ecf1','#9fb6c4',1.1);
  line(articleIcon,'M-24 -13 H13 M-24 2 H23 M-24 17 H9','#2b607c',3.5);

  let lastTime=-1,cue;
  return function drawStacks(seconds,conversion){
    const t=Math.min(seconds,6.6);
    fade(scene,1-conversion);
    fade(origin,ease(t,5.05,6.22)*(1-ease(seconds,7.1,7.85)));
    if(t===lastTime)return cue;
    lastTime=t;
    const pick=ease(t,2.05,2.85),lift=ease(t,2.45,3.94),travel=ease(t,4.80,6.36);
    fade(pool,1-ease(t,4.70,6.06));

    // Riffle from left to right before lifting a single Architecture article.
    const heights=stacks.map(({stack,sheets,top},i)=>{
      const start=.40+i*.30;
      for(const [k,sheet] of sheets.entries()){
        const j=2-k,delay=start+.09*j;
        pose(sheet,-8*j,206+6*j-(5-j)*pulse(t,delay,delay+.4,delay+.88));
      }
      const y=199-10*pulse(t,start,start+.45,start+1.25);
      if(i!==1){
        fade(stack,1-.24*pick);
        pose(top,6,y);
      }
      return y;
    });

    const x=mix(subjects[1].x+6,center[0],travel);
    const y=mix(heights[1]+3*pulse(t,2.02,2.36,2.81)-69*lift,center[1],travel);
    const scale=mix(1+.075*lift,.368,travel);
    pose(chosen.top,x,y,scale);
    chosen.rim.setAttribute('stroke',pick>.1?'#327fc0':subjects[1].border);
    chosen.rim.setAttribute('stroke-width',1.4+.6*pick);
    chosen.stack.classList.toggle('selected',pick>.1);
    // Match the cover to the page outline before revealing the folded corner.
    const fit=ease(t,5.08,5.68),fold=ease(t,5.65,6.06);
    chosen.face.setAttribute('transform','scale('+mix(1,90/106,fit)+' '+mix(1,117/128,fit)+')');
    fade(chosen.content,1-ease(t,5.24,5.72));
    fade(chosen.face,1-fold);
    fade(articleIcon,fold);
    pose(origin,x,y);
    halo.setAttribute('r',mix(23,51,ease(t,5.25,6.49))*.92);

    // Lock the pointer to the cover as it becomes the first page of the graph.
    const first=ease(t,.6,1.02),second=ease(t,1.03,1.49),lock=ease(t,1.52,2.16);
    const scan=values=>mix(mix(values[0],values[1],first),values[2],second);
    const scanX=scan(subjects.map(s=>s.x))+37,scanY=scan(heights)-64;
    const tipX=x+mix(31+26*ease(lift,0,.6),37*.368,travel);
    const tipY=y+mix(-64+14*ease(lift,.6,1),-47*.368,travel);
    const guideX=mix(mix(224,388,first),454,lift);
    cue={
      position:[mix(guideX,center[0]+75,travel),mix(97-19*lift,center[1]-48,travel)],
      target:[mix(scanX,tipX,lock),mix(scanY,tipY,lock)]
    };
    return cue;
  };
}
