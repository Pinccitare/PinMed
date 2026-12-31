#!/usr/bin/env node
/**
 * PinMed — Conferência antes de publicar.
 * Uso: node tools/checar.mjs
 *
 * Pega os erros que já aconteceram ou que quebram o app sem aviso:
 *  - texto sobrando depois de </html> (gerava uma folha extra em toda impressão);
 *  - erro de sintaxe em algum <script>;
 *  - versão visível (brand-ver) diferente do CACHE do sw.js;
 *  - transition-duration diferente de 0s no modo de movimento reduzido (cortava folhas);
 *  - chave secreta no código, imagem sem alt, id repetido, link interno quebrado;
 *  - catálogo de medicamentos (roda o validar-meds.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';

const RAIZ = path.resolve(import.meta.dirname, '..');
const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const html = ler('index.html'), sw = ler('sw.js');
const erros = [];
const conferir = (ok, msg) => { if (!ok) erros.push(msg); };

// 1. Fim do arquivo
const sobra = html.slice(html.indexOf('</html>') + 7).trim();
conferir(html.includes('</html>') && !sobra, `Há texto depois de </html>: ${JSON.stringify(sobra.slice(0, 60))}. Ele sai impresso em uma folha extra.`);
conferir((html.match(/<\/body>/g) || []).length === 1, 'O arquivo deve ter um único </body>.');

// 2. Sintaxe de cada bloco <script>
let blocos = 0;
for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
  blocos++;
  const linha = html.slice(0, m.index).split('\n').length;
  try { new vm.Script(m[1]); } catch (e) { erros.push(`Erro de sintaxe no <script> da linha ${linha}: ${e.message}`); }
}

// 3. Versão e cache juntos
const ver = html.match(/id="brand-ver">v0\.(\d+)/)?.[1], cache = sw.match(/CACHE = 'pinmed-v(\d+)'/)?.[1];
conferir(ver && cache && ver === cache, `Versão visível (v0.${ver}) e CACHE do sw.js (pinmed-v${cache}) precisam ter o mesmo número.`);

// 4. Movimento reduzido não pode atrasar o ajuste da folha
for (const m of html.matchAll(/prefers-reduced-motion:\s*reduce\)\s*\{([\s\S]{0,600}?)\}\s*\}/g))
  for (const t of m[1].matchAll(/transition-duration:\s*([^;!}]+)/g))
    conferir(/^0m?s?$/.test(t[1].trim()), `transition-duration: ${t[1].trim()} no modo de movimento reduzido atrasa o ajuste de letra da folha. Use 0s.`);

// 5. Segredos: só a chave publicável do Supabase pode estar no código
for (const f of ['index.html', 'sw.js', 'supabase/functions/pinvoice-gemini/index.ts']) {
  const t = ler(f);
  conferir(!/sb_secret_[A-Za-z0-9_-]{10,}/.test(t), `Chave secreta do Supabase em ${f}.`);
  conferir(!/AIza[0-9A-Za-z_-]{30,}/.test(t), `Chave da API do Google em ${f}.`);
  for (const j of t.matchAll(/eyJ[\w-]{10,}\.([\w-]{20,})\.[\w-]{20,}/g)) {
    let papel = ''; try { papel = JSON.parse(Buffer.from(j[1], 'base64url').toString()).role; } catch {}
    conferir(papel !== 'service_role', `Chave service_role em ${f}.`);
  }
}

// 6. Marcação fixa da página (fora dos scripts)
const fixo = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '');
const ids = [...fixo.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
const repetidos = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
conferir(!repetidos.length, `id repetido: ${repetidos.join(', ')}`);
const icones = new Set([...html.matchAll(/<symbol id="(i-[\w-]+)"/g)].map(m => m[1]));
const faltam = [...new Set([...fixo.matchAll(/href="#(i-[\w-]+)"/g)].map(m => m[1]).filter(x => !icones.has(x)))];
conferir(!faltam.length, `Ícone usado e não definido: ${faltam.join(', ')}`);
const semAlt = (html.match(/<img(?![^>]*\balt=)[^>]*>/g) || []).filter(t => t.length < 400);
conferir(!semAlt.length, `${semAlt.length} imagem(ns) sem alt: ${semAlt[0]?.slice(0, 90)}`);

// 7. Tipografia compacta travada da coluna da direita (.ed) no computador
conferir(
  html.includes('.ed textarea.in-title{font-size:12.6px') &&
  html.includes('.ed .in:not(.in-title),.ed .card-det-body .in{font-size:11.8px'),
  'A tipografia compacta travada da coluna da direita (.ed) foi alterada ou removida.'
);

// 8. Medicamentos
const meds = spawnSync(process.execPath, [path.join(RAIZ, 'tools/validar-meds.mjs')], { encoding: 'utf8' });
const resumo = meds.stdout.match(/Resumo:.*/)?.[0] || 'sem resumo';
conferir(meds.status === 0 && /0 erro\(s\), 0 aviso\(s\)/.test(resumo), `validar-meds: ${resumo}`);

console.log(`v0.${ver} · ${blocos} blocos de script · ${resumo}`);
if (erros.length) { console.error('\nNão publique ainda:\n' + erros.map(e => ' - ' + e).join('\n')); process.exit(1); }
console.log('Tudo certo para publicar.');
