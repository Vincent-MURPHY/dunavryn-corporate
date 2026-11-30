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
  nav.innerHTML='<a class="brand" href="/'+(fr?'index-fr.html':'')+'"><img src="/assets/dunavryn-mark.svg" alt="">DUNAVRYN</a>'
      +'<div class="links">'+platform+solutions+link('/technology'+(fr?'-fr':'')+'.html',fr?'Technologie':'Technology')+resources+company+'</div>'
      +(fr?'<a class="lang-switch" href="/index.html" lang="en" hreflang="en" aria-label="English">EN</a><span class="lang-current" aria-current="true">FR</span>':'<span class="lang-current" aria-current="true">EN</span><a class="lang-switch" href="/index-fr.html" lang="fr" hreflang="fr" aria-label="Français">FR</a>');
  const explicit=current.querySelector('.lang-switch');
  if(explicit){const generated=nav.querySelector('.lang-switch');if(generated)generated.replaceWith(explicit.cloneNode(true));}
  header.replaceChildren(nav);
})();

(()=>{const links=document.querySelector('header nav .links');if(!links)return;const fr=document.documentElement.lang==='fr';const resource=[...links.querySelectorAll('details')].find(d=>/^(Resources|Ressources)$/.test(d.querySelector('summary')?.textContent.trim()));if(!resource)return;links.querySelectorAll('a[href="telecom-lab/"]').forEach(a=>a.remove());const a=document.createElement('a');a.href='/telecom-lab/';a.textContent='Orange CAMARA Playground';resource.querySelector('div')?.append(a);const m=document.createElement('a');m.href='/murphy-rentals/';m.textContent='Murphy Rentals MCP';resource.querySelector('div')?.append(m);const stripe=document.createElement('a');stripe.href='/stripe-mcp/';stripe.textContent='Stripe MCP';resource.querySelector('div')?.append(stripe)})();
(()=>{const nav=document.querySelector('header nav'),links=nav?.querySelector('.links');if(!links)return;const fr=document.documentElement.lang==='fr',mq=matchMedia('(max-width:1050px)'),b=document.createElement('button');b.type='button';b.className='mobile-toggle';b.textContent='☰ '+(fr?'Menu':'Menu');links.id='primary-navigation';b.setAttribute('aria-controls',links.id);nav.append(b);function reset(){links.hidden=mq.matches;b.setAttribute('aria-expanded',String(!links.hidden));links.querySelectorAll('details').forEach(d=>d.open=false)}b.addEventListener('click',()=>{links.hidden=!links.hidden;b.setAttribute('aria-expanded',String(!links.hidden));b.textContent=(links.hidden?'☰ ':'× ')+'Menu'});links.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>{if(d.open)links.querySelectorAll('details').forEach(x=>{if(x!==d)x.open=false})}));mq.addEventListener('change',reset);reset()})();
(()=>{const utility=document.querySelector('.utility .wrap'),foot=document.querySelector('footer .foot');const fr=document.documentElement.lang==='fr';function link(label){const a=document.createElement('a');a.href='mailto:vincent@dunavryn.com';a.textContent=label;return a}if(foot){const d=document.createElement('div');const h=document.createElement('h4');h.textContent='Contact';const a=link('vincent@dunavryn.com');a.style.cssText='white-space:nowrap;overflow-wrap:normal;word-break:normal;font-size:clamp(12px,3.5vw,14px)';d.style.gridColumn='1 / -1';const p=document.createElement('p');p.textContent=fr?'Partenariats, intégrations et demandes commerciales.':'Partnerships, integrations and business enquiries.';d.append(h,a,p);foot.append(d)}})();

(()=>{const d=[...document.querySelectorAll('header nav details')].find(x=>/^(Resources|Ressources)$/.test(x.querySelector('summary')?.textContent.trim()));if(!d)return;const a=document.createElement('a');a.href=document.documentElement.lang==='fr'?'/adversarial-lab/index-fr.html':'/adversarial-lab/';a.textContent=document.documentElement.lang==='fr'?'Laboratoire MCP adversarial':'Adversarial MCP Lab';d.querySelector('div')?.append(a)})();


/* Preserve language across all paired laboratory routes and documentation landing pages. */
(()=>{const fr=document.documentElement.lang==='fr';const labs=['telecom-lab','murphy-rentals','stripe-mcp','adversarial-lab'];const pair=location.pathname.match(/^\/(telecom-lab|murphy-rentals|stripe-mcp|adversarial-lab|docs)\/(?:index(?:-fr)?\.html)?$/);const a=document.querySelector('header .lang-switch');if(a&&pair)a.href='/'+pair[1]+'/'+(fr?'':'index-fr.html')+location.hash;for(const link of document.querySelectorAll('a[href]')){const u=new URL(link.href,location.href);if(u.origin!==location.origin)continue;const m=u.pathname.match(/^\/(telecom-lab|murphy-rentals|stripe-mcp|adversarial-lab)\/(?:index(?:-fr)?\.html)?$/);if(m&&labs.includes(m[1])&&link!==a)link.href='/'+m[1]+'/'+(fr?'index-fr.html':'')+u.hash;}if(a&&!pair&&/^\/(docs\/|preview\/)/.test(location.pathname)){a.href=fr?'/docs/':'/docs/index-fr.html';a.title=fr?'English documentation overview':'Sommaire de la documentation en français';}})();
