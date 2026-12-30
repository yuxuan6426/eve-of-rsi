import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkBuild } from './original/scripts/publication.mjs';
import { invoke, tools } from './unit.mjs';

const help = (name, options) => invoke(name, tools.test === 'letters' ? ['scan', '--help'] : ['--help'], options);

function runToolHelp(input, { runtime, temp }) {
  const { tool } = JSON.parse(input);
  const result = help(tool, { cwd: temp, runtime: runtime.dir });
  assert.equal(result.status, 0, result.stderr);
  return JSON.stringify({ tool, usage: result.stdout.trim() });
}

export const steps = [{ name: 'tool-usage', run: runToolHelp }];
export function verify(bytes) {
  const report = JSON.parse(bytes);
  assert.ok(Object.hasOwn(tools.commands, report.tool) && /usage|commands/i.test(report.usage));
}

export function test({ runtime }) {
  const cwd = mkdtempSync(join(tmpdir(), 'asc-tool-check-'));
  const use = (name, args) => invoke(name, args, { cwd, runtime: runtime.dir });
  const check = (name, args) => {
    const result = use(name, args);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    return result.stdout;
  };
  const runPython = (code, ...args) => {
    const env = { ...process.env, PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1',
      PYTHONPATH: join(runtime.dir, 'python-libs') };
    const result = spawnSync('python', ['-B', '-c', code, ...args], { cwd, env, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  };
  try {
    const checks = Object.keys(tools.commands).map(tool => {
      verify(runToolHelp(Buffer.from(JSON.stringify({ tool })), { temp: cwd, runtime }));
      return tool + '-arguments';
    });
    switch (tools.test) {
      case 'dawei': {
        const caseDir = join(cwd, 'case');
        const inputDir = join(cwd, 'source');
        mkdirSync(inputDir);
        check('ledger', ['init', '--workspace', inputDir, '--case-dir', caseDir, '--authorization-basis', 'ASC local replay']);
        check('ledger', ['report', '--case-dir', caseDir]);
        const file = join(cwd, 'fixture.docx');
        runPython('from docx import Document; import sys; d=Document(); d.add_paragraph("ASC"); d.save(sys.argv[1])', file);
        const report = join(caseDir, 'docx-report.json');
        const result = use('verify-docx', ['--baseline', file, '--candidate', file, '--output', report]);
        assert.ok(existsSync(report), result.stderr || result.stdout);
        assert.equal(typeof JSON.parse(readFileSync(report)), 'object');
        checks.push('ledger-init-and-report', 'docx-verification-report');
        break;
      }
      case 'evidence': {
        const caseDir = join(cwd, 'case');
        check('init', [caseDir, '--case-id', 'asc-replay', '--language', 'zh-CN', '--patent-type', 'invention']);
        const rejected = use('deliver', [caseDir, '--format', 'docx', '--output', join(cwd, 'out')]);
        assert.notEqual(rejected.status, 0, 'Unreviewed case should not be packaged');
        checks.push('case-initialization', 'incomplete-case-rejected');
        break;
      }
      case 'slides': {
        const test = join(import.meta.dirname, 'original/tests/test_verify_manifest.py');
        const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1', PYTHONPATH: join(runtime.dir, 'python-libs') };
        const selection = [
          'import importlib.util, pathlib, sys, unittest',
          'spec = importlib.util.spec_from_file_location("manifest_test", sys.argv[1])',
          'module = importlib.util.module_from_spec(spec)',
          'spec.loader.exec_module(module)',
          'module.TestManifest.temp_root = pathlib.Path(sys.argv[2])',
          'tests = unittest.TestSuite(module.TestManifest(name) for name in sys.argv[3:])',
          'raise SystemExit(0 if unittest.TextTestRunner().run(tests).wasSuccessful() else 1)'
        ].join('\n');
        const result = spawnSync('python', ['-B', '-c', selection, test, cwd,
          'test_valid_adopted_png_and_notes_pptx',
          'test_delivery_gate_with_fixture_records',
          'test_verified_requires_passed_page_qa'], { cwd, env, encoding: 'utf8', timeout: 30000 });
        if (result.error) throw result.error;
        assert.equal(result.status, 0, result.stderr || result.stdout);
        checks.push('original-manifest-verifier-tests');
        break;
      }
      case 'render': {
        const reference = join(cwd, 'case.md');
        const output = join(cwd, 'case.docx');
        writeFileSync(reference, '# 交底书\n\n领域示例。\n');
        check('render', ['--input', reference, '--output', output]);
        runPython('from docx import Document; import sys; assert any("领域示例" in p.text for p in Document(sys.argv[1]).paragraphs)', output);
        checks.push('local-docx-render-and-readback');
        break;
      }
      case 'physics': {
        const example = join(cwd, 'course');
        mkdirSync(example);
        writeFileSync(join(example, 'lesson.md'), '# Sample exercise\n');
        const index = join(cwd, 'inventory.json');
        check('materials', ['inventory', example, index]);
        assert.match(readFileSync(index, 'utf8'), /lesson\.md/u);
        checks.push('course-inventory');
        break;
      }
      case 'media': {
        const wave = join(cwd, 'tone.wav');
        const result = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-f', 'lavfi',
          '-i', 'sine=frequency=440:duration=0.5', wave], { cwd, encoding: 'utf8', timeout: 20000 });
        assert.equal(result.status, 0, result.stderr);
        const proof = JSON.parse(check('media', ['probe', wave]));
        assert.equal(proof.duration, 0.5);
        assert.equal(proof.has_audio, true);
        check('media', ['decode', wave]);
        const pcm = join(cwd, 'pcm.wav');
        const transfer = JSON.parse(check('media', ['pcm', wave, '--output', pcm]));
        assert.match(transfer.output_sha256, /^[a-f0-9]{64}$/u);
        checks.push('ffprobe-duration', 'ffmpeg-decode-and-pcm');
        break;
      }
      case 'letters': {
        const directory = join(cwd, 'src/content/posts');
        mkdirSync(directory, { recursive: true });
        writeFileSync(join(directory, 'sample.mdx'), '# ASC local article\n');
        check('letter', ['scan', '--root', cwd]);
        checks.push('article-scan');
        const registry = join(cwd, 'src/config/pages-only.json');
        mkdirSync(join(cwd, 'src/config'), { recursive: true });
        writeFileSync(registry, '["prior"]');
        for (let i = 0; i < 2; i++) check('letter', ['pages-only', '--slug', 'sample', '--root', cwd]);
        assert.deepEqual(JSON.parse(readFileSync(registry, 'utf8')), ['prior', 'sample']);
        checks.push('persistent-pages-only');
        const output = join(cwd, 'dist');
        mkdirSync(join(output, 'pagefind'), { recursive: true });
        for (const file of ['index.html', 'rss.xml', 'sitemap-index.xml', 'pagefind/pagefind-entry.json'])
          writeFileSync(join(output, file), 'ok');
        checkBuild(cwd, false, () => {});
        writeFileSync(join(output, 'rss.xml'), '<link>https://example.org/posts/sample/</link>');
        assert.throws(() => checkBuild(cwd, false), /GitHub-only reference/);
        checks.push('reject-domain-leak');
        // Verify typography gates: reject unwrapped <table> and KaTeX HTML/CSS mismatch
        writeFileSync(join(output, 'rss.xml'), 'ok');
        mkdirSync(join(output, 'posts/demo'), { recursive: true });
        mkdirSync(join(output, '_astro'), { recursive: true });
        writeFileSync(join(output, 'posts/demo/index.html'), '<article><table><tr><td>x</td></tr></table></article>');
        assert.throws(() => checkBuild(cwd, false), /Unwrapped <table>/);
        writeFileSync(
          join(output, 'posts/demo/index.html'),
          '<article><div class="table-scroll"><table><tr><td>x</td></tr></table></div><span class="katex-html"><span class="base"><span class="strut"></span></span></span></article>'
        );
        writeFileSync(join(output, '_astro/site.css'), '.katex .katex-mathml{position:absolute}.katex .katex-base{position:relative}');
        assert.throws(() => checkBuild(cwd, false), /KaTeX HTML\/CSS mismatch/);
        writeFileSync(join(output, '_astro/site.css'), '.katex .katex-mathml{position:absolute}.katex .base{display:inline-block}.katex .strut{display:inline-block}');
        checkBuild(cwd, false, () => {});
        checks.push('reject-unwrapped-table', 'reject-katex-mismatch');
        break;
      }
    }
    return checks;
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 4 });
  }
}
