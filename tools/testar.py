#!/usr/bin/env python3
"""PinMed — teste das telas e da impressão em um navegador de verdade.

Use depois de mudanças grandes (impressão, modelos, login, sincronização):

    pip install playwright && playwright install chromium
    python3 tools/testar.py

Abre o app com uma conta de mentira e sem acesso à internet, monta a folha de todos os modelos em
todos os locais de atendimento e confere bloqueio de tela, rascunhos, salvamento e PDF.
Não envia nada para o Supabase. Leva cerca de 2 minutos.
"""
import functools, http.server, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SESSAO = {"access_token": "x", "refresh_token": "x", "expires_at": 4102444800, "verificadoEm": 4102444800000,
          "user": {"id": "teste", "email": "dra.teste@pinmed.app", "nome": "Dra. Teste Silva", "crm": "CRM-RO 0000"}}
falhas = []


def conferir(nome, ok, detalhe=""):
    print(("ok     " if ok else "FALHOU ") + nome + (f"  {detalhe}" if detalhe and not ok else ""))
    if not ok:
        falhas.append(nome)


class Mudo(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def abrir(nav, url, largura=1440, altura=900, celular=False):
    ctx = nav.new_context(viewport={"width": largura, "height": altura}, is_mobile=celular, has_touch=celular, service_workers="block")
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) or r.request.url.startswith("data:") else r.abort())
    ctx.add_init_script(f"localStorage.setItem('pinmed_sess_v2', JSON.stringify({json.dumps(SESSAO)}));"
                        "sessionStorage.setItem('pinmed_unlocked_v2','teste'); window.print = () => { window.__impresso = (window.__impresso || 0) + 1 };")
    pg = ctx.new_page()
    pg.erros = []
    pg.on("pageerror", lambda e: pg.erros.append(str(e)))
    pg.goto(url + "index.html")
    pg.wait_for_timeout(1500)
    return pg


VARRER = """async () => {
  const achados = [], root = document.getElementById('print-root'); let n = 0;
  for (const l of db.locais) {
    db.localAtivoId = l.id; aplicarAutoPocLocal();
    for (const m of db.modelos) {
      S.drafts = {}; n++;
      try {
        abrir(m.id, { semSalvar: true }); root.innerHTML = paginaHTML(draft().doc, ctx());
        const folhas = [...root.querySelectorAll('.page')];
        if (!folhas.length) achados.push(`${l.nome} · ${m.titulo}: sem folha`);
        folhas.forEach((p, i) => {
          if (fitPage(p) === 3) achados.push(`${l.nome} · ${m.titulo}: folha ${i + 1} cortada`);
          if (/undefined|NaN|\\[object|===QUEBRA/.test(p.innerText)) achados.push(`${l.nome} · ${m.titulo}: texto quebrado`);
        });
      } catch (e) { achados.push(`${l.nome} · ${m.titulo}: ${e.message}`); }
    }
    await new Promise(r => setTimeout(r));
  }
  root.innerHTML = ''; return { n, achados };
}"""

srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Mudo, directory=str(RAIZ)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_port}/"

with sync_playwright() as p:
    nav = p.chromium.launch()
    for nome, larg, alt, cel in (("computador", 1440, 900, False), ("celular", 390, 844, True)):
        pg = abrir(nav, url, larg, alt, cel)
        conferir(f"{nome}: abre na tela inicial", pg.evaluate("isInicioAberto() && !document.body.classList.contains('pm-locked')"))
        conferir(f"{nome}: nada para continuar em consulta nova", pg.evaluate("!document.querySelector('.home-resume') && !consultaPendente()"))
        pg.fill("#home-q", "sinusite")
        pg.wait_for_timeout(200)
        conferir(f"{nome}: busca mostra resultados", pg.evaluate("document.querySelectorAll('#home-res .home-res-i').length") > 1)
        pg.keyboard.press("Enter")
        pg.wait_for_timeout(500)
        conferir(f"{nome}: Enter abre o modelo", "sinusite" in pg.evaluate("draft().doc.titulo.toLowerCase()"))
        conferir(f"{nome}: sem rolagem para o lado", pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        conferir(f"{nome}: sem erro de JavaScript", not pg.erros, str(pg.erros[:2]))
        pg.context.close()

    pg = abrir(nav, url)
    pg.evaluate("S.paciente.nome = 'Joana Pereira Lima'; novoDocumento('apac'); Object.assign(draft().doc, { cns: '700', mae: 'Ana', diag: 'Hérnia' }); salvarComoNovo(); 0")
    pg.fill("#ask-in", "Modelo de teste")
    pg.click("#dlg-ask .btn-primary")
    pg.wait_for_timeout(300)
    m = pg.evaluate("db.modelos.find(m => m.titulo === 'Modelo de teste')")
    conferir("modelo salvo sem dados do paciente", not m.get("cns") and not m.get("mae") and m["diag"] == "Hérnia")
    conferir("consulta continua com os dados", pg.evaluate("draft().doc.cns") == "700")

    pg.evaluate("toggleFila(S.ativo); abrirFila(); bloquearPinMed()")
    pg.wait_for_timeout(300)
    conferir("bloqueio fecha janelas e tira o app do teclado", pg.evaluate("!document.querySelector('dialog[open]') && document.getElementById('app').inert"))
    pg.context.close()

    pg = abrir(nav, url)
    pg.evaluate("abrir('mod-rec-1'); S.paciente.nome = 'Teste'; imprimir([S.ativo]); 0")
    pg.wait_for_timeout(900)
    pdf = pg.pdf(prefer_css_page_size=True, print_background=True)
    conferir("receita simples sai em 1 folha", pdf.count(b"/Type /Page\n") == 1 or pdf.count(b"/Type /Page ") + pdf.count(b"/Type /Page\n") == 1)
    pg.evaluate("window.dispatchEvent(new Event('afterprint'))")

    r = pg.evaluate(VARRER)
    conferir(f"{r['n']} folhas montadas sem corte", not r["achados"], "\n         ".join([""] + r["achados"][:15]))
    conferir("sem erro de JavaScript na varredura", not pg.erros, str(pg.erros[:2]))
    nav.close()

print("\nTudo certo." if not falhas else f"\n{len(falhas)} problema(s): " + "; ".join(falhas))
sys.exit(1 if falhas else 0)
