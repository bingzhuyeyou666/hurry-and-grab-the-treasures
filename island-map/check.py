from playwright.sync_api import sync_playwright
from pathlib import Path
d=Path(__file__).resolve().parent
shots=d/'screenshots'
shots.mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1280,'height':760},offline=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.goto((d/'山谷公路.html').as_uri())
 p.wait_for_url('**/*#valley')
 p.wait_for_function('window.metrics?.forest.scans.ready',timeout=60000)
 assert p.evaluate('window.metrics.forest.maxScreeScale')<.30
 assert p.locator('#views button.on').inner_text()=='山林'
 print(p.evaluate('window.metrics'),errors[:2],flush=True)
 for i,j,n in [(0,0,'overview'),(4,0,'clear'),(4,4,'snow'),(6,1,'port'),(3,2,'wind'),(5,3,'rain'),(1,0,'tower'),(2,1,'mountain'),(7,0,'bay'),(8,0,'grove'),(8,4,'winter'),(9,0,'highway'),(10,0,'bend')]:
  p.locator('#views button').nth(i).click()
  p.locator('#weather button').nth(j).click()
  p.wait_for_timeout(400)
  if i>=8: assert all(p.evaluate('window.metrics.forest.scans.counts').values())
  p.screenshot(path=str(shots/(n+'.jpg')),quality=92)
  print(n,p.evaluate('window.metrics.forest.scans.counts') if i>=8 else '',flush=True)
 p.set_viewport_size({'width':2560,'height':1440})
 p.locator('#views button').nth(8).click()
 p.keyboard.press('h')
 for i,n in [(4,'雪天'),(0,'晴天'),(3,'雨天')]:
  p.evaluate("i=>document.querySelectorAll('#weather button')[i].click()",i)
  p.wait_for_timeout(350)
  p.screenshot(path=str(shots/('林地'+n+'.jpg')),quality=96)
 p.keyboard.press('h')
 p.set_viewport_size({'width':1280,'height':760})
 for j in range(13):
  p.select_option('select',index=j)
  p.wait_for_timeout(120)
  assert 'km' in p.inner_text('#note')
 print(errors[:2])
 assert not errors
 b.close()
