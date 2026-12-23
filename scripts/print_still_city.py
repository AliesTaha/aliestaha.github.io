# The still city is the live one at rest, without hands on its clock: the page sets those.
# Serve the repository root (python3 -m http.server 47870), then run this from it.
import base64,io
from PIL import Image
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']); pg=b.new_page(viewport={'width':1728,'height':576},device_scale_factor=2); pg.on('pageerror',lambda e:print('ERR',str(e)[:900])); pg.goto('http://127.0.0.1:47870/scripts/city-proof.html'); pg.wait_for_function('window.ready')
    for w,pen,q,av in ((3456,1,66,60),(2172,1.05,74,64),(1632,1.12,0,66),(1248,1.2,78,66)):
        d=pg.evaluate("([w,pen])=>{const s=w<3000?2:1;Object.assign(city.view,{hands:null,yaw:0,pitch:.085,time:0,pen});city.resize(w*s);city.draw();return city.gl.canvas.toDataURL('image/png')}",[w,pen])
        im=Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGBA'); im=im if im.width==w else im.resize((w,round(w*604/2172)),Image.LANCZOS); im.save(f'assets/city/still-{w}.avif',quality=av,subsampling='4:4:4',speed=1); q and im.save(f'assets/city/still-{w}.webp',quality=q,method=6,alpha_quality=80)
    b.close()
