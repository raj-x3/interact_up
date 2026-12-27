import subprocess,time
from playwright.sync_api import sync_playwright
B='http://localhost:4173'
with sync_playwright() as p:
  b=p.chromium.launch()
  for w in [1280,360]:
    n=f'{w}{int(time.time())}'; errs=[]
    def user(x):
      g=b.new_context(viewport={'width':w,'height':800}).new_page(); g.set_default_timeout(8000); g.on('pageerror',lambda e:errs.append(str(e)[:80]))
      mail=f'{x}{n}@example.test'; g.request.post(B+'/api/auth/register',data={'email':mail,'password':'long-enough-pw'}); return g,mail
    role=lambda m,r:subprocess.run(['npx','tsx','server/index.ts','role',m,r],check=True,capture_output=True)
    (boss,bm),(mem,mm)=user('boss'),user('mem'); role(bm,'admin')
    go=lambda g,r:(g.goto(B+r,wait_until='domcontentloaded'),g.wait_for_timeout(900))
    btn=lambda g,x:(g.get_by_role('button',name=x,exact=True).first.click(),g.wait_for_timeout(900))
    for m,nm,mgr in [(bm,'Boss'+n,True),(mm,'Mem'+n,False)]:
      boss.request.post(B+'/api/admin/members',data={'email':m,'name':nm,'role_title':'Test','can_manage':mgr})
    go(boss,'/member'); boss.get_by_label('Task title').fill('Task '+n); boss.get_by_label('Details').fill('d')
    boss.get_by_label('Reviewer').select_option(label=f'Boss{n} (Test)'); btn(boss,'Create task')
    go(mem,'/member'); li=mem.locator('li',has_text='Task '+n); li.get_by_role('button',name='Claim').click(); mem.wait_for_timeout(900)
    li.get_by_label('Your work').fill('finished'); li.get_by_role('button',name='Submit work').click(); mem.wait_for_timeout(900)
    go(boss,'/member'); boss.locator('li',has_text='finished').get_by_role('button',name='Approve').click(); boss.wait_for_timeout(900)
    go(mem,'/member'); res={'completed':'completed' in li.inner_text()}
    over=max(g.evaluate('document.documentElement.scrollWidth-innerWidth') for g in (mem,boss))
    mem.request.post(B+'/api/sections/startup',data={'title':'S'+n,'summary':'x'})
    e=boss.request.get(B+'/api/admin/sections/startup').json()['entries'][0]
    boss.request.put(B+f"/api/sections/startup/{e['id']}",data={**e,'status':'published'})
    boss.request.post(B+'/api/sections/startup/requests',data={'entry_id':e['id'],'message':'join '+n})
    go(mem,'/startup-launch'); btn(mem,'Accept'); res['founderAccepted']='accepted' in mem.locator('li',has_text='join '+n).inner_text()
    res['overflow']=over; print(w,res,errs[:2],flush=True)
