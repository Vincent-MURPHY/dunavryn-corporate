const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const base='http://127.0.0.1:8000';
const labs=['telecom-lab','murphy-rentals','stripe-mcp','adversarial-lab'];
function pages(dir=''){return fs.readdirSync(dir||'.',{withFileTypes:true}).flatMap(e=>{const p=path.join(dir,e.name);return e.isDirectory()&&!e.name.startsWith('.')&&!['node_modules','tests'].includes(e.name)?pages(p):e.isFile()&&p.endsWith('.html')?[p]:[]})}
for(const file of pages())test('Page '+file,async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const response=await page.goto(base+'/'+file);expect(response.status()).toBe(200);
 await expect(page.locator('body > header')).toBeVisible();
 expect(errors).toEqual([]);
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

for(const file of pages())for(const width of [390,1440])test('Responsive '+file+' '+width,async({page},testInfo)=>{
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
for(const file of ['developers.html','developers-fr.html'])test('Production milestone '+file,async({page})=>{
 await page.goto(base+'/'+file);
 await expect(page.locator('#production-milestone-20261201')).toBeVisible();
 await expect(page.locator('#production-milestone-20261201')).toContainText('0.3.0');
 await expect(page.locator('#operational-milestone')).toBeVisible();
});

for(const width of [390,1440])test('Sandbox registration language round trip '+width,async({page})=>{
 await page.setViewportSize({width,height:900});await page.goto(base+'/docs/access.html');
 await expect(page.locator('header .lang-switch')).toHaveAttribute('href','/docs/access-fr.html');
 await page.locator('header .lang-switch').click();
 await expect(page).toHaveURL(base+'/docs/access-fr.html');
 await expect(page.locator('html')).toHaveAttribute('lang','fr');
 await expect(page.locator('#registration-heading')).toContainText('Créez votre clé API sandbox');
 await expect(page.locator('header .lang-switch')).toHaveAttribute('href','/docs/access.html');
 await page.locator('header .lang-switch').click();
 await expect(page).toHaveURL(base+'/docs/access.html');
 await expect(page.locator('#registration-heading')).toContainText('Create your sandbox key');
});

test('French homepage mobile API access menu opens French registration',async({page})=>{
 await page.setViewportSize({width:390,height:900});await page.goto(base+'/index-fr.html');
 await page.locator('header .mobile-toggle').click();
 await page.locator('header summary').filter({hasText:/^Ressources$/}).click();
 const access=page.locator('header a').filter({hasText:/^Accès API$/});
 await expect(access).toHaveAttribute('href',/\/docs\/access-fr\.html$/);
 await access.click();await expect(page).toHaveURL(base+'/docs/access-fr.html');
 await expect(page.locator('html')).toHaveAttribute('lang','fr');
 await expect(page.locator('#registration-heading')).toContainText('Créez votre clé API sandbox');
});
