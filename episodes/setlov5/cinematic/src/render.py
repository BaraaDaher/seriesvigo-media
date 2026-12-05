import os, sys, json
from multiprocessing import Process
from playwright.sync_api import sync_playwright
TL = json.load(open('timeline.json'))
FPS = TL['fps']; NF = int(TL['duration'] * FPS); WORKERS = int(sys.argv[1]) if len(sys.argv) > 1 else 2
os.makedirs('out/frames', exist_ok=True)

def work(w):
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = b.new_page(viewport={'width': 1920, 'height': 1080})
        pg.goto('file://' + os.path.abspath('out/render.html') + '#render')
        pg.wait_for_function('window.ready !== undefined'); pg.evaluate('window.ready')
        for f in range(w, NF, WORKERS):
            pg.evaluate(f'window.renderAt({f / FPS})')
            pg.screenshot(path=f'out/frames/f_{f:05d}.png')
        b.close()

if __name__ == '__main__':
    ps = [Process(target=work, args=(w,)) for w in range(WORKERS)]
    [p.start() for p in ps]; [p.join() for p in ps]
    print('frames', len(os.listdir('out/frames')))
