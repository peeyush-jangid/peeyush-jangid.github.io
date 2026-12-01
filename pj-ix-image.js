/* ===== Image & Design Studio (all processing stays in the browser) ===== */
(function () {
  const X = IX, I = 'image', IMG = 'image/*';
  const load = f => new Promise((ok, no) => {
    if (!f) return no(new Error('Image chunein.'));
    const im = new Image(), u = URL.createObjectURL(f);
    im.onload = () => { URL.revokeObjectURL(u); if (im.width * im.height > 40e6) no(new Error('Image bahut badi hai.')); else ok(im); };
    im.onerror = () => { URL.revokeObjectURL(u); no(new Error('Ye image khul nahi payi.')); };
    im.src = u;
  });
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const draw = (im, w = im.width, h = im.height, bg) => { const c = canvas(w, h), x = c.getContext('2d'); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); } x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return c; };
  const TYPES = { JPG: ['image/jpeg', 'jpg'], PNG: ['image/png', 'png'], WEBP: ['image/webp', 'webp'] };
  const blob = (c, type, q = .92) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Image nahi ban payi.')), type, q));
  const base = f => f.name.replace(/\.[^.]+$/, '');
  const kb = n => (n / 1024).toFixed(1) + ' KB';
  const show = (out, c, name, extra = '') => {
    out.innerHTML = `<p class="note">${c.width} × ${c.height}px ${esc(extra)}</p><button type="button" class="btn sm">Download</button><br>`;
    c.style.cssText = 'max-width:100%;max-height:420px;border:1px solid #e2e8f0;border-radius:10px;margin-top:10px'; out.appendChild(c);
    out.querySelector('button').onclick = async () => { const ext = name.split('.').pop(); download(await blob(c, ext === 'png' ? 'image/png' : 'image/jpeg'), name); };
  };
  const sharpen = (c, amt) => {
    const x = c.getContext('2d'), w = c.width, h = c.height, d = x.getImageData(0, 0, w, h), s = new Uint8ClampedArray(d.data), p = d.data;
    for (let y = 1; y < h - 1; y++) for (let i = (y * w + 1) * 4, e = (y * w + w - 1) * 4; i < e; i += 4)
      for (let k = 0; k < 3; k++) p[i + k] = s[i + k] * (1 + 4 * amt) - amt * (s[i + k - 4] + s[i + k + 4] + s[i + k - w * 4] + s[i + k + w * 4]);
    x.putImageData(d, 0, 0);
  };
  const filtered = (c, f) => { const o = canvas(c.width, c.height), x = o.getContext('2d'); x.filter = f; x.drawImage(c, 0, 0); return o; };

  X.simple(I, 'image-restore', '🩹', 'Image Restoration', 'Fix faded, dull or soft photos', {
    fields: [['file', 'Photo', 'file', IMG], ['contrast', 'Auto levels', 'select', ['Yes', 'No']], ['color', 'Colour boost', 'select', ['Normal', 'Strong', 'None']], ['sharp', 'Sharpen', 'select', ['Light', 'Strong', 'None']]], button: 'Restore',
    note: 'Ye filters se sudhaar karta hai; phati ya gayab jagah dobara nahi banata.',
    run: async (v, out) => {
      const im = await load(v.file), s = Math.min(1, 2400 / Math.max(im.width, im.height));
      let c = draw(im, im.width * s, im.height * s);
      if (v.contrast === 'Yes') {
        const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), p = d.data;
        for (let k = 0; k < 3; k++) {
          const h = new Uint32Array(256); for (let i = k; i < p.length; i += 4) h[p[i]]++;
          const cut = p.length / 4 * .005; let lo = 0, hi = 255, n = 0;
          while (lo < 254 && (n += h[lo]) < cut) lo++; n = 0; while (hi > lo + 1 && (n += h[hi]) < cut) hi--;
          for (let i = k; i < p.length; i += 4) p[i] = (p[i] - lo) * 255 / (hi - lo);
        }
        x.putImageData(d, 0, 0);
      }
      if (v.color !== 'None') c = filtered(c, v.color === 'Strong' ? 'saturate(1.4) brightness(1.04)' : 'saturate(1.15)');
      if (v.sharp !== 'None') sharpen(c, v.sharp === 'Strong' ? .6 : .25);
      show(out, c, base(v.file) + '-restored.jpg');
    }
  });
  X.simple(I, 'image-upscaler', '🔍', 'AI Image Upscaler', 'Enlarge 2x-4x with smooth resampling and sharpening', {
    fields: [['file', 'Image', 'file', IMG], ['x', 'Scale', 'select', ['2', '3', '4']]], button: 'Upscale',
    note: 'Browser-based upscaling hai (AI model nahi): size badhta hai, nayi detail nahi banti.',
    run: async (v, out) => {
      const im = await load(v.file), k = +v.x;
      if (im.width * im.height * k * k > 36e6) throw new Error('Result bahut bada hoga. Kam scale chunein.');
      let c = draw(im);
      for (let s = 1; s < k;) { const n = Math.min(k, s * 1.5); c = draw(c, im.width * n, im.height * n); s = n; }
      sharpen(c, .3); show(out, c, base(v.file) + `-${k}x.png`);
    }
  });
  const batch = async (v, out, fn, zipName) => {
    if (!v.files.length) throw new Error('Images chunein.');
    const Zip = await X.lib('zip'), z = new Zip(), rows = [];
    for (const [i, f] of v.files.entries()) {
      out.innerHTML = `<p class="note">${i + 1}/${v.files.length}: ${esc(f.name)}</p>`;
      try { const [b, ext] = await fn(f); z.file(`${i + 1}-${base(f)}.${ext}`, b); rows.push([f.name, kb(f.size), kb(b.size)]); }
      catch (e) { rows.push([f.name, kb(f.size), 'Failed']); }
    }
    if (Object.keys(z.files).length) { const all = await z.generateAsync({ type: 'blob' }); out.innerHTML = '<button type="button" class="btn sm">Download ZIP</button>' + X.table(['File', 'Before', 'After'], rows); out.querySelector('button').onclick = () => download(all, zipName); }
    else out.innerHTML = X.table(['File', 'Before', 'After'], rows);
  };
  X.simple(I, 'batch-image', '🗂️', 'Batch Image Editor', 'Resize, rotate, filter many images', {
    fields: [['files', 'Images', 'files', IMG], ['w', 'Max width (px, 0 = keep)', 'num', 1280], ['rot', 'Rotate', 'select', ['0', '90', '180', '270']], ['fx', 'Filter', 'select', ['None', 'Grayscale', 'Sepia', 'Brighten', 'More contrast']], ['mark', 'Watermark text'], ['fmt', 'Format', 'select', ['JPG', 'PNG', 'WEBP']]], button: 'Process',
    run: (v, out) => batch(v, out, async f => {
      const im = await load(f), s = v.w > 0 ? Math.min(1, v.w / im.width) : 1, w = im.width * s, h = im.height * s, side = +v.rot % 180;
      const c = canvas(side ? h : w, side ? w : h), x = c.getContext('2d'), [type, ext] = TYPES[v.fmt];
      if (ext === 'jpg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
      x.filter = { Grayscale: 'grayscale(1)', Sepia: 'sepia(1)', Brighten: 'brightness(1.2)', 'More contrast': 'contrast(1.3)' }[v.fx] || 'none';
      x.translate(c.width / 2, c.height / 2); x.rotate(+v.rot * Math.PI / 180); x.drawImage(im, -w / 2, -h / 2, w, h);
      if (v.mark) { x.setTransform(1, 0, 0, 1, 0, 0); x.filter = 'none'; x.font = `bold ${Math.max(14, c.width / 25)}px sans-serif`; x.textAlign = 'right'; x.fillStyle = 'rgba(255,255,255,.75)'; x.strokeStyle = 'rgba(0,0,0,.5)'; x.strokeText(v.mark, c.width - 12, c.height - 14); x.fillText(v.mark, c.width - 12, c.height - 14); }
      return [await blob(c, type, .9), ext];
    }, 'edited-images.zip')
  });
  const fit = async (im, maxBytes) => {
    let scale = 1;
    for (let round = 0; round < 12; round++, scale *= .8) {
      const c = draw(im, im.width * scale, im.height * scale, '#fff');
      let lo = .3, hi = .95, best = null;
      for (let i = 0; i < 7; i++) { const q = (lo + hi) / 2, b = await blob(c, 'image/jpeg', q); if (b.size <= maxBytes) { best = b; lo = q; } else hi = q; }
      if (best) return best;
    }
    throw new Error('Itni chhoti size possible nahi.');
  };
  X.simple(I, 'smart-compressor', '🗜️', 'Smart Image Compressor', 'Compress to an exact KB limit', {
    fields: [['files', 'Images', 'files', IMG], ['kb', 'Maximum size (KB)', 'num', 100]], button: 'Compress',
    run: (v, out) => { if (!(v.kb >= 5)) throw new Error('Kam se kam 5 KB rakhein.'); return batch(v, out, async f => f.size <= v.kb * 1000 ? [f, f.name.split('.').pop()] : [await fit(await load(f), v.kb * 1000), 'jpg'], 'compressed.zip'); }
  });
  X.simple(I, 'image-converter', '🔄', 'Image Format Converter', 'JPG, PNG, WEBP conversion', {
    fields: [['files', 'Images', 'files', IMG], ['fmt', 'Convert to', 'select', ['JPG', 'PNG', 'WEBP']]], button: 'Convert',
    run: (v, out) => batch(v, out, async f => { const [type, ext] = TYPES[v.fmt]; return [await blob(draw(await load(f), undefined, undefined, ext === 'jpg' ? '#fff' : null), type), ext]; }, 'converted.zip')
  });
  const cover = (x, im, W, H, zoom, dx, dy) => { const s = Math.max(W / im.width, H / im.height) * zoom, w = im.width * s, h = im.height * s; x.drawImage(im, (W - w) * (50 + dx) / 100, (H - h) * (50 + dy) / 100, w, h); };
  X.simple(I, 'passport-photo', '🪪', 'Passport Photo Studio', 'Passport size photo and 4x6 print sheet', {
    fields: [['file', 'Front-facing photo', 'file', IMG], ['size', 'Size', 'select', ['35 x 45 mm (India)', '51 x 51 mm (2x2 inch)']], ['zoom', 'Zoom (1 = fit)', 'num', 1], ['dx', 'Move left/right (-50 to 50)', 'num', 0], ['dy', 'Move up/down (-50 to 50)', 'num', 0], ['out', 'Output', 'select', ['4x6 inch print sheet', 'Single photo']]], button: 'Make photo',
    note: 'White background chahiye to pehle Background Remover use karein. Official size rules apply karne wali website se check karein.',
    run: async (v, out) => {
      const im = await load(v.file), [mw, mh] = v.size.startsWith('35') ? [35, 45] : [51, 51], px = m => Math.round(m / 25.4 * 300);
      const one = canvas(px(mw), px(mh)), x = one.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, one.width, one.height);
      cover(x, im, one.width, one.height, Math.max(1, v.zoom), Math.max(-50, Math.min(50, v.dx)), Math.max(-50, Math.min(50, v.dy)));
      if (v.out === 'Single photo') return show(out, one, 'passport.jpg');
      const sheet = canvas(1800, 1200), s = sheet.getContext('2d'); s.fillStyle = '#fff'; s.fillRect(0, 0, 1800, 1200);
      const cols = Math.floor(1780 / (one.width + 20)), rows = Math.floor(1180 / (one.height + 20));
      const ox = (1800 - cols * (one.width + 20) + 20) / 2, oy = (1200 - rows * (one.height + 20) + 20) / 2;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = ox + c * (one.width + 20), b = oy + r * (one.height + 20); s.drawImage(one, a, b); s.strokeStyle = '#bbb'; s.strokeRect(a, b, one.width, one.height); }
      show(out, sheet, 'passport-sheet-4x6.jpg', `(${cols * rows} photos, print at 100% on 4x6 paper)`);
    }
  });
  X.simple(I, 'product-photo', '📦', 'Product Photo Studio', 'Square listing photo with clean background and shadow', {
    fields: [['file', 'Product photo (transparent PNG is best)', 'file', IMG], ['bg', 'Background', 'color', '#ffffff'], ['pad', 'Padding %', 'num', 10], ['shadow', 'Shadow', 'select', ['Yes', 'No']], ['size', 'Size (px)', 'select', ['1080', '1600', '2000']]], button: 'Create',
    run: async (v, out) => {
      const im = await load(v.file), S = +v.size, c = canvas(S, S), x = c.getContext('2d'), room = S * (1 - 2 * Math.max(0, Math.min(40, v.pad)) / 100), k = Math.min(room / im.width, room / im.height);
      x.fillStyle = v.bg; x.fillRect(0, 0, S, S);
      if (v.shadow === 'Yes') { x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = S / 30; x.shadowOffsetY = S / 60; }
      x.drawImage(im, (S - im.width * k) / 2, (S - im.height * k) / 2, im.width * k, im.height * k);
      show(out, c, 'product.jpg');
    }
  });
  const hsl = (h, s, l) => { const a = s * Math.min(l, 100 - l) / 10000, f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  const toHsl = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, d ? d / (1 - Math.abs(2 * l - 1)) * 100 : 0, l * 100]; };
  const lum = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  const swatches = list => `<div class="row">${list.map(([n, c]) => `<div style="text-align:center;font-size:.75rem"><div style="width:84px;height:60px;border-radius:10px;border:1px solid #e2e8f0;background:${c}"></div>${esc(n)}<br><code>${c}</code></div>`).join('')}</div>`;
  const palette = hex => { const [h, s, l] = toHsl(hex); return [['Base', hex], ['Light', hsl(h, s, 92)], ['Dark', hsl(h, s, 18)], ['Complement', hsl((h + 180) % 360, s, l)], ['Analogous 1', hsl((h + 30) % 360, s, l)], ['Analogous 2', hsl((h + 330) % 360, s, l)]]; };
  X.simple(I, 'brand-kit', '🏷️', 'Logo & Brand Kit Builder', 'Monogram logo, palette and font pairing', {
    fields: [['name', 'Brand name'], ['tag', 'Tagline'], ['color', 'Main colour', 'color', '#4f46e5'], ['shape', 'Shape', 'select', ['Rounded', 'Circle', 'Hexagon']], ['font', 'Font style', 'select', ['Modern', 'Classic', 'Friendly']]], button: 'Build kit',
    run: (v, out) => {
      if (!v.name.trim()) throw new Error('Brand name likhein.');
      const font = { Modern: 'Arial, Helvetica, sans-serif', Classic: 'Georgia, serif', Friendly: "'Trebuchet MS', sans-serif" }[v.font];
      const initials = v.name.trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(), pal = palette(v.color), ink = contrast(v.color, '#ffffff') >= 3 ? '#ffffff' : '#111111';
      const shape = { Rounded: `<rect x="20" y="30" width="140" height="140" rx="34" fill="${v.color}"/>`, Circle: `<circle cx="90" cy="100" r="72" fill="${v.color}"/>`, Hexagon: `<polygon points="90,25 155,62 155,138 90,175 25,138 25,62" fill="${v.color}"/>` }[v.shape];
      const w = Math.max(520, 200 + v.name.length * 30);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 200" width="${w}" height="200">${shape}<text x="90" y="122" font-family="${font}" font-size="64" font-weight="700" fill="${ink}" text-anchor="middle">${esc(initials)}</text><text x="190" y="108" font-family="${font}" font-size="46" font-weight="700" fill="${pal[2][1]}">${esc(v.name)}</text><text x="192" y="144" font-family="${font}" font-size="20" fill="#64748b">${esc(v.tag)}</text></svg>`;
      out.innerHTML = `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:10px;overflow:auto">${svg}</div><div class="row" style="margin:10px 0"><button type="button" class="btn sm" data-a="svg">Download SVG</button><button type="button" class="btn sm" data-a="png">Download PNG</button></div>${swatches(pal)}<p class="note">Font: ${esc(font)}</p>`;
      out.querySelector('[data-a=svg]').onclick = () => download(new Blob([svg], { type: 'image/svg+xml' }), 'logo.svg');
      out.querySelector('[data-a=png]').onclick = async () => { const im = await load(new Blob([svg], { type: 'image/svg+xml' })); download(await blob(draw(im, w * 2, 400), 'image/png'), 'logo.png'); };
    }
  });
  X.simple(I, 'color-studio', '🎨', 'Color Intelligence Studio', 'Palettes, image colours and contrast check', {
    fields: [['color', 'Colour', 'color', '#2563eb'], ['text', 'Check contrast against', 'color', '#ffffff'], ['file', 'Optional: extract colours from image', 'file', IMG]], button: 'Analyze',
    run: async (v, out) => {
      const r = contrast(v.color, v.text);
      let html = swatches(palette(v.color)) + X.kpi([['Contrast ratio', r.toFixed(2) + ' : 1'], ['Normal text', r >= 4.5 ? 'Pass (AA)' : 'Fail'], ['Large text', r >= 3 ? 'Pass (AA)' : 'Fail']]);
      if (v.file) {
        const c = draw(await load(v.file), 120, 120), p = c.getContext('2d').getImageData(0, 0, 120, 120).data, m = {};
        for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 128) continue; const k = [0, 1, 2].map(j => p[i + j] >> 5).join(); (m[k] = m[k] || [0, 0, 0, 0]); m[k][0]++; for (let j = 0; j < 3; j++) m[k][j + 1] += p[i + j]; }
        html += '<h4>Image colours</h4>' + swatches(Object.values(m).sort((a, b) => b[0] - a[0]).slice(0, 6).map((a, i) => ['Colour ' + (i + 1), '#' + [1, 2, 3].map(j => Math.round(a[j] / a[0]).toString(16).padStart(2, '0')).join('')]));
      }
      out.innerHTML = html;
    }
  });
  X.simple(I, 'image-similarity', '👯', 'Image Similarity Checker', 'How alike are two images?', {
    fields: [['a', 'Image 1', 'file', IMG], ['b', 'Image 2', 'file', IMG]], button: 'Compare',
    run: async (v, out) => {
      const feat = async f => {
        const im = await load(f), p = draw(im, 33, 32, '#fff').getContext('2d').getImageData(0, 0, 33, 32).data, g = [], hist = new Array(64).fill(0);
        for (let i = 0; i < p.length; i += 4) { g.push(p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11); hist[(p[i] >> 6) * 16 + (p[i + 1] >> 6) * 4 + (p[i + 2] >> 6)] += 1 / 1056; }
        const hash = []; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) hash.push(g[y * 33 + x] > g[y * 33 + x + 1]);
        return { hash, hist };
      };
      const a = await feat(v.a), b = await feat(v.b);
      const same = a.hash.filter((h, i) => h === b.hash[i]).length / a.hash.length;
      const col = a.hist.reduce((s, h, i) => s + Math.min(h, b.hist[i]), 0);
      const score = Math.round((Math.max(0, same - .5) * 2 * .6 + col * .4) * 100);
      out.innerHTML = X.kpi([['Similarity', score + '%'], ['Structure match', Math.round(same * 100) + '%'], ['Colour match', Math.round(col * 100) + '%'], ['Verdict', score > 90 ? 'Almost identical' : score > 70 ? 'Similar' : 'Different']]) + '<p class="note">Approximate visual comparison hai.</p>';
    }
  });
  X.tool(I, 'screenshot-annotate', '🖍️', 'Screenshot Annotation Tool', 'Arrows, boxes, text and blur on screenshots', el => {
    el.innerHTML = '<div class="card"><div class="form"><label class="fld"><span>Screenshot (or press Ctrl+V)</span><input type="file" accept="image/*"></label><label class="fld"><span>Tool</span><select><option>Arrow</option><option>Box</option><option>Pen</option><option>Highlight</option><option>Text</option><option>Hide (pixelate)</option></select></label><label class="fld"><span>Colour</span><input type="color" value="#e11d48"></label></div><div class="row" style="margin:10px 0"><button type="button" class="btn sm" data-a="undo">Undo</button><button type="button" class="btn sm" data-a="save">Download PNG</button></div><canvas style="max-width:100%;touch-action:none;border:1px dashed #94a3b8"></canvas></div>';
    const [file, color] = [el.querySelector('input[type=file]'), el.querySelector('input[type=color]')], tool = el.querySelector('select'), c = el.querySelector('canvas'), x = c.getContext('2d');
    let hist = [], start = null, before = null, has = false;
    const open = async f => { try { const im = await load(f), s = Math.min(1, 2000 / Math.max(im.width, im.height)); c.width = im.width * s; c.height = im.height * s; x.drawImage(im, 0, 0, c.width, c.height); hist = []; has = true; } catch (e) { toast(e.message); } };
    file.onchange = () => open(file.files[0]);
    const paste = e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) open(f); };
    document.addEventListener('paste', paste); CLEANUP = () => document.removeEventListener('paste', paste);
    const pt = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
    const lw = () => Math.max(3, c.width / 300);
    c.onpointerdown = e => {
      if (!has) return; c.setPointerCapture(e.pointerId); before = x.getImageData(0, 0, c.width, c.height); hist.push(before); if (hist.length > 10) hist.shift(); start = pt(e);
      x.strokeStyle = x.fillStyle = color.value; x.lineWidth = lw(); x.lineCap = 'round';
      if (tool.value === 'Text') { const t = prompt('Text:'); if (t) { x.font = `bold ${lw() * 7}px sans-serif`; x.fillText(t, ...start); } start = null; }
      if (tool.value === 'Pen') { x.beginPath(); x.moveTo(...start); }
    };
    c.onpointermove = e => {
      if (!start) return; const [px, py] = pt(e), [sx, sy] = start;
      if (tool.value === 'Pen') { x.lineTo(px, py); x.stroke(); return; }
      x.putImageData(before, 0, 0);
      if (tool.value === 'Box') x.strokeRect(sx, sy, px - sx, py - sy);
      if (tool.value === 'Highlight') { x.save(); x.globalAlpha = .35; x.fillRect(sx, sy, px - sx, py - sy); x.restore(); }
      if (tool.value === 'Arrow') { const a = Math.atan2(py - sy, px - sx), h = lw() * 5; x.beginPath(); x.moveTo(sx, sy); x.lineTo(px, py); x.moveTo(px - h * Math.cos(a - .5), py - h * Math.sin(a - .5)); x.lineTo(px, py); x.lineTo(px - h * Math.cos(a + .5), py - h * Math.sin(a + .5)); x.stroke(); }
      if (tool.value.startsWith('Hide')) {
        const l = Math.max(0, Math.min(sx, px)), t = Math.max(0, Math.min(sy, py)), w = Math.abs(px - sx), h = Math.abs(py - sy), step = Math.max(12, c.width / 60);
        for (let y = t; y < Math.min(t + h, c.height); y += step) for (let k = l; k < Math.min(l + w, c.width); k += step) { const d = x.getImageData(k, y, 1, 1).data; x.fillStyle = `rgb(${d[0]},${d[1]},${d[2]})`; x.fillRect(k, y, Math.min(step, l + w - k), Math.min(step, t + h - y)); }
      }
    };
    c.onpointerup = c.onpointercancel = () => { start = null; };
    el.querySelector('[data-a=undo]').onclick = () => { const d = hist.pop(); if (d) x.putImageData(d, 0, 0); };
    el.querySelector('[data-a=save]').onclick = () => has ? c.toBlob(b => download(b, 'annotated.png')) : toast('Pehle image chunein');
  });
})();
