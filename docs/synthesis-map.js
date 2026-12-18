(() => {
  const root = document.getElementById('synthesis-map');
  const stage = root.querySelector('.composition');
  const branches = stage.querySelectorAll('.to-generator');
  const enlarged = document.getElementById('map-enlarged-loop');
  const title = enlarged.querySelector('h3');
  const tip = root.querySelector('.tip');
  let placeholder = null;

  function branchPath(x, y, width, rise, clearance) {
    const run = Math.min(width * .63, clearance);
    const scale = Math.min(1, run / 67);
    const firstX = 11 * scale;
    const firstY = 0;
    const straightLength = Math.hypot(run - firstX, rise - firstY);
    const tangentX = (run - firstX) / straightLength;
    const tangentY = (rise - firstY) / straightLength;
    const near = Math.min(17 * scale, straightLength / 3);
    const far = Math.min(23 * scale, straightLength / 3, (width - run) * .79);
    // Both quadratics meet the long middle segment tangentially.
    return [
      `M${x} ${y}`,
      `Q${x+firstX} ${y+firstY} ${x+firstX+tangentX*near} ${y+firstY+tangentY*near}`,
      `L${x+run-tangentX*far} ${y+rise-tangentY*far}`,
      `Q${x+run} ${y+rise} ${x+run+far} ${y+rise}`,
      `H${x+width}`
    ].join(' ');
  }

  function positionLines() {
    if (placeholder) return;
    const graphGroup = stage.querySelector('.shared');
    const artwork = stage.querySelector('.cirrus-column');
    const fork = stage.querySelector('.fork');
    const feed = stage.querySelector('.feed');
    const loops = [...stage.querySelectorAll('.loop')];
    graphGroup.style.transform = '';
    if (!fork.getClientRects().length) return;
    const frame=stage.getBoundingClientRect();
    const targets=loops.map(loop=>{
      const b=loop.querySelector('[data-key="generator"] .node-label').getBoundingClientRect();
      return [b.left-frame.left-5,(b.top+b.bottom)/2-frame.top];
    });
    const mid=(targets[0][1]+targets[1][1])/2;
    const graph=artwork.getBoundingClientRect();
    graphGroup.style.transform='translateY('+(mid+frame.top-(graph.top+graph.bottom)/2)+'px)';
    const x0=graph.right-frame.left+1;
    const gap=loops[0].getBoundingClientRect().left-graph.right;
    const split=x0+Math.min(14,gap*.2);
    feed.setAttribute('d','M'+x0+' '+mid+'H'+split);
    fork.setAttribute('cx',split);
    fork.setAttribute('cy',mid);

    // Bound both mirrored exits by the tighter text clearance in either lane.
    const height=(targets[1][1]-targets[0][1])/2;
    const boxes=loops.flatMap(loop=>[...loop.querySelectorAll('.loop-heading h3,.loop-purpose')].map(el=>el.getBoundingClientRect()));
    let bendLimit=Infinity;
    for (const b of boxes) {
      const y1=b.top-frame.top-5-mid, y2=b.bottom-frame.top+5-mid;
      if (y1>height || y2 < -height) continue;
      const fraction=Math.min(1,Math.max(Math.abs(y1),Math.abs(y2))/height);
      if (fraction>0) bendLimit=Math.min(bendLimit,(b.left-frame.left-split-5)/fraction);
    }
    targets.forEach(([endX,endY],i)=>{
      branches[i].setAttribute('d',branchPath(split,mid,endX-split,endY-mid,Math.max(2,bendLimit)));
    });
  }
  const observer = new ResizeObserver(positionLines);
  observer.observe(stage);
  document.fonts.ready.then(positionLines);
  window.addEventListener('load', positionLines);

  stage.querySelectorAll('.loop').forEach((loop, index) => {
    const highlight = () => branches[index].classList.toggle('highlight',
      loop.matches(':focus-within') || (matchMedia('(hover:hover)').matches && loop.matches(':hover')));
    for (const event of ['focusin','focusout','pointerenter','pointerleave']) {
      loop.addEventListener(event, () => requestAnimationFrame(highlight));
    }
    loop.querySelector('.expand-loop').addEventListener('click',()=>{
      const ring = loop.querySelector('.ring');
      const box = ring.getBoundingClientRect();
      placeholder = document.createElement('div');
      placeholder.className = 'ring';
      placeholder.style.height = box.height + 'px';
      ring.replaceWith(placeholder);
      title.textContent = loop.querySelector('h3').textContent;
      enlarged.append(ring,tip);
      enlarged.showModal();
    });
  });
  enlarged.addEventListener('close',()=>{
    if (!placeholder) return;
    placeholder.replaceWith(enlarged.querySelector('.ring'));
    placeholder = null;
    root.append(tip);
    positionLines();
  });
  enlarged.querySelector('.close').addEventListener('click',()=>enlarged.close());
  enlarged.addEventListener('click',event=>{
    if (event.target !== enlarged) return;
    const r = enlarged.getBoundingClientRect();
    if (event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) enlarged.close();
  });

  const modules = [...stage.querySelectorAll('.ring [data-key]')];
  let pinned, pointer, focused, active;

  function paint() {
    active = pointer || focused || pinned;
    for (const el of modules) el.classList.toggle('active', el === active);
    tip.hidden = !active;
    if (!active) return;
    tip.textContent = document.getElementById(active.getAttribute('aria-describedby')).textContent;
    const anchor = active.getBoundingClientRect(), box = tip.getBoundingClientRect();
    const left = anchor.left + (anchor.width - box.width) / 2;
    tip.style.left = Math.max(8, Math.min(innerWidth - box.width - 8, left)) + 'px';
    tip.style.top = (anchor.bottom + box.height + 6 < innerHeight ? anchor.bottom + 5 : anchor.top - box.height - 5) + 'px';
  }
  function reset() { pinned = pointer = focused = null; paint(); }
  for (const el of modules) {
    el.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { pointer = el; paint(); } });
    el.addEventListener('pointerleave', () => { if (pointer === el) { pointer = null; paint(); } });
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) { focused = el; paint(); } });
    el.addEventListener('blur', () => { if (focused === el) focused = null; if (pinned === el) pinned = null; paint(); });
    el.addEventListener('click', () => { pinned = pinned === el ? null : el; pointer = focused = null; paint(); });
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') reset();
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pinned = el; paint(); }
    });
  }
  document.addEventListener('pointerdown', e => { if (!e.target.closest('[data-key]')) reset(); });
  addEventListener('resize', () => { if (active) paint(); });
  addEventListener('scroll', () => { if (active) paint(); }, { passive:true });


  const dialog = root.querySelector('#map-loop-film');
  const graphFilm = dialog.querySelector('.graph-film');
  const loopPlayer = dialog.querySelector('.synthesis-player');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let activePanel;
  let opener;
  let origin;

  for (const button of root.querySelectorAll('.watch-loop')) {
    button.addEventListener('click', () => {
      const kind = button.dataset.film;
      const isGraph = kind === 'graph';
      opener = button;
      origin = {top:window.scrollY, left:window.scrollX, behavior:'instant'};
      graphFilm.hidden = !isGraph;
      loopPlayer.hidden = isGraph;
      dialog.querySelector('h3').textContent = isGraph ? 'Building an evidence graph' : button.closest('figure').querySelector('h3').textContent;
      dialog.showModal();

      // The SVGs measure text and paths. Initialize them only once they are visible.
      if (isGraph) {
        if (!graphFilm.classList.contains('is-enhanced')) playEvidenceFilm(graphFilm);
        activePanel = graphFilm;
      } else {
        if (!loopPlayer.classList.contains('is-tabbed')) window.initializeSynthesisPlayer(loopPlayer);
        loopPlayer.querySelector('#' + kind + '-tab').click();
        activePanel = loopPlayer.querySelector('.synthesis-loop[data-method="' + kind + '"]');
      }
      const slider = activePanel.querySelector('input[type=range]');
      slider.value = 0;
      slider.dispatchEvent(new Event('input', {bubbles:true}));
      if (!reducedMotion.matches) activePanel.querySelector('[data-play]').click();
    });
  }
  dialog.addEventListener('close', () => {
    const play = activePanel?.querySelector('[data-play]');
    if (play?.textContent === 'Pause') play.click();
    activePanel = null;
    graphFilm.hidden = loopPlayer.hidden = true;
    opener?.focus({preventScroll:true});
    if (origin) window.scrollTo(origin);
  });
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
})();
