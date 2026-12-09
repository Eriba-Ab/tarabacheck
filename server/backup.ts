import fs from 'node:fs';
import path from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { logger } from './logger.ts';

export interface BackupOptions {
  sourcePath?: string;
  backupDir?: string;
  retentionDays?: number;
  now?: Date;
}

export interface BackupResult {
  skipped: boolean;
  filePath?: string;
  sizeBytes?: number;
  prunedCount: number;
}

const BACKUP_FILE_PATTERN = /^tarabacheck-.*\.sqlite(\.gz)?$/;

export async function runSingleBackup(options: BackupOptions = {}): Promise<BackupResult> {
  const sourcePath = options.sourcePath ?? (process.env.DATABASE_PATH?.trim() || '/app/data/tarabacheck.sqlite');
  const backupDir = options.backupDir ?? (process.env.BACKUP_DIR?.trim() || '/backups');
  const retentionDays = options.retentionDays ?? (Number(process.env.BACKUP_RETENTION_DAYS) || 14);
  const now = options.now ?? new Date();

  if (!fs.existsSync(sourcePath)) {
    logger.info('SQLite database file not found yet; skipping backup', { sourcePath });
    return { skipped: true, prunedCount: 0 };
  }

  fs.mkdirSync(backupDir, { recursive: true });

  const isoStamp = now.toISOString().replace(/[:.]/g, '-');
  const rawTempPath = path.join(backupDir, `.tmp-${isoStamp}-${process.pid}.sqlite`);
  const gzTempPath = `${rawTempPath}.gz`;
  const finalGzPath = path.join(backupDir, `tarabacheck-${isoStamp}.sqlite.gz`);

  let sourceDb: DatabaseSync | undefined;
  let verifyDb: DatabaseSync | undefined;

  try {
    sourceDb = new DatabaseSync(sourcePath);
    sourceDb.exec('PRAGMA busy_timeout = 5000;');
    await backup(sourceDb, rawTempPath);
    sourceDb.close();
    sourceDb = undefined;

    verifyDb = new DatabaseSync(rawTempPath, { readOnly: true });
    const row = verifyDb
      .prepare('SELECT integrity_check FROM pragma_integrity_check()')
      .get() as { integrity_check?: string } | undefined;
    verifyDb.close();
    verifyDb = undefined;

    if (row?.integrity_check !== 'ok') {
      throw new Error(`Backup integrity check failed: ${row?.integrity_check ?? 'unknown'}`);
    }

    const rawBytes = fs.readFileSync(rawTempPath);
    const compressed = gzipSync(rawBytes, { level: 6 });
    fs.writeFileSync(gzTempPath, compressed);
    fs.rmSync(rawTempPath, { force: true });
    fs.renameSync(gzTempPath, finalGzPath);

    const sizeBytes = fs.statSync(finalGzPath).size;
    const cutoffMs = now.getTime() - retentionDays * 86_400_000;
    let prunedCount = 0;

    for (const entry of fs.readdirSync(backupDir, { withFileTypes: true })) {
      if (!entry.isFile() || !BACKUP_FILE_PATTERN.test(entry.name)) continue;
      const candidate = path.join(backupDir, entry.name);
      if (candidate === finalGzPath) continue;
      const stat = fs.statSync(candidate);
      if (stat.mtimeMs < cutoffMs) {
        fs.rmSync(candidate, { force: true });
        prunedCount++;
      }
    }

    logger.info('SQLite backup completed', {
      sourcePath,
      filePath: finalGzPath,
      sizeBytes,
      prunedCount,
      retentionDays,
    });

    return {
      skipped: false,
      filePath: finalGzPath,
      sizeBytes,
      prunedCount,
    };
  } catch (err) {
    if (sourceDb) {
      try {
        sourceDb.close();
      } catch {
        // Ignore close error during cleanup
      }
    }
    if (verifyDb) {
      try {
        verifyDb.close();
      } catch {
        // Ignore close error during cleanup
      }
    }
    fs.rmSync(rawTempPath, { force: true });
    fs.rmSync(gzTempPath, { force: true });
    throw err;
  }
}

async function runDaemon() {
  const initialDelayMs = Number(process.env.BACKUP_INITIAL_DELAY_MS ?? 15_000);
  const intervalHours = Number(process.env.BACKUP_INTERVAL_HOURS) || 24;
  const intervalMs = Math.max(1, intervalHours) * 3_600_000;

  let stopping = false;
  let inFlight: Promise<unknown> | null = null;
  let intervalHandle: NodeJS.Timeout | undefined;
  let initialTimer: NodeJS.Timeout | undefined;

  const execute = async () => {
    if (stopping) return;
    const work = runSingleBackup().catch((err) => {
      logger.error('Scheduled SQLite backup failed', {
        error: err instanceof Error ? err.message : String(err),
      });
    });
    inFlight = work;
    await work;
    inFlight = null;
  };

  logger.info('SQLite backup scheduler started', {
    initialDelayMs,
    intervalHours,
    retentionDays: Number(process.env.BACKUP_RETENTION_DAYS) || 14,
  });

  await new Promise<void>((resolve) => {
    const onStop = () => {
      stopping = true;
      if (initialTimer) clearTimeout(initialTimer);
      resolve();
    };
    process.once('SIGTERM', onStop);
    process.once('SIGINT', onStop);

    initialTimer = setTimeout(() => {
      process.removeListener('SIGTERM', onStop);
      process.removeListener('SIGINT', onStop);
      resolve();
    }, Math.max(0, initialDelayMs));
  });

  if (!stopping) {
    await execute();
  }

  if (!stopping) {
    await new Promise<void>((resolve) => {
      const shutdown = async (signal: string) => {
        if (stopping) return;
        stopping = true;
        logger.info(`Backup scheduler received ${signal}; shutting down.`);
        if (intervalHandle) clearInterval(intervalHandle);
        if (inFlight) {
          await inFlight;
        }
        resolve();
      };

      process.on('SIGTERM', () => {
        void shutdown('SIGTERM');
      });
      process.on('SIGINT', () => {
        void shutdown('SIGINT');
      });

      intervalHandle = setInterval(() => {
        void execute();
      }, intervalMs);
    });
  }

  process.exit(0);
}

const isMain =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  if (process.argv.includes('--once')) {
    runSingleBackup()
      .then(() => process.exit(0))
      .catch((err) => {
        logger.error('One-shot SQLite backup failed', {
          error: err instanceof Error ? err.message : String(err),
        });
        process.exit(1);
      });
  } else {
    void runDaemon();
  }
}
