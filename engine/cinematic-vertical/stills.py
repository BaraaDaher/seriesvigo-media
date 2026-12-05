import sys, os, time
from playwright.sync_api import sync_playwright
times = [float(x) for x in sys.argv[1].split(',')]
outdir = sys.argv[2] if len(sys.argv) > 2 else 'out/stills'
os.makedirs(outdir, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1080, 'height': 1920})
    errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + os.path.abspath('out/render.html') + '#render')
    pg.wait_for_function('window.ready !== undefined')
    pg.evaluate('window.ready')
    for t in times:
        t0 = time.time()
        pg.evaluate(f'window.renderAt({t})')
        pg.screenshot(path=f'{outdir}/s_{t:05.2f}.jpg', type='jpeg', quality=85)
        print(t, round(time.time() - t0, 2), 's')
    print('errors:', errs[:5])
    b.close()
