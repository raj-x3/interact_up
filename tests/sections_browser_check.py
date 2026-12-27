import subprocess,time
from playwright.sync_api import sync_playwright
B='http://localhost:4173'
with sync_playwright() as p:
  b=p.chromium.launch()
  for w in [1280,360]:
    n=f'{w}{int(time.time())}'; errs=[]; t=f'Group {n}'
    g=b.new_page(viewport={'width':w,'height':800}); g.set_default_timeout(8000); g.on('pageerror',lambda e:errs.append(str(e)[:90]))
    mail=f'sec{n}@example.test'; g.request.post(B+'/api/auth/register',data={'email':mail,'password':'long-enough-pw'})
    subprocess.run(['npx','tsx','server/index.ts','role',mail,'admin'],check=True,capture_output=True)
    go=lambda r:(g.goto(B+r,wait_until='domcontentloaded'),g.wait_for_timeout(900))
    go('/admin'); box=g.get_by_role('region',name='Manage sections'); box.get_by_label('Section to manage').select_option('mind'); g.wait_for_timeout(600)
    box.get_by_label('Group name').fill(t); box.get_by_label('Topic').fill('x'); box.get_by_label('Members-only materials').fill('SECRET'+n); box.get_by_role('button',name='Add',exact=True).click(); g.wait_for_timeout(900)
    go('/mind-nutrients'); li=g.locator('li',has_text=t); res={'hidden':'SECRET' not in g.inner_text('body')}
    li.locator('summary').click(); li.locator('textarea').fill('please'); li.get_by_role('button',name='Send request').click(); g.wait_for_timeout(900)
    go('/admin'); box.get_by_label('Section to manage').select_option('mind'); g.wait_for_timeout(700); box.locator('li',has_text='please').filter(has_text=t).get_by_role('button',name='Accept').click(); g.wait_for_timeout(900)
    go('/mind-nutrients'); res['unlocked']=('SECRET'+n) in g.inner_text('body'); over=[]
    for r in ['/startup-launch','/mind-nutrients','/immersion','/impact','/committee','/streak-arena','/admin']:
      go(r); o=g.evaluate('document.documentElement.scrollWidth-innerWidth')
      if o>0 or g.locator('h1').count()!=1: over.append((r,o))
    res['badPages']=over; print(w,res,errs[:2],flush=True)
