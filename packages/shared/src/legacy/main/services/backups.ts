import Database from 'better-sqlite3';
import AdmZip from 'adm-zip';
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { DomainError, requireAdmin, requireSession, type Session } from '../../shared/domain';
import { todayCairo } from '../../shared/dates';

const FORMAT = 'atelier-manager-backup';
const ENCRYPTED_MAGIC = 'ATELIER-ENCRYPTED-1\n';
const MAX_PACKAGE = 2 * 1024 * 1024 * 1024;
export interface BackupManifest {
  format: typeof FORMAT;
  format_version: 1;
  app_version: string;
  schema_version: number;
  created_at: string;
  files: Record<string, { sha256: string; bytes: number }>;
}
export interface BackupSummary {
  manifest: BackupManifest;
  encrypted: boolean;
  photo_count: number;
  bytes: number;
}
interface ValidatedBackup extends BackupSummary { files: Map<string, Buffer> }
interface PendingRestore { version: 1; stage: string; snapshot: string; database: string }

function digest(data: Buffer): string { return createHash('sha256').update(data).digest('hex'); }
function safeRelative(name: string): boolean {
  return name.length > 0 && !name.includes('\\') && !name.includes(':') && !name.startsWith('/')
    && name.split('/').every(part => part !== '..' && part !== '.' && part.length > 0);
}
function contained(root: string, candidate: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(candidate));
  return relative !== '' && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}
