// Optional maintainer build. Normal preview generation reads the pinned bundle directly.
const path = require('node:path'),
  fs = require('node:fs'),
  crypto = require('node:crypto');
const es = require('esbuild');
const root = path.dirname(require.resolve('three'));
const base = path.resolve(root, '..');
if (es.version !== '0.25.10' || require(path.join(base, 'package.json')).version !== '0.180.0')
  throw Error('Unexpected three/esbuild versions');
const js = es.buildSync({
  stdin: {
    contents:
      "export * from 'three';export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';export {OrbitControls} from 'three/addons/controls/OrbitControls.js';export {STLExporter} from 'three/addons/exporters/STLExporter.js';",
    resolveDir: base,
  },
  bundle: true,
  globalName: 'ViewerLib',
  format: 'iife',
  minify: true,
  legalComments: 'inline',
  write: false,
}).outputFiles[0].text;
const lib = '/* ' + fs.readFileSync(path.join(base, 'LICENSE'), 'utf8') + ' */\n' + js;
fs.writeFileSync(path.join(__dirname, 'vendor.js'), lib);
fs.writeFileSync(
  path.join(__dirname, 'vendor.json'),
  JSON.stringify(
    {
      three: '0.180.0',
      esbuild: es.version,
      sha256: crypto.createHash('sha256').update(lib).digest('hex'),
    },
    null,
    2,
  ) + '\n',
);
