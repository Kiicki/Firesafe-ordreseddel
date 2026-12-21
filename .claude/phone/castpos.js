// Arkets topp (første rad med hvitt over hele midten under den mørke flaten) i hvert skjermstrøm-bilde.
const { execFileSync } = require('child_process'); const fs = require('fs');
const FF = (process.env.FFMPEG || require('ffmpeg-static'));
const dir = require('os').tmpdir() + '/cast-' + process.argv[2]; const times = JSON.parse(fs.readFileSync(dir + '/times.json'));
const files = fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).sort();
const out = [];
files.forEach((f, i) => {
  const raw = execFileSync(FF, ['-v', 'error', '-i', dir + '/' + f, '-f', 'rawvideo', '-pix_fmt', 'gray', '-']);
  const probe = execFileSync(FF, ['-i', dir + '/' + f, '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
  const W = 176, H = raw.length / W;
  // topp = første rad (fra toppen) der 80 % av radens midtre del er nesten hvit, og raden over ikke er det
  let top = -1;
  for (let y = 20; y < H; y++) { let n = 0; for (let x = 20; x < W - 20; x++) if (raw[y * W + x] > 235) n++; if (n > (W - 40) * 0.8) { let m = 0; for (let x = 20; x < W - 20; x++) if (raw[(y - 3) * W + x] > 235) m++; if (m < (W - 40) * 0.3) { top = y; break; } } }
  out.push(times[i] + 'ms:' + Math.round(top * 354 / W) + '/' + Math.round(H * 354 / W));
});
console.log(process.argv[2] + ': ' + out.join(' '));