async function exists(file: string): Promise<boolean> {
  try { await fs.access(file); return true; } catch { return false; }
}
async function photoFiles(root: string, relative = ''): Promise<string[]> {
  if (!(await exists(root))) return [];
  const result: string[] = [];
  for (const entry of await fs.readdir(path.join(root, relative), { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const name = path.posix.join(relative.replaceAll('\\', '/'), entry.name);
    if (!safeRelative(name)) throw new DomainError('errors.backupInvalid');
    if (entry.isDirectory()) result.push(...await photoFiles(root, name));
    else if (entry.isFile()) result.push(name);
  }
  return result;
}

/** Full online SQLite snapshot plus imported photos. No database is ever copied while live. */
export class BackupService {
  private busy = false;
  get isBusy():boolean {return this.busy;}
  private readonly now: () => Date;
  private readonly appVersion: string;
  constructor(
    private readonly db: Database.Database,
    private readonly userData: string,
    private readonly migrationsDir: string,
    private readonly getSession: () => Session | null,
    options: { appVersion?: string; now?: () => Date } = {},
  ) {
    this.appVersion = options.appVersion ?? '1.0.0';
    this.now = options.now ?? (() => new Date());
  }

  private schemaVersion(): number {
    const row = this.db.prepare('SELECT COALESCE(MAX(version),0) AS version FROM schema_migrations').get() as {version:number};
    return row.version;
  }

  async create(file: string, options: { password?: string } = {}): Promise<BackupSummary> {
    requireSession(this.getSession());if(options.password)requireAdmin(this.getSession());
    return this.createCore(file, options.password, 'manual');
  }

  private async createCore(file: string, password?: string, kind = 'manual'): Promise<BackupSummary> {
    if (this.busy) throw new DomainError('errors.backupBusy');
    if (password !== undefined && password.length < 8) throw new DomainError('errors.passwordLength');
    this.busy = true;
    const temporary = path.join(this.userData, `.backup-${randomBytes(12).toString('hex')}`);
    try {
      await fs.mkdir(temporary, { recursive: true });
      const databaseFile = path.join(temporary, 'database.sqlite');
      await this.db.backup(databaseFile);
      const archive = new AdmZip();
      const manifest: BackupManifest = {
        format: FORMAT, format_version: 1, app_version: this.appVersion,
        schema_version: this.schemaVersion(), created_at: this.now().toISOString(), files: {},
      };
      const add = (name: string, data: Buffer): void => {
        manifest.files[name] = { sha256: digest(data), bytes: data.length };
        archive.addFile(name, data);
      };
      add('database.sqlite', await fs.readFile(databaseFile));
      const photos = path.join(this.userData, 'photos');
      for (const name of await photoFiles(photos)) add(`photos/${name}`, await fs.readFile(path.join(photos, name)));
      archive.addFile('manifest.json', Buffer.from(JSON.stringify(manifest, null, 2)));
      let output = archive.toBuffer();
      if (password) {
        const salt = randomBytes(32), iv = randomBytes(12);
        const key = scryptSync(password, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
        const cipher = createCipheriv('aes-256-gcm', key, iv);
        cipher.setAAD(Buffer.from(ENCRYPTED_MAGIC));
        const ciphertext = Buffer.concat([cipher.update(output), cipher.final()]);
        output = Buffer.concat([Buffer.from(ENCRYPTED_MAGIC), Buffer.from(JSON.stringify({
          salt: salt.toString('base64'), iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: ciphertext.toString('base64'),
        }))]);
        key.fill(0);
      }
      if (output.length > MAX_PACKAGE) throw new DomainError('errors.backupTooLarge');
      await fs.mkdir(path.dirname(file), { recursive: true });
      const partial = `${file}.${randomBytes(6).toString('hex')}.partial`;
      try { await fs.writeFile(partial, output, { flag: 'wx' }); await fs.rename(partial, file); }
      finally { await fs.rm(partial, { force: true }); }
      this.log(file, kind, manifest.created_at);
      return { manifest, encrypted: Boolean(password), photo_count: Object.keys(manifest.files).length - 1, bytes: output.length };
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DomainError('errors.backupFailed');
    } finally {
      await fs.rm(temporary, { recursive: true, force: true });
      this.busy = false;
    }
  }

  private log(file: string, kind: string, timestamp: string): void {
    // Only successful backups are logged; no password or file content is recorded.
    this.db.prepare('INSERT INTO backup_log(path,kind,status,created_at,updated_at) VALUES(?,?,\'success\',?,?)').run(file, kind, timestamp, timestamp);
  }

  private async validate(file: string, password?: string): Promise<ValidatedBackup> {
    const stat = await fs.stat(file).catch(() => { throw new DomainError('errors.backupInvalid'); });
    if (!stat.isFile() || stat.size > MAX_PACKAGE) throw new DomainError('errors.backupTooLarge');
    let buffer = await fs.readFile(file);
    const encrypted = buffer.subarray(0, ENCRYPTED_MAGIC.length).toString() === ENCRYPTED_MAGIC;
    if (encrypted) {
      if (!password) throw new DomainError('errors.backupPasswordRequired');
      try {
        const envelope = JSON.parse(buffer.subarray(ENCRYPTED_MAGIC.length).toString()) as Record<string, string>;
        const salt = Buffer.from(envelope.salt, 'base64'), iv = Buffer.from(envelope.iv, 'base64'), tag = Buffer.from(envelope.tag, 'base64');
        if (salt.length !== 32 || iv.length !== 12 || tag.length !== 16) throw new Error('Invalid encryption metadata');
        const key = scryptSync(password, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
        try {
          const decipher = createDecipheriv('aes-256-gcm', key, iv);
          decipher.setAAD(Buffer.from(ENCRYPTED_MAGIC)); decipher.setAuthTag(tag);
          buffer = Buffer.concat([decipher.update(Buffer.from(envelope.data, 'base64')), decipher.final()]);
        } finally { key.fill(0); }
      } catch { throw new DomainError('errors.backupWrongPassword'); }
    }
    try {
      const archive = new AdmZip(buffer), entries = archive.getEntries();
      if (entries.length > 100000) throw new DomainError('errors.backupTooLarge');
      const names = new Set<string>();
      let expandedBytes = 0;
      for (const entry of entries) {
        if (entry.isDirectory || !safeRelative(entry.entryName) || names.has(entry.entryName)) throw new DomainError('errors.backupInvalid');
        if (entry.entryName !== 'database.sqlite' && entry.entryName !== 'manifest.json' && !entry.entryName.startsWith('photos/')) throw new DomainError('errors.backupInvalid');
        names.add(entry.entryName); expandedBytes += entry.header.size;
        if (expandedBytes > MAX_PACKAGE) throw new DomainError('errors.backupTooLarge');
      }
      const manifestEntry = archive.getEntry('manifest.json');
      if (!manifestEntry || manifestEntry.header.size > 16 * 1024 * 1024) throw new DomainError('errors.backupInvalid');
      const manifest = JSON.parse(manifestEntry.getData().toString()) as BackupManifest;
      if (manifest.format !== FORMAT || manifest.format_version !== 1 || !Number.isSafeInteger(manifest.schema_version)
        || manifest.schema_version < 1 || !manifest.files || !manifest.files['database.sqlite'] || typeof manifest.created_at !== 'string') throw new DomainError('errors.backupInvalid');
      if (manifest.schema_version > this.schemaVersion()) throw new DomainError('errors.backupNewerSchema');
      if (Object.keys(manifest.files).length !== entries.length - 1) throw new DomainError('errors.backupInvalid');
      const files = new Map<string, Buffer>();
      for (const [name, expected] of Object.entries(manifest.files)) {
        if (!safeRelative(name) || name === 'manifest.json') throw new DomainError('errors.backupInvalid');
        const entry = archive.getEntry(name);
        if (!entry || typeof expected !== 'object' || entry.header.size !== expected.bytes) throw new DomainError('errors.backupChecksum');
        const data = entry.getData();
        if (digest(data) !== expected.sha256) throw new DomainError('errors.backupChecksum');
        files.set(name, data);
      }
      const checkDirectory = path.join(this.userData, `.verify-${randomBytes(12).toString('hex')}`);
      await fs.mkdir(checkDirectory, { recursive: true });
      try {
        const databaseFile = path.join(checkDirectory, 'database.sqlite');
        await fs.writeFile(databaseFile, files.get('database.sqlite')!);
        const verification = new Database(databaseFile, { readonly: true, fileMustExist: true });
        try {
          const integrity = verification.pragma('quick_check') as Array<{quick_check:string}>;
          const foreignKeys = verification.pragma('foreign_key_check') as unknown[];
          const actual = verification.prepare('SELECT COALESCE(MAX(version),0) AS version FROM schema_migrations').get() as {version:number};
          if (integrity.some(row => row.quick_check !== 'ok') || foreignKeys.length || actual.version !== manifest.schema_version) throw new DomainError('errors.backupInvalid');
          for (const table of ['users', 'items', 'orders', 'ledger_entries', 'customers', 'settings']) {
            if (!verification.prepare('SELECT name FROM sqlite_master WHERE type=\'table\' AND name=?').get(table)) throw new DomainError('errors.backupInvalid');
          }
        } finally { verification.close(); }
      } finally { await fs.rm(checkDirectory, { recursive: true, force: true }); }
      return { manifest, encrypted, photo_count: files.size - 1, bytes: stat.size, files };
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DomainError('errors.backupInvalid');
    }
  }

  async inspect(file: string, password?: string): Promise<BackupSummary> {
    requireAdmin(this.getSession());
    const { files: _files, ...summary } = await this.validate(file, password);
    return summary;
  }

  async restore(file: string, password?: string): Promise<{ snapshot: string; restartRequired: true }> {
    requireAdmin(this.getSession());
    const validated = await this.validate(file, password);
    const database = path.resolve(this.db.name);
    if (this.db.name === ':memory:' || !contained(this.userData, database)) throw new DomainError('errors.backupInvalid');
    const stamp = this.now().toISOString().replaceAll(':', '-');
    const snapshot = path.join(this.userData, 'backups', `before-restore-${stamp}-${randomBytes(3).toString('hex')}.atelier`);
    await this.createCore(snapshot, undefined, 'before_restore');
    const stageName = `.restore-${randomBytes(12).toString('hex')}`;
    const stage = path.join(this.userData, stageName);
    await fs.mkdir(path.join(stage, 'photos'), { recursive: true });
    try {
      for (const [name, data] of validated.files) {
        const target = path.join(stage, name);
        if (!contained(stage, target)) throw new DomainError('errors.backupInvalid');
        await fs.mkdir(path.dirname(target), { recursive: true }); await fs.writeFile(target, data);
      }
      const pending: PendingRestore = { version: 1, stage: stageName, snapshot, database: path.relative(this.userData, database) };
      await fs.writeFile(path.join(this.userData, 'pending-restore.json'), JSON.stringify(pending), { flag: 'wx' });
    } catch (error) {
      await fs.rm(stage, { recursive: true, force: true });
      if (error instanceof DomainError) throw error;
      throw new DomainError('errors.restoreFailed');
    }
    return { snapshot, restartRequired: true };
  }

  status(): { last_success: string | null; stale: boolean; stale_days: number } {
    requireSession(this.getSession());
    const row = this.db.prepare('SELECT created_at FROM backup_log WHERE status=\'success\' ORDER BY created_at DESC LIMIT 1').get() as {created_at:string} | undefined;
    const setting = this.db.prepare('SELECT value FROM settings WHERE key=?').get('stale_backup_days') as {value:string} | undefined;
    let staleDays = 2;
    try { const n = JSON.parse(setting?.value ?? '2') as unknown; if (typeof n === 'number' && Number.isFinite(n) && n >= 1) staleDays = n; } catch { /* use safe default */ }
    return { last_success: row?.created_at ?? null, stale: !row || this.now().getTime() - new Date(row.created_at).getTime() > staleDays * 86400000, stale_days: staleDays };
  }

  async runDaily(): Promise<BackupSummary | null> {
    const day = todayCairo(this.now());
    const prior = this.db.prepare('SELECT created_at FROM backup_log WHERE kind=\'automatic\' AND status=\'success\' ORDER BY created_at DESC LIMIT 1').get() as {created_at:string} | undefined;
    if (prior && todayCairo(new Date(prior.created_at)) === day) return null;
    const directory = path.join(this.userData, 'backups');
    await fs.mkdir(directory, { recursive: true });
    const result = await this.createCore(path.join(directory, `automatic-${day}.atelier`), undefined, 'automatic');
    const retained = (await fs.readdir(directory)).filter(name => /^automatic-\d{4}-\d{2}-\d{2}\.atelier$/.test(name)).sort().reverse();
    for (const name of retained.slice(90)) await fs.unlink(path.join(directory, name));
    return result;
  }
}

/** Run once before opening SQLite. A failed swap restores the original files. */
export async function applyPendingRestore(userData: string, databasePath: string): Promise<boolean> {
  const pendingFile = path.join(userData, 'pending-restore.json');
  if (!(await exists(pendingFile))) return false;
  const pending = JSON.parse(await fs.readFile(pendingFile, 'utf8')) as PendingRestore;
  const stage = path.join(userData, pending.stage);
  const database = path.resolve(databasePath), photos = path.join(userData, 'photos');
  if (pending.version !== 1 || !/^\.restore-[a-f0-9]{24}$/.test(pending.stage) || !contained(userData, stage)
    || !contained(userData, database) || path.resolve(userData, pending.database) !== database) throw new DomainError('errors.restoreFailed');
  const stagingDatabase = path.join(stage, 'database.sqlite');
  if (!(await exists(stagingDatabase))) throw new DomainError('errors.restoreFailed');
  const rollback = path.join(userData, `.rollback-${randomBytes(12).toString('hex')}`);
  await fs.mkdir(rollback);
  let movedDatabase = false, movedPhotos = false, installedDatabase = false, installedPhotos = false;
  try {
    // No connection exists yet, so WAL and SHM can be moved alongside their database.
    if (await exists(database)) { await fs.rename(database, path.join(rollback, 'database.sqlite')); movedDatabase = true; }
    for (const suffix of ['-wal', '-shm']) if (await exists(database + suffix)) await fs.rename(database + suffix, path.join(rollback, 'database.sqlite' + suffix));
    if (await exists(photos)) { await fs.rename(photos, path.join(rollback, 'photos')); movedPhotos = true; }
    await fs.rename(stagingDatabase, database); installedDatabase = true;
    await fs.rename(path.join(stage, 'photos'), photos); installedPhotos = true;
    await fs.unlink(pendingFile);
  } catch {
    if (installedDatabase) await fs.rm(database, { force: true });
    if (installedPhotos) await fs.rm(photos, { recursive: true, force: true });
    if (movedDatabase) await fs.rename(path.join(rollback, 'database.sqlite'), database);
    for (const suffix of ['-wal', '-shm']) if (await exists(path.join(rollback, 'database.sqlite' + suffix))) await fs.rename(path.join(rollback, 'database.sqlite' + suffix), database + suffix);
    if (movedPhotos) await fs.rename(path.join(rollback, 'photos'), photos);
    throw new DomainError('errors.restoreFailed');
  }
  // Preserve rollback files on any failed install/recovery, including a second filesystem failure.
  await fs.rm(rollback, { recursive: true, force: true });
  await fs.rm(stage, { recursive: true, force: true });
  return true;
}
