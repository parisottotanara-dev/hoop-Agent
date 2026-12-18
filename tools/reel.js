// Crea un video verticale (1080×1920) per Reels, TikTok e Shorts registrando il gioco vero, con le scritte e la voce di Coach Gigi.
// Uso: node tools/reel.js <copione> [file.mp4]
//   <copione> è un file in tools/reels/ (per esempio tools/reels/scopritore.js): scene in ordine, ognuna con la frase di Gigi,
//   la scritta da mostrare e cosa fare nel gioco. Le voci stanno in tools/reels/voce/<nome>-<n>.mp3; se una manca,
//   la scena dura quanto servirebbe per leggerla e il video esce muto in quel punto (va bene per una prova).
// Niente video fatti dall'IA: le immagini sono sempre il gioco vero (scelta dell'utente).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const W = 360, H = 640, DPR = 3, FPS = 30;

const dur = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));

// stile delle scritte: lo stesso album di figurine del gioco
const CSS = `
#rl-cap{position:fixed;left:50%;top:15%;transform:translate(-50%,0) rotate(-1.5deg);z-index:9999;max-width:88%;width:max-content;
  background:#fbecc6;color:#1d1a2e;border:3px solid #1d1a2e;box-shadow:5px 5px 0 #1d1a2e;border-radius:10px;padding:8px 14px 9px;
  font:italic 800 27px/1.08 'BarlowC',sans-serif;text-align:center;text-transform:uppercase;letter-spacing:.2px;pointer-events:none;opacity:0}
#rl-cap.big{font-size:36px;top:22%;padding:12px 16px}
#rl-cap.low{top:auto;bottom:24%}
#rl-cap.foot{top:auto;bottom:15%}
#rl-cap em{font-style:inherit;color:#e8452c}
#rl-cap.on{animation:rlPop .28s cubic-bezier(.2,1.6,.4,1) forwards}
@keyframes rlPop{0%{opacity:0;transform:translate(-50%,10px) rotate(-1.5deg) scale(.7)}100%{opacity:1;transform:translate(-50%,0) rotate(-1.5deg) scale(1)}}
#rl-tap{position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.55);border:3px solid #1d1a2e;
  z-index:9998;pointer-events:none;opacity:0;transition:left .35s ease,top .35s ease,opacity .2s}
#rl-tap.on{opacity:1}#rl-tap.hit{animation:rlHit .3s ease}
@keyframes rlHit{50%{transform:scale(.7);background:rgba(232,69,44,.6)}}
#rl-end{position:fixed;inset:0;z-index:10000;background:#4b2c83;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
  opacity:0;transition:opacity .35s;pointer-events:none;text-align:center;padding:24px}
#rl-end.on{opacity:1}
#rl-end h1{font:italic 800 64px/0.95 'BarlowC',sans-serif;color:#fbecc6;margin:0;text-shadow:4px 4px 0 #1d1a2e}
#rl-end h1 span{color:#ff6b3d}
#rl-end p{font:700 19px/1.3 'Barlow',sans-serif;color:#fbecc6;margin:0}
#rl-end b{display:inline-block;margin-top:8px;background:#e8452c;color:#fff;border:3px solid #1d1a2e;box-shadow:5px 5px 0 #1d1a2e;border-radius:10px;
  padding:10px 18px;font:italic 800 30px/1 'BarlowC',sans-serif}
#rl-end img{width:150px;height:150px;border-radius:30px;border:3px solid #1d1a2e;box-shadow:5px 5px 0 #1d1a2e}`;

