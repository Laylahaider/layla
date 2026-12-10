/* Image interaction concept: Bryan Elliott, ImageAtomizer.js
   https://github.com/elliottprogrammer/image-atomizer-js
   Independently implemented using original bitmap fragments. */
(() => {
  const menu = document.querySelector('.menu');
  // Close an abandoned dropdown, without interrupting reading or keyboard navigation.
  if (menu) {
    const idleDelay = 8000;
    const nav = menu.querySelector('nav');
    let idleTimer;
    const protectedFocus = () => menu.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    function scheduleClose() {
      clearTimeout(idleTimer);
      if (!menu.open || protectedFocus() || nav?.matches(':hover')) return;
      idleTimer = setTimeout(() => {
        if (!menu.open || protectedFocus() || nav?.matches(':hover')) return;
        menu.open = false;
      }, idleDelay);
    }
    for (const event of ['toggle','pointermove','pointerleave','pointerdown','focusin','focusout','keydown']) {
      menu.addEventListener(event, () => { clearTimeout(idleTimer); setTimeout(scheduleClose,0); });
    }
    nav?.addEventListener('pointerleave',scheduleClose);
    nav?.addEventListener('pointerenter',scheduleClose);
    window.addEventListener('hashchange', () => { menu.open = false; clearTimeout(idleTimer); });
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu?.open) { menu.open = false; menu.querySelector('summary').focus(); }
  });
  document.addEventListener('pointerdown', e => {
    if (menu && !menu.contains(e.target)) menu.open = false;
  });
  // Brief silver feedback before ordinary internal navigation; no delay for external links or downloads.
  const pressed = new WeakMap();
  function flash(el) {
    if (!el) return;
    clearTimeout(pressed.get(el));
    el.classList.add('silver-pressed');
    pressed.set(el, setTimeout(() => el.classList.remove('silver-pressed'), 360));
  }
  document.addEventListener('pointerdown', e => {
    if (e.button === 0) flash(e.target.closest('a[href], button, summary, [role="button"]'));
  });
  document.addEventListener('click', e => {
    const el = e.target.closest('a[href], button, summary, [role="button"]');
    if (!el || e.button !== 0) return;
    flash(el);
    if (el.tagName !== 'A' || el.hasAttribute('download') || (el.target && el.target !== '_self') || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.defaultPrevented) return;
    if (el.matches('.explore[href="#work"]')) return; // dedicated chapter transition below
    const href = el.getAttribute('href');
    if (!href || !/^(#|[a-z0-9_-]+\.html(?:#.*)?$)/i.test(href)) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    setTimeout(() => { location.href = el.href; }, 190);
  });
  window.addEventListener('pageshow', () => document.querySelectorAll('.silver-pressed').forEach(el => el.classList.remove('silver-pressed')));
  const img = document.querySelector('#crest-image');
  const canvas = document.querySelector('#ink-canvas');
  if (!img || !canvas) return;
  const stage = img.parentElement;
  const ctx = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const tile = 3, radius = 105, maxPush = 73, pad = 84;
  let w, h, pointer = null, frame = 0, ready = false;
  const fragments = new Map();
  const silver = new Image();
  silver.src = img.dataset.silver || "assets/silver-ink.png";
  function init() {
    if (ready) return;
    w = 492; h = 654; // Stable logical coordinates preserve the original interaction.
    if (!img.naturalWidth || !img.naturalHeight || !ctx) return;
    const scale = 3; // Render stationary portions crisply, even during scattering.
    canvas.width = (w + 2 * pad) * scale; canvas.height = (h + 2 * pad) * scale;
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    Object.assign(canvas.style, {
      left: `${-pad/w*100}%`, top: `${-pad/h*100}%`,
      width: `${(w+2*pad)/w*100}%`, height: `${(h+2*pad)/h*100}%`
    });
    ready = true;
  }
  function request() { if (!frame && ready) frame = requestAnimationFrame(draw); }
  function move(e) {
    if (motion.matches || !ready) return;
    const r = stage.getBoundingClientRect();
    pointer = {x:(e.clientX-r.left)/r.width*w, y:(e.clientY-r.top)/r.height*h};
    stage.classList.add('scattering'); request();
  }
  function stop() { pointer = null; request(); }
  function draw() {
    frame = 0;
    if (motion.matches) { fragments.clear(); stage.classList.remove('scattering'); pointer=null; return; }
    if (pointer) {
      const x0=Math.max(0,Math.floor((pointer.x-radius)/tile)*tile), x1=Math.min(w,pointer.x+radius);
      const y0=Math.max(0,Math.floor((pointer.y-radius)/tile)*tile), y1=Math.min(h,pointer.y+radius);
      for (let y=y0;y<y1;y+=tile) for(let x=x0;x<x1;x+=tile) {
        if (Math.hypot(x+tile/2-pointer.x,y+tile/2-pointer.y)>=radius) continue;
        const key=y*w+x;
        if (!fragments.has(key)) fragments.set(key,{x,y,dx:0,dy:0,vx:0,vy:0,metal:0,seed:((x*73+y*37)%101)/100});
      }
    }
    for (const [key,p] of fragments) {
      let tx=0,ty=0,metalTarget=0;
      if(pointer) {
        let dx=p.x+tile/2-pointer.x,dy=p.y+tile/2-pointer.y;
        const distance=Math.hypot(dx,dy);
        if(distance<radius) {
          metalTarget=1;
          if(distance<.001){dx=1;dy=0;}
          const d=Math.max(distance, .001), force=Math.pow(1-distance/radius,1.45)*maxPush*(.7+.3*p.seed);
          const angle=Math.atan2(dy,dx)+(p.seed-.5)*.45;
          tx=Math.cos(angle)*force; ty=Math.sin(angle)*force;
        }
      }
      p.vx=(p.vx+(tx-p.dx)*.15)*.77; p.vy=(p.vy+(ty-p.dy)*.15)*.77;
      p.dx+=p.vx; p.dy+=p.vy;
      p.metal += (metalTarget-p.metal)*(metalTarget ? .37 : .14);
      if(!tx&&!ty&&Math.abs(p.dx)+Math.abs(p.dy)+Math.abs(p.vx)+Math.abs(p.vy)<.24 && p.metal<.04) fragments.delete(key);
    }
    if(!pointer&&!fragments.size){stage.classList.remove('scattering');return;}
    ctx.clearRect(0,0,w+2*pad,h+2*pad);
    ctx.drawImage(img,pad,pad,w,h);
    // Remove original fragments before drawing them at displaced positions.
    for(const p of fragments.values()) ctx.clearRect(pad+p.x,pad+p.y,Math.min(tile,w-p.x),Math.min(tile,h-p.y));
    for(const p of fragments.values()) {
      const tw=Math.min(tile,w-p.x),th=Math.min(tile,h-p.y);
      // Each tile is the original bitmap fragment, shaded as raised, aged silver relief.
      const level = silver.complete && silver.naturalWidth ? Math.round(p.metal*4) : 0;
      const bitmap = level ? silver : img;
      const sourceY = p.y + (level ? (level-1)*h : 0);
      const sx = bitmap.naturalWidth / w, sy = bitmap.naturalHeight / (level ? 4*h : h);
      ctx.drawImage(bitmap,p.x*sx,sourceY*sy,tw*sx,th*sy,pad+p.x+Math.round(p.dx),pad+p.y+Math.round(p.dy),tw,th);
    }
    request();
  }
  stage.addEventListener('pointermove',e=>{if(e.pointerType!=='touch') move(e);});
  stage.addEventListener('pointerleave',stop);
  stage.addEventListener('pointerdown',e=>{if(e.pointerType==='touch') move(e);});
  stage.addEventListener('pointerup',e=>{if(e.pointerType==='touch') stop();});
  stage.addEventListener('pointercancel',stop);
  motion.addEventListener('change',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  if(img.complete&&img.naturalWidth) init(); else img.addEventListener('load',init,{once:true});
})();

/* Optical weight follows the cursor without reflowing the surrounding copy. */
(() => {
  const copy=document.querySelector('.about-copy');if(!copy)return;
  const spans=[...copy.querySelectorAll('.cursor-emphasis')];
  const reset=()=>spans.forEach(s=>s.style.setProperty('--emphasis','0'));
  copy.addEventListener('pointermove', e=>{
    if(e.pointerType==='touch')return;
    for(const s of spans){let d=Infinity;for(const r of s.getClientRects()){
      const dx=Math.max(r.left-e.clientX,0,e.clientX-r.right),dy=Math.max(r.top-e.clientY,0,e.clientY-r.bottom);d=Math.min(d,Math.hypot(dx,dy));}
      s.style.setProperty('--emphasis',String(Math.pow(Math.max(0,1-d/105),1.35)));
    }
  });copy.addEventListener('pointerleave',reset);window.addEventListener('hashchange',reset);
})();

/* Shared scroll-driven editorial transition for manual and Explore navigation. */
(() => {
  const link=document.querySelector('.explore[href="#work"]');
  const work=document.getElementById('work'),hero=document.querySelector('.ink-hero');
  if(!link||!work||!hero)return;
  const title=work.querySelector('h2'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const cards=[...work.querySelectorAll('.project')];
  cards.forEach((card,i)=>card.style.setProperty('--chapter-order',Math.min(i,3)));
  let raf=0,active=false,paint=0,originalScrollBehavior='';
  const clamp=(v)=>Math.max(0,Math.min(1,v));
  function update(){
    paint=0;if(!hero.getClientRects().length)return;
    if(reduced.matches){hero.classList.remove('journey-active');work.classList.remove('journey-pending');work.classList.add('journey-arrived');return;}
    const bounds=hero.getBoundingClientRect();
    const distance=Math.max(0,-bounds.top+hero.offsetTop);
    const progress=clamp(distance/Math.max(1,bounds.height*.82));
    hero.classList.add('journey-active');
    hero.style.setProperty('--chapter-offset',Math.min(112,distance*.17)+'px');
    hero.style.setProperty('--chapter-opacity',String(1-.44*progress));
    const top=work.getBoundingClientRect().top;
    // Arm the chapter only when it is completely below the viewport.
    // Both the wheel and the Explore button pass through the same reveal threshold.
    if(top>=innerHeight+16){work.classList.remove('journey-arrived');work.classList.add('journey-pending');}
    else if(top<innerHeight*.88){work.classList.remove('journey-pending');work.classList.add('journey-arrived');}
    else if(!work.classList.contains('journey-arrived')){work.classList.add('journey-pending');}
  }
  function schedule(){if(!paint)paint=requestAnimationFrame(update);}
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);window.addEventListener('hashchange',schedule);window.addEventListener('pageshow',schedule);
  function cleanup(){if(raf)cancelAnimationFrame(raf);raf=0;active=false;link.classList.remove('journey-started');document.documentElement.style.scrollBehavior=originalScrollBehavior;schedule();}
  function interrupt(){if(active)cleanup();}
  window.addEventListener('wheel',interrupt,{passive:true});window.addEventListener('touchstart',interrupt,{passive:true});
  window.addEventListener('keydown',e=>{if(['Escape','ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))interrupt();});
  window.addEventListener('hashchange',interrupt);reduced.addEventListener('change',()=>{interrupt();schedule();});
  link.addEventListener('click',e=>{
    if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();if(active)cleanup();
    const from=window.scrollY,dest=Math.max(0,Math.min(document.documentElement.scrollHeight-innerHeight,from+work.getBoundingClientRect().top-48));
    originalScrollBehavior=document.documentElement.style.scrollBehavior;document.documentElement.style.scrollBehavior='auto';
    function finish(){cleanup();update();if(location.hash!=='#work')history.pushState(null,'','#work');title?.focus({preventScroll:true});}
    if(reduced.matches||Math.abs(dest-from)<5){window.scrollTo(0,dest);finish();return;}
    active=true;link.classList.add('journey-started');const duration=980,ack=90,start=performance.now();
    function tick(now){if(!active)return;const t=clamp((now-start-ack)/duration);const eased=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;window.scrollTo(0,from+(dest-from)*eased);update();if(t<1)raf=requestAnimationFrame(tick);else finish();}
    raf=requestAnimationFrame(tick);
  });
  schedule();
})();

/* First interaction reveals colour in place and latches until leaving About. */
(() => {
  const stage=document.querySelector('.colour-reveal');if(!stage)return;
  const colour=stage.querySelector('.portrait-colour'),canvas=stage.querySelector('.portrait-pixels'),ctx=canvas.getContext('2d');if(!ctx)return;
  const size=480,tile=8,n=size/tile,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let ready=false,latched=false,frame=0,centre={x:size/2,y:size/2};
  const source=document.createElement('canvas');source.width=source.height=size;
  const shown=new Uint8Array(n*n),delays=new Float32Array(n*n);
  function complete(){if(frame)cancelAnimationFrame(frame);frame=0;stage.classList.add('colour-locked');ctx.clearRect(0,0,size,size);}
  function draw(now){frame=0;let pending=false;for(let i=0;i<shown.length;i++){
    if(shown[i])continue;if(now<delays[i]){pending=true;continue;}
    const x=i%n*tile,y=Math.floor(i/n)*tile;ctx.drawImage(source,x,y,tile,tile,x,y,tile,tile);shown[i]=1;
  }if(pending)frame=requestAnimationFrame(draw);else complete();}
  function animate(){if(!ready||!latched)return;if(reduced.matches){complete();return;}
    const now=performance.now(),furthest=Math.max(...Array.from({length:n*n},(_,i)=>Math.hypot((i%n+.5)*tile-centre.x,(Math.floor(i/n)+.5)*tile-centre.y)));
    for(let i=0;i<shown.length;i++){const d=Math.hypot((i%n+.5)*tile-centre.x,(Math.floor(i/n)+.5)*tile-centre.y);delays[i]=now+20+320*d/Math.max(1,furthest)+85*((i*73+19)%101)/101;}
    frame=requestAnimationFrame(draw);
  }
  function init(){if(ready||!colour.naturalWidth)return;source.getContext('2d').drawImage(colour,0,0,size,size);ready=true;stage.classList.add('reveal-ready');if(latched)animate();}
  function reveal(e){if(latched)return;if(e&&typeof e.clientX==='number'){const r=stage.getBoundingClientRect();if(r.width&&r.height)centre={x:(e.clientX-r.left)/r.width*size,y:(e.clientY-r.top)/r.height*size};}latched=true;animate();}
  function reset(){if(frame)cancelAnimationFrame(frame);frame=0;latched=false;shown.fill(0);ctx.clearRect(0,0,size,size);stage.classList.remove('colour-locked');centre={x:size/2,y:size/2};}
  stage.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')reveal(e);});
  stage.addEventListener('pointerup',e=>{if(e.pointerType==='touch')reveal(e);});
  stage.addEventListener('focus',()=>{if(stage.matches(':focus-visible'))reveal();});
  // The standalone preview uses hash-based page navigation; real pages reload normally.
  window.addEventListener('hashchange',()=>{if(stage.closest('.route')?.hidden)reset();});
  window.addEventListener('pagehide',reset);
  reduced.addEventListener('change',()=>{if(latched&&reduced.matches)complete();});
  if(colour.complete&&colour.naturalWidth)init();else colour.addEventListener('load',init,{once:true});
})();



/* Keep contact links in About's main content; share the same CV download in other footers. */
(() => {
  const footerLinks = document.querySelector('footer .footer-links');
  if (!footerLinks) return;
  if (document.querySelector('main .link-row a[data-brand="cv"]')) {
    footerLinks.querySelectorAll('a[data-brand="email"], a[data-brand="linkedin"]').forEach(link => link.remove());
    if (!footerLinks.querySelector('a')) footerLinks.remove();
    return;
  }
  if (footerLinks.querySelector('a[data-brand="cv"]')) return;
  const template = document.createElement('template');
  template.innerHTML = "<a class=\"arrow-link\" data-brand=\"cv\" download=\"Layla_Haider_CV.pdf\" href=\"assets/Layla_Haider_CV.pdf\">Download CV <span aria-hidden=\"true\">↗</span></a>";
  footerLinks.prepend(template.content);
})();

/* Use vector arrows instead of Unicode glyphs, which can become emoji on mobile. */
(() => {
  const paths = {
    '↗': 'M4 12L12 4M5 4h7v7',
    '→': 'M2.5 8h11M9 3.5L13.5 8 9 12.5',
    '←': 'M13.5 8h-11M7 3.5L2.5 8 7 12.5',
    '↑': 'M8 13.5v-11M3.5 7L8 2.5 12.5 7',
    '↓': 'M8 2.5v11M3.5 9L8 13.5 12.5 9',
    '↘': 'M4 4l8 8M5 12h7V5',
    '↖': 'M12 12L4 4m7 0H4v7',
    '↙': 'M12 4l-8 8m0-7v7h7'
  };
  const ns = 'http://www.w3.org/2000/svg';
  const pattern = /([↗→←↑↓↘↖↙])[\uFE0E\uFE0F]?/g;
  function arrow(glyph) {
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', 'inline-vector-arrow');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.style.cssText = 'display:inline-block;width:.9em;height:.9em;max-width:none;flex:none;vertical-align:-.06em;overflow:visible;pointer-events:none';
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', paths[glyph]);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.35');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.append(path);
    return svg;
  }
  document.querySelectorAll('a, button, [role="button"]').forEach(control => {
    const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.parentElement?.closest('svg, script, style') && /[↗→←↑↓↘↖↙]/.test(node.data)) nodes.push(node);
    }
    for (const node of nodes) {
      const fragment = document.createDocumentFragment();
      let cursor = 0;
      for (const match of node.data.matchAll(pattern)) {
        fragment.append(document.createTextNode(node.data.slice(cursor, match.index)), arrow(match[1]));
        cursor = match.index + match[0].length;
      }
      fragment.append(document.createTextNode(node.data.slice(cursor)));
      node.replaceWith(fragment);
    }
  });
})();
