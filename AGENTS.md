---
description: Convenções de receitas, cálculos e validação do projeto PinMed
---

# Regras do PinMed

## Receitas e Modelos (`MODELOS_PADRAO`)
- Em receitas voltadas ao paciente, o campo `orientacoes` deve conter apenas instruções práticas de uso, autocuidado e sinais de alarme/retorno por **intercorrências ou novos sintomas**.
- Não incluir em receitas ao paciente recomendações de acompanhamento regular com outras especialidades/serviços, notas técnicas voltadas ao prescritor ou justificativas redundantes com os medicamentos prescritos.
- Protocolos internos de PS (`PROTOCOLO DE USO INTERNO / PRONTO-SOCORRO`) podem manter instruções técnicas.
- Ao alterar protocolos com doses por peso ou idade, manter `aplicarPesoPediatrico`, `aplicarIdadeNaReceita`, `docAceitaPesoPed` e `docAceitaIdade` sincronizados em `index.html`.

## Validação e Publicação
- Ao modificar modelos em `MODELOS_PADRAO`: garantir os IDs alterados em `RECYCLED_UPDATED_IDS`, incrementar `SEED` e `brand-ver` em `index.html`, e incrementar `CACHE` em `sw.js`.
- Antes de concluir e enviar para `origin/main`, validar com `node tools/validar-meds.mjs` (0 erros, 0 avisos) e checar a sintaxe dos blocos `<script>` inline de `index.html`.
