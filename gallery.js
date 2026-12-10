// Native horizontal scrolling, accessible arrow controls and gallery position.
function initArtworkGallery(root=document){
  const track=root.querySelector('.gallery-track');if(!track)return;
  const prev=root.querySelector('.gallery-prev'),next=root.querySelector('.gallery-next');
  const count=root.querySelector('.gallery-count'),bar=root.querySelector('.gallery-progress span');
  const cards=[...track.querySelectorAll('.gallery-item')];
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const pos=card=>card.offsetLeft-track.offsetLeft;
  function activeIndex(){return cards.reduce((best,c,i)=>Math.abs(pos(c)-track.scrollLeft)<Math.abs(pos(cards[best])-track.scrollLeft)?i:best,0);}
  function sync(){const max=track.scrollWidth-track.clientWidth;prev.disabled=track.scrollLeft<3;next.disabled=track.scrollLeft>=max-3;let index=activeIndex();if(next.disabled&&max>0)index=cards.length-1;count.textContent=String(index+1).padStart(2,'0');const width=Math.min(1,track.clientWidth/track.scrollWidth);bar.style.width=`${width*100}%`;bar.style.transform=`translateX(${max>0?(track.scrollLeft/max)*(1-width)/width*100:0}%)`;}
  function step(dir){const index=activeIndex(),n=Math.max(0,Math.min(cards.length-1,index+dir));track.scrollTo({left:pos(cards[n]),behavior:motion.matches?'instant':'smooth'});}
  prev.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));
  track.addEventListener('scroll',sync,{passive:true});track.addEventListener('keydown',e=>{if(e.target!==track)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1);}});
  if('ResizeObserver'in window)new ResizeObserver(sync).observe(track);else window.addEventListener('resize',sync);
  const requested=cards.find(c=>c.id&&'#'+c.id===location.hash);if(requested)track.scrollLeft=pos(requested);sync();
}
initArtworkGallery();
