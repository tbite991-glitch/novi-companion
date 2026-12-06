from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image, ImageDraw
import os
from tempfile import TemporaryDirectory
import base64
fixture_dir = TemporaryDirectory(prefix='novi-browser-test-')
d = Path(fixture_dir.name)
source = Path(__file__).resolve().parents[1]
base_url = os.environ.get('NOVI_TEST_URL', 'http://localhost:3000/')
barcode=d/'ean13-fixture.png'
L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011']
G=['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111']
n='4006381333931'
pattern='101'+''.join((L if k=='L' else G)[int(x)] for k,x in zip('LGLLGG',n[1:7]))+'01010'+''.join(''.join('1' if v=='0' else '0' for v in L[int(x)]) for x in n[7:])+'101'
im=Image.new('RGB',((len(pattern)+24)*3,132),'white');draw=ImageDraw.Draw(im)
for x,v in enumerate(pattern):
 if v=='1':draw.rectangle(((x+12)*3,8,(x+13)*3-1,120),fill='black')
im.save(barcode)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 for width in [360,430]:
  c=b.new_context(viewport={'width':width,'height':844},is_mobile=True,has_touch=True)
  page=c.new_page()
  page.add_init_script("window.testSpoken = []; window.SpeechSynthesisUtterance = class extends EventTarget { constructor(text) { super(); this.text = text; } }; speechSynthesis.getVoices = () => [{name: 'Test English', lang: 'en-IN', localService: true}]; speechSynthesis.speak = utterance => testSpoken.push(utterance.text)")
  errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
  src=(source / 'novi-v2/novie-v2/novi-glb-viewer.js').read_text()
  src=src.replace('world=createLittleWorld(THREE,scene);','world=window.testWorld=createLittleWorld(THREE,scene);')
  src=src.replace('controller = createMascotRig','controller = window.testRig = createMascotRig')
  page.route('**/novi-glb-viewer.js?v=*',lambda r:r.fulfill(body=src,content_type='text/javascript'))
  page.goto(base_url,wait_until='domcontentloaded')
  page.wait_for_function("mascotStage.dataset.modelStatus==='3d-ready'",timeout=60000)
  page.wait_for_function("!!navigator.serviceWorker.controller",timeout=60000)
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  for a,length in [('walk',1.1),('run',.7)]:
   page.locator('[data-action='+a+']').evaluate('e=>e.click()')
   assert 0 < page.evaluate("a=>testRig.slots.get(a).action.getClip().duration",a) < length
   page.wait_for_function("a=>testRig.slots.get(a).action.time>.15",arg=a)
  for _ in range(3):
   for a in ['idle','remix','walk','run','work','sit','sleep','dance']:
    page.locator('[data-action='+a+']').evaluate('e=>e.click()')
    assert page.locator('#mascotStage').get_attribute('data-renderer')=='3d'
  page.locator('[data-action=remix]').evaluate('e=>e.click()')
  page.wait_for_function("testRig.slots.get('dance_alt').action.isRunning()")
  page.locator('[data-action=idle]').evaluate('e=>e.click()')
  page.evaluate("""()=>{const canvas=novi3dCanvas;for(const [type,x] of [['pointerdown',25],['pointermove',115],['pointerup',115]])canvas.dispatchEvent(new PointerEvent(type,{pointerId:1,clientX:x,clientY:105}));}""")
  assert page.evaluate("testWorld.root.rotation.y>1 && noviSuppressMascotTapUntil > Date.now()-5000")
  page.evaluate('window.noviSuppressMascotTapUntil=0')
  page.locator('#novi3dCanvas').evaluate('e=>e.click()')
  page.wait_for_function("testRig.slots.get('wave').action.isRunning() && testSpoken.includes('Hi!')")

  page.wait_for_function("mascotMood.textContent==='Ready to help'")
  page.wait_for_function("testRig.slots.get('idle').action.isRunning()")
  page.wait_for_timeout(500)
  for msg in ['Happy to see you','That tickles!','A little annoyed']:
   page.locator('#novi3dCanvas').evaluate('e=>e.click()')
   assert page.locator('#mascotMood').inner_text()==msg
  page.locator('[data-action=sleep]').evaluate('e=>e.click()')
  page.locator('#novi3dCanvas').evaluate('e=>e.click()')
  assert page.locator('#mascotMood').inner_text()=='Still sleepy'
  page.locator('[data-action=dance]').evaluate('e=>e.click()')
  page.locator('#ambientToggle').evaluate('e=>e.scrollIntoView({block:"center",behavior:"instant"})'); page.locator('#ambientToggle').click()
  page.wait_for_function("!worldAudio.paused && worldAudio.currentTime>0")
  assert page.locator('#worldAudio').get_attribute('src').endswith('dance.ogg')
  page.locator('[data-action=sit]').evaluate('e=>e.click()')
  page.wait_for_function("!worldAudio.paused && worldAudio.currentTime>0")
  assert page.locator('#worldAudio').get_attribute('src').endswith('relax.ogg')
  page.locator('#worldMute').evaluate('e=>e.click()')
  assert page.evaluate('worldAudio.muted')
  page.locator('#settingsBtn').evaluate('e=>e.click()')
  page.locator('#downloadReactionVoice').evaluate('e=>e.click()')
  page.wait_for_function("reactionVoice.value==='pack'",timeout=15000)
  assert page.evaluate("caches.has('novi-reaction-voice-v1')")
  page.locator('#removeReactionVoice').evaluate('e=>e.click()')
  page.wait_for_function("reactionVoice.value==='device'")
  assert not page.evaluate("caches.has('novi-reaction-voice-v1')")
  page.locator('.bottom-nav [data-go=files]').evaluate('e=>e.click()')
  page.locator('#fileInput').set_input_files(dict(name='little-world.txt',mimeType='text/plain',buffer=b'Private emerald document'))
  page.locator('#fileSearch').fill('emerald')
  page.wait_for_function("fileResults.textContent.includes('little-world.txt')")
  page.locator('#documentType').select_option('pdf')
  page.wait_for_function("fileResults.textContent.includes('No matches')")
  page.locator('#documentType').select_option('text')
  page.locator('[data-remove-file]').first.evaluate('e=>e.click()')
  page.wait_for_function("!fileResults.textContent.includes('little-world.txt')")
  page.locator('.bottom-nav [data-go=tools]').evaluate('e=>e.click()')
  page.locator('[data-tool=mileage]').evaluate('e=>e.click()')
  for k,v in {'distance':'200','fuel':'10','price':'100','trip':'350'}.items():page.locator('#mileageForm [name='+k+']').fill(v)
  page.locator('#mileageForm').evaluate('e=>e.requestSubmit()')
  assert '20 km/L' in page.locator('#mileageResult').inner_text()
  assert '17.5 L' in page.locator('#mileageResult').inner_text()
  page.locator('#mileageForm [name=fuel]').fill('0')
  page.locator('#mileageForm').evaluate('e=>e.requestSubmit()')
  assert 'positive' in page.locator('#mileageResult').inner_text()
  page.locator('.bottom-nav [data-go=qr]').evaluate('e=>e.click()')
  page.locator('#qrImageInput').set_input_files(str(barcode))
  page.wait_for_function("(n)=>qrResultText.textContent===n",arg=n)
  assert page.locator('#openQrLink').is_hidden()
  page.locator('[data-qr-tab=make]').evaluate('e=>e.click()')
  page.locator('#qrText').fill('https://example.com/novi')
  page.locator('#generateQrBtn').evaluate('e=>e.click()')
  page.wait_for_selector('#qrOutput canvas',state='attached')
  png=page.locator('#qrOutput canvas').evaluate("e=>e.toDataURL().split(',')[1]")
  page.locator('[data-qr-tab=scan]').evaluate('e=>e.click()')
  page.locator('#qrImageInput').set_input_files(dict(name='qr.png',mimeType='image/png',buffer=base64.b64decode(png)))
  page.wait_for_function("qrResultText.textContent==='https://example.com/novi'")
  assert 'example.com' in page.locator('#qrSafetyText').inner_text()
  c.set_offline(True)
  page.reload(wait_until='domcontentloaded')
  page.locator('.bottom-nav [data-go=chat]').evaluate('e=>e.click()')
  page.locator('#chatInput').fill('hello')
  page.locator('#chatForm').evaluate('e=>e.requestSubmit()')
  assert page.locator('#chatLog .message').count()>=3
  assert not errors,errors
  print(width,'3D, repeated actions, drag, reactions, music, voice pack, files, mileage, EAN-13, QR and offline chat passed',flush=True)
  c.close()
