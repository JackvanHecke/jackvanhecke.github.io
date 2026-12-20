(() => {
 const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
 document.querySelectorAll('[data-transition]').forEach(link => link.addEventListener('click',event => {
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||reduced.matches||document.body.classList.contains('paused')||document.body.classList.contains('motion-paused')) return;
  event.preventDefault();
  const panel=document.createElement('div');
  const entering=!link.getAttribute('href').startsWith('/about');
  Object.assign(panel.style,{position:'fixed',inset:'0',zIndex:'9999',background:entering?'#ffffff':'#f5f2e9',pointerEvents:'none',opacity:'0'});
  document.body.append(panel);
  panel.animate([{opacity:0},{opacity:1}],{duration:380,easing:'ease-in-out',fill:'forwards'}).finished.then(()=>{
   location.href=link.href;
  });
 }));
 const content={
 web:['WEB / ENGINEERED FOR THE EVERYDAY','More than a good first impression.','A custom website or web app, designed for your customers and built to work on every screen.',['Custom websites','Web applications','Responsive design'],'Hello,<br>possibility.'],
 app:['APP / BUILT AROUND PEOPLE','An idea worth opening every day.','A mobile app with intuitive screens, connected data and a clear path from prototype to release.',['Mobile apps','Prototypes','Backend integration'],'Make it<br>happen.'],
 mac:['MAC / NATIVE TO YOUR WORKFLOW','Feels right at home on your Mac.','Native macOS software built with SwiftUI, with familiar controls and thoughtful shortcuts for your everyday work.',['SwiftUI','Native macOS','Custom workflows'],'Find your<br>flow.'],
 hosting:['HOSTING / CARE BEYOND LAUNCH','A home for what comes next.','A home on my own server in the EU, with software updates and follow-up after your project launches.',['EU hosting','Software updates','Ongoing care'],'Room<br>to stay.']};
 document.querySelectorAll('[data-service]').forEach(button=>button.addEventListener('click',()=>{
  document.querySelectorAll('[data-service]').forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button))});
  const [type,title,copy,tags,visual]=content[button.dataset.service];
  document.getElementById('detail-type').textContent=type;
  document.getElementById('detail-title').textContent=title;
  document.getElementById('detail-copy').textContent=copy;
  document.getElementById('detail-tags').replaceChildren(...tags.map(t=>{const li=document.createElement('li');li.textContent=t;return li}));
  document.querySelector('.visual-title').innerHTML=visual;
  document.getElementById('service-detail').dataset.kind=button.dataset.service;
  const detailLink=document.getElementById('detail-link');
  detailLink.href={web:'#web-development',app:'#app-development',mac:'#mac-apps',hosting:'#hosting-care'}[button.dataset.service];
  detailLink.textContent='Explore '+{web:'website services',app:'app development',mac:'Mac apps',hosting:'hosting & care'}[button.dataset.service]+' ↗';
  if(!reduced.matches && !document.body.classList.contains('paused'))document.querySelector('.window').animate([{opacity:.3,transform:'translateY(8px)'},{opacity:1,transform:'perspective(800px) rotateY(-13deg) rotateX(9deg)'}],{duration:250,easing:'ease-out'});
 }));
 const serviceButtons = [...document.querySelectorAll('[data-service]')];
 serviceButtons.forEach((button, index) => button.addEventListener('keydown', event => {
  const destinations = {
   ArrowDown: (index + 1) % serviceButtons.length,
   ArrowRight: (index + 1) % serviceButtons.length,
   ArrowUp: (index - 1 + serviceButtons.length) % serviceButtons.length,
   ArrowLeft: (index - 1 + serviceButtons.length) % serviceButtons.length,
   Home: 0,
   End: serviceButtons.length - 1
  };
  if (!(event.key in destinations)) return;
  event.preventDefault();
  const nextButton = serviceButtons[destinations[event.key]];
  nextButton.focus();
  nextButton.click();
 }));
 document.getElementById('motion')?.addEventListener('click',event=>{const paused=document.body.classList.toggle('paused');event.target.setAttribute('aria-pressed',String(paused));event.target.textContent=paused?'Resume motion':'Pause motion'});
})();

// Progressive enhancement: the content remains readable without JavaScript.
(() => {
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const sections = document.querySelectorAll('.engineering-art');
 if (!reduced.matches && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
   entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
   });
  }, {threshold: 0.08});
  sections.forEach(section => { section.classList.add('reveal-ready'); observer.observe(section); });
 }
 const artObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  entries.forEach(entry => entry.target.style.setProperty('--art-play',entry.isIntersecting?'running':'paused'));
 }, {rootMargin:'80px'}) : null;
 document.querySelectorAll('.engineering-art').forEach(art=>artObserver?.observe(art));
})();

