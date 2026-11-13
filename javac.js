(() => {
 const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
 document.querySelectorAll('[data-transition]').forEach(link => link.addEventListener('click',event => {
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||reduced.matches||document.body.classList.contains('paused')||document.body.classList.contains('motion-paused')) return;
  event.preventDefault();
  const panel=document.createElement('div');
  const entering=link.getAttribute('href').includes('/javac/');
  Object.assign(panel.style,{position:'fixed',inset:'0',zIndex:'9999',background:entering?'#ffffff':'#f5f2e9',pointerEvents:'none',opacity:'0'});
  document.body.append(panel);
  panel.animate([{opacity:0},{opacity:1}],{duration:380,easing:'ease-in-out',fill:'forwards'}).finished.then(()=>{
   location.href=link.href;
  });
 }));
 const content={
 web:['WEB / ENGINEERED FOR THE EVERYDAY','More than a good first impression.','A custom website or web app, designed for your customers and built to work on every screen.',['Custom websites','Web applications','Responsive design'],'Hello,<br>possibility.'],
 app:['APP / BUILT AROUND PEOPLE','An idea worth opening every day.','A mobile app with intuitive screens, connected data and a clear path from prototype to release.',['Mobile apps','Prototypes','Backend integration'],'Make it<br>happen.'],
 security:['SECURITY / CONSIDERED FROM THE START','Build trust into the foundations.','A scoped application review with clear findings and a prioritised plan for improvements.',['Application reviews','Access controls','Secure configuration'],'Trust,<br>by design.'],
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
  detailLink.href={web:'#web-development',app:'#app-development',security:'#security',mac:'#mac-apps',hosting:'#hosting-care'}[button.dataset.service];
  detailLink.textContent='Explore '+{web:'website services',app:'app development',security:'security reviews',mac:'Mac apps',hosting:'hosting & care'}[button.dataset.service]+' ↗';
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

// Tapwave's illustrative 14-second story. One shared timeline; no frame loop.
(() => {
 const demo = document.querySelector('.tapwave-builder');
 if (!demo || !Element.prototype.animate) return;
 const figure = demo.closest('figure');
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const duration = 14000, finishedAt = 12000;
 const prompt = 'A website for my bakery in Lier';
 const steps = [...demo.querySelectorAll('.tw-steps li')];
 const starts = [4100, 5300, 6700, 8200, 9500], done = 10800;
 const labels = steps.map(step => step.lastElementChild.textContent);
 const typed = demo.querySelector('.tw-typed');
 const current = demo.querySelector('.tw-current-step');
 const animations = [];
 const find = selector => demo.querySelector(selector);
 const ease = 'cubic-bezier(.22,1,.36,1)';
 const animate = (element, frames) => {
  const animation = element.animate(frames.map(([time, properties]) => ({offset: time / duration, ...properties})), {duration, iterations: Infinity, fill: 'both'});
  animation.pause();
  animation.currentTime = 0;
  animations.push(animation);
  return animation;
 };
 const fade = (element, start, end = duration, lift = 0) => {
  const hidden = {opacity: 0, transform: `translateY(${lift}px)`};
  const shown = {opacity: 1, transform: 'translateY(0)'};
  const frames = [[0, hidden], [start, {...hidden, easing: ease}], [start + 300, shown]];
  if (end < duration) frames.push([end - 250, {...shown, easing: ease}], [end, hidden]);
  frames.push([duration, end < duration ? hidden : shown]);
  animate(element, frames);
 };
 // Crossfade a neutral version into the selected oat, terracotta and honey palette.
 const neutral = document.createElement('div');
 neutral.className = 'tw-neutral';
 const neutralSite = document.createElement('div');
 neutralSite.className = 'tw-bakery';
 ['.tw-bakery-nav', '.tw-bakery-hero'].forEach(selector => neutralSite.append(find(selector).cloneNode(true)));
 neutral.append(neutralSite);
 find('.tw-stage').insertBefore(neutral, find('.tw-scan'));
 const master = animate(find('.tapwave-workspace'), [
  [0, {opacity: 0}], [300, {opacity: 1}], [13300, {opacity: 1}], [13800, {opacity: 0}], [duration, {opacity: 0}]
 ]);
 fade(find('.tw-send i'), 1900);
 fade(find('.tw-design'), 2300, duration, 5);
 fade(find('.tw-palette>b'), 3100);
 fade(find('.tw-build-choice'), 3550);
 fade(find('.tw-conversation-note'), done);
 animate(find('.tw-cursor'), [[0,{opacity:0}], [250,{opacity:1}], [700,{opacity:1}], [710,{opacity:0}], [920,{opacity:0}], [930,{opacity:1}], [1400,{opacity:1}], [1410,{opacity:0}], [1600,{opacity:0}], [1610,{opacity:1}], [2100,{opacity:1}], [2110,{opacity:0}], [duration,{opacity:0}]]);
 animate(find('.tw-empty'), [[0,{opacity:1}], [5500,{opacity:1}], [5800,{opacity:0}], [duration,{opacity:0}]]);
 animate(neutral, [[0,{opacity:0}], [5500,{opacity:0}], [5800,{opacity:1}], [8400,{opacity:1}], [8800,{opacity:0}], [duration,{opacity:0}]]);
 fade(find('.tw-paper'), 8400);
 demo.querySelectorAll('.tw-bakery-nav').forEach(node => fade(node, 5700, duration, 5));
 demo.querySelectorAll('.tw-bakery-hero').forEach(node => fade(node, 7100, duration, 7));
 demo.querySelectorAll('.tw-product').forEach((node, i) => fade(node, 9750 + i * 100, duration, 6));
 steps.forEach((step, i) => {
  fade(step, starts[i], duration, 4);
  const end = starts[i + 1] || done;
  const icon = step.firstElementChild;
  const frames = [[0,{opacity:1,transform:'scale(1)'}]];
  for (let time = starts[i]; time + 500 < end; time += 600) frames.push(
   [time,{opacity:1,transform:'scale(1)'}],
   [time + 250,{opacity:.4,transform:'scale(.82)'}],
   [time + 500,{opacity:1,transform:'scale(1)'}]
  );
  frames.push([end,{opacity:1,transform:'scale(1)'}], [duration,{opacity:1,transform:'scale(1)'}]);
  animate(icon, frames);
 });
 fade(find('.tw-build-label'), starts[0], duration, 4);
 fade(find('.tw-ready-check'), done);
 fade(find('.tw-address'), done + 300);
 animate(find('.tw-publish i'), [[0,{opacity:0}], [done,{opacity:0}], [11100,{opacity:1}], [11600,{opacity:1}], [12400,{opacity:0}], [duration,{opacity:0}]]);
 const scan = [[0,{opacity:0,transform:'translateX(-100%)'}]];
 for (let time = starts[0]; time < done - 2000; time += 2200) scan.push(
  [time,{opacity:0,transform:'translateX(-100%)'}],
  [time+700,{opacity:.65,transform:'translateX(-25%)'}],
  [time+1900,{opacity:0,transform:'translateX(100%)'}],
  [time+2100,{opacity:0,transform:'translateX(-100%)'}]
 );
 scan.push([duration,{opacity:0,transform:'translateX(-100%)'}]);
 animate(find('.tw-scan'), scan);
 // The original Oversteek mark: the idea crosses the arch and reaches the pillar.
 const crossing = [[0,{opacity:1,transform:'translate(0,0)'}]];
 const path = [[0,0,0,1],[.12,0,-9,1],[.27,4,-18,1],[.42,14,-22,1],[.57,24,-18,1],[.72,28,-9,1],[.82,28,0,0],[.90,0,0,0],[1,0,0,1]];
 for (let time = starts[0]; time + 2100 <= done; time += 2200) {
  path.forEach(([fraction,x,y,opacity]) => crossing.push([time + fraction * 2100,{transform:`translate(${x}px,${y}px)`,opacity,easing:'ease-in-out'}]));
 }
 crossing.push([duration,{opacity:1,transform:'translate(0,0)'}]);
 animate(find('.tw-build-label circle'), crossing);

 const cues = [...Array.from({length: prompt.length + 1}, (_,i) => 300 + i * 50), ...starts, done, duration].sort((a,b) => a-b);
 let timer, visible = !('IntersectionObserver' in window), staticMode = false;
 const render = time => {
  const text = prompt.slice(0, Math.max(0, Math.min(prompt.length, Math.floor((time - 300) / 50))));
  if (typed.textContent !== text) typed.textContent = text;
  steps.forEach((step, i) => {
   const status = time >= (starts[i + 1] || done) ? 'complete' : time >= starts[i] ? 'active' : 'pending';
   if (step.dataset.status !== status) {
    step.dataset.status = status;
    step.firstElementChild.textContent = status === 'complete' ? '✓' : '';
   }
  });
  const index = starts.findLastIndex(start => time >= start);
  const label = time >= done ? 'Ready' : labels[Math.max(0, index)];
  if (current.textContent !== label) current.textContent = label;
 };
 const tick = () => {
  const time = Number(master.currentTime) % duration;
  render(time);
  const next = cues.find(cue => cue > time) ?? duration;
  timer = setTimeout(tick, Math.max(16, next - time + 8));
 };
 const sync = () => {
  clearTimeout(timer);
  const still = reduced.matches || document.body.classList.contains('paused');
  animations.forEach(animation => animation.pause());
  if (still) {
   animations.forEach(animation => { animation.currentTime = finishedAt; });
   render(finishedAt);
   staticMode = true;
   return;
  }
  if (staticMode) {
   animations.forEach(animation => { animation.currentTime = 0; });
   staticMode = false;
   render(0);
  }
  if (visible && !document.hidden) {
   // Assign one start time so every layer stays in sync across pauses and loops.
   const time = Number(master.currentTime);
   const startTime = document.timeline.currentTime - time;
   animations.forEach(animation => { animation.play(); animation.startTime = startTime; });
   tick();
  }
 };
 if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
  visible = entries[0].isIntersecting;
  sync();
 }, {threshold: 0}).observe(figure);
 new MutationObserver(sync).observe(document.body, {attributes:true, attributeFilter:['class']});
 reduced.addEventListener('change', sync);
 document.addEventListener('visibilitychange', sync);
 render(0);
 sync();
})();
