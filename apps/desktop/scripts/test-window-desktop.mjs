import { _electron as electron } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const directory = await fs.mkdtemp(path.resolve('.test-data/window-'));
const packaged = process.argv.includes('--packaged');
const executablePath = path.resolve(packaged ? 'release/win-unpacked/Atelier Manager.exe' : 'node_modules/electron/dist/electron.exe');
const args = packaged ? [] : ['.'];
const env = { ...process.env, ATELIER_TEST_DATA: directory };
const application = await electron.launch({ executablePath, args, env });
let exited = false;
try {
  const page = await application.firstWindow(); const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.waitForFunction(() => !!window.atelier);
  await page.evaluate(() => window.atelier.invoke('auth.setup', { name: 'Window test', password: 'Window-test-password-123' }));
  await page.reload();
  await page.getByRole('navigation').getByRole('button', { name: 'Customers', exact: true }).click();
  await page.getByRole('button', { name: 'Add customer', exact: true }).click();
  await page.getByLabel(/^Name/).fill('Unsaved customer');
  await application.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.testHideCount = 0; w.on('hide', () => w.testHideCount++); });
  async function state() { return application.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; return { minimized: w.isMinimized(), visible: w.isVisible(), hiddenEvents: w.testHideCount }; }); }
  async function waitState(predicate) { const end = Date.now() + 10000; while (Date.now() < end) { const value = await state(); if (predicate(value)) return value; await new Promise(resolve => setTimeout(resolve, 50)); } assert.fail('Window did not reach expected state: ' + JSON.stringify(await state())); }
  async function reopen() {
    const child = spawn(executablePath, args, { env, cwd: process.cwd(), stdio: 'ignore', windowsHide: true });
    await new Promise((resolve, reject) => { const timer = setTimeout(() => { child.kill(); reject(new Error('Second instance failed to exit')); }, 10000); child.once('error', error => { clearTimeout(timer); reject(error); }); child.once('exit', code => { clearTimeout(timer); if (code === 0) resolve(); else reject(new Error('Second instance exit ' + code)); }); });
    await waitState(value => value.visible && !value.minimized);
  }
  const checks = [];
  for (const trayEnabled of [true, false]) {
    await page.evaluate(value => window.atelier.invoke('settings.save', { minimize_to_tray: value }), trayEnabled);
    const before = await state();
    await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize());
    const minimized = await waitState(value => value.minimized);
    // Electron may report minimized windows as not visible; native WS_VISIBLE/taskbar styles are authoritative.
    assert.equal(minimized.hiddenEvents, before.hiddenEvents, 'Minimize must never fire hide');
    if (process.platform === 'win32') {
      const handle = await application.evaluate(({ BrowserWindow }) => { const buffer = BrowserWindow.getAllWindows()[0].getNativeWindowHandle(); return (buffer.length === 8 ? buffer.readBigUInt64LE() : BigInt(buffer.readUInt32LE())).toString(); });
      const command = `Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public static class TaskbarWindowCheck { [DllImport("user32.dll", EntryPoint="GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr hwnd, int index); [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd); [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr hwnd, uint command); }'; $handleValue=[IntPtr]::new([Int64]${handle}); $extended=[TaskbarWindowCheck]::GetWindowLongPtr($handleValue,-20).ToInt64(); @{ visible=[TaskbarWindowCheck]::IsWindowVisible($handleValue); appWindow=(($extended -band 0x40000) -ne 0); toolWindow=(($extended -band 0x80) -ne 0); ownerless=([TaskbarWindowCheck]::GetWindow($handleValue,4).ToInt64() -eq 0) } | ConvertTo-Json -Compress`;
      const native = JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { encoding: 'utf8', windowsHide: true }));
      assert.equal(native.visible, true); assert.equal(native.toolWindow, false); assert.ok(native.appWindow || native.ownerless, 'Minimized window must remain eligible for the Windows taskbar');
      checks.push({ trayEnabled, minimized, native });
    }
    await reopen();
    assert.equal(await page.getByLabel(/^Name/).inputValue(), 'Unsaved customer', 'Minimize and restore must preserve forms');
  }
  // Closing is the only action that may hide to the tray, and reopening must recover the same form.
  await page.evaluate(() => window.atelier.invoke('settings.save', { minimize_to_tray: true }));
  await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await waitState(value => !value.visible);
  await reopen();
  assert.equal(await page.getByLabel(/^Name/).inputValue(), 'Unsaved customer');
  // With close-to-tray disabled, Close exits the application instead of leaving an unreachable tray process.
  await page.evaluate(() => window.atelier.invoke('settings.save', { minimize_to_tray: false }));
  assert.deepEqual(errors, []);
  const closed = application.waitForEvent('close');
  await application.evaluate(({ BrowserWindow }) => { setTimeout(() => BrowserWindow.getAllWindows()[0].close(), 50); });
  await closed; exited = true;
  await fs.mkdir('artifacts', { recursive: true });
  await fs.writeFile('artifacts/window-lifecycle-results.json', JSON.stringify({ packaged, checks, formPreserved: true, secondInstanceRestores: true, closeToTrayRestores: true, closeWithoutTrayExits: true }, null, 2));
  console.log('PASS native taskbar-visible minimize with tray on/off, second-instance restore, preserved form, close-to-tray recovery and normal Close exit' + (packaged ? ' (packaged)' : ''));
} finally { if (!exited) await application.close().catch(() => undefined); }
