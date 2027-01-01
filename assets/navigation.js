/* Shared corporate navigation for documentation, preview and test labs. */
(()=>{
  const header=document.querySelector('body > header');
  const current=header?.querySelector('nav');
  if(!current || current.querySelector('.links details')) return;
  const fr=document.documentElement.lang==='fr';
  const tabs=current.querySelector('.labtabs');
  if(tabs){
    const wrapper=document.createElement('div');
    wrapper.className='wrap labtabs-wrap';
    wrapper.append(tabs);
    header.insertAdjacentElement('afterend',wrapper);
  }
  const link=(href,label)=>'<a href="'+href+'">'+label+'</a>';
  const submenu=(title,items)=>'<details><summary>'+title+'</summary><div>'+items.map(x=>link(x[0],x[1])).join('')+'</div></details>';
  const nav=document.createElement('nav');
  nav.className='wrap';
  nav.setAttribute('aria-label',fr?'Navigation principale':'Main navigation');
  const platform=submenu(fr?'Plateforme':'Platform',[
    ['/signal'+(fr?'-fr':'')+'.html','Agent Trust Signal'],
    ['/how-it-works'+(fr?'-fr':'')+'.html',fr?'Comment ça marche':'How it works']]);
  const solutions=submenu('Solutions',[
    ['/solutions'+(fr?'-fr':'')+'.html',fr?'Sécurité en entreprise':'Enterprise security'],
    ['/business-value'+(fr?'-fr':'')+'.html',fr?'Valeur métier':'Business value']]);
  const resources=submenu(fr?'Ressources':'Resources',[
    ['/observatory'+(fr?'-fr':'')+'.html',fr?'Observatoire de sécurité':'Security observatory'],
    ['/developers'+(fr?'-fr':'')+'.html',fr?'Développeurs':'Developers'],
    ['/docs/'+(fr?'index-fr.html':'index.html'),fr?'Documentation API':'API documentation'],
    ['/research'+(fr?'-fr':'')+'.html',fr?'Recherche':'Research']]);
  const company=submenu(fr?'Entreprise':'Company',[
    ['/company'+(fr?'-fr':'')+'.html',fr?'À propos':'About us'],
    ['/investors'+(fr?'-fr':'')+'.html',fr?'Investisseurs':'Investors']]);
  const signIn=submenu(fr?'Se connecter':'Sign in',[
    ['https://developers.dunavryn.com/',fr?'Portail développeur':'Developer Portal'],
    ['https://customers.dunavryn.com/',fr?'Espace client':'Customer Portal']]).replace('<details>','<details class="signin-menu">');
  nav.innerHTML='<a class="brand" href="/'+(fr?'index-fr.html':'')+'"><img src="/assets/dunavryn-mark.svg" alt="">DUNAVRYN</a>'
      +'<div class="links">'+platform+solutions+link('/technology'+(fr?'-fr':'')+'.html',fr?'Technologie':'Technology')+resources+company+signIn+'</div>'
      +(fr?'<a class="lang-switch" href="/index.html" lang="en" hreflang="en" aria-label="English">EN</a><span class="lang-current" aria-current="true">FR</span>':'<span class="lang-current" aria-current="true">EN</span><a class="lang-switch" href="/index-fr.html" lang="fr" hreflang="fr" aria-label="Français">FR</a>');
  const explicit=current.querySelector('.lang-switch');
  if(explicit){const generated=nav.querySelector('.lang-switch');if(generated)generated.replaceWith(explicit.cloneNode(true));}
  header.replaceChildren(nav);
})();

/* Add the authenticated entry point to pages that already ship a structured header. */
(()=>{
  const links=document.querySelector('header nav .links');
  if(!links || links.querySelector('.signin-menu'))return;
  const fr=document.documentElement.lang==='fr';
  const menu=document.createElement('details');
  menu.className='signin-menu';
  const summary=document.createElement('summary');
  summary.textContent=fr?'Se connecter':'Sign in';
  const panel=document.createElement('div');
  for(const [href,label] of [
    ['https://developers.dunavryn.com/',fr?'Portail développeur':'Developer Portal'],
    ['https://customers.dunavryn.com/',fr?'Espace client':'Customer Portal']
  ]){
    const link=document.createElement('a');
    link.href=href;
    link.textContent=label;
    panel.append(link);
  }
  menu.append(summary,panel);
  links.append(menu);
})();

