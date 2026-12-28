/* Hosted R5 candidate only. No enrollment submission, key use or external requests. */
const {test, expect} = require('@playwright/test');
const snapshot = require('../assets/data/global-metrics.json');
const raw = process.env.R5_PREVIEW_URL;
if (!raw) {
  test.skip('Hosted R5 requires an explicit DEV qualification URL', () => {});
} else {
const base = new URL(raw);
if (base.protocol !== 'https:' || !/^r5q-[a-f0-9]{12}---dunavryn-corporate-sandbox-[a-z0-9-]+\.a\.run\.app$/.test(base.hostname) || base.pathname !== '/' || base.search || base.hash) {
  throw new Error('Only the isolated R5 DEV qualification tag is allowed');
}
const origin=base.origin;
const devPortal=process.env.R5_PREVIEW_PORTAL_DEVELOPER;
const customerPortal=process.env.R5_PREVIEW_PORTAL_CUSTOMER;
if (!devPortal || !customerPortal || !devPortal.endsWith('.run.app') || !customerPortal.endsWith('.run.app')) throw new Error('Verified DEV portal origins required');

for (const fr of [false,true]) for (const width of [390,768,1440]) {
  test(`R5 hosted ${fr?'FR':'EN'} ${width}px`, async ({page}, testInfo) => {
    await page.setViewportSize({width,height:900});
    const errors=[], deniedWrites=[];
    await page.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url());
      if(!['GET','HEAD'].includes(req.method())){deniedWrites.push(req.method());return route.abort();}
      if(url.origin!==origin) return route.abort();
      return route.continue();
    });
    page.on('pageerror',error=>errors.push(String(error)));
    const suffix=fr?'-fr':'';
    const response=await page.goto(`${origin}/index${suffix}.html`);
    expect(response.status()).toBe(200);
    expect(response.headers()['x-robots-tag']).toBe('noindex, nofollow');
    expect(response.headers()['x-frame-options']).toBe('DENY');
    await expect(page.locator('html')).toHaveAttribute('lang',fr?'fr':'en');
    await expect(page.locator('h1')).toHaveText(fr?'Un outil d’IA approuvé peut changer.':'An approved AI tool can change.');
    await expect(page.locator('header .brand img')).toBeVisible();
    await expect.poll(()=>page.locator('header .brand img').evaluate(i=>i.complete&&i.naturalWidth>0)).toBeTruthy();
    await expect(page.locator('.r5-art img')).toHaveCount(3);
    for (const image of await page.locator('.r5-art img').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(()=>image.evaluate(i=>i.complete && i.naturalWidth>0)).toBeTruthy();
      const style=await image.evaluate(i=>{const s=getComputedStyle(i);return {border:s.borderTopWidth,shadow:s.boxShadow,mask:s.maskImage};});
      expect(style.border).toBe('0px'); expect(style.shadow).toBe('none'); expect(style.mask).not.toBe('none');
    }
    await expect(page.locator('#developer-resources h3')).toHaveText(['Global Trust Index API','European Intelligence API','Trust Evaluation Engine API']);
    const metrics=['web_records_processed','mcp_declarations','mcp_tool_listings'].map(k=>snapshot.metrics[k]);
    for (const v of metrics) {
      const displayed=fr?String(v).replace(/\B(?=(\d{3})+(?!\d))/g,' '):v.toLocaleString('en-US');
      await expect(page.locator('#global-discovery-snapshot')).toContainText(displayed);
    }
    const callout = page.locator('#r5-discovery-callout');
    await expect(callout).toBeVisible();
    await expect(callout.locator('.r5-trust-check h3')).toHaveText(fr?'Sachez quand les outils d’IA auxquels vous faites confiance deviennent un risque pour votre sécurité.':'Know when the AI tools you trust become a security risk.');
    await expect(callout.locator('.r5-trust-check-shield')).toBeVisible();
    await expect.poll(()=>callout.locator('.r5-trust-check-shield').evaluate(i=>i.complete&&i.naturalWidth>0)).toBeTruthy();
    const shortWeb=(snapshot.metrics.web_records_processed/1e9).toFixed(2);
    await expect(callout.locator('dd').nth(0)).toHaveText(fr?shortWeb.replace('.',',')+' Md':shortWeb+'B');
    await expect(callout.locator('dd').nth(1)).toHaveText(fr?snapshot.metrics.mcp_declarations.toLocaleString('en-US').replace(/,/g,' '):snapshot.metrics.mcp_declarations.toLocaleString('en-US'));
    await expect(callout.locator('a')).toHaveCount(1);
    await expect(callout.locator('a')).toContainText(fr?'Vérifier avec DUNAVRYN':'Check with DUNAVRYN');
    await expect(callout.locator('a')).toHaveAttribute('href','global-trust-index'+suffix+'.html');
    await expect(page.locator('.hero')).toContainText(fr?'nous n’avons pas besoin d’exécuter les outils évalués':'we do not need to execute the tools being assessed');
    await expect(page.locator('#cyber-intelligence-collector a')).toHaveCount(10);
    const diagram=page.locator('.connected-diagram');
    await expect(diagram).toBeVisible();
    await expect(diagram.locator('.signal')).toHaveCount(7);
    await diagram.locator('button').click();
    await expect(diagram.locator('button')).toHaveAttribute('aria-pressed','true');
    await expect.poll(()=>diagram.locator('.signal').first().evaluate(e=>getComputedStyle(e).animationPlayState)).toBe('paused');
    await diagram.locator('button').click();
    await expect(diagram.locator('button')).toHaveAttribute('aria-pressed','false');
    await expect(page.locator('#enterprise-access .actions a')).toHaveCount(1);
    await expect(page.locator('#enterprise-access .actions a')).toHaveAttribute('href',new RegExp(`/docs/access${suffix}\\.html$`));
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    await page.screenshot({path:testInfo.outputPath('homepage.png'),fullPage:true,animations:'disabled'});
    if(width<1051)await page.locator('header .mobile-toggle').click();
    const signIn=page.locator('header .signin-menu');
    await signIn.locator('summary').click();
    await expect(signIn.locator('a').nth(0)).toHaveAttribute('href',devPortal+'/');
    await expect(signIn.locator('a').nth(1)).toHaveAttribute('href',customerPortal+'/');
    const resources=page.locator('header .links > details').filter({has:page.locator('summary').getByText(fr?'Ressources':'Resources',{exact:true})});
    await resources.locator(':scope > summary').click();
    await expect(resources.getByRole('link',{name:fr?'Inscription client':'Customer registration',exact:true})).toHaveAttribute('href',fr?'/register/?lang=fr':'/register/');
    // Real local read-only navigation to commercial docs, no login or registration submission.
    await page.locator(`.hero a[href="docs/commercial-apis${suffix}.html"]`).click();
    await expect(page.locator('#global-trust-index-api')).toBeVisible();
    expect(new URL(page.url()).origin).toBe(origin);
    await page.goto(`${origin}/free-scanner${suffix}.html`);
    await expect(page.locator('#free-scanner-form')).toBeVisible();
    await page.goto(`${origin}/developers${suffix}.html`);
    await expect(page.locator('#api-families .r5-family-card')).toHaveCount(5);
    expect(deniedWrites).toEqual([]);
    expect(errors).toEqual([]);
  });
}
}
