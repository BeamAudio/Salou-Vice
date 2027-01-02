// Servidor opcional: sirve el juego y retransmite las posiciones.  npm install ws && node server.js
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { WebSocketServer } = require('ws');
const dir = fs.existsSync(path.join(__dirname, 'dist/index.html')) ? path.join(__dirname, 'dist') : __dirname;
const MIME = { '.html': 'text/html; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let rel = null;
  if (urlPath === '/' || urlPath === '/index.html') rel = 'index.html';
  else if (urlPath === '/manifest.webmanifest' || urlPath === '/sw.js') rel = urlPath.slice(1);
  else if (/^\/icons\/[a-z0-9._-]+\.png$/i.test(urlPath)) rel = urlPath.slice(1);
  if (!rel) { res.writeHead(404); return res.end(); }
  const target = path.join(dir, rel);
  if (!fs.existsSync(target)) { res.writeHead(404); return res.end(); }
  const headers = { 'content-type': MIME[path.extname(rel)] || 'application/octet-stream' };
  if (rel === 'sw.js') headers['cache-control'] = 'no-cache';
  res.writeHead(200, headers);
  fs.createReadStream(target).pipe(res);
});
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });
let next = 1;
wss.on('connection', (ws, req) => {
  ws.id = 'p' + next++; ws.sala = new URL(req.url, 'http://x').searchParams.get('sala') || 'general'; ws.n = 0;
  ws.send(JSON.stringify({ you: ws.id, hora: Date.now() }));
  const cast = msg => { for (const o of wss.clients) if (o !== ws && o.sala === ws.sala && o.readyState === 1 && o.bufferedAmount < 65536) o.send(msg); };
  ws.on('message', d => { if (++ws.n > 60) return; try { const parsed = JSON.parse(d); if (parsed?.sig === 1 && parsed.to) { for (const o of wss.clients) if (o.id === parsed.to && o.sala === ws.sala && o.readyState === 1 && o.bufferedAmount < 65536) o.send(JSON.stringify({ id: ws.id, s: parsed })); } else cast(JSON.stringify({ id: ws.id, s: parsed })); } catch {} });
  const t = setInterval(() => ws.n = 0, 1000);
  ws.on('close', () => { clearInterval(t); cast(JSON.stringify({ id: ws.id, bye: 1 })); });
});
const port = process.env.PORT || 8080;
server.listen(port, () => console.log('Salou Vice en http://localhost:' + port));
