from playwright.sync_api import sync_playwright
with sync_playwright() as p:
  b=p.chromium.launch()
  for w,h in [(1280,900),(360,740)]:
    g=b.new_page(viewport={'width':w,'height':h}); errs=[]; g.on('pageerror',lambda e:errs.append(str(e)))
    g.goto('http://localhost:4173/matches',wait_until='domcontentloaded'); g.wait_for_selector('.mx-card'); g.wait_for_timeout(800)
    title=lambda:g.locator('.mx-card h2').inner_text()
    def drag(d):
      c=g.locator('.mx-card'); c.scroll_into_view_if_needed(); g.wait_for_timeout(500); r=c.bounding_box(); x,y=r['x']+r['width']/2,r['y']+40
      g.mouse.move(x,y); g.mouse.down(); g.mouse.move(x+d,y,steps=8); g.wait_for_timeout(300); g.mouse.up(); g.wait_for_timeout(500)
    a=title(); drag(25); small=title()==a
    drag(180); second=title(); drag(-180); third=title()
    g.get_by_role('button',name='Undo last decision').click(); restored=title()==second
    g.reload(); g.wait_for_selector('.mx-card'); persisted=title()==second
    g.get_by_role('button',name='My Matches').click(); inlist=g.locator('.mx-list').inner_text().lower().find(a.lower())>=0
    print(w,dict(smallDragIgnored=small,matched=second!=a,passed=third!=second,undo=restored,persisted=persisted,inMatches=inlist,overflow=g.evaluate('document.documentElement.scrollWidth-innerWidth'),errors=errs[:2]))
    g.get_by_role('button',name='Discover').click(); g.wait_for_timeout(500); g.screenshot(path=f'/tmp/x{w}.png')
