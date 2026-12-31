const AB = []; for (let c = 33; c < 127; c++) if (c !== 34 && c !== 60 && c !== 92) AB.push(String.fromCharCode(c));
export function b91(buf) {
  let b = 0, n = 0; const out = [];
  for (const x of buf) {
    b |= x << n; n += 8;
    if (n > 13) { let v = b & 8191; if (v > 88) { b >>>= 13; n -= 13; } else { v = b & 16383; b >>>= 14; n -= 14; } out.push(AB[v % 91], AB[v / 91 | 0]); }
  }
  if (n) { out.push(AB[b % 91]); if (n > 7 || b > 90) out.push(AB[b / 91 | 0]); }
  return out.join('');
}
