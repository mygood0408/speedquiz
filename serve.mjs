// PC에서 확인할 때만 쓰는 정적 서버: node serve.mjs → http://localhost:8091
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, extname, normalize, sep } from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
http.createServer(async (req, res) => {
  const path = join(root, normalize(decodeURIComponent(req.url.split('?')[0])));
  try {
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) throw 0;
    const file = path.endsWith(sep) ? path + 'index.html' : path;
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': (types[extname(file)] || 'application/octet-stream') + '; charset=utf-8' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(8091, '127.0.0.1');
