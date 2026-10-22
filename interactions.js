(() => {
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 let paused=media.matches;
 const motionButton=document.querySelector('.motion-toggle');
 function syncMotion(){document.body.classList.toggle('motion-paused',paused);motionButton.textContent=paused?'Enable motion':'Pause motion';motionButton.setAttribute('aria-pressed',String(paused));if(paused)document.querySelectorAll('.device').forEach(x=>{x.style.removeProperty('--rx');x.style.removeProperty('--ry')})}
 motionButton.addEventListener('click',()=>{paused=!paused;syncMotion()});media.addEventListener('change',e=>{paused=e.matches;syncMotion()});syncMotion();
 if(!media.matches)document.body.classList.add('js-motion');
 const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('seen');observer.unobserve(e.target)}}),{threshold:.05});document.querySelectorAll('.grow').forEach(x=>observer.observe(x));
 const deck=document.querySelector('.deck');
 if(deck){
  const cards=[...deck.querySelectorAll('.hero-card')];let current=0,startX=0,startY=0,active=false;
  function draw(){cards.forEach((c,i)=>{const pos=(i-current+3)%3;const transforms=['translateX(-65px) rotate(-9deg)','translateX(40px) translateY(12px) rotate(2deg)','translateX(115px) translateY(30px) rotate(12deg)'];c.style.transform=transforms[pos];c.style.zIndex=3-pos});document.getElementById('deck-status').textContent=`0${current+1} / 03 — ${cards[current].dataset.project}`;document.querySelector('.giant-number').textContent=`0${current+1}`;const link=document.getElementById('featured-link');link.href='#project-'+[10,12,0][current];link.textContent='Explore '+cards[current].dataset.project+' ↗'}
  const next=(dir)=>{current=(current+dir+3)%3;draw()};draw();
  document.getElementById('prev-card').addEventListener('click',()=>next(-1));document.getElementById('next-card').addEventListener('click',()=>next(1));
  deck.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();next(e.key==='ArrowRight'?1:-1)}});
  deck.addEventListener('pointerdown',e=>{if(e.button!==0)return;active=true;startX=e.clientX;startY=e.clientY;deck.setPointerCapture(e.pointerId);deck.classList.add('dragging')});
  function release(e){if(!active)return;active=false;deck.classList.remove('dragging');const dx=e.clientX-startX,dy=e.clientY-startY;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy))next(dx<0?1:-1)}
  deck.addEventListener('pointermove',e=>{if(!active||paused)return;const dx=Math.max(-80,Math.min(80,e.clientX-startX));cards[current].style.translate=dx+'px 0'});
  deck.addEventListener('pointerup',e=>{cards.forEach(c=>c.style.translate='');release(e)});deck.addEventListener('pointercancel',()=>{active=false;cards.forEach(c=>c.style.translate='');deck.classList.remove('dragging')});
 }
 const projects=[...document.querySelectorAll('.project,.dept article')];
 projects.forEach((project,i)=>{
  project.id='project-'+i;
  const p=project.querySelector(':scope > p, .project-body > p');
  if(p){const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Read project details +';p.before(details);details.append(summary,p);details.addEventListener('toggle',()=>summary.textContent=details.open?'Close project details −':'Read project details +')}
  const device=project.querySelector('.device');if(device){device.addEventListener('pointermove',e=>{if(paused||e.pointerType!=='mouse')return;const r=device.getBoundingClientRect();device.style.setProperty('--rx',`${-(e.clientY-r.top-r.height/2)/45}deg`);device.style.setProperty('--ry',`${(e.clientX-r.left-r.width/2)/55}deg`)});device.addEventListener('pointerleave',()=>{device.style.setProperty('--rx','0deg');device.style.setProperty('--ry','0deg')})}
 });
 const streak=document.getElementById('streak-days');
 if(streak){const now=new Date();streak.textContent=(682+Math.round((Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())-Date.UTC(2026,7,1))/86400000)).toLocaleString('en-GB')}
 const deviceObserver=new IntersectionObserver(entries=>entries.forEach(e=>e.target.classList.toggle('in-view',e.isIntersecting&&!paused)),{threshold:.3});document.querySelectorAll('.project .device').forEach(d=>deviceObserver.observe(d));
 const featured=document.getElementById('featured-link');if(featured)featured.addEventListener('click',()=>{const target=document.querySelector(featured.getAttribute('href'));if(target){target.hidden=false;target.classList.add('seen');const details=target.querySelector('details');if(details)details.open=true}});
 const input=document.getElementById('project-search');
 if(input)input.addEventListener('input',()=>{const q=input.value.toLowerCase().trim();let count=0;projects.forEach(p=>{const match=p.textContent.toLowerCase().includes(q);p.hidden=!match;if(match){count++;p.classList.add('seen')}});document.getElementById('search-status').textContent=q?`${count} matching projects across all sections`:''});
 const top=document.querySelector('.to-top');if(top)addEventListener('scroll',()=>top.classList.toggle('on',scrollY>600),{passive:true});
})();
