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
- Antes de concluir e enviar para `origin/main`, rodar `node tools/checar.mjs`. Ele confere sintaxe, versão, sobras no fim do arquivo, segredos e o catálogo (`validar-meds.mjs`), e precisa terminar com "Tudo certo para publicar".
- `brand-ver` e `CACHE` levam sempre o mesmo número (ex.: `v0.126 beta` e `pinmed-v126`).

## Dados do médico e do paciente
- Nunca descartar edição do médico: ao trocar modelos oficiais por `SEED`, `hydrate` mantém favorito, uso e a versão editada como "(minha versão)".
- Campo novo que identifique o paciente (ou resultado dele) entra em `CAMPOS_PACIENTE`; assim ele não vai para modelo salvo, backup nem sincronização.
- Preferência nova em `db.prefs` precisa ser incluída em `hydrate`; o que não está lá se perde ao recarregar a página.
- Gravar sempre com `save()`.

## Interface
- Ajustes visuais ficam em `<style id="refino-interface">`, no começo do `<body>`, fora dos estilos de impressão.
- No modo de movimento reduzido, `transition-duration` tem de ser `0s`: outro valor atrasa a letra e a folha é cortada.
- Documento de várias folhas: separar com `===QUEBRA===` no `texto`.
- Texto abaixo de 12px só em etiquetas; botão com pelo menos 24px (40px no celular).
