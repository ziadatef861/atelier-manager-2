// Execute electron-builder's actual NSIS data-removal branch in an isolated directory.
// Never install/uninstall against the developer's real Windows profile or registry.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
const run = promisify(execFile);
const require = createRequire(import.meta.url);
const { NsisScriptGenerator } = require('app-builder-lib/out/targets/nsis/nsisScriptGenerator.js');
const config = JSON.parse(await fs.readFile('package.json', 'utf8'));
assert.equal(config.build.nsis.deleteAppDataOnUninstall, true);
assert.equal(config.build.nsis.perMachine, false);
const testRoot = path.resolve('.test-data');
await fs.mkdir(testRoot, { recursive: true });
const directory = await fs.mkdtemp(path.join(testRoot, 'uninstall-'));
assert.equal(path.dirname(directory), testRoot, 'All deletion targets must remain in the test workspace');
const cache = path.join(process.env.LOCALAPPDATA, 'electron-builder', 'Cache');
async function findFile(root, name, suffix = '') {
 for (const entry of await fs.readdir(root, { withFileTypes: true })) {
  const candidate = path.join(root, entry.name);
  if (entry.isDirectory()) { const found = await findFile(candidate, name, suffix); if (found) return found; }
  else if (entry.name === name && candidate.includes(suffix)) return candidate;
 }
}
const compiler = await findFile(cache, 'makensis.exe');
const plugin = await findFile(cache, 'StdUtils.dll', 'x86-unicode');
assert.ok(compiler && plugin, 'Build the Windows installer first to populate the NSIS tool cache');
const templateDir = path.resolve('node_modules/app-builder-lib/templates/nsis');
const source = await fs.readFile(path.join(templateDir, 'uninstaller.nsh'), 'utf8');
const start = source.indexOf('  Var /GLOBAL isDeleteAppData');
const end = source.indexOf('  DeleteRegKey SHELL_CONTEXT', start);
assert.ok(start > 0 && end > start);
// Only redirect the OS profile path. Conditions and deletion commands remain unchanged.
const branch = source.slice(start, end).replaceAll('$APPDATA', '$INSTDIR\\profile');
assert.ok(!branch.includes('$APPDATA'));
const generator = new NsisScriptGenerator(); generator.flags(['updated']);
const nsisPath = value => value.replaceAll('$', '$$').replaceAll('"', '$\\"');
const executable = path.join(directory, 'test-uninstall.exe');
const script = `Unicode true
Name "Atelier isolated uninstall check"
OutFile "${nsisPath(executable)}"
RequestExecutionLevel user
SilentInstall silent
!include LogicLib.nsh
!include FileFunc.nsh
!include "${nsisPath(path.join(templateDir, 'include', 'StdUtils.nsh'))}"
!addplugindir /x86-unicode "${nsisPath(path.dirname(plugin))}"
!define DELETE_APP_DATA_ON_UNINSTALL
!define APP_FILENAME "atelier-manager"
!define APP_PRODUCT_FILENAME "Atelier Manager"
!define APP_PACKAGE_NAME "atelier-manager"
${generator.build()}
Var installMode
Section
 StrCpy $INSTDIR "${nsisPath(directory)}"
 StrCpy $installMode "current"
${branch}
SectionEnd
`;
const scriptFile = path.join(directory, 'test.nsi'); await fs.writeFile(scriptFile, script);
await run(compiler, ['/V2', scriptFile], { windowsHide: true });
const files = ['Atelier Manager/atelier.sqlite', 'Atelier Manager/photos/dress.jpg', 'Atelier Manager/backups/daily.atelier', 'Atelier Manager/logs/app.log', 'Atelier Manager/Local Storage/preferences', 'atelier-manager/cache'];
for (const file of files) { const target = path.join(directory, 'profile', file); await fs.mkdir(path.dirname(target), { recursive: true }); await fs.writeFile(target, `test:${file}`); }
const unrelated = path.join(directory, 'profile', 'Another shop', 'keep.txt');
const external = path.join(directory, 'USB-backups', 'export.atelier');
for (const file of [unrelated, external]) { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, 'preserve'); }
await run(executable, ['--updated'], { windowsHide: true });
for (const file of files) assert.equal(await fs.readFile(path.join(directory, 'profile', file), 'utf8'), `test:${file}`, 'Updates must preserve every data file');
await run(executable, [], { windowsHide: true });
for (const name of ['Atelier Manager', 'atelier-manager']) await assert.rejects(fs.access(path.join(directory, 'profile', name)), { code: 'ENOENT' });
for (const file of [unrelated, external]) assert.equal(await fs.readFile(file, 'utf8'), 'preserve');
const result = { appVersion: config.version, compiledNsisBranch: true, uninstallRemovesLocalData: true, updatePreservesData: true, externalBackupsPreserved: true, unrelatedDataPreserved: true, isolatedDirectory: directory };
await fs.mkdir('artifacts', { recursive: true }); await fs.writeFile('artifacts/uninstall-data-results.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result));
