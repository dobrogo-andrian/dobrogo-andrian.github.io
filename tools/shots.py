"""Screenshots of the site's pages at desktop and phone widths (PLAN.md, 1.5).

    py tools/shots.py                          # every page x 1440, 390, 360 + first screen 390x700
    py tools/shots.py about work --widths 390  # some pages (about = /, work = /work/, now = /now/)
    py tools/shots.py --out C:/tmp/shots   # where the PNGs go (default: <temp>/site-shots)

Serves the site from its root on a free local port (pages and fetch do not work from file://),
then drives headless Chrome. Headless Chrome will not make its window narrower than ~500px, so
each page is loaded into an <iframe> of the exact width inside a wrapper page, and the window
shot is cropped to the iframe. A first pass measures the page height and lists elements that
stick out past the right or left edge (the "nothing scrolls sideways" check); the second pass
takes the shot at that height.

Prints one line per shot: page, size, overflow, file. Read the PNGs to review them.
"""
import argparse
import functools
import html
import http.server
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
from pathlib import Path
from urllib.parse import parse_qs, quote, urlparse

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PAGES = {'/': 'about', '/work/': 'work', '/now/': 'now'}
CHROME = [
    os.environ.get('CHROME', ''),
    r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
    os.path.expandvars(r'%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe'),
    r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    shutil.which('chrome') or '', shutil.which('google-chrome') or '', shutil.which('chromium') or '',
]

# The wrapper waits for fonts and images inside the iframe, then reports through its <title>:
# H=<page height>;X=<number of elements past the edges>;<first few of them>
WRAPPER = """<!DOCTYPE html><html><head><meta charset="utf-8"><title>…</title>
<style>html,body{margin:0;background:#fff;overflow:hidden}iframe{display:block;border:0}</style></head>
<body><iframe id="f" src="%(src)s" style="width:%(w)dpx;height:%(h)dpx"></iframe>
<script>
const f = document.getElementById('f'), W = %(w)d, FIT = %(fit)d;
function name(e) {
  let s = e.tagName.toLowerCase();
  if (e.id) s += '#' + e.id;
  if (typeof e.className === 'string' && e.className.trim()) s += '.' + e.className.trim().split(/\\s+/).join('.');
  return s;
}
f.addEventListener('load', async () => {
  const d = f.contentDocument;
  await d.fonts.ready;
  d.querySelectorAll('img[loading="lazy"]').forEach(i => { i.loading = 'eager'; });
  await Promise.all([...d.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  const h = Math.ceil(d.documentElement.getBoundingClientRect().height);
  if (FIT) f.style.height = h + 'px';
  const inside = r => r.right <= W + 0.5 && r.left >= -0.5;
  // an element past the edge counts only if no ancestor inside the page clips it
  const clipped = e => {
    for (let a = e.parentElement; a && a !== d.body; a = a.parentElement)
      if (f.contentWindow.getComputedStyle(a).overflowX !== 'visible' && inside(a.getBoundingClientRect())) return true;
    return false;
  };
  const out = [...d.body.querySelectorAll('*')].filter(e => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && !inside(r) && !clipped(e);
  });
  if (d.documentElement.scrollWidth > W) out.unshift({tagName: 'SCROLLS-SIDEWAYS', className: ''});
  document.title = 'H=' + h + ';X=' + out.length + ';' + out.slice(0, 6).map(name).join(' ');
});
</script></body></html>"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        url = urlparse(self.path)
        if url.path != '/__shot__':
            return super().do_GET()
        q = {k: v[0] for k, v in parse_qs(url.query).items()}
        body = WRAPPER % {'src': html.escape(q['src']), 'w': int(q['w']), 'h': int(q['h']), 'fit': int(q.get('fit', 0))}
        data = body.encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        # Chrome drops requests it no longer needs (a redirect, the end of a run): not an error
        if isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):
            return
        super().handle_error(request, client_address)


def serve():
    """Start a server for the site root on a free port; returns its base URL."""
    server = Server(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{server.server_address[1]}'


def find_chrome():
    for path in CHROME:
        if path and Path(path).is_file():
            return path
    sys.exit('Chrome not found: set the CHROME environment variable to chrome.exe')


def chrome(exe, profile, url, width, height, *extra):
    """Run headless Chrome once in its own throwaway profile (never the user's)."""
    cmd = [exe, '--headless=new', f'--user-data-dir={profile}', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1', '--mute-audio',
           f'--window-size={width},{height}', '--virtual-time-budget=8000', *extra, url]
    return subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)


def shot(exe, profile, base, page, width, height, out, fit):
    """Measure (if fit) and take one shot; returns (height, overflow count, overflow names)."""
    window_w = max(width, 800)
    src = base + page
    if fit:
        dom = chrome(exe, profile, f'{base}/__shot__?src={quote(src)}&w={width}&h=700&fit=1', window_w, 700, '--dump-dom').stdout
        m = re.search(r'<title>H=(\d+);X=(\d+);([^<]*)</title>', dom)
        if not m:
            sys.exit(f'Could not measure {page} at {width}px (did the page load?)')
        height, over, names = int(m.group(1)), int(m.group(2)), html.unescape(m.group(3)).strip()
    else:
        over, names = None, ''
    tmp = out.with_suffix('.raw.png')
    # headless Chrome makes no shot in a very low window; the shot is cropped to the page anyway
    chrome(exe, profile, f'{base}/__shot__?src={quote(src)}&w={width}&h={height}', window_w, max(height, 200), f'--screenshot={tmp}')
    if not tmp.exists():
        sys.exit(f'Chrome made no screenshot for {page} at {width}px')
    with Image.open(tmp) as im:
        im.crop((0, 0, width, min(height, im.height))).save(out)
    tmp.unlink()
    return height, over, names


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    # page names, not paths: Git Bash would turn a bare "/" into C:/Program Files/Git/
    ap.add_argument('pages', nargs='*', metavar='page',
                    help='about (/), work (/work/) or now (/now/); default: every page that exists')
    ap.add_argument('--widths', default='1440,390,360', help='comma-separated widths in px')
    ap.add_argument('--out', default=str(Path(tempfile.gettempdir()) / 'site-shots'))
    ap.add_argument('--no-first-screen', action='store_true', help='skip the 390x700 first-screen shots')
    args = ap.parse_args()
    unknown = sorted(set(args.pages) - set(PAGES.values()))
    if unknown:
        ap.error(f'unknown page {", ".join(unknown)}: use {", ".join(PAGES.values())}')

    by_name = {name: path for path, name in PAGES.items()}
    pages = [by_name[name] for name in args.pages] or \
            [p for p in PAGES if (ROOT / p.strip('/') / 'index.html').is_file()]
    widths = [int(w) for w in args.widths.split(',')]
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    exe, base = find_chrome(), serve()
    report = []
    with tempfile.TemporaryDirectory(prefix='shots-chrome-') as profile:
        for page in pages:
            slug = PAGES[page]
            for w in widths:
                path = out / f'{slug}-{w}.png'
                h, over, names = shot(exe, profile, base, page, w, 0, path, fit=True)
                flag = 'ok' if not over else f'{over} past edge: {names}'
                print(f'{page:8} {w:>4}x{h:<5} {flag:40} {path}')
                report.append({'page': page, 'width': w, 'height': h, 'overflow': over, 'items': names, 'file': str(path)})
            if not args.no_first_screen:
                path = out / f'{slug}-390x700.png'
                shot(exe, profile, base, page, 390, 700, path, fit=False)
                print(f'{page:8}  390x700   first screen{"":28} {path}')
    (out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')


if __name__ == '__main__':
    main()
