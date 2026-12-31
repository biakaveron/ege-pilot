"""Сборка сайта, переносимого HTML и архива для статического хостинга."""
from pathlib import Path
import hashlib, json, base64
import subprocess
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
src = root / 'src'
docs = root / 'docs'
docs.mkdir(exist_ok=True)
def read(name):
    return (src / name).read_text(encoding='utf-8')

bank = subprocess.check_output(['node', str(root / 'scripts/bank.cjs')]).decode('utf-8')
scripts = ['core', 'archive-16', 'bank', 'planning', 'packs', 'ui', 'dashboard',
           'lab', 'lab-social', 'lab-russian', 'lab-math', 'exam', 'weekly',
           'controls', 'skills', 'expert', 'calendar', 'storage', 'fipi', 'fipi-files', 'session']
js = '\n;\n'.join(bank if name == 'bank' else read(name + '.js') for name in scripts)
data = {key: json.loads(read('fipi-'+key+'.json')) for key in ['ma','ru','ob']}
js = '"use strict";\nconst fipiCatalog='+read('fipi-catalog.json')+';\nconst fipiAnswers='+json.dumps(data,ensure_ascii=False)+';\n'+js
subprocess.run(['node', '--check', '-'], input=js.encode(), check=True)
html = read('index.html')
css = '\n'.join(read(name+'.css') for name in ['style','dashboard','study','controls','skills','expert','calendar','fipi'])
files = {'index.html':html, 'style.css':css, 'app.js':js, 'manifest.webmanifest':read('manifest.webmanifest')}
for name, data in files.items():
    (docs / name).write_bytes(data.encode())
names = list(files)
image = Image.new('RGB', (1600, 1600), '#153f3d')
draw = ImageDraw.Draw(image)
for color, shape in [('#c1f782', [(7,12),(17,31),(32,8),(17,21)]), ('#71c7af', [(21,27),(32,15),(32,27)])]:
    draw.polygon([(x*40,y*40) for x,y in shape],fill=color)
for n in [192, 512]:
    name = f'icon-{n}.png'
    image.resize((n,n),Image.Resampling.LANCZOS).save(docs / name)
    names.append(name)
modules=['pdf.min.js','pdf.worker.min.js']
for name in modules+['LICENSE']:
    dest='pdf-license.txt' if name=='LICENSE' else name
    (docs/dest).write_bytes((src/'vendor'/name).read_bytes())
    names.append(dest)
sw = read('sw.js')
digest = hashlib.sha256(sw.encode())
for name in names:
    digest.update((docs / name).read_bytes())
version = digest.hexdigest()[:16]
(docs / 'sw.js').write_bytes(sw.replace('__VERSION__',version).encode())
(docs / '.nojekyll').write_bytes(b'')
names += ['sw.js','.nojekyll']
single = html[:html.index('<link')] + '<style>' + css + '</style>\n' + html[html.index('</head>'):]
embedded = ''.join('<script type="application/octet-stream" id="'+name+'">'+base64.b64encode((docs/name).read_bytes()).decode()+'</script>' for name in modules)
embedded += '<script type="text/plain" id="pdf-license">'+read('vendor/LICENSE')+'</script>'
single = single.replace('<script src="./app.js">',embedded+'<script src="./app.js">')
single = single.replace('<script src="./app.js"></script>', '<script>'+js.replace('</script',r'<\/script')+'</script>')
(root.parent / 'exam-guide.html').write_bytes(single.encode())
with ZipFile(root.parent / 'exam-guide-pwa.zip', 'w') as archive:
    for name in names:
        archive.writestr(ZipInfo(name), (docs / name).read_bytes(), compress_type=ZIP_DEFLATED)
print('Build', version)