(()=>{const fr=document.documentElement.lang==='fr',suffix=fr?'-fr':'';
  const menus=[...document.querySelectorAll('header nav .links > details')];
  const add=(panel,href,label,before=null)=>{const a=document.createElement('a');a.href=href;a.textContent=label;panel.insertBefore(a,before)};
  const platform=menus.find(d=>/^(Platform|Plateforme)$/.test(d.querySelector('summary')?.textContent.trim()))?.querySelector('div');
  if(platform){add(platform,'/technology'+suffix+'.html',fr?'Architecture':'Architecture');add(platform,'/developers'+suffix+'.html',fr?'Intégrations':'Integrations')}
  const solutions=menus.find(d=>d.querySelector('summary')?.textContent.trim()==='Solutions')?.querySelector('div');
  if(solutions){for(const a of [...solutions.querySelectorAll('a')]){if(/^\/enterprise-iam(?:-fr)?\.html$/.test(a.pathname))a.remove()}const business=[...solutions.querySelectorAll('a')].find(a=>/^\/business-value(?:-fr)?\.html$/.test(a.pathname));add(solutions,'/enterprise-iam'+suffix+'.html',fr?'IAM & SSO entreprise':'Enterprise IAM & SSO',business||null);const first=solutions.firstChild;for(const [path,label] of [['ats-signal','ATS Signal'],['ats-semantic-engine','ATS Semantic Engine'],['ats-intelligence','ATS Intelligence'],['ats-dashboard','ATS Dashboard']])add(solutions,'/'+path+suffix+'.html',label,first)}
})();
(()=>{const fr=document.documentElement.lang==='fr';const resource=[...document.querySelectorAll('header nav .links > details')].find(d=>/^(Resources|Ressources)$/.test(d.querySelector('summary')?.textContent.trim()));if(!resource)return;const panel=resource.querySelector('div');if(!panel)return;panel.replaceChildren();const add=(parent,href,label)=>{const a=document.createElement('a');a.href=href;a.textContent=label;parent.append(a)};add(panel,fr?'/developers-fr.html':'/developers.html',fr?'Portail développeurs':'Developer portal');add(panel,fr?'/mcp-scanner-fr.html':'/mcp-scanner.html',fr?'Scanner MCP gratuit':'Free MCP Scanner');add(panel,fr?'/docs/index-fr.html':'/docs/swagger.html',fr?'Documentation API':'API reference');add(panel,fr?'/docs/access-fr.html':'/docs/access.html',fr?'Accès API':'API access');add(panel,fr?'/register/?lang=fr':'/register/',fr?'Inscription client':'Customer registration');const hr=document.createElement('hr');hr.style.cssText='border:0;border-top:1px solid #ccc;margin:8px 0';panel.append(hr);const observatory=document.createElement('details');observatory.className='resource-observatory';const observatorySummary=document.createElement('summary');observatorySummary.textContent=fr?'Observatoire de cybersécurité':'Security Observatory';const observatoryPanel=document.createElement('div');add(observatoryPanel,fr?'/observatory-fr.html':'/observatory.html',fr?'Vue d’ensemble':'Overview');add(observatoryPanel,fr?'/european-intelligence-fr.html':'/european-intelligence.html',fr?'Renseignement européen':'European Intelligence');observatory.append(observatorySummary,observatoryPanel);panel.append(observatory);add(panel,fr?'/research-fr.html':'/research.html',fr?'Recherche':'Research');add(panel,fr?'/adversarial-lab/index-fr.html':'/adversarial-lab/',fr?'Laboratoire MCP adversarial':'Adversarial MCP Security Lab')})();
(()=>{const nav=document.querySelector('header nav'),links=nav?.querySelector('.links');if(!links)return;const fr=document.documentElement.lang==='fr',mq=matchMedia('(max-width:1050px)'),b=document.createElement('button');b.type='button';b.className='mobile-toggle';b.textContent='☰ '+(fr?'Menu':'Menu');links.id='primary-navigation';b.setAttribute('aria-controls',links.id);nav.append(b);function reset(){links.hidden=mq.matches;b.setAttribute('aria-expanded',String(!links.hidden));links.querySelectorAll('details').forEach(d=>d.open=false)}b.addEventListener('click',()=>{links.hidden=!links.hidden;b.setAttribute('aria-expanded',String(!links.hidden));b.textContent=(links.hidden?'☰ ':'× ')+'Menu'});links.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>{if(d.open)links.querySelectorAll('details').forEach(x=>{if(x!==d&&!x.contains(d)&&!d.contains(x))x.open=false})}));mq.addEventListener('change',reset);reset()})();
(()=>{const utility=document.querySelector('.utility .wrap'),foot=document.querySelector('footer .foot');const fr=document.documentElement.lang==='fr';function link(label){const a=document.createElement('a');a.href='mailto:vincent@dunavryn.com';a.textContent=label;return a}if(foot&&!document.body.hasAttribute('data-r5-home')){if(!foot.querySelector('.footer-observatory')){const d=document.createElement('div');d.className='footer-observatory';const h=document.createElement('h4');h.textContent=fr?'Observatoire de cybersécurité':'Security Observatory';const overview=document.createElement('a');overview.href=fr?'/observatory-fr.html':'/observatory.html';overview.textContent=fr?'Vue d’ensemble':'Overview';const european=document.createElement('a');european.href=fr?'/european-intelligence-fr.html':'/european-intelligence.html';european.textContent=fr?'Renseignement européen':'European Intelligence';d.append(h,overview,european);foot.append(d)}const d=document.createElement('div');const h=document.createElement('h4');h.textContent=fr?'Contact':'Contact';const a=link('vincent@dunavryn.com');a.style.cssText='white-space:nowrap;overflow-wrap:normal;word-break:normal;font-size:clamp(12px,3.5vw,14px)';d.style.gridColumn='1 / -1';const p=document.createElement('p');p.textContent=fr?'Partenariats, intégrations et demandes commerciales.':'Partnerships, integrations and business enquiries.';d.append(h,a,p);foot.append(d)}})();

