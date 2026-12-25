/**
 * Zero-dependency Cloudflare Pages Direct Upload script (pure Node.js REST API v4).
 * Thay thế wrangler trên môi trường Termux Android ARM64 (nơi workerd chưa hỗ trợ).
 *
 * Dùng:
 *   node scripts/deploy-cf-pages.mjs --dry-run
 *   CLOUDFLARE_API_TOKEN=... node scripts/deploy-cf-pages.mjs --project=rubik-cho-be --dir=public
 */
import fs from 'node:fs';
import path from 'node:path';
import { blake3Hex } from './blake3.mjs';

const API_BASE = 'https://api.cloudflare.com/client/v4';
const MAX_BATCH_BYTES = 20 * 1024 * 1024;
const SPECIAL_ROOT_FILES = new Set(['_headers', '_redirects']);

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};

function parseArgs(argv) {
  const opts = {
    project: process.env.CLOUDFLARE_PROJECT_NAME || 'rubik-cho-be',
    dir: 'public',
    branch: 'main',
    dryRun: false,
  };
  for (const arg of argv) {
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg.startsWith('--project=')) opts.project = arg.slice('--project='.length);
    else if (arg.startsWith('--dir=')) opts.dir = arg.slice('--dir='.length);
    else if (arg.startsWith('--branch=')) opts.branch = arg.slice('--branch='.length);
  }
  return opts;
}

function walkDir(rootDir, currentDir = rootDir, out = []) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const ent of entries) {
    const full = path.join(currentDir, ent.name);
    if (ent.isDirectory()) walkDir(rootDir, full, out);
    else if (ent.isFile()) out.push(full);
  }
  return out;
}

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_MAP[ext] || 'application/octet-stream';
}

function scanAssets(dir) {
  const absDir = path.resolve(dir);
  if (!fs.existsSync(absDir)) {
    throw new Error(`Không tìm thấy thư mục build: ${absDir}`);
  }
  const files = [];
  const specials = {};
  const manifest = {};

  for (const fullPath of walkDir(absDir)) {
    const relPosix = path.relative(absDir, fullPath).split(path.sep).join('/');
    const buf = fs.readFileSync(fullPath);
    if (SPECIAL_ROOT_FILES.has(relPosix)) {
      specials[relPosix] = buf;
      continue;
    }
    const base64 = buf.toString('base64');
    const ext = path.extname(fullPath).slice(1);
    const hash = blake3Hex(base64 + ext).slice(0, 32);
    const webPath = '/' + relPosix;
    manifest[webPath] = hash;
    files.push({
      webPath,
      fullPath,
      hash,
      bytes: buf.length,
      base64,
      contentType: getContentType(fullPath),
    });
  }
  return { absDir, files, specials, manifest };
}

