"""Link preview cards (og:image, 1200x630) from the templates in tools/og/.

    py tools/og.py about        # tools/og/about.html -> img/og-about.jpg
    py tools/og.py              # every template

Uses the same local server and headless Chrome as tools/shots.py.
"""
import sys
import tempfile
from pathlib import Path

from PIL import Image

from shots import ROOT, chrome, find_chrome, serve

W, H = 1200, 630


def main():
    names = sys.argv[1:] or sorted(p.stem for p in (ROOT / 'tools' / 'og').glob('*.html'))
    exe, base = find_chrome(), serve()
    with tempfile.TemporaryDirectory(prefix='og-chrome-') as profile:
        for name in names:
            if not (ROOT / 'tools' / 'og' / f'{name}.html').is_file():
                sys.exit(f'No template tools/og/{name}.html')
            raw = Path(profile) / f'{name}.png'
            chrome(exe, profile, f'{base}/tools/og/{name}.html', W, H, f'--screenshot={raw}')
            out = ROOT / 'img' / f'og-{name}.jpg'
            with Image.open(raw) as im:
                im.convert('RGB').crop((0, 0, W, H)).save(out, 'JPEG', quality=86, optimize=True, progressive=True)
            print(f'{out.relative_to(ROOT)}  {out.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
