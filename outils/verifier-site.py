# Vérification du site généré : liens, ancres, images, débordements, erreurs console (bureau 1440 px et mobile 390 px).
# Usage : python outils/verifier-site.py <dossier_du_site_genere> <dossier_captures>   (pip install playwright && playwright install chromium)
import sys,os,glob,json,re
from urllib.parse import urlparse,unquote
from playwright.sync_api import sync_playwright
root=sys.argv[1]; shots=sys.argv[2]
pages=sorted(os.path.basename(p) for p in glob.glob(root+'/*.html'))
problems=[];ext=set()
with sync_playwright() as p:
  b=p.chromium.launch()
  for vw,name in [((1440,900),'desk'),((390,844),'mob')]:
    ctx=b.new_context(viewport={'width':vw[0],'height':vw[1]});pg=ctx.new_page()
    # Pages ouvertes en file:// (origine « null ») : l'agenda de Mon espace n'autorise que sfx1.org, on simule cette origine.
    def cal(r):
      try: res=r.fetch(); r.fulfill(response=res,headers={**res.headers,'access-control-allow-origin':'*'})
      except Exception: r.abort()
    ctx.route('**/calendrier/public.json',cal)
    errs=[];pg.on('console',lambda m: m.type in('error','warning') and errs.append(m.text));pg.on('pageerror',lambda e: errs.append(str(e)))
    for f in pages:
      errs.clear();pg.goto('file://'+root+'/'+f);pg.wait_for_timeout(250)
      pg.evaluate("document.querySelectorAll('.scroll-reveal').forEach(e=>e.classList.add('visible'));document.querySelectorAll('img').forEach(i=>i.loading='eager')");pg.wait_for_timeout(500)
      broken=pg.evaluate("[...document.images].filter(i=>i.complete&&i.naturalWidth===0).map(i=>i.currentSrc||i.src)")
      ovf=pg.evaluate("document.documentElement.scrollWidth-innerWidth")
      wide=pg.evaluate("[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+2 && getComputedStyle(e).position!='fixed').slice(0,4).map(e=>e.tagName+'.'+e.className)") if ovf>0 else []
      for h in pg.evaluate("[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href'))"):
        if h.startswith(('http','mailto:','tel:')): ext.add(h) if h.startswith('http') else None; continue
        path,_,frag=h.partition('#'); path=path.split('?')[0]
        if path and not os.path.exists(os.path.join(root,unquote(path))): problems.append(f'{f}: lien cassé {h}')
        if frag and not path:
          if not pg.evaluate(f"!!document.getElementById('{frag}')"): problems.append(f'{f}: ancre absente #{frag}')
      if broken: problems.append(f'{name} {f}: images cassées {broken}')
      if ovf>0: problems.append(f'{name} {f}: débordement {ovf}px {wide}')
      if errs: problems.append(f'{name} {f}: console {errs}')
      if f in ('index.html','grilles.html','immersion.html','documents.html','college.html','contact.html'):
        pg.screenshot(path=f'{shots}/{name}_{f[:-5]}.png',full_page=True)
    ctx.close()
  b.close()
print('PAGES',len(pages));print('\n'.join(sorted(set(problems))) or 'AUCUN PROBLÈME');print('EXTERNES',len(ext))