(()=>{const path=location.pathname;const fr=document.documentElement.lang==='fr';if(!/^\/mcp-scanner(?:-fr)?\.html$/.test(path))return;const main=document.querySelector('main');if(!main||main.querySelector('.observatory-context-link'))return;const section=document.createElement('section');section.className='wrap section observatory-context-link';const heading=document.createElement('h2');heading.textContent=fr?'Du scanner au renseignement européen':'From scanning to European intelligence';const copy=document.createElement('p');copy.textContent=fr?'Consultez les sources européennes vérifiées et leur provenance dans le renseignement européen.':'Review verified European sources and provenance in European Intelligence.';const link=document.createElement('a');link.href=fr?'/european-intelligence-fr.html':'/european-intelligence.html';link.textContent=fr?'Explorer le renseignement européen ↗':'Explore European intelligence ↗';section.append(heading,copy,link);main.append(section)})();

(()=>{if(document.body.hasAttribute('data-r5-home'))return;const actions=document.querySelector('.hero .actions');if(!actions||actions.querySelector('.european-intelligence-cta'))return;const fr=document.documentElement.lang==='fr';const link=document.createElement('a');link.className='button european-intelligence-cta';link.href=fr?'/european-intelligence-fr.html':'/european-intelligence.html';link.textContent=fr?'Explorer le renseignement européen ↗':'Explore European intelligence ↗';actions.append(link)})();



/* Preserve language across all paired laboratory routes and documentation landing pages. */
(()=>{const fr=document.documentElement.lang==='fr';const labs=['telecom-lab','murphy-rentals','stripe-mcp','adversarial-lab'];const pair=location.pathname.match(/^\/(telecom-lab|murphy-rentals|stripe-mcp|adversarial-lab|docs)\/(?:index(?:-fr)?\.html)?$/);const a=document.querySelector('header .lang-switch');if(a&&pair)a.href='/'+pair[1]+'/'+(fr?'':'index-fr.html')+location.hash;for(const link of document.querySelectorAll('a[href]')){const u=new URL(link.href,location.href);if(u.origin!==location.origin)continue;const m=u.pathname.match(/^\/(telecom-lab|murphy-rentals|stripe-mcp|adversarial-lab)\/(?:index(?:-fr)?\.html)?$/);if(m&&labs.includes(m[1])&&link!==a)link.href='/'+m[1]+'/'+(fr?'index-fr.html':'')+u.hash;}if(a&&!pair&&/^\/(docs\/|preview\/)/.test(location.pathname)){a.href=fr?'/docs/':'/docs/index-fr.html';a.title=fr?'English documentation overview':'Sommaire de la documentation en français';}})();

