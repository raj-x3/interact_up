from playwright.sync_api import sync_playwright
with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
  for w in [1280,360]:
    g=b.new_context(viewport={'width':w,'height':800},permissions=['microphone']).new_page(); errs=[]; g.set_default_timeout(9000); g.on('pageerror',lambda e:errs.append(str(e)[:90]))
    g.goto('http://localhost:4173/speak-booth',wait_until='domcontentloaded')
    btn=lambda n:g.get_by_role('button',name=n,exact=True).click()
    btn('Start'); g.get_by_role('button',name='Pause').wait_for(); g.wait_for_timeout(1500)
    btn('Pause'); t=g.locator('.text-5xl').inner_text(); g.wait_for_timeout(1500); res={'pauseHolds':g.locator('.text-5xl').inner_text()==t}
    btn('Resume'); g.wait_for_timeout(1200); btn('Stop'); g.locator('audio').wait_for(); res['playback']=g.locator('audio').get_attribute('src').startswith('blob:')
    btn('Try again'); g.get_by_role('button',name='Pause').wait_for(); g.locator('audio').wait_for(timeout=40000); res['autoStopAt30']=g.locator('.text-5xl').inner_text()=='0:00'
    res['overflow']=g.evaluate('document.documentElement.scrollWidth-innerWidth'); print(w,res,errs[:2],flush=True)
  d=b.new_page(); d.add_init_script("navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('x','NotAllowedError'))")
  d.goto('http://localhost:4173/speak-booth',wait_until='domcontentloaded'); d.get_by_role('button',name='Start',exact=True).click(); d.wait_for_timeout(700)
  print('denied message', 'blocked' in d.get_by_role('status').inner_text())
