#!/usr/bin/env node
/**
 * PinMed — Validador de medicações (CATALOGO em index.html + meds-base.json)
 * Uso:
 *   node tools/validar-meds.mjs
 *   node tools/validar-meds.mjs --base meds-base.json
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const INDEX_PATH = path.join(ROOT, 'index.html');
const args = process.argv.slice(2);
const baseIdx = args.indexOf('--base');
const BASE_PATH = baseIdx >= 0 && args[baseIdx + 1]
  ? path.resolve(process.cwd(), args[baseIdx + 1])
  : path.join(ROOT, 'meds-base.json');

const norm = s => String(s || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/\s+/g, ' ').trim();

const temRaiz = (txt, r) => r.length <= 5
  ? new RegExp(`(^|[^a-z])${r}([^a-z]|$)`).test(txt)
  : txt.includes(r);

const nomeBaseMed = s => norm(s)
  .replace(/^(cloridrato|oxalato|maleato|hemitartarato|tartarato|fosfato(\s+sodico)?|sulfato|bromidrato|mesilato|besilato|succinato|fumarato|dicloridrato|estearato|acetato|valerato|pamoato|dipropionato|propionato|butilbrometo|digluconato|bissulfato|hemifumarato|carbonato)\s+de\s+/g, '')
  .trim();

function extrairBloco(src, nomeConst, abre = '[', fecha = ']') {
  const idx = src.indexOf(`const ${nomeConst} = ${abre}`);
  if (idx < 0) return null;
  let i = src.indexOf(abre, idx);
  let depth = 0, inStr = null, esc = false;
  for (; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { inStr = ch; continue; }
    if (ch === abre) depth++;
    else if (ch === fecha) {
      depth--;
      if (depth === 0) return src.slice(src.indexOf(abre, idx), i + 1);
    }
  }
  return null;
}

function classificarLista(nome, apres, regras) {
  const n = nomeBaseMed(nome);
  const full = norm(`${nome} ${apres}`);
  if (!n) return '';
  if (regras.LISTA_A_NOTIF.some(r => temRaiz(n, r))) return 'A';
  if (regras.LISTA_AB.some(r => temRaiz(n, r))) return 'B';
  if (regras.LISTA_C2.some(r => temRaiz(n, r))) return 'C2';
  if (regras.LISTA_C5.some(r => temRaiz(n, r))) return 'C5';
  if (regras.LISTA_C1.some(r => temRaiz(n, r)) && !(/ciproterona/.test(n) && /etinilestradiol|diane|selene|diclin|ferane/.test(n))) return 'C1';
  if (regras.ANTIMICROB.some(r => temRaiz(full, r)) && !(/neomicina/.test(full) && /bacitracina/.test(full) && !/polimixina|colirio|otolog/.test(full))) return 'ATB';
  return '';
}

const html = fs.readFileSync(INDEX_PATH, 'utf8');
const regras = {};
for (const k of ['ANTIMICROB', 'LISTA_AB', 'LISTA_A_NOTIF', 'LISTA_C1', 'LISTA_C2', 'LISTA_C5']) {
  const raw = extrairBloco(html, k, '[', ']');
  regras[k] = raw ? vm.runInNewContext(raw) : [];
}

const catRaw = extrairBloco(html, 'CATALOGO', '[', ']');
if (!catRaw) {
  console.error('Erro: não foi possível localizar CATALOGO em index.html');
  process.exit(1);
}
const M = (c, n, a, q, p, o = '', v = 'oral', t = '') => ({ c, n, a, q, p, o, v, t });
const catalogo = vm.runInNewContext(catRaw, { M });

let erros = 0;
let avisos = 0;
const vistos = new Map();
const stats = { A: 0, B: 0, C1: 0, C2: 0, C5: 0, ATB: 0, simples: 0 };

console.log(`=== Validação CATALOGO (index.html) ===`);
console.log(`Total de itens: ${catalogo.length}`);

catalogo.forEach((it, idx) => {
  const pos = `#${idx + 1} (${it.n || '?'} — ${it.a || '?'})`;
  if (!it.c || !it.n || !it.a || !it.q || !it.p) {
    console.error(`  [ERRO] Campo obrigatório vazio em ${pos}`);
    erros++;
  }
  const key = `${norm(it.n)}|${norm(it.a)}`;
  if (vistos.has(key)) {
    console.warn(`  [AVISO] Duplicado: ${pos} (já aparece em #${vistos.get(key) + 1})`);
    avisos++;
  } else {
    vistos.set(key, idx);
  }
  const esperado = classificarLista(it.n, it.a, regras);
  if (esperado) stats[esperado]++; else stats.simples++;

  const tarja = String(it.t || '').toUpperCase().trim();
  if ((esperado === 'A' || esperado === 'B') && !/^(A|B|AB|C1)$/.test(tarja)) {
    console.warn(`  [AVISO] Lista ${esperado} (Port. 344/98) sem tarja explícita em ${pos} (t="${it.t || ''}")`);
    avisos++;
  } else if (esperado === 'C1' && tarja !== 'C1') {
    console.warn(`  [AVISO] Lista C1 (Port. 344/98) sem tarja "C1" em ${pos} (t="${it.t || ''}")`);
    avisos++;
  } else if (esperado === 'ATB' && !/ATB|C1/.test(tarja)) {
    // app já detecta automaticamente via ehAtb(), apenas informativo
  }
});

console.log('Classificação estimada (CATALOGO):', stats);

if (fs.existsSync(BASE_PATH)) {
  console.log(`\n=== Validação ${path.basename(BASE_PATH)} ===`);
  const base = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));
  const itens = Array.isArray(base) ? base : (base.itens || []);
  const bVistos = new Set();
  const bStats = { A: 0, B: 0, C1: 0, C2: 0, C5: 0, ATB: 0, simples: 0 };
  let bDup = 0, bInv = 0;
  for (const row of itens) {
    if (!Array.isArray(row) || row.length < 2 || !row[0]) { bInv++; continue; }
    const key = `${norm(row[0])}|${norm(row[1])}`;
    if (bVistos.has(key)) bDup++; else bVistos.add(key);
    const l = row[2] || '';
    if (bStats[l] !== undefined) bStats[l]++; else bStats.simples++;
  }
  if (bInv > 0) { console.error(`  [ERRO] ${bInv} linha(s) inválida(s)`); erros += bInv; }
  if (bDup > 0) { console.warn(`  [AVISO] ${bDup} duplicado(s) em ${path.basename(BASE_PATH)}`); avisos += bDup; }
  console.log(`Total de itens: ${itens.length} | Fonte: ${base.fonte || 'N/A'} | Gerado: ${base.geradoEm || 'N/A'}`);
  console.log('Classificação:', bStats);
} else {
  console.log(`\n(meds-base.json ainda não existe — gere com: node tools/import-meds.mjs --download)`);
}

console.log(`\nResumo: ${erros} erro(s), ${avisos} aviso(s).`);
process.exit(erros > 0 ? 1 : 0);
