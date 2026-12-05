const http = require('node:http');
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const zlib = require('node:zlib');

const root = path.resolve(__dirname);
const port = Number(process.env.PORT || 8765);
const dataDir = path.join(root, 'data');
const progressFile = path.join(dataDir, 'state-progress.json');
const circuitsFile = path.join(dataDir, 'state-circuits.json');
const flowchartsDir = path.join(root, 'assets', 'flowcharts');
const logOut = path.join(root, 'serve.out.log');
const logErr = path.join(root, 'serve.err.log');

const startedAt = Date.now();
let requestsServed = 0;
const recentLogs = [];

function writeLog(message, isError = false) {
  const line = `[${new Date().toISOString()}] ${message}`;
  recentLogs.push(line);
  if (recentLogs.length > 60) recentLogs.shift();
  const target = isError ? logErr : logOut;
  fsp.appendFile(target, `${line}\n`).catch(() => {});
}

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm'
};

function sendJson(res, req, statusCode, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'
  });
  if (req.method === 'HEAD') res.end();
  else res.end(body);
}

function readJsonBody(req, maxBytes = 524288) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload exceeds limit'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(raw);
        resolve({ raw, parsed });
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;

  if (pathname === '/api/health') {
    let flowchartsPdfs = 0;
    try {
      flowchartsPdfs = (await fsp.readdir(flowchartsDir)).filter((f) => f.endsWith('.pdf')).length;
    } catch (_) {}
    sendJson(res, req, 200, {
      ok: true,
      service: 'circuitlab-studio',
      version: '2.1.0',
      pid: process.pid,
      port,
      uptimeSec: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
      requestsServed,
      flowchartsPdfs,
      timestamp: new Date().toISOString()
    });
    return true;
  }

  if (pathname === '/api/logs') {
    sendJson(res, req, 200, { ok: true, logs: recentLogs });
    return true;
  }

  if (pathname === '/api/flowcharts') {
    let files = [];
    try {
      const names = (await fsp.readdir(flowchartsDir)).filter((f) => f.endsWith('.pdf'));
      files = await Promise.all(names.map(async (name) => {
        const st = await fsp.stat(path.join(flowchartsDir, name));
        return { file: name, url: `/assets/flowcharts/${name}`, sizeBytes: st.size };
      }));
    } catch (_) {}
    sendJson(res, req, 200, { ok: true, files });
    return true;
  }

  if (pathname === '/api/progress' || pathname === '/api/circuits') {
    const targetFile = pathname === '/api/progress' ? progressFile : circuitsFile;
    if (req.method === 'GET' || req.method === 'HEAD') {
      try {
        const raw = await fsp.readFile(targetFile, 'utf8');
        const buf = Buffer.from(raw, 'utf8');
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': buf.length,
          'Cache-Control': 'no-store'
        });
        if (req.method === 'HEAD') res.end();
        else res.end(buf);
      } catch (_) {
        sendJson(res, req, 200, pathname === '/api/progress' ? { empty: true } : { projects: [], empty: true });
      }
      return true;
    }
    if (req.method === 'POST') {
      try {
        const { raw } = await readJsonBody(req);
        const tmp = `${targetFile}.tmp`;
        await fsp.writeFile(tmp, raw, 'utf8');
        await fsp.rename(tmp, targetFile);
        writeLog(`POST ${pathname} saved (${raw.length} chars)`);
        sendJson(res, req, 200, { ok: true, savedAt: new Date().toISOString() });
      } catch (err) {
        writeLog(`POST ${pathname} error: ${err.message}`, true);
        sendJson(res, req, 400, { ok: false, error: err.message });
      }
      return true;
    }
  }

  return false;
}

const server = http.createServer(async (req, res) => {
  requestsServed++;
  let urlObj;
  try {
    urlObj = new URL(req.url, `http://127.0.0.1:${port}`);
  } catch {
    sendJson(res, req, 400, { ok: false, error: 'Bad URL' });
    return;
  }

  try {
    if (urlObj.pathname.startsWith('/api/')) {
      const handled = await handleApi(req, res, urlObj);
      if (handled) return;
      sendJson(res, req, 404, { ok: false, error: 'Unknown API endpoint' });
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, req, 405, { ok: false, error: 'Method not allowed' });
      return;
    }

    let pathname = decodeURIComponent(urlObj.pathname);
    if (pathname === '/') pathname = '/index.html';
    const target = path.resolve(root, `.${pathname}`);
    if (!target.startsWith(root + path.sep) && target !== path.join(root, 'index.html')) {
      sendJson(res, req, 403, { ok: false, error: 'Forbidden path' });
      return;
    }
    if (/state-(progress|circuits)\.json$|\.log$/i.test(target)) {
      sendJson(res, req, 403, { ok: false, error: 'Protected resource' });
      return;
    }

    const stat = await fsp.stat(target).catch(() => null);
    if (!stat || !stat.isFile()) {
      sendJson(res, req, 404, { ok: false, error: `Not found: ${pathname}` });
      return;
    }

    const ext = path.extname(target).toLowerCase();
    const contentType = CONTENT_TYPES[ext] || 'application/octet-stream';
    const cacheCtrl = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.woff2'].includes(ext)
      ? 'public, max-age=3600'
      : 'no-store';

    const headers = {
      'Content-Type': contentType,
      'Cache-Control': cacheCtrl,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    };
    if (urlObj.searchParams.get('download') === '1') {
      headers['Content-Disposition'] = `attachment; filename="${path.basename(target)}"`;
    }

    const compressible = ['.html', '.css', '.js', '.mjs', '.json', '.svg'].includes(ext);
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (req.method === 'GET' && compressible && stat.size > 1024 && acceptEnc.includes('gzip')) {
      headers['Content-Encoding'] = 'gzip';
      res.writeHead(200, headers);
      fs.createReadStream(target).pipe(zlib.createGzip()).pipe(res);
    } else {
      headers['Content-Length'] = stat.size;
      res.writeHead(200, headers);
      if (req.method === 'HEAD') res.end();
      else fs.createReadStream(target).pipe(res);
    }
  } catch (err) {
    writeLog(`Unhandled HTTP error on ${req.url}: ${err.message}`, true);
    if (!res.headersSent) sendJson(res, req, 500, { ok: false, error: 'Internal server error' });
    else res.destroy();
  }
});

server.on('clientError', (err, socket) => {
  if (err.code !== 'ECONNRESET' && socket.writable) {
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
  }
});

const shutdown = () => {
  writeLog('STOP CircuitLab Studio Node backend');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(port, '127.0.0.1', () => {
  writeLog(`START CircuitLab Studio Node backend on http://127.0.0.1:${port}/ PID=${process.pid}`);
  console.log(`CircuitLab Studio: http://127.0.0.1:${port}/`);
});
