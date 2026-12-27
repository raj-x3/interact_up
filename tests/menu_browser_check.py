from playwright.sync_api import sync_playwright
with sync_playwright() as p:
  b=p.chromium.launch()
  for w,h,rm in [(1440,900,'no-preference'),(820,1180,'no-preference'),(390,844,'no-preference'),(320,640,'reduce')]:
    pg=b.new_page(viewport={'width':w,'height':h},reduced_motion=rm); errs=[]; pg.set_default_timeout(6000)
    pg.on('pageerror',lambda e:errs.append(str(e)[:90]))
    pg.goto('http://localhost:4173/',wait_until='domcontentloaded'); pg.wait_for_timeout(1500); pg.evaluate('scrollTo({top:1500,behavior:"instant"})')
    t=pg.locator('button[aria-controls=site-menu]'); st=lambda:t.get_attribute('aria-expanded')
    x=t.bounding_box(); t.click(); pg.wait_for_timeout(1100)
    r={'open':st(),'shift':t.bounding_box()['x']-x['x'],'headerTop':pg.evaluate('document.querySelector("header").getBoundingClientRect().top'),'inert':pg.evaluate('document.querySelector("#main-content").inert')}
    pg.screenshot(path=f'/tmp/m{w}.png')
    for i in range(14): pg.keyboard.press('Tab')
    r['focusKept']=pg.evaluate('!document.activeElement.closest("#main-content,footer")')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(800)
    r['esc']=st(); r['restored']=t.evaluate('e=>e===document.activeElement'); r['scrollFree']=pg.evaluate('document.body.style.overflow==""')
    if w>500: t.click(); pg.wait_for_timeout(900); pg.mouse.click(40,h//2); r['outside']=st()
    t.click(); pg.wait_for_timeout(900); pg.get_by_role('navigation',name='Full navigation').get_by_role('link',name='Field Lab').click(); pg.wait_for_timeout(900)
    r['linkCloses']=st(); r['url']=pg.url[-10:]; r['overflowX']=pg.evaluate('document.documentElement.scrollWidth-innerWidth')
    if w>1000:
      l=pg.get_by_role('navigation',name='Primary navigation').get_by_role('link',name='Explore'); a=l.bounding_box(); l.hover(); pg.wait_for_timeout(700)
      r['roll']=l.locator('.roll>span').first.evaluate('e=>getComputedStyle(e).transform'); r['widthShift']=l.bounding_box()['width']-a['width']
    print(w,rm,r,errs[:2],flush=True)
