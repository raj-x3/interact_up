import time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
  b=p.chromium.launch()
  for w,h in [(1280,900),(360,740)]:
    g=b.new_page(viewport={'width':w,'height':h}); errs=[]; g.on('dialog',lambda d:d.accept()); g.on('pageerror',lambda e:errs.append(str(e))); g.set_default_timeout(8000)
    go=lambda r:(g.goto('http://localhost:4173'+r,wait_until='domcontentloaded'),g.wait_for_timeout(900))
    click=lambda n:(g.get_by_role('button',name=n,exact=True).click(),g.wait_for_timeout(900))
    mine=lambda:(go('/matches'),click('My Matches'),g.locator('.mx-list li strong').count())[2]
    go('/matches'); click('Match')
    go('/account'); click('New here? Create an account'); mail=f't{w}{int(time.time())}@example.test'
    def creds(): g.get_by_label('Email').fill(mail); g.get_by_label('Password').fill('long-enough-pw')
    creds(); click('Create account')
    empty=mine()==0
    go('/account'); g.get_by_role('button',name='Import').click(); g.wait_for_timeout(900)
    imported=mine()==1
    click('Discover'); click('Match'); persisted=mine()==2
    click('Discover'); click('Undo last decision'); undone=mine()==1
    go('/account'); click('Log out'); creds(); click('Log in'); back=mine()==1
    print(w,dict(accountStartsEmpty=empty,imported=imported,persistsReload=persisted,undo=undone,relogin=back,overflow=g.evaluate('document.documentElement.scrollWidth-innerWidth'),errors=errs[:2]))