async function cfFetch(urlPath, token, init = {}) {
  const headers = new Headers(init.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(`${API_BASE}${urlPath}`, { ...init, headers });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { ok: res.ok, status: res.status, json, text };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { files, specials, manifest } = scanAssets(opts.dir);

  console.log(`Project: ${opts.project} | Branch: ${opts.branch} | Dir: ${opts.dir}`);
  console.log(`Static assets (${files.length}):`);
  for (const f of files) {
    console.log(`  ${f.hash}  ${String(f.bytes).padStart(7)} B  ${f.contentType.padEnd(38)}  ${f.webPath}`);
  }
  const specialNames = Object.keys(specials);
  if (specialNames.length) {
    console.log(`Special config files: ${specialNames.join(', ')}`);
  }

  if (opts.dryRun) {
    console.log('Dry-run OK (không gọi Cloudflare API).');
    return;
  }

  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!apiToken) {
    console.error('Lỗi: Thiếu biến môi trường CLOUDFLARE_API_TOKEN.');
    console.error('Missing CLOUDFLARE_API_TOKEN. Hãy đặt biến môi trường rồi chạy lại `pnpm run deploy`.');
    process.exit(1);
  }

  let accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!accountId) {
    const accRes = await cfFetch('/accounts?per_page=20', apiToken);
    if (!accRes.ok || !accRes.json?.success || !accRes.json.result?.length) {
      console.error('Không lấy được Cloudflare Account ID:', accRes.status, accRes.text);
      process.exit(1);
    }
    accountId = accRes.json.result[0].id;
    console.log(`Account ID: ${accountId} (${accRes.json.result[0].name || 'default'})`);
  }

  // Đảm bảo project đã tồn tại
  const projPath = `/accounts/${accountId}/pages/projects/${opts.project}`;
  const getProj = await cfFetch(projPath, apiToken);
  const notFound =
    getProj.status === 404 ||
    getProj.json?.errors?.some((e) => e.code === 8000007);
  if (notFound) {
    console.log(`Project "${opts.project}" chưa tồn tại — đang tạo mới...`);
    const createRes = await cfFetch(`/accounts/${accountId}/pages/projects`, apiToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: opts.project, production_branch: opts.branch }),
    });
    if (!createRes.ok || !createRes.json?.success) {
      console.error('Tạo project thất bại:', createRes.status, createRes.text);
      process.exit(1);
    }
  } else if (!getProj.ok || !getProj.json?.success) {
    console.error('Kiểm tra project thất bại:', getProj.status, getProj.text);
    process.exit(1);
  }

  // Lấy JWT upload token
  const tokRes = await cfFetch(`${projPath}/upload-token`, apiToken);
  if (!tokRes.ok || !tokRes.json?.success || !tokRes.json.result?.jwt) {
    console.error('Không lấy được upload token:', tokRes.status, tokRes.text);
    process.exit(1);
  }
  const jwt = tokRes.json.result.jwt;

  // Kiểm tra hash còn thiếu
  const allHashes = [...new Set(files.map((f) => f.hash))];
  const missRes = await cfFetch('/pages/assets/check-missing', jwt, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hashes: allHashes }),
  });
  if (!missRes.ok || !missRes.json?.success) {
    console.error('check-missing thất bại:', missRes.status, missRes.text);
    process.exit(1);
  }
  const missingSet = new Set(missRes.json.result || []);
  const toUpload = [];
  const seenHash = new Set();
  for (const f of files) {
    if (missingSet.has(f.hash) && !seenHash.has(f.hash)) {
      seenHash.add(f.hash);
      toUpload.push(f);
    }
  }

  // Tải từng batch <= 20 MB base64
  if (toUpload.length) {
    let batch = [];
    let batchBytes = 0;
    const flushBatch = async () => {
      if (!batch.length) return;
      const payload = batch.map((f) => ({
        key: f.hash,
        value: f.base64,
        metadata: { contentType: f.contentType },
        base64: true,
      }));
      const upRes = await cfFetch('/pages/assets/upload', jwt, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!upRes.ok || !upRes.json?.success) {
        console.error('Upload assets thất bại:', upRes.status, upRes.text);
        process.exit(1);
      }
      console.log(`Đã tải lên ${batch.length} tệp (${Math.round(batchBytes / 1024)} KB base64).`);
      batch = [];
      batchBytes = 0;
    };

    for (const f of toUpload) {
      if (batch.length && batchBytes + f.base64.length > MAX_BATCH_BYTES) {
        await flushBatch();
      }
      batch.push(f);
      batchBytes += f.base64.length;
    }
    await flushBatch();
  } else {
    console.log('Tất cả assets đã có sẵn trên Cloudflare.');
  }

  // Upsert hashes
  const upsertRes = await cfFetch('/pages/assets/upsert-hashes', jwt, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hashes: allHashes }),
  });
  if (!upsertRes.ok || !upsertRes.json?.success) {
    console.error('upsert-hashes thất bại:', upsertRes.status, upsertRes.text);
    process.exit(1);
  }

  // Tạo deployment cuối cùng
  const formData = new FormData();
  formData.append('manifest', JSON.stringify(manifest));
  formData.append('branch', opts.branch);
  for (const [name, buf] of Object.entries(specials)) {
    formData.append(name, new File([buf], name));
  }
  const depRes = await cfFetch(`${projPath}/deployments`, apiToken, {
    method: 'POST',
    body: formData,
  });
  if (!depRes.ok || !depRes.json?.success) {
    console.error('Tạo deployment thất bại:', depRes.status, depRes.text);
    process.exit(1);
  }

  const previewUrl = depRes.json.result?.url || '';
  console.log('');
  console.log('DEPLOY THÀNH CÔNG!');
  if (previewUrl) console.log(`Preview URL:    ${previewUrl}`);
  console.log(`Production URL: https://${opts.project}.pages.dev`);
}

main().catch((err) => {
  console.error('Lỗi deploy:', err);
  process.exit(1);
});
