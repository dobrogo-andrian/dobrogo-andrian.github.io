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