/* Preserve registration language across all corporate entry points. */
(()=>{const fr=document.documentElement.lang==='fr';const path=location.pathname;const isAccess=/^\/docs\/access(?:-fr)?\.html$/.test(path);const selector=document.querySelector('header .lang-switch');if(isAccess&&selector){selector.href=fr?'/docs/access.html':'/docs/access-fr.html';selector.title=fr?'English':'Français';}for(const a of document.querySelectorAll('a[href]')){if(a===selector)continue;const u=new URL(a.href,location.href);if(u.origin===location.origin&&/^\/docs\/access(?:-fr)?\.html$/.test(u.pathname)){u.pathname=fr?'/docs/access-fr.html':'/docs/access.html';a.href=u.href;}}})();

/* Global header brand signature; keep footer and favicon unchanged. */
(()=>{const brand=document.querySelector('body > header nav .brand');if(!brand||brand.querySelector('.brand-lockup'))return;const img=brand.querySelector('img');if(!img)return;const lockup=document.createElement('span');lockup.className='brand-lockup';const name=document.createElement('strong');name.textContent='DUNAVRYN';const tagline=document.createElement('small');tagline.textContent='Agentic AI Trust Intelligence';lockup.append(name,tagline);brand.replaceChildren(img,lockup);const style=document.createElement('style');style.textContent='body > header nav .brand .brand-lockup{display:flex;flex-direction:column;justify-content:center;line-height:1.05;border-left:1px solid #879b96;padding-left:8px;color:#102b38;letter-spacing:normal;min-width:0}body > header nav .brand .brand-lockup strong{font-size:clamp(17px,2vw,25px);letter-spacing:.075em;font-weight:800}body > header nav .brand .brand-lockup small{font-size:clamp(8px,.85vw,11px);font-weight:600;color:#007b73;letter-spacing:0;margin-top:3px;white-space:nowrap}body > header nav .brand img{filter:none}@media(max-width:480px){body > header nav .brand .brand-lockup{padding-left:5px}body > header nav .brand .brand-lockup strong{font-size:15px}body > header nav .brand .brand-lockup small{font-size:8px}body > header nav .brand{gap:0}@media(max-width:350px){body > header nav .brand{flex-basis:100%}}}';document.head.append(style)})();


/* Include the visible language abbreviation in the switch's accessible name. */
for (const selector of document.querySelectorAll('header .lang-switch')) {
  const name = selector.getAttribute('aria-label');
  const abbreviation = selector.textContent.trim();
  if (name && abbreviation) selector.setAttribute('aria-label', abbreviation + ' ' + name);
}

/* Live Demo: after Sign in and before the EN/FR selector. Release only after the
   production demonstration has passed its hosted live API gate. */
(()=>{
  const nav=document.querySelector('body > header nav');
  if(!nav||nav.querySelector('.live-demo-nav'))return;
  const fr=document.documentElement.lang.toLowerCase().startsWith('fr');
  const a=document.createElement('a');
  a.className='live-demo-nav';
  a.href='https://demo.dunavryn.com/';
  a.textContent=fr?'Démo en direct':'Live Demo';
  const signIn=nav.querySelector('.signin-menu');
  if(signIn)signIn.insertAdjacentElement('afterend',a);
  else {
    const language=nav.querySelector('.lang-switch,.lang-current');
    if(language)language.insertAdjacentElement('beforebegin',a);else nav.append(a);
  }
  const style=document.createElement('style');
  style.textContent='body > header nav a.live-demo-nav{display:inline-flex!important;align-items:center;justify-content:center;white-space:nowrap;box-sizing:border-box;padding:.65rem .95rem;border:1px solid #4055a5;border-radius:999px;background:#eef1ff;color:#344a9b;text-decoration:none;font-weight:650;font-size:clamp(12px,1vw,15px);line-height:1.15;flex-shrink:0}body > header nav a.live-demo-nav:hover{background:#e2e8ff}body > header nav a.live-demo-nav:focus-visible{outline:2px solid #4055a5;outline-offset:3px}@media(max-width:600px){body > header nav a.live-demo-nav{padding:.5rem .65rem;font-size:12px}}';
  document.head.append(style);
})();
