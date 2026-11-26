// usage: node rec.js outDir fps t0 t1 [list of explicit times]
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [out, fps, a, b, ...list] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await br.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  pg.on('pageerror', e => console.log('ERR', e.message));
  pg.on('console', m => console.log('LOG', m.text()));
  await pg.goto('http://localhost:8790/vid/index.html' + (process.env.Q || ''));
  await pg.evaluate(() => window.ready);
  const F = +fps;
  const times = list.length ? list.map(Number) : [];
  const [wk, wn] = (process.env.WK || '0/1').split('/').map(Number);
  if (!list.length) for (let f = Math.round(+a * F); f < Math.round(+b * F); f++) if (Math.floor(f / +(process.env.CH || 12)) % wn === wk && !fs.existsSync(`${out}/f${String(f).padStart(5, '0')}.jpg`)) times.push(f / F);
  const T = Date.now();
  for (const t of times) {
    await pg.evaluate(t => window.render(t), t);
    const name = list.length ? `t${t.toFixed(2)}.jpg` : `f${String(Math.round(t * F)).padStart(5, '0')}.jpg`;
    await pg.screenshot({ path: `${out}/${name}`, type: 'jpeg', quality: 95, timeout: 180000 });
  }
  console.log('done', process.env.WK, times.length, 'frames', ((Date.now() - T) / times.length).toFixed(0), 'ms/frame');
  await br.close();
})();
