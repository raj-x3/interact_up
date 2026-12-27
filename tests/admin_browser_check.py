import subprocess,time,os
from playwright.sync_api import sync_playwright
B='http://localhost:4173'
with sync_playwright() as p:
  b=p.chromium.launch()
  for w in [1280,360]:
    n=f'{w}{int(time.time())}'; errs=[]
    g=b.new_context(viewport={'width':w,'height':800}).new_page(); g.set_default_timeout(8000); g.on('pageerror',lambda e:errs.append(str(e)[:80]))
    g.on('dialog',lambda d:d.accept('Needs more detail') if d.type=='prompt' else d.accept())
    go=lambda r:(g.goto(B+r,wait_until='domcontentloaded'),g.wait_for_timeout(1000))
    mail=f'ed{n}@example.test'
    g.request.post(B+'/api/auth/register',data={'email':mail,'password':'long-enough-pw'})
    role=lambda x:subprocess.run(['npx','tsx','server/index.ts','role',mail,x],check=True,capture_output=True)
    role('partner'); t=f'Reject {n}'
    g.request.post(B+'/api/partner/submissions',data=dict(title=t,description='x',category='QA',url='https://example.test',organization=f'Org {n}',eligibility='Any',location='Online',mode='Online'))
    role('admin'); go('/admin'); g.locator('li',has_text=t).get_by_role('button',name='Reject').click(); g.wait_for_timeout(900)
    role('partner'); go('/partner'); res={'reasonShown':'Needs more detail' in g.inner_text('.mx-list')}
    g.get_by_role('button',name='Edit and resubmit').click(); g.get_by_role('button',name='Resubmit',exact=True).click(); g.wait_for_timeout(900)
    res['resubmitted']='pending' in g.inner_text('.mx-list')
    role('admin'); go('/admin'); g.locator('li',has_text=t).get_by_role('button',name='Approve').click(); g.wait_for_timeout(900)
    row=lambda title:g.locator('li',has_text=title).filter(has=g.get_by_role('button',name='Edit'))
    row(t).get_by_role('button',name='Edit').click(); g.locator('li form input[name=title]').fill('Edited '+n); g.locator('li form input[name=skills]').fill('zzskill'); g.get_by_role('button',name='Save changes').click(); g.wait_for_timeout(900)
    row('Edited '+n).get_by_role('button',name='Publish').click(); g.wait_for_timeout(900)
    go('/opportunities'); g.get_by_label('Skill').fill('zzskill'); g.wait_for_timeout(500); g.get_by_label('Organization').select_option(f'Org {n}'); g.wait_for_timeout(500)
    res['editedAndFiltered']=('Edited '+n) in g.inner_text('body')
    g.get_by_label('Skill').fill('nomatch'); g.wait_for_timeout(500); res['filterExcludes']=('Edited '+n) not in g.inner_text('body')
    res['overflow']=g.evaluate('document.documentElement.scrollWidth-innerWidth')
    go('/admin'); row('Edited '+n).get_by_role('button',name='Archive').click(); g.wait_for_timeout(900)
    go('/opportunities'); res['archivedGone']=('Edited '+n) not in g.inner_text('body')
    print(w,res,errs[:2],flush=True)