// Hero processor illustration. Uses the existing motion control.
(() => {
 if (!document.getElementById('javac-chip-board')) return;
 const ns='http://www.w3.org/2000/svg';
 const make=(tag,attrs,parent)=>{const el=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));parent.append(el);return el};
 const traces=document.getElementById('javac-chip-traces'),signals=document.getElementById('javac-chip-signals'),pins=document.getElementById('javac-chip-pins'),components=document.getElementById('javac-chip-components');
 // Original four-way routing: each track starts at a processor contact.
 const point=(x,y,side)=>{let dx=x-600,dy=y-380;return [[x,y],[600-dy,380+dx],[600-dx,380-dy],[600+dy,380-dx]][side]};
 for(let side=0;side<4;side++)for(let i=0;i<18;i++){
  const y=303+i*9,offset=y-380,run=720+(i%4)*17,bend=34+(i%5)*10,endY=y+offset*1.8;
  const coords=[[696,y],[run,y],[run+bend,y+(offset<0?-bend:bend)],[950+(i%3)*30,endY],[1110+(i%4)*25,endY],[1195,endY+(i%2?30:-30)]];
  const d=coords.map(([x,y],j)=>`${j?'L':'M'}${point(x,y,side).join(' ')}`).join(' ');
  make('path',{d,class:'trace'+(i%4===0?' highlight':'')},traces);
  const pin=point(693,y,side),tip=point(706,y,side);
  make('path',{d:`M${pin.join(' ')}L${tip.join(' ')}`,stroke:'#77c1d2','stroke-width':3},pins);
  const terminal=point(coords[4][0],endY,side);
  make('circle',{cx:terminal[0],cy:terminal[1],r:1.8,fill:'#3b7d94'},components);
  if(i%3===0){
   // Measured path lengths keep signal speed consistent along every route.
   const inbound=(side+i)%3===0;
   const route=inbound ? [...coords].reverse().map(([x,y],j)=>`${j?'L':'M'}${point(x,y,side).join(' ')}`).join(' ') : d;
   const probe=make('path',{d:route,fill:'none',stroke:'none'},signals);
   const length=probe.getTotalLength();probe.remove();
   const duration=(length+48)/(100+(i%4)*8);
   const delay=-(side*1.83+i*.71);
   const layers=[['halo',28,0,.24],['tail',25,0,.25],['body',13,12,.6],['head',3.5,21.5,.95]];
   for(const [part,dash,advance,alpha] of layers){
    make('path',{d:route,class:`signal ${part}`,style:`--dash:${dash};--gap:${length+60};--from:${36-advance};--to:${-length-advance};--alpha:${alpha};--duration:${duration}s;--delay:${delay}s`},signals);
   }
  }
 }
 const scene=document.querySelector('.chip-scene');
 if ('IntersectionObserver' in window) new IntersectionObserver(entries=>{scene.style.setProperty('--chip-play',entries[0].isIntersecting?'running':'paused')},{rootMargin:'60px'}).observe(scene);
 for(const [x,y] of [[280,190],[830,120],[210,550],[865,580]])for(let r=0;r<3;r++)for(let c=0;c<5;c++)make('rect',{x:x+c*8,y:y+r*8,width:3,height:3,rx:1,fill:'#246078'},components);
})();

// Scan once per page visit; scrolling back never restarts the sequence.
(() => {
 const art=document.querySelector('.security-art');
 if(!art) return;
 const check=art.querySelector('.shield path+path');
 check.setAttribute('pathLength','100');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const complete=()=>{art.classList.remove('scan-ready','scan-running');art.classList.add('scan-complete')};
 if(reduced.matches||!('IntersectionObserver' in window)){complete();return;}
 art.classList.add('scan-ready');
 const observer=new IntersectionObserver(entries=>{
  if(!entries.some(entry=>entry.isIntersecting))return;
  art.classList.add('scan-running');observer.disconnect();
 },{threshold:.45});
 observer.observe(art);
 check.addEventListener('animationend',event=>{if(event.animationName==='security-check-once')complete()});
 reduced.addEventListener('change',event=>{if(event.matches){observer.disconnect();complete()}});
})();

// Rotate only while the preview is on screen. Manual navigation always works.
(() => {
 const panel=document.querySelector('.health-art');
 if(!panel)return;
 const screens=[...panel.querySelectorAll('.health-screen')];
 const controls=panel.querySelector('.health-controls');
 const toggle=controls.querySelector('.health-toggle');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let index=0, visible=false, paused=false, timer;
 function show(next){
  index=(next+screens.length)%screens.length;
  screens.forEach((screen,i)=>{
   screen.dataset.place=['front','right','back','left'][(i-index+screens.length)%screens.length];
   screen.setAttribute('aria-hidden',String(i!==index));
  });
  controls.querySelector('.health-caption').textContent='0'+(index+1)+' / 04 · '+screens[index].dataset.caption;
 }
 function sync(){
  clearInterval(timer);
  const blocked=reduced.matches||document.body.classList.contains('paused');
  toggle.hidden=blocked;
  toggle.textContent=paused?'▶':'Ⅱ';
  toggle.setAttribute('aria-label',paused?'Play previews':'Pause previews');
  if(visible&&!document.hidden&&!blocked&&!paused)timer=setInterval(()=>show(index+1),4800);
 }
 controls.querySelectorAll('[data-step]').forEach(button=>button.onclick=()=>{
  paused=true;
  show(index+Number(button.dataset.step));
  sync();
 });
 toggle.onclick=()=>{paused=!paused;sync()};
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
 reduced.addEventListener('change',sync);
 document.addEventListener('visibilitychange',sync);
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;sync();
 },{threshold:.2}).observe(panel);
 controls.hidden=false;show(0);sync();
})();
