"""Build a deterministic offline page. Only a verified, published HTML may be opened."""
import base64
import hashlib
import json
import os
import re
from pathlib import Path
import struct
import tempfile

WEB = Path(__file__).with_name('web')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encoded(data):
    return base64.b64encode(data).decode('ascii')


def metadata(raw):
    if len(raw) < 28 or struct.unpack_from('<4sII', raw) != (b'glTF', 2, len(raw)):
        raise ValueError('Expected a GLB 2.0 model')
    length, kind = struct.unpack_from('<II', raw, 12)
    if kind != 0x4e4f534a or length + 28 > len(raw):
        raise ValueError('Missing GLB JSON or binary data')
    doc = json.loads(raw[20:20+length])
    size, kind = struct.unpack_from('<II', raw, 20+length)
    if kind != 0x004e4942 or 28+length+size != len(raw):
        raise ValueError('Invalid GLB binary chunk')
    if not doc.get('meshes') or not doc.get('scenes'):
        raise ValueError('GLB contains no renderable mesh scene')
    for item in doc.get('buffers', []) + doc.get('images', []):
        if 'uri' in item and not item['uri'].startswith('data:'):
            raise ValueError('Use a self-contained GLB without linked resources')
    supported = {'KHR_materials_unlit', 'KHR_materials_clearcoat', 'KHR_materials_transmission',
                 'KHR_materials_sheen', 'KHR_materials_ior', 'KHR_materials_specular',
                 'KHR_materials_iridescence', 'KHR_materials_volume', 'KHR_mesh_quantization',
                 'KHR_materials_emissive_strength', 'KHR_texture_transform', 'EXT_texture_webp',
                 'KHR_materials_anisotropy', 'EXT_mesh_gpu_instancing'}
    extra = set(doc.get('extensionsRequired', [])) - supported
    if extra:
        raise ValueError('Unsupported GLB extensions: ' + ', '.join(sorted(extra)))
    return doc


def make_page(model, target, title=None, note='', source=''):
    if target.suffix.lower() != '.html' or target.resolve() == model.resolve():
        raise ValueError('Use a separate .html output')
    raw = model.read_bytes()
    doc = metadata(raw)
    lock = json.loads((WEB/'vendor.json').read_bytes())
    vendor = (WEB/'vendor.js').read_bytes()
    if digest(vendor) != lock['sha256']:
        raise ValueError('Three.js bundle differs from the pinned SHA-256')
    labels = dict(re.findall(r'(?m)^[ \t]*#[ \t]*@label[ \t]+(\w+)[ \t]+([^\r\n]+)', source))
    config = dict(labels=labels, title=title or model.stem, note=note or '', file=model.name,
                  sculta=bool(doc.get('asset', {}).get('extras', {}).get('sculta_yup')))
    script = vendor.decode('utf8') + '\n;\n' + (WEB/'viewer.js').read_text(encoding='utf8')
    script = script.replace('\r\n', '\n').replace('</script', r'<\/script')
    template = (WEB/'viewer.html').read_text(encoding='utf8')
    template = re.sub(r'<script>\s*@@SCRIPT@@\s*</script>', '<script>@@SCRIPT@@</script>', template)
    tokens = {'@@DIGEST@@': encoded(hashlib.sha256(script.encode('utf8')).digest()),
              '@@OPTIONS@@': encoded(json.dumps(config, ensure_ascii=False).encode('utf8')),
              '@@MODEL@@': encoded(raw), '@@SCRIPT@@': script}
    for marker, body in tokens.items():
        if template.count(marker) != 1:
            raise ValueError('Unexpected viewer template marker ' + marker)
        template = template.replace(marker, body, 1)
    html = template.encode('utf8')
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.is_symlink() or (target.exists() and target.read_bytes() != html):
        raise FileExistsError('Choose a fresh HTML output with --output: ' + str(target))
    if not target.exists():
        with tempfile.TemporaryDirectory(dir=target.parent) as temp:
            draft = Path(temp)/'preview.html'
            draft.write_bytes(html)
            # Windows rename is exclusive. Do not overwrite other project files.
            draft.rename(target)
    if digest(target.read_bytes()) != digest(html):
        raise ValueError('Preview write verification failed')
    return dict(file=target.name, sha256=digest(html), model_sha256=digest(raw),
                three=lock['three'], animations=len(doc.get('animations', [])))


def launch(page, info, silent):
    if silent or os.environ.get('SCULTA_NO_OPEN', '').strip().lower() in ('1','true','yes','on'):
        return {'status':'skipped'}
    if page.suffix.lower() != '.html' or page.is_symlink() or digest(page.read_bytes()) != info['sha256']:
        raise ValueError('Preview changed before opening')
    try:
        os.startfile(str(page.resolve()), 'open')
    except OSError as exc:
        return {'status':'open_failed', 'message':str(exc)}
    return {'status':'requested'}


def options(parser):
    parser.add_argument('--no-open',action='store_true',help='Generate HTML without launching a browser')
    parser.add_argument('--title',help='Display title (defaults to model file stem)')
    parser.add_argument('--note',help='Optional design assumptions or usage note')


def render(args):
    model = args.source.resolve()
    target = (args.output or model.with_suffix('.html')).absolute()
    info = make_page(model, target, args.title, args.note)
    return dict(preview=info, path=str(target), browser=launch(target, info, args.no_open))
