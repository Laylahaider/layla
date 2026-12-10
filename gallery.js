// Shared native horizontal galleries for projects and artworks.
function initGallery(root){
  const track=root.querySelector('.gallery-track');
  const prev=root.querySelector('.gallery-prev'),next=root.querySelector('.gallery-next');
  const count=root.querySelector('.gallery-count'),bar=root.querySelector('.gallery-progress span');
  if(!track||!prev||!next||!count||!bar)return;
  const cards=[...track.querySelectorAll('.gallery-item')];
  if(!cards.length)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const maxScroll=()=>Math.max(0,track.scrollWidth-track.clientWidth);
  const pos=card=>card.getBoundingClientRect().left-track.getBoundingClientRect().left+track.scrollLeft-track.clientLeft;
  const clampedPos=card=>Math.max(0,Math.min(maxScroll(),pos(card)));
  function activeIndex(){
    const x=track.scrollLeft;
    return cards.reduce((best,c,i)=>Math.abs(pos(c)-x)<Math.abs(pos(cards[best])-x)?i:best,0);
  }
  function sync(){
    const max=maxScroll(),x=Math.max(0,Math.min(max,track.scrollLeft));
    prev.disabled=x<3;next.disabled=x>=max-3;
    track.classList.toggle('gallery-has-next',!next.disabled);
    const index=next.disabled&&max>3?cards.length-1:activeIndex();
    count.textContent=String(index+1).padStart(2,'0');
    const width=Math.min(1,track.clientWidth/Math.max(1,track.scrollWidth));
    bar.style.width=(width*100)+'%';
    bar.style.transform='translateX('+(max>0?(x/max)*(1-width)/Math.max(.001,width)*100:0)+'%)';
  }
  function step(dir){
    const x=track.scrollLeft,max=maxScroll();
    const points=[...new Set([0,...cards.map(clampedPos),max])].sort((a,b)=>a-b);
    const target=dir>0?points.find(p=>p>x+5):[...points].reverse().find(p=>p<x-5);
    if(target!==undefined)track.scrollTo({left:target,behavior:motion.matches?'instant':'smooth'});
  }
  prev.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));
  track.addEventListener('scroll',sync,{passive:true});
  track.addEventListener('keydown',e=>{
    if(e.target!==track)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1);}
  });
  if('ResizeObserver'in window)new ResizeObserver(sync).observe(track);else window.addEventListener('resize',sync);
  const requested=cards.find(c=>c.id&&'#'+c.id===location.hash);
  if(requested)track.scrollTo({left:clampedPos(requested),behavior:'instant'});
  window.addEventListener('pageshow',sync);
  sync();
}
document.querySelectorAll('.horizontal-exhibition').forEach(initGallery);
