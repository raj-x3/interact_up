import subprocess,time,base64
from playwright.sync_api import sync_playwright
B='http://localhost:4173'
PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
with sync_playwright() as p:
  b=p.chromium.launch()
  for w in [1280,360]:
    n=f'{w}{int(time.time())}'; errs=[]; t=f'Stage3 {n}'
    g=b.new_context(viewport={'width':w,'height':800},reduced_motion='reduce').new_page(); g.set_default_timeout(8000); g.on('pageerror',lambda e:errs.append(str(e)[:90])); g.on('dialog',lambda d:d.accept('Add detail'))
    mail=f's{n}@example.test'; g.request.post(B+'/api/auth/register',data={'email':mail,'password':'long-enough-pw'})
    role=lambda x:subprocess.run(['npx','tsx','server/index.ts','role',mail,x],check=True,capture_output=True)
    go=lambda r:(g.goto(B+r,wait_until='domcontentloaded'),g.wait_for_timeout(1000))
    btn=lambda name,scope=None:((scope or g).get_by_role('button',name=name,exact=True).first.click(),g.wait_for_timeout(900))
    over=lambda:g.evaluate('document.documentElement.scrollWidth-innerWidth')
    res={}
    role('partner'); go('/partner'); g.locator('summary').click(); g.locator('details input[name=name]').fill('Org '+n); btn('Save organization'); res['org']='Organization saved' in g.inner_text('body')
    f=g.locator('form').filter(has=g.locator('textarea'))
    f.locator('[name=title]').fill(t); btn('Save draft'); res['draft']='draft' in g.inner_text('.mx-list')
    btn('Continue draft')
    for k,v in dict(organization='Org',category='QA',eligibility='Any',location='Online',url='https://example.test').items(): f.locator(f'[name={k}]').fill(v)
    f.locator('textarea').fill('d'); f.locator('input[type=file]').set_input_files(files=[{'name':'a.png','mimeType':'image/png','buffer':PNG}]); g.wait_for_timeout(900); btn('Submit for review'); over1=over()
    role('admin'); go('/admin'); btn('Request changes',g.locator('li',has_text=t))
    role('partner'); go('/partner'); res['changes']='changes requested' in g.inner_text('.mx-list'); btn('Edit and resubmit'); btn('Resubmit')
    role('admin'); go('/admin'); btn('Approve',g.locator('li',has_text=t)); btn('Publish',g.locator('li',has_text=t))
    role('partner'); go('/partner'); res['liveStatus']='listing published' in g.inner_text('.mx-list')
    go('/explore'); poster=g.get_by_role('link',name=f'Details: {t}'); res['explore']=poster.count()==1
    res['image']=poster.locator('img').evaluate('i=>{i.scrollIntoView();return i.complete&&i.naturalWidth>0}'); over2=over()
    poster.focus(); g.keyboard.press('Enter'); g.wait_for_timeout(900); res['keyboardDetails']=g.locator('h1').inner_text()==t
    go('/explore?view=initiatives'); res['initiatives']=g.get_by_role('link',name=f'Details: {t}').count()==0 and g.locator('h1').count()>0; over3=over()
    go('/'); g.locator('#section-opportunities').scroll_into_view_if_needed(); g.wait_for_timeout(900); res['homeTeaser']=t in g.locator('#section-opportunities').inner_text()
    res['overflow']=max(over1,over2,over3,over())
    print(w,res,errs[:2],flush=True)
