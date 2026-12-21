#!/usr/bin/env node
/**
 * PinMed — Importador oficial ANVISA (CMED) / RENAME -> meds-base.json
 * Zero dependências externas (Node.js 18+).
 *
 * Exemplos:
 *   node tools/import-meds.mjs --download
 *   node tools/import-meds.mjs --in ./TA_PRECO_MEDICAMENTO.csv
 *   node tools/import-meds.mjs --in ./rename.csv --out ./meds-base.json
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const INDEX_PATH = path.join(ROOT, 'index.html');
const CMED_URL = 'https://dados.anvisa.gov.br/dados/TA_PRECO_MEDICAMENTO.csv';

const args = process.argv.slice(2);
const getArg = name => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : '';
};

const DO_DOWNLOAD = args.includes('--download');
const IN_FILE = getArg('--in');
const OUT_FILE = path.resolve(process.cwd(), getArg('--out') || path.join(ROOT, 'meds-base.json'));
const MAX_ITENS = +(getArg('--limit') || 0);

const norm = s => String(s || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/\s+/g, ' ').trim();

const titleCaseMed = s => {
  const t = String(s || '').trim().toLowerCase();
  if (!t) return '';
  return t.replace(/^([a-zà-ÿ])/, c => c.toUpperCase())
    .replace(/\s*\+\s*/g, ' + ')
    .replace(/\s*;\s*/g, ' + ')
    .replace(/\s+/g, ' ')
    .trim();
};

const limparApres = s => String(s || '')
  .replace(/\s+/g, ' ')
  .replace(/\b(CT|ENV|FR|BL|FA|AMP|SER|BIS|TB|BG)\s+(AL|PLAS|VD|OPC|TRANS|AMB|PEAD|PVC|PAP|CART).*$/i, '')
  .replace(/\s+X\s+\d+.*$/i, '')
  .replace(/[.,;:\-]+$/, '')
  .trim();

const temRaiz = (txt, r) => r.length <= 5
  ? new RegExp(`(^|[^a-z])${r}([^a-z]|$)`).test(txt)
  : txt.includes(r);

const nomeBaseMed = s => norm(s)
  .replace(/^(cloridrato|oxalato|maleato|hemitartarato|tartarato|fosfato(\s+sodico)?|sulfato|bromidrato|mesilato|besilato|succinato|fumarato|dicloridrato|estearato|acetato|valerato|pamoato|dipropionato|propionato|butilbrometo|digluconato|bissulfato|hemifumarato|carbonato)\s+de\s+/g, '')
  .trim();

function extrairArray(src, nomeConst) {
  const idx = src.indexOf(`const ${nomeConst} = [`);
  if (idx < 0) return [];
  let i = src.indexOf('[', idx), depth = 0, inStr = null, esc = false;
  for (; i < src.length; i++) {
    const ch = src[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === inStr) inStr = null; continue; }
    if (ch === "'" || ch === '"' || ch === '`') inStr = ch;
    else if (ch === '[') depth++;
    else if (ch === ']' && --depth === 0) return vm.runInNewContext(src.slice(src.indexOf('[', idx), i + 1));
  }
  return [];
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

