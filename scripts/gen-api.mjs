import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import openapiTS, { astToString } from 'openapi-typescript';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

const DEFAULT_SPEC = path.join(REPO_ROOT, '..', 'Focus_Be', 'contracts', 'openapi.json');
const OUTPUT_FILE = path.join(REPO_ROOT, 'src', 'core', 'api', 'generated', 'schema.d.ts');

export async function generate() {
  const specPath = path.resolve(process.env.OPENAPI_SPEC ?? DEFAULT_SPEC);
  const source = await readFile(specPath);
  const hash = createHash('sha256').update(source).digest('hex');
  const header = `/**
 * GENERATED — không sửa tay. Chạy npm run gen:api
 *
 * Sinh từ OpenAPI của Focus_Be (contracts/openapi.json) bằng openapi-typescript.
 * OpenAPI SHA-256: ${hash}
 */

`;

  const ast = await openapiTS(source, { alphabetize: true, cwd: path.dirname(specPath) });
  const body = astToString(ast);
  const contents = (header + body).replace(/\r\n/g, '\n');
  await mkdir(path.dirname(OUTPUT_FILE), { recursive: true });
  await writeFile(OUTPUT_FILE, contents.endsWith('\n') ? contents : `${contents}\n`, 'utf8');
  return { specPath, outputFile: OUTPUT_FILE };
}

const invokedDirectly =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  const { specPath, outputFile } = await generate();
  console.log(
    `gen:api wrote ${path.relative(REPO_ROOT, outputFile)} from ${path.relative(REPO_ROOT, specPath)}`
  );
}
