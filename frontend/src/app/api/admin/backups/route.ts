import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { requireRoles, validateCsrfOrigin, safeApiError, jsonError, NO_STORE_HEADERS } from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const execFileAsync = promisify(execFile);
const BACKUP_DIR = '/var/backups/rido';
const BACKUP_SCRIPT = '/usr/local/bin/rido-backup.sh';

async function listBackupBundles() {
  try {
    const entries = await fsPromises.readdir(BACKUP_DIR);
    const items: Array<{ name: string; sizeBytes: number; createdAt: string; kind: 'FULL_BUNDLE' | 'DB_DUMP' }> = [];
    for (const name of entries) {
      if (!name.endsWith('.tar.gz') && !name.endsWith('.dump') && !name.endsWith('.sql.gz')) continue;
      const fullPath = path.join(BACKUP_DIR, name);
      const st = await fsPromises.stat(fullPath).catch(() => null);
      if (!st || !st.isFile()) continue;
      items.push({
        name,
        sizeBytes: st.size,
        createdAt: st.mtime.toISOString(),
        kind: name.endsWith('.tar.gz') ? 'FULL_BUNDLE' : 'DB_DUMP',
      });
    }
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return items.slice(0, 20);
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  const auth = await requireRoles(req, ['SUPER_ADMIN']);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const downloadFile = searchParams.get('download');

  if (downloadFile) {
    const safeName = path.basename(downloadFile);
    if (safeName !== downloadFile || (!safeName.endsWith('.tar.gz') && !safeName.endsWith('.dump') && !safeName.endsWith('.sql.gz'))) {
      return jsonError('Invalid backup filename.', 400);
    }
    const targetPath = path.resolve(BACKUP_DIR, safeName);
    if (!targetPath.startsWith(path.resolve(BACKUP_DIR)) || !fs.existsSync(targetPath)) {
      return jsonError('Backup archive not found.', 404);
    }
    const buf = await fsPromises.readFile(targetPath);
    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': 'application/gzip',
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'Content-Length': String(buf.byteLength),
        ...NO_STORE_HEADERS,
      },
    });
  }

  let lastLog = '';
  try {
    lastLog = await fsPromises.readFile('/var/log/rido-backup.log', 'utf8');
    const lines = lastLog.trim().split('\n');
    lastLog = lines.slice(-18).join('\n');
  } catch {}

  const backups = await listBackupBundles();
  return NextResponse.json(
    {
      success: true,
      backups,
      offsiteRepo: 'https://github.com/shahiddany/rido-private-backups',
      schedule: 'Every 6 hours (00:00, 06:00, 12:00, 18:00 UTC) + Instant Manual Trigger',
      includes: ['PostgreSQL 18.7 Full Dump (70 tables, schema, triggers, data)', 'All Uploaded Media (/var/www/rido-media)', 'Off-site GitHub Private Repo + Off-site Cloud S3'],
      lastLog,
    },
    { headers: NO_STORE_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN']);
  if (auth.error) return auth.error;

  try {
    if (!fs.existsSync(BACKUP_SCRIPT)) {
      return jsonError('VPS backup script is not installed on this host.', 501);
    }
    const { stdout, stderr } = await execFileAsync(BACKUP_SCRIPT, [], { timeout: 120_000 });
    const backups = await listBackupBundles();
    return NextResponse.json(
      {
        success: true,
        message: 'Full Database + Uploaded Media backup created and pushed off-site successfully!',
        output: `${stdout || ''}\n${stderr || ''}`.trim().slice(-1500),
        backups,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return safeApiError(err, 'Failed to run disaster recovery backup.');
  }
}