function parseCsvLine(line, sep) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === sep && !inQ) {
      out.push(cur); cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function acharColuna(headers, candidatos) {
  const nh = headers.map(h => norm(h));
  for (const c of candidatos) {
    const idx = nh.findIndex(h => h.includes(c));
    if (idx >= 0) return idx;
  }
  return -1;
}

if (!DO_DOWNLOAD && !IN_FILE) {
  console.log('Uso:');
  console.log('  node tools/import-meds.mjs --download');
  console.log('  node tools/import-meds.mjs --in caminho/do/arquivo.csv [--out meds-base.json]');
  process.exit(0);
}

const html = fs.readFileSync(INDEX_PATH, 'utf8');
const regras = {
  ANTIMICROB: extrairArray(html, 'ANTIMICROB'),
  LISTA_AB: extrairArray(html, 'LISTA_AB'),
  LISTA_A_NOTIF: extrairArray(html, 'LISTA_A_NOTIF'),
  LISTA_C1: extrairArray(html, 'LISTA_C1'),
  LISTA_C2: extrairArray(html, 'LISTA_C2'),
  LISTA_C5: extrairArray(html, 'LISTA_C5')
};

let rawText = '';
let fonte = '';
if (DO_DOWNLOAD) {
  console.log(`Baixando planilha oficial ANVISA/CMED...\n  ${CMED_URL}`);
  const resp = await fetch(CMED_URL);
  if (!resp.ok) throw new Error(`Falha ao baixar CSV: HTTP ${resp.status}`);
  const buf = Buffer.from(await resp.arrayBuffer());
  const utf8 = buf.toString('utf8');
  rawText = (utf8.includes('\uFFFD') ? new TextDecoder('iso-8859-1').decode(buf) : utf8).replace(/^\uFEFF/, '');
  fonte = 'ANVISA/CMED (TA_PRECO_MEDICAMENTO.csv)';
} else {
  const fp = path.resolve(process.cwd(), IN_FILE);
  const buf = fs.readFileSync(fp);
  const utf8 = buf.toString('utf8');
  rawText = utf8.includes('\uFFFD') ? new TextDecoder('iso-8859-1').decode(buf) : utf8;
  fonte = path.basename(fp);
}

const linhas = rawText.split(/\r?\n/).filter(l => l.trim());
// Localiza linha de cabeçalho (CMED às vezes tem linhas de título no topo)
let hIdx = 0;
for (let i = 0; i < Math.min(80, linhas.length); i++) {
  const nl = norm(linhas[i]);
  if (nl.includes('substancia') || nl.includes('principio ativo') || nl.includes('denominacao') || nl.includes('medicamento')) {
    if (nl.includes(';') || nl.includes(',') || nl.includes('\t')) { hIdx = i; break; }
  }
}

const hLine = linhas[hIdx];
const sep = (hLine.match(/;/g) || []).length >= (hLine.match(/,/g) || []).length
  ? (hLine.match(/;/g) || []).length >= (hLine.match(/\t/g) || []).length ? ';' : '\t'
  : ',';
const headers = parseCsvLine(hLine, sep);

const colNome = acharColuna(headers, ['substancia', 'principio ativo', 'denominacao', 'dcb', 'nome']);
const colApres = acharColuna(headers, ['apresentacao', 'concentracao', 'forma farmaceutica']);
const colTarja = acharColuna(headers, ['tarja']);

if (colNome < 0) {
  console.error('Erro: coluna de princípio ativo / substância não encontrada. Cabeçalhos detectados:', headers.slice(0, 12));
  process.exit(1);
}

const vistos = new Set();
const itens = [];
const stats = { A: 0, B: 0, C1: 0, C2: 0, C5: 0, ATB: 0, simples: 0 };

for (let i = hIdx + 1; i < linhas.length; i++) {
  const cols = parseCsvLine(linhas[i], sep);
  const nomeBruto = (cols[colNome] || '').trim();
  if (!nomeBruto || nomeBruto.length < 3 || /^nc\/ni$/i.test(nomeBruto)) continue;
  const nome = titleCaseMed(nomeBruto);
  const apres = colApres >= 0 ? limparApres(cols[colApres] || '') : '';
  const key = `${norm(nome)}|${norm(apres)}`;
  if (vistos.has(key)) continue;
  vistos.add(key);

  let lista = classificarLista(nome, apres, regras);
  if (!lista && colTarja >= 0 && /vermelha.*retencao|preta/i.test(norm(cols[colTarja] || ''))) {
    lista = 'C1';
  }
  if (stats[lista] !== undefined) stats[lista]++; else stats.simples++;
  itens.push(lista ? [nome, apres, lista] : [nome, apres]);
  if (MAX_ITENS > 0 && itens.length >= MAX_ITENS) break;
}

itens.sort((a, b) => a[0].localeCompare(b[0], 'pt-BR') || (a[1] || '').localeCompare(b[1] || '', 'pt-BR'));

const payload = {
  fonte,
  geradoEm: new Date().toISOString().slice(0, 10),
  total: itens.length,
  itens
};
fs.writeFileSync(OUT_FILE, JSON.stringify(payload));
const kb = (fs.statSync(OUT_FILE).size / 1024).toFixed(1);
console.log(`\nGerado: ${OUT_FILE} (${kb} KB)`);
console.log(`Total deduplicado: ${itens.length} apresentações`);
console.log('Classificação:', stats);
console.log('\nRode agora: node tools/validar-meds.mjs');
