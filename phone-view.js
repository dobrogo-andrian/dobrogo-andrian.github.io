// The page in a phone frame, on a PC. The button is hidden in the bottom right corner of the window and
// shows up when the mouse gets near it; on a phone or in a narrow window it does not exist at all.
// The phone opens at the section that is on the screen now. Close: ×, Esc or a click outside the phone.
// Styles live here on purpose: shell.css is linked without ?v=, so a cached copy would leave this unstyled.
(() => {
  if (window.top !== window.self || typeof HTMLDialogElement !== 'function') return;  // already inside the phone
  const W = 390, H = 700, BEZEL = 12;  // what a phone shows without the browser's own bars

  const style = document.createElement('style');
  style.textContent = `
.pv-corner { display: none; }
@media (min-width: 1100px) and (hover: hover) and (pointer: fine) {
  .pv-corner { position: fixed; right: 0; bottom: 0; z-index: 5; width: 104px; height: 104px; display: flex; align-items: center; justify-content: center; }
}
.pv-open { box-sizing: border-box; width: 48px; height: 48px; padding: 0; display: grid; place-items: center; border: 1px solid var(--shell-muted); border-radius: 50%;
  background: var(--shell-bg); color: var(--shell-ink); cursor: pointer; opacity: 0; transition: opacity .2s, border-color .15s, color .15s; }
.pv-corner:hover .pv-open, .pv-open:focus-visible { opacity: 1; }
.pv-open:hover { border-color: var(--shell-accent); color: var(--shell-accent); }
.pv-open:focus-visible, .pv-close:focus-visible { outline: 2px solid var(--shell-accent); outline-offset: 3px; }
.pv-open svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.pv { box-sizing: border-box; margin: auto; padding: 0; border: 0; background: none; max-width: none; max-height: none; overflow: visible; }
.pv::backdrop { background: rgba(20, 18, 15, .82); }
.pv-phone { box-sizing: border-box; width: ${W + 2 * BEZEL}px; height: ${H + 2 * BEZEL}px; padding: ${BEZEL}px; border-radius: 34px; background: #0e0d0b;
  box-shadow: 0 0 0 1px #3a342c, 0 18px 40px rgba(0, 0, 0, .45); transform-origin: 0 0; }
.pv-phone iframe { display: block; width: ${W}px; height: ${H}px; border: 0; border-radius: 22px; background: var(--shell-bg); }
.pv-close { position: absolute; left: calc(100% + 12px); top: 0; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: none; color: #f4eee2; font: 400 30px/1 Georgia, serif; cursor: pointer; }
.pv-close:hover { background: rgba(255, 255, 255, .12); }
@media (prefers-reduced-motion: reduce) { .pv-open { transition: none; } }`;
  document.head.append(style);

  const corner = document.createElement('div');
  corner.className = 'pv-corner';
  corner.innerHTML = `<button type="button" class="pv-open" title="Вигляд на телефоні" aria-label="Вигляд на телефоні">
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M12 18h.01"/></svg></button>`;
  const dlg = document.createElement('dialog');
  dlg.className = 'pv';
  dlg.setAttribute('aria-label', 'Вигляд на телефоні');
  dlg.innerHTML = '<div class="pv-phone"></div><button type="button" class="pv-close" aria-label="Закрити">×</button>';
  document.body.append(corner, dlg);
  const phone = dlg.querySelector('.pv-phone');

  // which heading the top of the screen is at now, by its number on the page: none at the very top, the last one at the very end
  const heads = (d) => [...d.querySelectorAll('main h2')];
  const here = () => {
    if (scrollY < 60) return -1;
    const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    return heads(document).filter((h) => end || h.getBoundingClientRect().top < innerHeight * .2).length - 1;
  };

  // a window lower than the phone: the frame shrinks, the page inside keeps its real width
  const fit = () => {
    const s = Math.min(1, (innerHeight - 32) / (H + 2 * BEZEL));
    phone.style.transform = `scale(${s})`;
    dlg.style.width = (W + 2 * BEZEL) * s + 'px';
    dlg.style.height = (H + 2 * BEZEL) * s + 'px';
  };

  corner.firstElementChild.addEventListener('click', () => {
    let target = here();
    const f = document.createElement('iframe');
    f.title = 'Сторінка на телефоні';
    f.addEventListener('load', async () => {  // runs again for every page opened inside the phone
      const d = f.contentDocument;
      if (!d) return;
      const s = d.createElement('style');  // no Windows scrollbar: it would eat the page width; the wheel still scrolls
      s.textContent = 'html { scrollbar-width: none; overscroll-behavior: contain; }';
      d.head.append(s);
      f.contentWindow.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && !d.querySelector('dialog[open]')) dlg.close();
      });
      const n = target;
      target = -1;
      if (n < 0) return;
      await d.fonts.ready;
      const h = heads(d)[n];
      if (h) f.contentWindow.scrollTo({ top: h.getBoundingClientRect().top + f.contentWindow.scrollY - 16, behavior: 'instant' });
    });
    // Chrome keeps a separate cached copy of a page opened in a frame, up to 10 minutes old: always ask for a fresh one
    f.src = location.pathname + '?t=' + Date.now();
    phone.replaceChildren(f);
    fit();
    dlg.showModal();
  });

  dlg.addEventListener('click', (ev) => { if (ev.target === dlg || ev.target.closest('.pv-close')) dlg.close(); });
  dlg.addEventListener('close', () => phone.replaceChildren());
  window.addEventListener('resize', () => { if (dlg.open) fit(); });
})();
