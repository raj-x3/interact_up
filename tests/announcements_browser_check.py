import subprocess,time
from playwright.sync_api import sync_playwright
B='http://localhost:4173'
with sync_playwright() as p:
  b=p.chromium.launch()
  for w in [1280,360]:
    n=f'{w}{int(time.time())}'; errs=[]; t=f'Notice {n}'
    g=b.new_page(viewport={'width':w,'height':800}); g.set_default_timeout(8000); g.on('pageerror',lambda e:errs.append(str(e)[:90]))
    mail=f'an{n}@example.test'; g.request.post(B+'/api/auth/register',data={'email':mail,'password':'long-enough-pw'})
    subprocess.run(['npx','tsx','server/index.ts','role',mail,'admin'],check=True,capture_output=True)
    go=lambda r:(g.goto(B+r,wait_until='domcontentloaded'),g.wait_for_timeout(1000))
    box=lambda:g.get_by_role('region',name='Manage announcements')
    go('/admin'); box().get_by_label('Headline').fill(t); box().get_by_label('Message').fill('Test only'); box().get_by_label('Visibility').select_option('published')
    box().get_by_role('button',name='Create announcement').click(); g.wait_for_timeout(900); res={}; over=lambda:g.evaluate('document.documentElement.scrollWidth-innerWidth'); o1=over()
    go('/announcements'); res['shown']=t in g.inner_text('body')
    g.get_by_label('Search announcements').fill('zzz-none'); res['search']=t not in g.inner_text('body'); g.get_by_label('Search announcements').fill(n); o2=over()
    go('/admin'); box().locator('li',has_text=t).get_by_role('button').click(); box().get_by_label('Expires after (optional)').fill('2000-01-01'); box().get_by_role('button',name='Update announcement').click(); g.wait_for_timeout(900)
    go('/announcements'); res['goneFromCurrent']=t not in g.inner_text('body'); g.get_by_role('button',name='Archive',exact=True).click(); res['inArchive']=t in g.inner_text('body')
    res['overflow']=max(o1,o2,over()); print(w,res,errs[:2],flush=True)
