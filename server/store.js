import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createCipheriv, createDecipheriv, createHmac, createHash, scryptSync, timingSafeEqual } from 'node:crypto';
export const hash = s => createHash('sha256').update(s).digest('hex');
export function password(s) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(s, salt, 64).toString('hex');
}
export function matches(s, stored) {
  const [salt, key] = stored.split(':');
  return timingSafeEqual(Buffer.from(key, 'hex'), scryptSync(s, salt, 64));
}
export function security(dir) {
  fs.mkdirSync(dir, {
    recursive: true,
    mode: 0o700
  });
  const file = path.join(dir, 'keys.json');
  const supplied = process.env.CENTRAL_KEYS_JSON;
  if (!supplied && !fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(Array.from({
    length: 3
  }, () => randomBytes(32).toString('hex'))), {
    flag: 'wx',
    mode: 0o600
  });
  const keys = JSON.parse(supplied || fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(keys) || keys.length !== 3 || !keys.every(k => typeof k === 'string' && /^[a-f0-9]{64}$/i.test(k)) || new Set(keys.map(k => k.toLowerCase())).size !== 3) throw Error('Chaves da Central inválidas: preserve três chaves hexadecimais distintas de 32 bytes.');
  const [data, lookup, pseudo] = keys.map(k => Buffer.from(k, 'hex'));
  return {
    seal(value) {
      const iv = randomBytes(12),
        cipher = createCipheriv('aes-256-gcm', data, iv);
      const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
    },
    open(value) {
      const buf = Buffer.from(value, 'base64'),
        d = createDecipheriv('aes-256-gcm', data, buf.subarray(0, 12));
      d.setAuthTag(buf.subarray(12, 28));
      return JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString());
    },
    email: s => createHmac('sha256', lookup).update(s).digest('hex'),
    pseudo: s => createHmac('sha256', pseudo).update(s).digest('hex').slice(0, 24)
  };
}
export async function database(dir, url) {
  let pool,
    sqlite,
    queue = Promise.resolve();
  if (url) {
    const {
      Pool
    } = await import('pg');
    pool = new Pool({
      connectionString: url,
      connectionTimeoutMillis: 5000
    });
    pool.on('error', () => console.error('Conexão ao banco interrompida.'));
  } else {
    sqlite = new DatabaseSync(path.join(dir, 'central.sqlite'));
    sqlite.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  }
  const folder = new URL('./migrations/', import.meta.url);
  const migrations = fs.readdirSync(folder).filter(s => s.endsWith('.sql') && !s.endsWith(pool ? '.sqlite.sql' : '.pg.sql')).sort();
  async function transaction(fn) {
    const client = pool ? await pool.connect() : null;
    const exec = s => client ? client.query(s) : sqlite.exec(s);
    const query = async (sql, args = []) => {
      if (client) {
        let i = 0;
        return (await client.query(sql.replaceAll('?', () => '$' + ++i), args)).rows;
      }
      return sqlite.prepare(sql).all(...args);
    };
    try {
      await exec(client ? 'BEGIN' : 'BEGIN IMMEDIATE');
      if (client) await exec('SELECT pg_advisory_xact_lock(150019)');
      const result = await fn(query, exec);
      await exec('COMMIT');
      return result;
    } catch (e) {
      await exec('ROLLBACK');
      throw e;
    } finally {
      client?.release();
    }
  }
  function tx(fn) {
    if (pool) return transaction(fn);
    const next = queue.then(() => transaction(fn));
    queue = next.catch(() => {});
    return next;
  }
  await tx(async (q, exec) => {
    await exec('CREATE TABLE IF NOT EXISTS schema_versions (name TEXT PRIMARY KEY)');
    for (const name of migrations) {
      if ((await q('SELECT name FROM schema_versions WHERE name=?', [name])).length) continue;
      await exec(fs.readFileSync(new URL(name, folder), 'utf8'));
      await q('INSERT INTO schema_versions VALUES(?)', [name]);
    }
  });
  return {
    tx,
    close: () => pool ? pool.end() : sqlite.close()
  };
}
