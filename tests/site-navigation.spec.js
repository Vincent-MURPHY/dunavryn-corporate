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
