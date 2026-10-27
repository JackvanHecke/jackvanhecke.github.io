(() => {
 const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
 document.querySelectorAll('[data-transition]').forEach(link => link.addEventListener('click',event => {
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||reduced.matches||document.body.classList.contains('paused')||document.body.classList.contains('motion-paused')) return;
  event.preventDefault();
  const panel=document.createElement('div');
  const entering=link.getAttribute('href').includes('javac.html');
  Object.assign(panel.style,{position:'fixed',inset:'0',zIndex:'9999',background:entering?'#0b0e10':'#f5f2e9',pointerEvents:'none',opacity:'0'});
  document.body.append(panel);
  panel.animate([{opacity:0},{opacity:1}],{duration:380,easing:'ease-in-out',fill:'forwards'}).finished.then(()=>{
   try{sessionStorage.setItem('javac-transition','1')}catch(_){}
   location.href=link.href;
  });
 }));
 try{if(sessionStorage.getItem('javac-transition')){sessionStorage.removeItem('javac-transition');if(!reduced.matches)document.body.animate([{opacity:0},{opacity:1}],{duration:600,easing:'ease-out'});}}catch(_){}
 const content={
 web:['WEB / ENGINEERED FOR THE EVERYDAY','More than a good first impression.','A custom website or web app, designed for your customers and built to work on every screen.',['Custom websites','Web applications','Responsive design'],'Hello,<br>possibility.'],
 app:['APP / BUILT AROUND PEOPLE','An idea worth opening every day.','A mobile app with intuitive screens, connected data and a clear path from prototype to release.',['Mobile apps','Prototypes','Backend integration'],'Make it<br>happen.'],
 security:['SECURITY / CONSIDERED FROM THE START','Build trust into the foundations.','A scoped application review with clear findings and a prioritised plan for improvements.',['Application reviews','Access controls','Secure configuration'],'Trust,<br>by design.'],
 ai:['AI / KNOWLEDGE INTO CAPABILITY','Make AI useful in your context.','Practical AI training or a focused prototype, built around your work and evaluated with you.',['Practical AI training','Model adaptation','Workflow integration'],'Think<br>further.']};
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
  detailLink.href={web:'#web-development',app:'#app-development',security:'#security',ai:'#ai-training'}[button.dataset.service];
  detailLink.textContent='Explore '+{web:'website services',app:'app development',security:'security reviews',ai:'AI training'}[button.dataset.service]+' ↗';
  if(!reduced.matches && !document.body.classList.contains('paused'))document.querySelector('.window').animate([{opacity:.3,transform:'translateY(8px)'},{opacity:1,transform:'perspective(800px) rotateY(-13deg) rotateX(9deg)'}],{duration:250,easing:'ease-out'});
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
