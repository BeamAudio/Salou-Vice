// Servidor opcional: sirve el juego y retransmite las posiciones.  npm install ws && node server.js
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { WebSocketServer } = require('ws');
const file = [path.join(__dirname, 'dist/index.html'), path.join(__dirname, 'index.html')].find(f => fs.existsSync(f));
const server = http.createServer((req, res) => {
  if (req.url.split('?')[0] !== '/') { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(file).pipe(res);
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
