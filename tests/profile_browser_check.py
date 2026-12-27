from playwright.sync_api import sync_playwright
with sync_playwright() as p:
  b=p.chromium.launch()
  for w,h in [(1280,900),(360,740)]:
    g=b.new_page(viewport={'width':w,'height':h}); errs=[]; g.on('pageerror',lambda e:errs.append(str(e))); g.set_default_timeout(8000)
    go=lambda r:(g.goto('http://localhost:4173'+r,wait_until='domcontentloaded'),g.wait_for_timeout(900))
    go('/profile'); g.get_by_label('Entrepreneurship & Startups').check(); g.get_by_role('button',name='Save preferences').click()
    over=g.evaluate('document.documentElement.scrollWidth-innerWidth')
    go('/matches'); why='Entrepreneurship' in g.locator('.mx-card').inner_text()
    g.get_by_role('button',name='Save',exact=True).click(); title=g.locator('.mx-card h2').inner_text()
    go('/opportunities'); shared=g.get_by_role('button',name='Saved (1)').or_(g.get_by_role('tab',name='Saved (1)')).count()==1
    g.get_by_role('button',name='Match: ').first.click(); matched=g.get_by_role('button',name='Matched: ').count()==1
    go('/matches'); g.get_by_role('button',name='My Matches').click(); listed=g.locator('.mx-list li').count()==1
    print(w,dict(recommended=why,sharedSave=shared,matchFromOpportunities=matched,listed=listed,overflow=over,errors=errs[:2]))
