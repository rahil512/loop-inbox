const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const port = Number(process.env.PORT || 4173);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };

http.createServer((request, response) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch { response.writeHead(400).end('Bad request'); return; }
  if (pathname.includes('\0')) { response.writeHead(400).end('Bad request'); return; }
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  let filename;
  try { filename = path.resolve(root, relative); }
  catch { response.writeHead(400).end('Bad request'); return; }
  if (!filename.startsWith(root + path.sep) || relative.split(/[\\/]/).some(part => part.startsWith('.'))) {
    response.writeHead(404).end('Not found'); return;
  }
  try {
    fs.readFile(filename, (error, content) => {
      if (response.destroyed) return;
      if (error) { response.writeHead(error.code === 'ENOENT' ? 404 : 500).end('Not found'); return; }
      response.writeHead(200, { 'Content-Type': types[path.extname(filename)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
      response.end(content);
    });
  } catch {
    if (!response.headersSent) response.writeHead(400).end('Bad request');
  }
}).listen(port, '127.0.0.1', () => console.log(`Loop is ready at http://localhost:${port}`));