async function main() {
  const file = process.argv[2], out = process.argv[3];
  if (!file) { console.log('Uso: node tools/reel.js tools/reels/<copione>.js [file.mp4]'); process.exit(1); }
  const reel = require(path.resolve(file)), name = path.basename(file, '.js');
  const vdir = path.join(__dirname, 'reels', 'voce');
  const outFile = path.resolve(out || path.join('/tmp', name + '.mp4'));
  const tmp = fs.mkdtempSync('/tmp/reel-'); fs.mkdirSync(tmp + '/f');

  // quanto dura ogni scena: la voce, se c'è, altrimenti il tempo per leggere la scritta
  const scenes = reel.scenes.map((s, i) => {
    const mp3 = path.join(vdir, `${name}-${i + 1}.mp3`);
    const has = s.say && fs.existsSync(mp3);
    return { ...s, mp3: has ? mp3 : null, len: has ? dur(mp3) : Math.max(1.6, ((s.say || s.cap || '').length / 15)) };
  });

  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  // stessa partita ogni volta: il caso parte sempre dallo stesso numero
  await pg.addInitScript(seed => { let s = seed >>> 0; Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, reel.seed || 7);
  await pg.goto('file://' + path.join(ROOT, 'index.html'));
  await pg.addStyleTag({ content: CSS });
  await pg.evaluate(() => {
    for (const id of ['rl-cap', 'rl-tap', 'rl-end']) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); }
  });

  let paused = false, pausedTotal = 0, lastCap = [];
  // aiuti per i copioni
  const R = {
    pg,
    wait: ms => sleep(ms),
    js: (fn, arg) => pg.evaluate(fn, arg),
    async cap(text, cls = '') {
      lastCap = [text, cls];
      await pg.evaluate(([t, c]) => { const e = document.getElementById('rl-cap'); e.className = ''; void e.offsetWidth; e.innerHTML = t ? t.replace(/\*(.+?)\*/g, '<em>$1</em>') : ''; if (t) e.className = 'on ' + c; }, [text, cls]);
    },
    // il dito che tocca: va sul pulsante, lo preme, poi il gioco reagisce
    async tap(sel, { pause = 450 } = {}) {
      const el = pg.locator(sel).first();
      await el.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      await sleep(350);
      const bx = await el.boundingBox();
      await pg.evaluate(([x, y]) => { const t = document.getElementById('rl-tap'); t.style.left = x + 'px'; t.style.top = y + 'px'; t.className = 'on'; }, [bx.x + bx.width / 2, bx.y + bx.height / 2]);
      await sleep(pause);
      await pg.evaluate(() => { const t = document.getElementById('rl-tap'); t.className = 'on hit'; });
      await sleep(120);
      await el.click();
      await sleep(260);
      await pg.evaluate(() => { document.getElementById('rl-tap').className = ''; });
    },
    // cambia un valore come farebbe il giocatore: il dito va sul cursore o sulla cifra, poi il valore cambia
    async set(id, v) {
      const el = pg.locator('#' + id + '-v, input[type=range]#' + id).first();
      const bx = await el.boundingBox();
      if (bx) { await pg.evaluate(([x, y]) => { const t = document.getElementById('rl-tap'); t.style.left = x + 'px'; t.style.top = y + 'px'; t.className = 'on'; }, [bx.x + bx.width / 2, bx.y + bx.height / 2]); await sleep(400); }
      await pg.evaluate(([id, v]) => {
        const h = document.getElementById(id), vis = document.getElementById(id + '-v');
        h.value = v; h.dispatchEvent(new Event('input'));
        if (vis) { vis.value = stepTxt(stepShow(v, h.closest('.stepper').dataset.suf)[0]); vis.style.width = (vis.value.length + 0.7) + 'ch'; }
      }, [id, v]);
      await sleep(350); await pg.evaluate(() => { document.getElementById('rl-tap').className = ''; });
    },
    async scroll(y, ms = 700) {
      await pg.evaluate(([y, ms]) => new Promise(res => {
        const sc = document.querySelector('.modal.open .modal-box') || document.scrollingElement, a = sc.scrollTop, t0 = performance.now();
        const st = t => { const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; sc.scrollTop = a + (y - a) * e; k < 1 ? requestAnimationFrame(st) : res(); };
        requestAnimationFrame(st);
      }), [y, ms]);
    },
    // stacco: quello che succede qui dentro (per esempio far passare una stagione) non finisce nel video
    async cut(fn) {
      paused = true; const a = Date.now() / 1000;
      await pg.evaluate(() => { const c = document.getElementById('rl-cap'); c.className = ''; });
      await fn(); await sleep(250);
      pausedTotal += Date.now() / 1000 - a; paused = false;
      // la scritta della scena torna dopo lo stacco
      if (lastCap[0]) await R.cap(...lastCap);
    },
    async end(sub, url) {
      await pg.evaluate(([s, u]) => {
        const e = document.getElementById('rl-end');
        e.innerHTML = `<img src="icons/icon-512.png" alt=""><h1>Hoop <span>Agent</span></h1><p>${s}</p><b>${u}</b>`;
        e.className = 'on'; document.getElementById('rl-cap').className = '';
      }, [sub, url]);
    },
  };

  if (reel.setup) await reel.setup(R);
  await sleep(500);

  // registrazione: le immagini arrivano dal browser a piena risoluzione
  const cdp = await ctx.newCDPSession(pg), frames = [];
  cdp.on('Page.screencastFrame', async f => {
    if (paused) { cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); return; }
    f.metadata.timestamp -= pausedTotal;
    const n = frames.length; fs.writeFileSync(`${tmp}/f/${String(n).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64'));
    frames.push(f.metadata.timestamp);
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W * DPR, maxHeight: H * DPR, everyNthFrame: 1 });
  await sleep(300);
  const t0 = Date.now() / 1000, now = () => Date.now() / 1000 - t0 - pausedTotal;
  const marks = [];
  for (const [i, s] of scenes.entries()) {
    const start = now(); marks.push(start);
    if (s.cap !== undefined) await R.cap(typeof s.cap === 'function' ? await s.cap(R) : s.cap, s.capCls || '');
    if (s.run) { try { await s.run(R); } catch (e) { await pg.screenshot({ path: '/tmp/reel-errore.png' }); console.log(`La scena ${i + 1} non è riuscita: foto in /tmp/reel-errore.png`); throw e; } }
    const left = s.len + (s.gap ?? 0.1) - (now() - start);
    if (left > 0) await sleep(left * 1000);
    console.log(`scena ${i + 1}: ${start.toFixed(1)}s ${s.mp3 ? 'voce ' + s.len.toFixed(1) + 's' : '(senza voce)'}`);
  }
  await sleep((reel.tail || 0.8) * 1000);
  const total = now();
  await cdp.send('Page.stopScreencast');
  await sleep(200);
  await b.close();
  if (errs.length) console.log('Errori nella pagina:', errs.slice(0, 3));

  // montaggio: ogni immagine resta finché non arriva la successiva
  const ft0 = frames[0], lines = [];
  // il primo fotogramma copre anche il tempo prima della prima immagine
  const off = t0 - ft0;
  frames.forEach((ts, i) => {
    const next = i + 1 < frames.length ? frames[i + 1] : ft0 + off + total;
    lines.push(`file '${tmp}/f/${String(i).padStart(5, '0')}.jpg'`, `duration ${Math.max(0.001, next - ts).toFixed(4)}`);
  });
  lines.push(lines[lines.length - 2]);
  fs.writeFileSync(tmp + '/list.txt', lines.join('\n'));
  const cut = Math.max(0, off).toFixed(3);
  const args = ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', tmp + '/list.txt'];
  const voiced = scenes.map((s, i) => [s, marks[i]]).filter(([s]) => s.mp3);
  voiced.forEach(([s]) => args.push('-i', s.mp3));
  const vf = `[0:v]trim=start=${cut},setpts=PTS-STARTPTS,fps=${FPS},scale=1080:1920:flags=lanczos,format=yuv420p[v]`;
  let fc = vf, maps = ['-map', '[v]'];
  if (voiced.length) {
    const parts = voiced.map(([, at], k) => `[${k + 1}:a]aresample=44100,adelay=${Math.round(at * 1000)}|${Math.round(at * 1000)}[a${k}]`);
    fc += ';' + parts.join(';') + ';' + voiced.map((_, k) => `[a${k}]`).join('') + `amix=inputs=${voiced.length}:normalize=0,loudnorm=I=-14:TP=-1.5,apad[a]`;
    maps.push('-map', '[a]');
  }
  args.push('-filter_complex', fc, ...maps, '-t', total.toFixed(2), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart');
  if (voiced.length) args.push('-c:a', 'aac', '-b:a', '160k', '-ar', '44100');
  args.push(outFile);
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`Fatto: ${outFile} (${total.toFixed(1)} s, ${frames.length} immagini)`);
}
main().catch(e => { console.error(e); process.exit(1); });
