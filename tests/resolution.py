"""Test the exact packaged web payload in a local Chromium instance.
Usage: python3 tests/resolution.py build/<apk> /path/to/chromium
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
    page=browser.new_page(device_scale_factor=3,has_touch=True,is_mobile=True,locale='en-US',viewport=dict(width=840,height=370))
    page.on("pageerror", lambda error:errors.append(str(error)))
    page.route('**/*',asset)
    page.goto(base+'/index.html')
    js,wait,tap=page.evaluate,page.wait_for_timeout,page.touchscreen.tap
    def loaded():
        page.wait_for_function("window.gameBack && ready && game.metadata")
        assert js('game.metadata.frameRate')==30
    def check(name,width,height):
        page.wait_for_function("""([w,h])=>{
          const c=player.shadowRoot.querySelector('canvas');
          return c && c.width===w && c.height===h && game.isPlaying;
        }""",arg=[width,height],timeout=20000)
        print(name,js('[graphics.current,graphics.resolution(),graphics.filtered,game.isPlaying]'))
        assert js('graphics.current')==name
        assert js("""()=>{
          const a=stage.getBoundingClientRect(),b=player.getBoundingClientRect();
          return ['x','y','width','height'].every(k=>Math.abs(a[k]-b[k])<0.1);
        }""")
    def capture(name):
        if len(sys.argv)>3:
            page.screenshot(path=Path(sys.argv[3])/(name+'.png'),scale='css')
    def options():
        page.locator('#menu').tap()
        page.get_by_text('Graphics',exact=True).tap()
        assert js("game.suspended && mode==='graphics'")
        assert page.locator('.preset[aria-pressed=true]').get_attribute('aria-label')==js('graphics.current')
    def select(name):
        options()
        page.get_by_role('button',name=name,exact=True).tap()
        assert js('mode==="" && game.isPlaying && localStorage.quality===graphics.current')
    loaded()
    wait(1600)
    print('Initial',js('[graphics.current,graphics.resolution(),graphics.filtered]'))
    check('HD',2178,1665)
    options()
    capture('presets')
    js('gameBack()')
    assert js("mode==='pause'")
    js('gameBack()')
    select('Original')
    check('Original',1452,1110)
    tap(608,338);wait(800);tap(420,221);wait(850);tap(617,344);wait(1850)
    capture('original')
    assert not js('graphics.surface')
    js('window.initialPlayer=player; window.initialGame=game')
    select('Ultra')
    check('Ultra',3840,2934)
    wait(1100)
    page.wait_for_function("graphics.surface==='6160 × 3192'")
    print('Ultra texture',js('[graphics.surface,graphics.rebuilds]'))
    assert js('graphics.rebuilds===1')
    capture('ultra')
    assert js('graphics.filtered && initialPlayer===player && initialGame===game')
    page.set_viewport_size(dict(width=744,height=828));wait(800)
    check('Ultra',3840,2934)
    capture('ultra-fold')
    assert js('graphics.rebuilds===1')
    options()
    capture('texture-details')
    assert '6160 × 3192' in page.locator('#choices').inner_text()
    js('gameBack();gameBack()')
    select('HD')
    check('HD',2559,1956)
    page.wait_for_function("graphics.surface==='4620 × 2394'")
    print('HD texture',js('[graphics.surface,graphics.rebuilds]'))
    capture('hd-fold')
    assert js('graphics.rebuilds===2')
    assert js('player.shadowRoot.querySelector("canvas").getContext("webgl2").getError()===0')
    select('Original')
    check('Original',2232,1704)
    assert not js('graphics.surface')
    page.reload()
    loaded()
    check('Original',2232,1704)
    assert not errors,errors
    print('Graphics mode switching, stage bounds, live resize and persistence passed.')
    browser.close()
