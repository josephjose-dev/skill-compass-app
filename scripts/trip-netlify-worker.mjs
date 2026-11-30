// Credentials arrive on stdin, never OS argv. All CLI output is captured by the parent.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const { cli, args, mode, root, includedFiles, functionNames } = JSON.parse(fs.readFileSync(0, 'utf8'));
if (mode === 'build') {
  const require = createRequire(cli);
  const { zipFunctions } = await import(pathToFileURL(require.resolve('@netlify/zip-it-and-ship-it')).href);
  await zipFunctions({ user: { functions: functionNames.map(name => root + '/netlify/functions/' + name + '.mjs') } }, 'scratch/trip-functions', { basePath: root, repositoryRoot: root,
    config: { '*': { nodeBundler: 'none', includedFiles, includedFilesBasePath: root, nodeVersion: '24' } } });
} else {
process.argv = [process.execPath, cli, ...args];
await import(pathToFileURL(cli).href);
}
