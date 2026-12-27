import subprocess,time,base64
from playwright.sync_api import sync_playwright
B='http://localhost:4173'
PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
with sync_playwright() as p:
  b=p.chromium.launch()
  for w in [1280,360]:
    n=f'{w}{int(time.time())}'; errs=[]; t=f'QA event {n}'
    g=b.new_page(viewport={'width':w,'height':800}); g.set_default_timeout(8000); g.on('pageerror',lambda e:errs.append(str(e)[:90]))
    mail=f'ev{n}@example.test'; g.request.post(B+'/api/auth/register',data={'email':mail,'password':'long-enough-pw'})
    subprocess.run(['npx','tsx','server/index.ts','role',mail,'admin'],check=True,capture_output=True)
    go=lambda r:(g.goto(B+r,wait_until='domcontentloaded'),g.wait_for_timeout(1000))
    over=lambda:g.evaluate('document.documentElement.scrollWidth-innerWidth')
    go('/admin'); box=g.get_by_role('region',name='Manage events')
    box.get_by_label('Event name').fill(t); box.get_by_label('Event date').fill('2027-03-01'); box.locator('input[type=file]').set_input_files(files=[{'name':'a.png','mimeType':'image/png','buffer':PNG}]); g.wait_for_timeout(900)
    box.get_by_label('Event visibility').select_option('published'); box.get_by_role('button',name='Create event').click(); g.wait_for_timeout(900); o1=over()
    go('/events'); card=g.locator('li',has_text=t); res={'shown':card.count()==1,'upcoming':'upcoming' in card.inner_text()}
    res['image']=card.locator('img').evaluate('i=>{i.scrollIntoView();return new Promise(r=>setTimeout(()=>r(i.naturalWidth>0),500))}')
    g.get_by_label('Event type').select_option('Debate'); res['filter']=t not in g.inner_text('body'); res['overflow']=max(o1,over())
    print(w,res,errs[:2],flush=True)
