import subprocess,time,os
from playwright.sync_api import sync_playwright
env={**os.environ,'DATABASE_PATH':os.environ['DATABASE_PATH']}
B='http://localhost:4173'
with sync_playwright() as p:
  b=p.chromium.launch()
  for w,h in [(1280,900),(360,740)]:
    errs=[]; n=f'{w}{int(time.time())}'
    def user(role):
      g=b.new_context(viewport={'width':w,'height':h}).new_page(); g.set_default_timeout(8000); g.on('pageerror',lambda e:errs.append(str(e)[:80])); g.on('dialog',lambda d:d.accept())
      mail=f'{role}{n}@example.test'
      r=g.request.post(B+'/api/auth/register',data={'email':mail,'password':'long-enough-pw'}); assert r.ok,r.text()
      if role!='user': subprocess.run(['npx','tsx','server/index.ts','role',mail,role],env=env,check=True,capture_output=True)
      return g
    go=lambda g,r:(g.goto(B+r,wait_until='domcontentloaded'),g.wait_for_timeout(1000))
    click=lambda g,name:(g.get_by_role('button',name=name,exact=True).first.click(),g.wait_for_timeout(900))
    over=lambda g:g.evaluate('document.documentElement.scrollWidth-innerWidth')
    par,adm,usr=user('partner'),user('admin'),user('user'); title=f'QA listing {n}'; res={}
    go(par,'/partner')
    for f,v in dict(title=title,organization='QA Org',category='QA',eligibility='Anyone',location='Online',url='https://example.test').items(): par.locator(f'[name={f}]').fill(v)
    par.locator('textarea[name=description]').fill('Test listing'); click(par,'Submit for review')
    res['submitted']=title in par.locator('.mx-list').inner_text()
    go(usr,'/opportunities'); res['hiddenBefore']=title not in usr.inner_text('body')
    go(adm,'/admin'); click(adm,'Approve')
    row=adm.locator('li',has_text=title).filter(has=adm.get_by_role('button',name='Publish')); row.get_by_role('button',name='Publish').click(); adm.wait_for_timeout(900)
    res['overflow']=max(over(par),over(adm))
    go(usr,'/opportunities'); res['visible']=title in usr.inner_text('body')
    usr.get_by_role('button',name=f'Match: {title}').count()
    usr.get_by_role('link',name=title).first.click(); usr.wait_for_timeout(900)
    click(usr,'Save'); click(usr,'Match')
    go(usr,'/matches'); click(usr,'My Matches'); res['matched']=title in usr.inner_text('.mx-list')
    click(usr,'Saved'); res['saved']=title in usr.inner_text('.mx-list')
    go(adm,'/admin'); adm.locator('li',has_text=title).get_by_role('button',name='Unpublish').click(); adm.wait_for_timeout(900)
    go(usr,'/opportunities'); res['removed']=title not in usr.inner_text('body')
    go(usr,'/matches'); click(usr,'My Matches'); res['historyKept']=title in usr.inner_text('.mx-list')
    go(usr,'/admin'); res['userBlocked']='do not have access' in usr.inner_text('body')
    print(w,res,errs[:2],flush=True)
