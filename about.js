// «Про мене»: a tap on a title in «Що я люблю» opens one card with its cover and a short description.
// Texts live in index.html (<script type="application/json" id="works">), covers in img/works/<id>.webp.
(() => {
  const dlg = document.getElementById('work-card');
  const src = document.getElementById('works');
  if (!dlg || !src || typeof dlg.showModal !== 'function') return;
  let works;
  try { works = JSON.parse(src.textContent); } catch (e) { return; }
  // covers carry the same ?v= as this script, so a new cover is never hidden behind a cached old one
  const ver = (document.currentScript && document.currentScript.src.split('?')[1]) || '';
  const cover = dlg.querySelector('.wc-cover');
  const title = dlg.querySelector('#wc-title');
  const meta = dlg.querySelector('.wc-meta');
  const about = dlg.querySelector('.wc-about');
  const verses = dlg.querySelectorAll('.wc-verse');  // optional "v": a verse before the text and the reply after it

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('[data-work]');
    if (!b) return;
    const id = b.getAttribute('data-work');
    const w = works[id];
    if (!w) return;
    cover.removeAttribute('src');  // no flash of the previous cover
    cover.src = 'img/works/' + id + '.webp' + (ver ? '?' + ver : '');
    cover.alt = 'Обкладинка: ' + w.t;
    title.textContent = w.t;
    meta.textContent = w.m;
    about.textContent = w.d;
    verses.forEach((p, i) => { p.textContent = (w.v && w.v[i]) || ''; p.hidden = !p.textContent; });
    dlg.classList.toggle('has-verse', !!w.v);
    dlg.showModal();
  });

  // close: the × button or a tap outside the card (on the backdrop the target is the dialog itself)
  dlg.addEventListener('click', (ev) => {
    if (ev.target === dlg || (ev.target.closest && ev.target.closest('.wc-close'))) dlg.close();
  });
})();

// «Що робить мене щасливим»: on a phone one joy is open at a time (details with the same name),
// on a PC each opens and closes on its own.
(() => {
  const joys = document.querySelectorAll('details.joy');
  const pc = window.matchMedia('(min-width: 721px)');
  const sync = () => joys.forEach((d) => { if (pc.matches) d.removeAttribute('name'); else d.setAttribute('name', 'joy'); });
  sync();
  pc.addEventListener('change', sync);
})();

// Anime, manga and books: rolled up on phones (index.html folds them before they are painted), always open on a PC,
// where their titles are not buttons.
(() => {
  const folds = document.querySelectorAll('details.fold');
  const pc = window.matchMedia('(min-width: 721px)');
  const sync = () => folds.forEach((d) => {
    if (pc.matches) d.open = true;
    d.firstElementChild.tabIndex = pc.matches ? -1 : 0;
  });
  sync();
  pc.addEventListener('change', sync);
})();

// A photo with a series behind it: a tap unrolls a hand scroll with the whole series, starting from that photo.
// The series live in index.html (<script type="application/json" id="rolls">); nothing is loaded before the tap.
(() => {
  const dlg = document.getElementById('roll-card');
  const src = document.getElementById('rolls');
  if (!dlg || !src || typeof dlg.showModal !== 'function') return;
  let rolls;
  try { rolls = JSON.parse(src.textContent); } catch (e) { return; }
  const strip = dlg.querySelector('.rc-strip');
  const prev = dlg.querySelector('.rc-prev');
  const next = dlg.querySelector('.rc-next');
  const mid = (li) => li.offsetLeft + li.offsetWidth / 2 - strip.clientWidth / 2;
  const ends = () => {
    prev.hidden = strip.scrollLeft < 8;
    next.hidden = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 8;
  };
  const go = (d) => {  // to the nearest photo whose middle lies further in that direction
    const x = strip.scrollLeft;
    const list = [...strip.children].map(mid);
    const to = d > 0 ? list.find((m) => m > x + 8) : list.reverse().find((m) => m < x - 8);
    strip.scrollTo({ left: to === undefined ? (d > 0 ? strip.scrollWidth : 0) : to, behavior: 'smooth' });
  };

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('[data-roll]');
    const r = b && rolls[b.getAttribute('data-roll')];
    if (!r) return;
    dlg.querySelector('#rc-title').textContent = r.t;
    dlg.querySelector('.rc-meta').textContent = r.m;
    strip.replaceChildren(...r.p.map((p, i) => {
      const li = document.createElement('li');
      const im = document.createElement('img');
      im.style.setProperty('--r', (p.w / p.h).toFixed(4));
      if (p.f) im.style.setProperty('--f', p.f);
      im.loading = Math.abs(i - r.at) < 3 ? 'eager' : 'lazy';
      im.alt = p.c || r.t + ', фото ' + (i + 1);
      im.src = p.s;
      const cap = document.createElement('span');
      cap.textContent = p.c;
      li.append(im, cap);
      return li;
    }));
    dlg.showModal();
    strip.scrollLeft = mid(strip.children[r.at]);
    ends();
  });

  strip.addEventListener('scroll', ends, { passive: true });
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  dlg.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); go(ev.key === 'ArrowRight' ? 1 : -1); }
  });
  dlg.addEventListener('click', (ev) => {
    if (ev.target === dlg || (ev.target.closest && ev.target.closest('.wc-close'))) dlg.close();
  });
})();
