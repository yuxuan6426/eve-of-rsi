import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';
import { PolicyViolationError } from './policy.mjs';

const RECIPES_DIR = resolve(import.meta.dirname, '../recipes');
const TEXT_EXTS = new Set(['.txt', '.md', '.markdown', '.json', '.jsonl', '.csv', '.ts', '.js', '.mjs', '.py', '.yaml', '.yml']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

export function listRecipes() {
  if (!existsSync(RECIPES_DIR)) return [];
  return readdirSync(RECIPES_DIR)
    .filter(f => f.endsWith('.json'))
    .sort()
    .map(file => {
      const data = JSON.parse(readFileSync(join(RECIPES_DIR, file), 'utf8'));
      return {
        id: data.id || basename(file, '.json'),
        title: data.title || data.id,
        taskType: data.taskType || 'text',
        description: data.description || ''
      };
    });
}

export function loadRecipe(recipeId) {
  const safeId = String(recipeId || '').replace(/[^a-z0-9-_]/gi, '');
  const filePath = join(RECIPES_DIR, `${safeId}.json`);
  if (!existsSync(filePath)) {
    throw new PolicyViolationError(`Unknown recipe "${recipeId}"`, 'UNKNOWN_RECIPE');
  }
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

function walkFiles(dir, exts, rootDir = dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walkFiles(full, exts, rootDir, acc);
    } else if (st.isFile() && exts.has(extname(entry).toLowerCase())) {
      acc.push({ full, rel: relative(rootDir, full).replace(/\\/g, '/') });
    }
  }
  return acc;
}

export function expandManifestItems(manifest, baseDir = process.cwd()) {
  const baseItems = [];

  if (Array.isArray(manifest.items) && manifest.items.length > 0) {
    manifest.items.forEach((item, idx) => {
      baseItems.push({
        custom_id: item.custom_id || `item-${String(idx + 1).padStart(4, '0')}`,
        ...item
      });
    });
  } else if (manifest.itemsFile) {
    const fullPath = resolve(baseDir, manifest.itemsFile);
    if (!existsSync(fullPath)) throw new Error(`itemsFile not found: ${fullPath}`);
    const lines = readFileSync(fullPath, 'utf8').split(/\r?\n/).filter(l => l.trim());
    lines.forEach((line, idx) => {
      const obj = JSON.parse(line);
      baseItems.push({
        custom_id: obj.custom_id || `item-${String(idx + 1).padStart(4, '0')}`,
        ...obj
      });
    });
  } else if (manifest.inputDir) {
    const inputRoot = resolve(baseDir, manifest.inputDir);
    if (!existsSync(inputRoot)) throw new Error(`inputDir not found: ${inputRoot}`);
    const isVision = manifest.taskType === 'vision';
    const exts = new Set(
      Array.isArray(manifest.extensions) && manifest.extensions.length > 0
        ? manifest.extensions.map(e => e.toLowerCase())
        : (isVision ? [...IMAGE_EXTS] : [...TEXT_EXTS])
    );
    const files = walkFiles(inputRoot, exts).sort((a, b) => a.rel.localeCompare(b.rel));
    files.forEach((file, idx) => {
      if (isVision) {
        baseItems.push({
          custom_id: `img-${String(idx + 1).padStart(4, '0')}`,
          sourceFile: file.rel,
          imagePaths: [file.full]
        });
      } else {
        baseItems.push({
          custom_id: `doc-${String(idx + 1).padStart(4, '0')}`,
          sourceFile: file.rel,
          inputText: readFileSync(file.full, 'utf8')
        });
      }
    });
  }

  if (Array.isArray(manifest.fanoutModels) && manifest.fanoutModels.length > 0) {
    const expanded = [];
    for (const item of baseItems) {
      for (const model of manifest.fanoutModels) {
        const slug = String(model).replace(/[^a-zA-Z0-9._-]+/g, '_');
        expanded.push({
          ...item,
          custom_id: `${item.custom_id}__${slug}`,
          model
        });
      }
    }
    return expanded;
  }

  return baseItems;
}

export function scaffoldProjectTask({
  recipeId = 'text-batch',
  targetDir,
  jobName,
  providerId = 'aiping',
  models = []
} = {}) {
  const recipe = loadRecipe(recipeId);
  const absDir = resolve(targetDir);
  mkdirSync(absDir, { recursive: true });

  const itemsFile = 'items.jsonl';
  const manifest = {
    jobName: jobName || `${recipe.id}-job`,
    recipe: recipe.id,
    taskType: recipe.taskType || 'text',
    providerId,
    ...(models.length > 0 ? { models } : {}),
    systemPrompt: recipe.systemPrompt || '',
    promptTemplate: recipe.promptTemplate || '{{input}}',
    ...(recipe.responseFormat ? { responseFormat: recipe.responseFormat } : {}),
    maxTokens: recipe.maxTokens ?? 'auto',
    temperature: recipe.temperature ?? 0.3,
    itemsFile
  };

  const sampleItems = Array.isArray(recipe.sampleItems) && recipe.sampleItems.length > 0
    ? recipe.sampleItems
    : [{ custom_id: 'sample-001', inputText: '在这里填入第一条待处理文本。' }];

  writeFileSync(join(absDir, 'task.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  writeFileSync(
    join(absDir, itemsFile),
    sampleItems.map(item => JSON.stringify(item)).join('\n') + '\n',
    'utf8'
  );

  return {
    dir: absDir,
    manifestPath: join(absDir, 'task.json'),
    itemsPath: join(absDir, itemsFile),
    recipe: recipe.id
  };
}
