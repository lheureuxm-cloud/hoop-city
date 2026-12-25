// Wardrobe tab "Image": pick a picture, frame it, place it on the jersey.
import { el, clamp } from './util.js';
import { CAT } from './look.js';
import * as pics from './pics.js';
import { snd } from './engine.js';
import { S, save, setLook, toast, refresh, onLive, rebuildTab, court } from './ui.js';
import { mineIs } from './mod.js';

let im = null, job = '', v = { x: 0, y: 0, z: 1, round: false }, wait = false, said = '';
/** choose, frame and keep a picture. J = { id, big, go, done, none, get(), put(id), again(), live } */
export function pictureBox(b, J) {
  if (mineIs('nop')) { b.append(el('p', 'note warn', 'Un modérateur t’a retiré le droit de mettre des images.')); return; }
  if (im && job === J.id) return frame(b, J);
  if (said && job === J.id) b.append(el('p', 'note warn', said)); const f = el('input'); f.type = 'file'; f.accept = 'image/png,image/jpeg,image/webp,image/gif'; f.hidden = true; f.onchange = async () => { const x = f.files[0]; f.value = ''; if (!x) return; job = J.id; im = await pics.open(x); said = im ? '' : 'Cette image ne s’ouvre pas. Essaie un fichier JPG ou PNG.'; v = { x: 0, y: 0, z: 1, round: false }; J.again(); }; b.append(f, el('button', 'btn sun', 'Choisir une image', () => { snd.click(); f.click(); })); if (!pics.mine.list.length) return;
  b.append(el('h3', '', 'Mes images')); const g = el('div', 'grid'), on = f => { J.live.push(f); f(); }; b.append(g); const none = el('button', 'opt'), nc = el('div', 'pv nopic'); none.append(nc, el('span', '', J.none)); none.onclick = () => { snd.click(); J.put(''); }; g.append(none); on(() => none.setAttribute('aria-pressed', !J.get()));
  for (const p of pics.mine.list) { const q = el('div', 'opt'), k = el('button', 'pick'), i = el('img'); i.src = p.d; i.alt = ''; i.className = 'pv'; k.append(i, el('span', '', 'Mettre')); k.onclick = () => { snd.click(); J.put(p.i); }; q.append(k, el('button', 'x', 'Supprimer', () => { snd.click(); pics.drop(p.i); lose(p.i); J.again(); })); g.append(q); on(() => q.setAttribute('aria-pressed', J.get() === p.i)); }
}
// a picture that is gone leaves every place where it was
function lose(id) { if (S.look.pic === id) setLook({ pic: '' }); if (S.gym.pc === id || S.gym.pw === id) { S.gym = { ...S.gym, pc: S.gym.pc === id ? '' : S.gym.pc, pw: S.gym.pw === id ? '' : S.gym.pw }; save(); court(S.map); } }
export function imageTab(b) {
  const L = [], put = id => setLook({ pic: id, ...(id && !S.look.pic ? { pz: 'front', ps: 100, px: 0, py: 0, pt: 'off' } : {}) }); if (!mineIs('nop') && !(im && job === 'top')) b.append(el('p', 'note', 'Mets l’image que tu veux sur ton haut. Ton adversaire la voit pendant le match.')); pictureBox(b, { id: 'top', go: 'Mettre sur le maillot', done: 'Ton image est sur ton maillot', none: 'Sans image', get: () => S.look.pic, put, again: rebuildTab, live: L }); onLive(() => { for (const f of L) f(); }); if (mineIs('nop') || im && job === 'top') return;
  if (pics.mine.list.length) {
    const o = el('div'); b.append(o); o.append(el('h3', '', 'Où la mettre')); const sg = el('div', 'seg wide'); o.append(sg); for (const it of CAT.pz) { const q = el('button', '', it.n, () => { snd.click(); setLook({ pz: it.id }); }); sg.append(q); onLive(() => q.setAttribute('aria-checked', S.look.pz === it.id)); }
    const range = (n, k, a, z) => { const r = el('div', 'sl two'), i = el('input'); i.type = 'range'; i.min = a; i.max = z; i.setAttribute('aria-label', n); i.oninput = () => setLook({ [k]: +i.value }, true); r.append(el('span', '', n), i); o.append(r); onLive(() => { i.value = S.look[k]; i.style.setProperty('--p', (S.look[k] - a) / (z - a)); }); }; range('Taille', 'ps', 40, 170); range('Hauteur', 'py', -60, 60); range('Gauche ou droite', 'px', -60, 60);
    const t = el('button', 'sww', '', () => { snd.click(); setLook({ pt: S.look.pt === 'on' ? 'off' : 'on' }); }); t.setAttribute('role', 'switch'); t.append(el('span', '', 'Garder le nom et le numéro'), el('i')); o.append(t); onLive(() => { t.setAttribute('aria-checked', S.look.pt === 'on'); o.hidden = !S.look.pic; });
  }
  const s = el('button', 'sww', '', () => { snd.click(); S.see = !S.see; save(); refresh(); }); s.setAttribute('role', 'switch'); s.append(el('span', '', 'Voir les images des autres joueurs'), el('i')); const w = el('div'); w.style.marginTop = '22px'; w.append(s); b.append(w); onLive(() => s.setAttribute('aria-checked', S.see));
}
function frame(b, J) {
  b.append(el('h3', '', 'Cadre ton image')); const c = el('canvas', 'crop'), N = 480; c.width = c.height = N; const paint = () => { const g = c.getContext('2d'); g.clearRect(0, 0, N, N); g.drawImage(pics.crop(im, v, N), 0, 0); }; let d = null; c.onpointerdown = e => { if (wait) return; c.setPointerCapture(e.pointerId); d = [e.clientX, e.clientY, v.x, v.y]; }; c.onpointermove = e => { if (!d) return; const k = c.getBoundingClientRect().width; v.x = clamp(d[2] + (e.clientX - d[0]) / k, -1.5, 1.5); v.y = clamp(d[3] + (e.clientY - d[1]) / k, -1.5, 1.5); paint(); }; c.onpointerup = c.onpointercancel = () => d = null; b.append(c);
  const r = el('div', 'sl two'), i = el('input'); i.type = 'range'; i.min = 60; i.max = 400; i.value = v.z * 100; i.setAttribute('aria-label', 'Zoom'); const p = () => i.style.setProperty('--p', (i.value - 60) / 340); i.oninput = () => { v.z = i.value / 100; p(); paint(); }; p(); r.append(el('span', '', 'Zoom'), i); b.append(r); const t = el('button', 'sww', '', () => { snd.click(); v.round = !v.round; t.setAttribute('aria-checked', v.round); paint(); }); t.setAttribute('role', 'switch'); t.setAttribute('aria-checked', v.round); t.append(el('span', '', 'Découper en rond'), el('i')); b.append(t); paint();
  const m = el('p', 'note'), go = el('button', 'btn sun', J.go, () => send(m, [go, no, i, t], J)), no = el('button', 'btn alt', 'Annuler', () => { im = null; said = ''; J.again(); }), w = el('div', 'row left'); w.style.marginTop = '12px'; w.append(go, no); m.textContent = 'Glisse l’image pour la déplacer.'; m.setAttribute('role', 'status'); b.append(m, w);
}
async function send(m, L, J) {
  if (wait) return; wait = true; snd.click(); for (const e of L) e.disabled = true; let bad = ''; try { const d = pics.small(im, v, J.big), id = d && await pics.add(d); if (id) { im = null; said = ''; snd.coin(); J.put(id); toast(J.done); } else bad = d ? 'Cette image ne s’enregistre pas. Essaie un autre fichier.' : 'Cette image est trop lourde. Essaie de la recadrer.'; } catch { bad = 'Cette image ne s’enregistre pas. Essaie un autre fichier.'; }
  wait = false; if (!bad) return J.again(); for (const e of L) e.disabled = false; m.className = 'note warn'; m.textContent = bad;
}
