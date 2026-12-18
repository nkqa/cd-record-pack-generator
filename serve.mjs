// 本地测试服务器：HTTPS 24568 + HTTP 24567，按请求主机名跳转 HTTPS
// 规则：本地测试启用 mkcert 证书；HTTPS 不可用时保留在 HTTP（不跳转）
import https from 'https';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.dirname(fileURLToPath(import.meta.url));
const HTTPS_PORT = 24568;
const HTTP_PORT = 24567;
const KEY = 'D:/mkcert/localhost-key.pem';
const CERT = 'D:/mkcert/localhost.pem';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

const serveFile = (req, res) => {
  const file = path.join(root, req.url === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  if (!file.toLowerCase().startsWith(root.toLowerCase())) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not Found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  });
};

// HTTP 入口：按请求主机名跳 HTTPS；HTTPS 不可用时保留在 HTTP（不跳转）
const probeCache = new Map();
const probeHttps = (host) => new Promise((resolve) => {
  const req = https.request({ host, port: HTTPS_PORT, path: '/', method: 'HEAD', rejectUnauthorized: false, timeout: 1500 }, (res) => {
    res.resume();
    resolve(true);
  });
  req.on('error', () => resolve(false));
  req.on('timeout', () => { req.destroy(); resolve(false); });
  req.end();
});
const isHttpsAvailable = (host) => {
  const cached = probeCache.get(host);
  if (cached && Date.now() - cached.at < 2000) return cached.promise;
  const promise = probeHttps(host);
  probeCache.set(host, { at: Date.now(), promise });
  return promise;
};

const hasCerts = fs.existsSync(KEY) && fs.existsSync(CERT);
http.createServer((req, res) => {
  const host = (req.headers.host || 'localhost').replace(/:\d+$/, '');
  void isHttpsAvailable(host).then((available) => {
    if (!available) return serveFile(req, res);
    res.writeHead(302, { Location: `https://${host}:${HTTPS_PORT}${req.url || '/'}` });
    res.end();
  });
}).listen(HTTP_PORT, () => console.log(`http://localhost:${HTTP_PORT}${hasCerts ? ` -> https://localhost:${HTTPS_PORT}` : '（证书缺失，仅 HTTP）'}`));

if (hasCerts) {
  https.createServer({ key: fs.readFileSync(KEY), cert: fs.readFileSync(CERT) }, serveFile).listen(HTTPS_PORT, () => console.log(`https://localhost:${HTTPS_PORT}`));
} else {
  console.warn(`证书不存在（${KEY} / ${CERT}），仅启用 HTTP`);
}
