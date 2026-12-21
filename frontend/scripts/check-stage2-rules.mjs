import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, '..');

const TARGET_DIRS = [
  path.join(frontendRoot, 'src', 'app', 'cargo-visualizer'),
  path.join(frontendRoot, 'src', 'components', 'visualizer'),
];

const SUB_12PX_REGEX = /\btext-\[(?:[0-9]|1[01])(?:\.\d+)?px\]/g;
const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx']);

function collectFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      results.push(fullPath);
    }
  }
  return results;
}

const files = TARGET_DIRS.flatMap(collectFiles);
const violations = [];

for (const filePath of files) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  lines.forEach((line, index) => {
    SUB_12PX_REGEX.lastIndex = 0;
    let match;
    while ((match = SUB_12PX_REGEX.exec(line)) !== null) {
      const relPath = path.relative(frontendRoot, filePath).replaceAll('\\', '/');
      violations.push(`${relPath}:${index + 1}: ${match[0]}`);
    }
  });
}

if (violations.length > 0) {
  console.error('Stage 2 typography rule violations (font size must be >= 12px):');
  for (const v of violations) {
    console.error(`  ${v}`);
  }
  process.exit(1);
}

console.log(`check-stage2-rules: passed (${files.length} files scanned, 0 violations)`);
