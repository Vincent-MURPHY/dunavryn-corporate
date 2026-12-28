const {test,expect,devices}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const base='http://127.0.0.1:8000';
const labs=['telecom-lab','murphy-rentals','stripe-mcp','adversarial-lab'];

for (const language of ['en', 'fr']) {
  for (const width of [1440, 768, 390]) {
    test(`Read-only Swagger header ${language} at ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      const suffix = language === 'fr' ? '-fr' : '';
      const response = await page.goto(`${base}/docs/swagger${suffix}.html`);
      expect(response.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await page.locator('#swagger-load').click();
      const explorer = page.locator('#swagger-ui');
      const header = explorer.locator('.info');
      const title = header.locator('.title');
      const badges = title.locator('small');
      await expect(title).toContainText('DUNAVRYN Developer API');
      await expect(badges).toHaveText(['1.0.0', 'OAS 3.1']);
      const text = await title.evaluate(element => {
        const range = document.createRange();
        range.selectNodeContents(element.firstChild);
        return Array.from(range.getClientRects(), line => line.toJSON());
      });
      const [version, openApi, bounds] = await Promise.all([
        badges.nth(0).boundingBox(), badges.nth(1).boundingBox(), header.boundingBox(),
      ]);
      expect(Math.abs(version.y - openApi.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(version.height - openApi.height)).toBeLessThanOrEqual(1);
      expect(version.x + version.width).toBeLessThan(openApi.x);
      for (const box of [...text, version, openApi]) {
        expect(box.x).toBeGreaterThanOrEqual(bounds.x - 1);
        expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
      }
      if (width <= 600) {
        expect(version.y).toBeGreaterThan(Math.max(...text.map(line => line.bottom)));
        const section = explorer.locator('.opblock-tag').first();
        const sectionTitle = await section.locator('a').first().boundingBox();
        const description = await section.locator('small').boundingBox();
        expect(description.y).toBeGreaterThanOrEqual(sectionTitle.y + sectionTitle.height - 1);
        expect(description.width).toBeGreaterThan(180);
      } else {
        expect(text).toHaveLength(1);
        expect(text[0].right).toBeLessThan(version.x);
        expect(Math.abs(text[0].y + text[0].height / 2 - version.y - version.height / 2)).toBeLessThanOrEqual(4);
      }
      for (const badge of await badges.all()) {
        await expect(badge).toHaveCSS('border-radius', '4px');
        await expect(badge).toHaveCSS('border-top-width', '1px');
        await expect(badge.locator('pre')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      }
      await expect(explorer.locator('.opblock')).toHaveCount(17);
      await expect(explorer.getByRole('button', { name: 'Authorize', exact: true })).toBeHidden();
      await explorer.locator('.opblock-summary-control').first().click();
      await expect(explorer.getByRole('button', { name: 'Try it out', exact: true })).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 2);
      await title.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath('swagger.png'), animations: 'disabled' });
    });
  }
}

function pages(dir=''){return fs.readdirSync(dir||'.',{withFileTypes:true}).flatMap(e=>{const p=path.join(dir,e.name);return e.isDirectory()&&!e.name.startsWith('.')&&!['node_modules','tests','qualification'].includes(e.name)?pages(p):e.isFile()&&p.endsWith('.html')?[p]:[]})}
for(const file of pages())test('Page '+file,async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const response=await page.goto(base+'/'+file);expect(response.status()).toBe(200);
 if(file.startsWith('console/')||file.startsWith('prototypes/customer-console.html')) await expect(page.locator('aside nav')).toBeVisible();
 else await expect(page.locator('body > header')).toBeVisible();
 expect(errors).toEqual([]);
 expect(await page.content(),file).not.toMatch(/founding[\s_-]*(?:five|5)|one focused pilot|cinq partenaires de conception|design partner programme|programme de partenariat/i);
 const missing=await page.locator('a[href],link[rel=stylesheet],script[src],img[src]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')||n.getAttribute('src')).filter(Boolean).map(s=>new URL(s,location.href)).filter(u=>u.origin===location.origin).map(u=>u.pathname));
 for(const p of new Set(missing)){const local=decodeURIComponent(p).replace(/^\//,'');expect(fs.existsSync(local||'index.html'),file+' -> '+p).toBeTruthy();}
});
for(const lab of labs)for(const width of [390,1440])test(lab+' language round trip '+width,async({page})=>{
 await page.setViewportSize({width,height:900});await page.goto(base+'/'+lab+'/');
 await expect(page.locator('header .lang-switch')).toHaveAttribute('href','/'+lab+'/index-fr.html');
 await page.locator('header .lang-switch').click();
 await expect(page.locator('html')).toHaveAttribute('lang','fr');
 await expect(page.locator('header .lang-switch')).toHaveAttribute('href','/'+lab+'/');
 await page.locator('header .lang-switch').click();
 await expect(page.locator('html')).toHaveAttribute('lang','en');
});
for(const french of pages().filter(file=>file.endsWith('-fr.html'))){
 const english=french.replace(/-fr\.html$/,'.html');
 if(!fs.existsSync(english))continue;
 const route=file=>file==='index.html'?'/':file.endsWith('/index.html')?'/'+file.slice(0,-'index.html'.length):'/'+file;
 const normalized=file=>route(file).replace(/\/index\.html$/,'/').replace(/^\/index\.html$/,'/');
 test('Bilingual link '+english+' ↔ '+french,async({page})=>{
  const currentRoute=()=>new URL(page.url()).pathname.replace(/\/index\.html$/,'/').replace(/^\/index\.html$/,'/');
  await page.goto(base+'/'+english);
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await page.locator('header a[lang="fr"],header .lang-switch').first().click();
  await expect(page.locator('html')).toHaveAttribute('lang','fr');
  await expect.poll(currentRoute).toBe(normalized(french));
  await page.locator('header a[lang="en"],header .lang-switch').first().click();
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await expect.poll(currentRoute).toBe(normalized(english));
 });
}

for(const file of pages())for(const width of [390,768,1440])test('Responsive '+file+' '+width,async({page},testInfo)=>{
 await page.setViewportSize({width,height:900});
 await page.goto(base+'/'+file);
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
 expect(overflow,file+' horizontal overflow').toBeLessThanOrEqual(2);
 if(['index.html','index-fr.html','developers.html','developers-fr.html','signal.html','signal-fr.html'].includes(file)){
  try {
   await testInfo.attach('page-preview',{body:await page.screenshot({fullPage:true,animations:'disabled',timeout:15000}),contentType:'image/png'});
  } catch (error) {
   console.warn('Non-blocking screenshot artifact failure for '+file+' '+width+': '+String(error));
  }
 }
});

for(const width of [390,1440])test('Customer registration navigation on all shared corporate headers '+width,async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width,height:900});
 const files=pages().filter(file=>fs.readFileSync(file,'utf8').includes('assets/navigation.js'));
 for(const file of files){
  await page.goto(base+'/'+file);
  const fr=await page.locator('html').getAttribute('lang')==='fr';
  if(width<1051)await page.locator('header .mobile-toggle').click();
  const resources=page.locator('header .links > details').filter({has:page.locator('summary').getByText(fr?'Ressources':'Resources',{exact:true})});
  await resources.locator(':scope > summary').click();
  const link=resources.getByRole('link',{name:fr?'Inscription client':'Customer registration',exact:true});
  await expect(link,file).toBeVisible();
  await expect(link,file).toHaveAttribute('href',fr?'/register/?lang=fr':'/register/');
  await link.click();
  await expect(page,file).toHaveURL(base+'/register/'+(fr?'?lang=fr':''));
  await expect(page.locator('html'),file).toHaveAttribute('lang',fr?'fr':'en');
 }
});

for(const fr of [false,true])for(const width of [390,1440])test('Authenticated portal navigation '+(fr?'fr':'en')+' '+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.goto(base+'/'+(fr?'index-fr.html':'index.html'));
 if(width<1051)await page.locator('header .mobile-toggle').click();
 const menu=page.locator('header .links > details').filter({has:page.locator('summary').getByText(fr?'Se connecter':'Sign in',{exact:true})});
 await menu.locator(':scope > summary').click();
 await expect(menu.getByRole('link',{name:fr?'Portail développeur':'Developer Portal',exact:true})).toHaveAttribute('href','https://developers.dunavryn.com/');
 await expect(menu.getByRole('link',{name:fr?'Espace client':'Customer Portal',exact:true})).toHaveAttribute('href','https://customers.dunavryn.com/');
 await expect(menu.locator('a')).toHaveCount(2);
 await expect(page.locator('header a[href*="founder"],header a[href*="admin"]')).toHaveCount(0);
});

const registrationOutcomes=[
 {label:'new',response:{status:'pending_approval',existing_registration:false},messages:[
  'Your email has been verified. Your registration is awaiting approval.',
  "Votre adresse e-mail a été vérifiée. Votre demande d'inscription est en attente de validation."]},
 {label:'pending',response:{status:'pending_approval',existing_registration:true},messages:[
  'Your organisation is already registered. Your request is awaiting approval.',
  'Votre organisation est déjà enregistrée. Votre demande est en attente de validation.']},
 {label:'approved',response:{status:'approved',existing_registration:true},messages:[
  'Your organisation is already registered and approved. You can sign in to the Customer Portal.',
  'Votre organisation est déjà enregistrée et approuvée. Vous pouvez accéder au Portail client.']},
 {label:'provisioning',response:{status:'provisioning',existing_registration:true},messages:[
  'Your request has been approved. We are setting up your customer portal access.',
  'Votre demande a été validée. Nous préparons votre accès au portail client.']},
 {label:'expired',response:{status:'licence_expired',existing_registration:true},messages:[
  'Your customer licence has expired. Contact DUNAVRYN to renew it.',
  'Votre licence client a expiré. Contactez DUNAVRYN pour la renouveler.']},
 {label:'suspended',response:{status:'suspended',existing_registration:true},messages:[
  'Your email has been verified. Contact DUNAVRYN about your registration.',
  'Votre adresse e-mail a été vérifiée. Contactez DUNAVRYN pour connaître la suite de votre demande.']}
];
for(const fr of [false,true])for(const outcome of registrationOutcomes)test(
 'Customer registration verification '+outcome.label+' '+(fr?'fr':'en'),async({page})=>{
 const requests=[];
 await page.route('**/v1/customers/*',async route=>{
  const request=route.request();
  requests.push({url:new URL(request.url()).pathname,body:request.postDataJSON()});
  await route.fulfill({headers:{'access-control-allow-origin':'*'},json:requests.length===1?{challenge:'a'.repeat(64)}:outcome.response});
 });
 await page.goto(base+'/register/'+(fr?'?lang=fr':''));
 await expect(page.locator('h1')).toHaveText(fr?'Enregistrer votre organisation':'Register your organisation');
 await expect(page.locator('#customer-portal-sign-in')).toBeVisible();
 await expect(page.locator('#customer-portal-sign-in')).toHaveText(fr?'Se connecter au Portail client':'Sign in to Customer Portal');
 const portalDestination='https://customers.dunavryn.com/?lang='+(fr?'fr':'en');
 await expect(page.locator('#customer-portal-sign-in')).toHaveAttribute('href',portalDestination);
 await expect(page.locator('#customer-admin-link')).toHaveAttribute('href',portalDestination);
 await expect(page.locator('#register-form')).toBeHidden();
 await expect(page.locator('#show-registration')).toBeVisible();
 await page.locator('#show-registration').click();
 await expect(page.locator('#register-form')).toBeVisible();
 await page.locator('#first').fill('Test');
 await page.locator('#last').fill('User');
 await page.locator('#company').fill('Example');
 await page.locator('#email').fill('test@example.invalid');
 await page.locator('#product-ase').check();
 await page.locator('#register-submit').click();
 await expect(page.locator('#verify-form')).toBeVisible();
 expect(requests[0]).toEqual({url:'/v1/customers/register',body:{first_name:'Test',last_name:'User',organisation_name:'Example',email:'test@example.invalid',products:['ATS','ASE'],locale:fr?'fr':'en'}});
 await page.locator('#otp').fill('123456');
 await page.locator('#verify-submit').click();
 await expect(page.locator('#status')).toHaveText(outcome.messages[Number(fr)]);
 if(outcome.label==='approved'){
  await expect(page.locator('#approval-guidance')).toBeHidden();
  await expect(page.locator('#customer-admin-link')).toHaveAttribute('href','https://customers.dunavryn.com/?lang='+(fr?'fr':'en'));
  await expect(page.locator('#customer-admin-link')).toHaveText(fr?'Se connecter au Portail client':'Sign in to Customer Portal');
 }
 expect(requests[1]).toEqual({url:'/v1/customers/verify-email',body:{challenge:'a'.repeat(64),code:'123456'}});
});

for(const fr of [false,true])for(const width of [390,1440])test('Developer Sandbox interactions '+(fr?'fr':'en')+' '+width,async({page})=>{
 const external=[];
 page.on('request',request=>{
  if(new URL(request.url()).origin!==base)external.push(request.url());
 });
 await page.setViewportSize({width,height:900});
 const suffix=fr?'-fr':'';
 await page.goto(base+'/developers'+suffix+'.html');
 await page.locator('#sandbox-scenario').selectOption('changed');
 await expect(page.locator('[data-example-request]')).toContainText('baseline');
 await page.locator('[data-playground] button').click();
 await expect(page.locator('[data-example-response]')).toContainText('review_required');
 await page.locator('#sandbox-scenario').selectOption('normal');
 await expect(page.locator('[data-example-result]')).toBeHidden();
 await page.locator('[data-playground] button').click();
 await expect(page.locator('[data-example-response]')).toContainText('no_observed_indicators');
 await page.goto(base+'/docs/index'+suffix+'.html');
 await page.locator('#code-language').selectOption('python');
 await expect(page.locator('[data-code-example] code')).toContainText('import requests');
 await page.locator('#code-language').selectOption('javascript');
 await expect(page.locator('[data-code-example] code')).toContainText('ATS_API_KEY');
 await page.goto(base+'/docs/access'+suffix+'.html');
 await page.locator('#engagement-track').selectOption('research');
 await expect(page.locator('[data-engagement-option=research]')).toBeVisible();
 await expect(page.locator('[data-engagement-option=enterprise]')).toBeHidden();
 await page.locator('#engagement-track').selectOption('enterprise');
 await expect(page.locator('[data-engagement-option=enterprise] a')).toHaveAttribute('href',fr?'/register/?lang=fr':'/register/');
 expect(external).toEqual([]);
});

test.describe('Android Chrome emulation',()=>{
 const {defaultBrowserType, ...android} = devices['Pixel 7'];
 test.use(android);
 for(const fr of [false,true])test('all redesign pages fit on Android '+(fr?'fr':'en'),async({page})=>{
  test.setTimeout(60_000);
  const suffix=fr?'-fr':'';
  const pages=[
   'index','signal','ats-signal','ats-semantic-engine','ats-intelligence',
   'how-it-works','solutions','business-value','technology','observatory',
   'developers','research','docs/index','docs/access','company','investors'
  ].map(page=>'/'+page+suffix+'.html');
  pages.push('/register/'+(fr?'?lang=fr':''));
  for(const path of pages){
   const response=await page.goto(base+path);
   expect(response.status(),path).toBe(200);
   await expect(page.locator('html'),path).toHaveAttribute('lang',fr?'fr':'en');
   await expect(page.locator('main h1'),path).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),path)
    .toBeLessThanOrEqual(2);
  }
  expect(await page.evaluate(()=>navigator.userAgent)).toMatch(/Android/);
  expect(await page.evaluate(()=>navigator.maxTouchPoints)).toBeGreaterThan(0);
 });
});

function canonicalPath(file){
 if(file==='index.html')return '/';
 if(file.endsWith('/index.html'))return '/'+file.slice(0,-'index.html'.length);
 return '/'+file;
}
test('Canonical URLs and language alternates are complete',async({page})=>{
 const files=pages().filter(file=>!file.startsWith('console/')&&!file.startsWith('prototypes/customer-console.html'));
 for(const file of files){
  await page.goto(base+'/'+file);
  const canonical='https://dunavryn.com'+canonicalPath(file);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href',canonical);
  if(file==='preview/index.html')
   await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content','noindex,follow');
  const french=file.endsWith('-fr.html')?file:file.endsWith('/index.html')?file.replace('index.html','index-fr.html'):file.replace('.html','-fr.html');
  const english=file.endsWith('-fr.html')?file.replace('-fr.html','.html'):file;
  if(files.includes(french)&&files.includes(english)){
   for(const [lang,target] of [['en',english],['fr',french],['x-default',english]]){
    await expect(page.locator('link[rel="alternate"][hreflang="'+lang+'"]')).toHaveAttribute('href','https://dunavryn.com'+canonicalPath(target));
   }
  }
 }
 const sitemap=fs.readFileSync('sitemap.xml','utf8');
 const sitemapUrls=new Set([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match=>match[1]));
 for(const file of files){
  const url='https://dunavryn.com'+canonicalPath(file);
  const noindex=/<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i.test(fs.readFileSync(file,'utf8'));
  if(noindex)expect(sitemapUrls,'Noindex page in sitemap: '+file).not.toContain(url);
  else expect(sitemapUrls,'Missing sitemap URL for '+file).toContain(url);
 }
 expect(sitemap).not.toContain('https://dunavryn.com/preview/');
});

for(const width of [390,768,1024,1440])test('Bilingual enterprise onboarding '+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 for(const french of [false,true]){
  const suffix=french?'-fr':'';
  await page.goto(base+'/index'+suffix+'.html');
  const section=page.locator('#enterprise-access');
  await expect(page.locator('html')).toHaveAttribute('lang',french?'fr':'en');
  const access=section.getByRole('link',{name:french?'Demander un accès entreprise':'Request enterprise access'});
  expect(await access.evaluate(link=>link.href)).toBe(base+'/docs/access'+suffix+'.html');
  // R5 keeps one enterprise CTA; the unchanged customer registration route remains in Resources.
  await expect(section.locator('a.button')).toHaveCount(1);
  await expect(section.locator('a[href*="evidence-centre"][href$="#partners"]')).toBeVisible();
  if(width<1051)await page.locator('header .mobile-toggle').click();
  const resources=page.locator('header .links > details').filter({has:page.locator('summary').getByText(french?'Ressources':'Resources',{exact:true})});
  await resources.locator(':scope > summary').click();
  const register=resources.getByRole('link',{name:french?'Inscription client':'Customer registration',exact:true});
  await expect(register).toBeVisible();
  await expect(register).toHaveAttribute('href','/register/'+(french?'?lang=fr':''));
  await expect(page.locator('footer a[href="mailto:vincent@dunavryn.com"]')).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
 }
});
for(const file of ['developers.html','developers-fr.html'])test('Production milestone '+file,async({page})=>{
 await page.goto(base+'/'+file);
 await expect(page.locator('#production-milestone-20261201')).toBeVisible();
 const french = file === 'developers-fr.html';
 const milestone = page.locator('#production-milestone-20261201');
 const research = french ? 'research-fr.html' : 'research.html';
 await expect(milestone.locator('#operational-milestone')).toHaveText(
   french
     ? 'Interfaces documentées et validation reproductible'
     : 'Documented interfaces and reproducible validation'
 );
 await expect(milestone.locator('a[href="' + research + '#benchmark-execution"]')).toBeVisible();
 await expect(milestone.locator('a[href="/' + research + '"]')).toBeVisible();
 await expect(page.locator('#operational-milestone')).toBeVisible();
});

for(const width of [390,1440])test('Sandbox registration language round trip '+width,async({page})=>{
 await page.setViewportSize({width,height:900});await page.goto(base+'/docs/access.html');
 await expect(page.locator('header .lang-switch')).toHaveAttribute('href','/docs/access-fr.html');
 await page.locator('header .lang-switch').click();
 await expect(page).toHaveURL(base+'/docs/access-fr.html');
 await expect(page.locator('html')).toHaveAttribute('lang','fr');
 await expect(page.getByRole('link',{name:/Inscription client/})).toHaveAttribute('href',/register\/\?lang=fr$/);
 await expect(page.locator('header .lang-switch')).toHaveAttribute('href','/docs/access.html');
 await page.locator('header .lang-switch').click();
 await expect(page).toHaveURL(base+'/docs/access.html');
 await expect(page.getByRole('link',{name:/Customer registration/})).toHaveAttribute('href',/register\/$/);
});

test('French homepage mobile API access menu opens French registration',async({page})=>{
 await page.setViewportSize({width:390,height:900});await page.goto(base+'/index-fr.html');
 await page.locator('header .mobile-toggle').click();
 await page.locator('header summary').filter({hasText:/^Ressources$/}).click();
 const access=page.locator('header a').filter({hasText:/^Accès API$/});
 await expect(access).toHaveAttribute('href',/\/docs\/access-fr\.html$/);
 await access.click();await expect(page).toHaveURL(base+'/docs/access-fr.html');
 await expect(page.locator('html')).toHaveAttribute('lang','fr');
 await expect(page.getByRole('link',{name:/Inscription client/})).toHaveAttribute('href',/register\/\?lang=fr$/);
});

for(const width of [390,1440])for(const fr of [false,true])for(const entry of ['index','docs/index']){
 test('ATS product navigation '+entry+' '+(fr?'fr':'en')+' '+width,async({page})=>{
  const suffix=fr?'-fr':'';
  await page.setViewportSize({width,height:900});
  await page.goto(base+'/'+entry+suffix+'.html');
  if(width<1051)await page.locator('header .mobile-toggle').click();
  const platform=page.locator('header .links > details').filter({has:page.locator('summary').getByText(fr?'Plateforme':'Platform',{exact:true})});
  await platform.locator('summary').click();
  for(const [label,target] of [['Agent Trust Signal','signal'],[fr?'Comment ça marche':'How it works','how-it-works'],['Architecture','technology'],[fr?'Intégrations':'Integrations','developers']])
   await expect(platform.getByRole('link',{name:label,exact:true})).toHaveAttribute('href',new RegExp('/?'+target+suffix+'\\.html$'));
  const solutions=page.locator('header .links > details').filter({has:page.locator('summary').getByText('Solutions',{exact:true})});
  await solutions.locator('summary').click();
  for(const [label,target] of [['ATS Signal','ats-signal'],['ATS Semantic Engine','ats-semantic-engine'],['ATS Intelligence','ats-intelligence']]){
   const link=solutions.getByRole('link',{name:label,exact:true});
   await expect(link).toBeVisible();
   await expect(link).toHaveAttribute('href','/'+target+suffix+'.html');
  }
  await expect(solutions.locator('a[href$="solutions'+suffix+'.html"]')).toBeVisible();
  await expect(solutions.locator('a[href$="business-value'+suffix+'.html"]')).toBeVisible();
  await solutions.getByRole('link',{name:'ATS Signal',exact:true}).click();
  await expect(page).toHaveURL(base+'/ats-signal'+suffix+'.html');
  await expect(page.locator('h1')).toHaveText('ATS Signal');
 });
}

for(const width of [390,1440])for(const fr of [false,true])test('ATS platform cards '+(fr?'fr':'en')+' '+width,async({page})=>{
 const suffix=fr?'-fr':'';
 await page.setViewportSize({width,height:900});await page.goto(base+'/signal'+suffix+'.html');
 const cards=page.locator('#ats-components article');
 await expect(cards).toHaveCount(3);
 for(const [i,target] of ['ats-signal','ats-semantic-engine','ats-intelligence'].entries())
  await expect(cards.nth(i).locator('a')).toHaveAttribute('href',target+suffix+'.html');
 const boxes=await cards.evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width}}));
 if(width===1440){expect(Math.max(...boxes.map(b=>b.y))-Math.min(...boxes.map(b=>b.y))).toBeLessThan(2);expect(Math.max(...boxes.map(b=>b.width))-Math.min(...boxes.map(b=>b.width))).toBeLessThan(2)}
 else {expect(boxes[0].y).toBeLessThan(boxes[1].y);expect(boxes[1].y).toBeLessThan(boxes[2].y)}
 await expect(cards.nth(1)).toContainText('ATS Semantic Engine');
 await expect(cards.nth(2)).toContainText('ATS Intelligence');
});

const seoPages=[
 'business-value.html','business-value-fr.html','company.html','company-fr.html',
 'developers.html','developers-fr.html','how-it-works.html','how-it-works-fr.html',
 'observatory.html','observatory-fr.html','research.html','research-fr.html',
 'solutions.html','solutions-fr.html','technology.html','technology-fr.html'
];
test('Bilingual corporate pages have unique, paired SEO metadata and static navigation',async()=>{
 const titles=new Set(),descriptions=new Set();
 for(const file of seoPages){
  const source=fs.readFileSync(file,'utf8');
  const title=source.match(/<title>(.*?)<\/title>/i)?.[1];
  const description=source.match(/<meta name="description" content="(.*?)">/i)?.[1];
  const canonical=source.match(/<link rel="canonical" href="(.*?)">/i)?.[1];
  const isFrench=file.endsWith('-fr.html');
  const english=file.replace('-fr.html','.html');
  const french=english.replace('.html','-fr.html');
  const expectedCanonical='https://dunavryn.com/'+(isFrench?french:english);
  expect(title,file+' title').toBeTruthy();
  expect(description,file+' description').toBeTruthy();
  expect(title.length,file+' title length').toBeLessThanOrEqual(60);
  expect(description.length,file+' description length').toBeLessThanOrEqual(160);
  expect(titles.has(title),file+' title must be unique').toBeFalsy();
  expect(descriptions.has(description),file+' description must be unique').toBeFalsy();
  titles.add(title);descriptions.add(description);
  expect(canonical,file+' canonical').toBe(expectedCanonical);
  expect(source).toContain('<link rel="alternate" hreflang="en" href="https://dunavryn.com/'+english+'">');
  expect(source).toContain('<link rel="alternate" hreflang="fr" href="https://dunavryn.com/'+french+'">');
  expect(source).toContain('<link rel="alternate" hreflang="x-default" href="https://dunavryn.com/'+english+'">');
  const header=source.match(/<header\b[\s\S]*?<\/header>/i)?.[0]||'';
  expect(header,file+' static navigation').toContain('<nav');
  expect(header,file+' static navigation links').toContain('class="links"');
  expect(header,file+' static language switch').toContain('class="lang-switch"');
 }
});

test('Corporate content images use optimized formats, dimensions and lazy loading',async()=>{
 const imagePages=['company.html','company-fr.html','how-it-works.html','how-it-works-fr.html','index.html','index-fr.html','signal.html','signal-fr.html','solutions.html','solutions-fr.html','technology.html','technology-fr.html'];
 for(const file of imagePages){
  const source=fs.readFileSync(file,'utf8');
  const pictures=[...source.matchAll(/<picture>(.*?)<\/picture>/gi)];
  for(const [,picture] of pictures){
   expect(picture).toContain('type="image/avif"');
   expect(picture).toContain('type="image/webp"');
   expect(picture).toMatch(/<img\b[^>]*\bwidth="\d+"/i);
   expect(picture).toMatch(/<img\b[^>]*\bheight="\d+"/i);
   expect(picture).toMatch(/<img\b[^>]*\balt="[^"]+"/i);
   if(!picture.includes('ats-network-approved.png'))expect(picture).toContain('loading="lazy"');
   for(const [,src] of picture.matchAll(/srcset="([^"]+)"/gi))expect(fs.existsSync(src),file+' -> '+src).toBeTruthy();
  }
 }
});

for (const suffix of ['', '-fr']) {
  test('Research priorities and collapsed evidence archive ' + (suffix || 'en'), async ({page}) => {
    await page.goto(base + '/research' + suffix + '.html');
    await expect(page.locator('main h1')).toContainText('Trust Evaluation Engine');
    await expect(page.locator('#research-programme article')).toHaveCount(6);
    await expect(page.locator('#benchmark-explorer')).toHaveCount(0);
    await expect(page.locator('script[src*="redesign-explorers.js"]')).toHaveCount(0);
    await expect(page.locator('a[href*="stripe-mcp/"],a[href*="telecom-lab/"],a[href*="murphy-rentals/"]')).toHaveCount(0);

    await expect(page.locator('#benchmark-programme table tbody tr')).toHaveCount(6);
    await expect(page.locator('#benchmark-programme a[href$="internal-holdout-20261222.json"]')).toBeVisible();

    await expect(page.locator('#historical-research details')).toHaveCount(1);
    const archive = page.locator('#benchmark-execution');
    await expect(archive.locator('p').first()).toBeHidden();
    await expect(page.locator('main').locator('p:visible').filter({hasText: /144|v0\.3\.0/})).toHaveCount(0);
    await archive.locator('summary').click();
    await expect(archive.locator('p').first()).toContainText(suffix ? 'métadonnées déclarées' : 'declared metadata');
    await expect(archive.locator('a[href*="evidence-centre"]')).toBeVisible();
    await page.goto(base + '/observatory' + suffix + '.html');
    await expect(page.locator('#coverage-explorer')).toHaveCount(0);
    await expect(page.locator('script[src*="redesign-explorers.js"]')).toHaveCount(0);
    await expect(page.locator('#gti-global-discovery')).toBeVisible();
    await expect(page.locator('main a[href*="#registry-evidence"]')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(/29 November 2026|29 novembre 2026/i);
  });
}

for (const suffix of ['', '-fr']) {
  for (const width of [320, 390, 768, 1440]) {
    test('GTI evaluation actions' + suffix + ' at ' + width + 'px', async ({page}) => {
      await page.setViewportSize({width, height: 900});
      await page.goto(base + '/global-trust-index' + suffix + '.html');
      const actions = page.locator('.gti-evaluation-actions');
      const scanner = actions.locator('a.button');
      const docs = actions.locator('a:not(.button)');
      await expect(scanner).toHaveAttribute('href', 'free-scanner' + suffix + '.html');
      await expect(docs).toHaveAttribute('href', 'docs/commercial-apis' + suffix + '.html#global-trust-index-api');
      const [group, primary, secondary] = await Promise.all([actions.boundingBox(), scanner.boundingBox(), docs.boundingBox()]);
      for (const box of [primary, secondary]) {
        expect(box.x).toBeGreaterThanOrEqual(group.x - 1);
        expect(box.x + box.width).toBeLessThanOrEqual(group.x + group.width + 1);
      }
      if (width <= 600) {
        expect(secondary.y).toBeGreaterThanOrEqual(primary.y + primary.height + 7);
        expect(Math.abs(secondary.x - primary.x)).toBeLessThanOrEqual(1);
      } else {
        expect(secondary.x).toBeGreaterThanOrEqual(primary.x + primary.width + 19);
        expect(Math.abs(secondary.y + secondary.height / 2 - primary.y - primary.height / 2)).toBeLessThanOrEqual(2);
      }
      const lines = await docs.evaluate(element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return new Set(Array.from(range.getClientRects(), rect => Math.round(rect.top))).size;
      });
      expect(lines).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 2);
    });
  }
}
