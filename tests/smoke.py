"""Test the exact packaged web payload in a local Chromium instance.
Usage: python3 tests/smoke.py build/<apk> /path/to/chromium
Requires Python 3.10+, Playwright, and Chromium. No network or Android device.
"""
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
import sys,json
from urllib.parse import urlsplit

apk=ZipFile(sys.argv[1])
base="https://appassets.androidplatform.net"
types={'html':'text/html','js':'application/javascript','css':'text/css','wasm':'application/wasm','swf':'application/x-shockwave-flash'}
errors=[]
def asset(route):
    req=route.request
    path=urlsplit(req.url).path
    if not req.url.startswith(base+'/'):
        errors.append("Unexpected external URL "+req.url)
        route.abort()
    elif path=='/index.html' and not req.is_navigation_request():
        route.fulfill(status=404,body='')
    elif 'assets'+path in apk.namelist() and '..' not in path:
        route.fulfill(content_type=types[path.split('.')[-1]],body=apk.read('assets'+path))
    else:
        route.fulfill(status=404,body='')
with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=sys.argv[2],args=['--no-sandbox','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    page=browser.new_page(has_touch=True,is_mobile=True,locale='en-US',viewport=dict(width=840,height=370))
    page.on("pageerror", lambda error:errors.append(str(error)))
    page.route('**/*',asset)
    page.add_init_script("""window.maxSignal=0;
    const original=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(out,...rest){
      if(out instanceof AudioDestinationNode){
        const monitor=this.context.createAnalyser();
        original.call(this,monitor);
        const data=new Float32Array(monitor.fftSize);
        setInterval(()=>{monitor.getFloatTimeDomainData(data);window.maxSignal=Math.max(window.maxSignal,...data);},60);
      }
      return original.call(this,out,...rest);
    }""")
    page.goto(base+'/index.html')
    js=page.evaluate
    wait=page.wait_for_timeout
    tap=page.touchscreen.tap
    def capture(name):
        if len(sys.argv)>3:
            page.screenshot(path=Path(sys.argv[3])/(name+'.png'))
    page.wait_for_function("window.gameBack && ready && game.metadata")
    wait(1550)
    meta=js("game.metadata")
    assert (meta['width'],meta['height'],meta['frameRate'],meta['numFrames'])==(432,330,30,63)
    capture('title')
    print('Loaded',meta)
    tap(608,338);wait(700);tap(422,149);wait(680);tap(399,135)
    page.keyboard.type('justice',delay=45);tap(543,172);wait(550)
    capture('entered')
    tap(616,343);wait(720);tap(615,347);wait(1650)
    capture('mission')
    cdp=page.context.new_cdp_session(page)
    def touch(action,*pairs):
        cdp.send('Input.dispatchTouchEvent',dict(type=action,touchPoints=[dict(id=i+1,x=x,y=y) for i,(x,y) in enumerate(pairs)]))
    page.locator('#gear').tap();wait(180)
    assert js("game.suspended && mode==='gear'")
    for num in range(6,0,-1):
        if num<6:page.locator('#gear').tap();wait(180)
        page.locator('.slot').nth(num-1).tap();wait(180)
        assert js("chosen")=='Digit'+str(num)
        touch('touchStart',(797,309))
        assert js("holds.has(chosen)")
        wait(200)
        if num==1: capture('guard')
        touch('touchEnd');wait(200)
    touch('touchStart',(125,230));wait(350)
    touch('touchStart',(125,230),(778,225),(725,290));wait(200)
    assert set(js("Array.from(holds.keys())"))=={'ArrowRight','Space','ArrowUp'}
    capture('jump')
    touch('touchEnd');wait(200)
    assert js("holds.size===0")
    touch('touchStart',(40,230));touch('touchMove',(90,305))
    assert js("holds.has('ArrowDown') && !holds.has('ArrowLeft')")
    touch('touchCancel');wait(150)
    assert js("holds.size===0")
    touch('touchStart',(777,217));touch('touchMove',(725,290))
    assert js("holds.has('Space')")
    js("freezeGame()");touch('touchCancel');wait(340)
    assert js("holds.size===0 && game.suspended && mode==='pause'")
    page.get_by_text('Sound on',exact=True).tap();wait(180)
    assert js("game.volume===0")
    page.get_by_text('Sound off',exact=True).tap();wait(180)
    assert js("game.volume===1")
    page.get_by_text('Resume',exact=True).tap();wait(180)
    assert js("game.isPlaying")
    print('Touch, weapons, cancellation, pause and volume passed. Peak audio',js("maxSignal"))
    assert js("maxSignal>0")
    for w,h in [(744,828),(360,840),(390,720),(640,360),(320,568),(600,600),(960,540),(840,370)]:
        page.set_viewport_size(dict(width=w,height=h));wait(230)
        result=js("""()=>{
          const g=stage.getBoundingClientRect();
          const all=[...document.querySelectorAll('#keys button,#pad')];
          return all.filter(n=>{
            const c=n.getBoundingClientRect();
            return c.left<0||c.right>innerWidth||c.top<0||c.bottom>innerHeight||
              (Math.min(c.right,g.right)-Math.max(c.left,g.left)>1 && Math.min(c.bottom,g.bottom)-Math.max(c.top,g.top)>1)||
              !n.contains(document.elementFromPoint(c.x+c.width/2,c.y+c.height/2))})
            .map(n=>n.id)
        }""")
        assert not result,(w,h,result)
        if w in (744,360):capture('size'+str(w))
    assert js('game.isPlaying')
    print('Eight layouts passed')
    js("gameBack()");page.get_by_text('Restart',exact=True).tap();wait(180)
    page.get_by_text('Cancel',exact=True).tap();wait(180)
    assert js("mode==='pause'")
    page.get_by_text('Resume',exact=True).tap();wait(180)
    assert not errors,errors
    print('Passed web payload tests. Test installation, sound and lifecycle on a physical Android device separately.')
    browser.close()
