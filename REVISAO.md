# Revisão geral — v0.62 (15/12/2026)

Revisão de UX, UI, usabilidade, impressão e acessibilidade feita sobre a v0.61 do GitHub,
com o app rodando num navegador real (Chromium), em computador (1440×900), celular (390×844)
e tema escuro.

## O que foi testado

| Área | Como | Resultado |
|---|---|---|
| Biblioteca | Abriu os 295 modelos, um por um, e montou a folha de impressão de cada | Nenhum erro, nenhuma folha cortada |
| Tipos de documento | Criou em branco os 13 tipos | Nenhum erro |
| Impressão | PDF A4 real de um documento de cada tipo | Número de folhas e orientação corretos; 1 problema corrigido |
| Fila | 4 documentos (receita, atestado, exames, controle especial) | Conferência clínica, oferta de 2 por folha e impressão funcionando; 1 texto corrigido |
| Texto rápido | 4 evoluções reais (encaminhamento, atestado, exames, imagem) | 4 problemas corrigidos |
| Telas e janelas | 14 telas em 3 modos (42 capturas): início, editor, menu, prescritor, locais, backup, atalhos, modelos, fila, abas, tutorial | Sem erro e sem rolagem lateral; 2 ajustes no celular |
| Contas | Cadastro, confirmação, entrar, senha errada, bloquear, desbloquear offline, link de nova senha, link vencido, sair | Tudo funcionando |
| Acessibilidade | axe-core (WCAG 2 A/AA) em 4 telas × 2 tamanhos + tela de entrada | 3 problemas sérios corrigidos; tela de entrada sem nenhum |

## Correções

1. **Impressão:** o aviso de tela "Nenhum medicamento adicionado" / "Nenhum exame adicionado" saía
   impresso na folha. Agora só aparece na tela.
2. **Receita vazia:** pede confirmação antes de imprimir uma receita sem medicamentos.
3. **Texto rápido, segurança do paciente:** ao colar a evolução de outro paciente, o documento
   recebia os dados do paciente novo enquanto o cabeçalho continuava com o antigo. Agora o app
   pergunta se deve trocar o paciente antes de preencher.
4. **Texto rápido:** reconhece o nome em "Paciente Fulano de Tal, 58 anos"; o diagnóstico para no
   fim da frase (antes levava junto a conduta); "RX joelho esquerdo AP e perfil" continua um exame
   só (antes virava dois).
5. **Alerta de controlados:** dizia "Notificação de Receita A/B" para tudo. Agora indica
   Notificação A (amarela) para entorpecentes e estimulantes (morfina, metadona, oxicodona,
   fentanil, petidina, tapentadol, buprenorfina, metilfenidato, lisdexanfetamina) e
   Notificação B (azul) para benzodiazepínicos, zolpidem/zopiclona/eszopiclona e anorexígenos.
6. **Celular:** campo CID-10 do atestado em largura total (cortava o diagnóstico) e busca da tela
   inicial com texto que cabe na tela.
7. **Acessibilidade:** contraste dos textos secundários e das observações na folha; prévia da folha
   pode ser rolada pelo teclado; link "Esqueci minha senha" depois do campo de senha na ordem do Tab.

## Ficou de fora

- O envio real de e-mails (confirmação e nova senha) depende do SMTP próprio no Supabase
  (ver `SUPABASE.md`). O fluxo foi testado com links equivalentes aos do e-mail.
- A versão .exe do pen drive não foi recompilada nem testada com as contas. Ela usa o mesmo
  `index.html`; o link de nova senha recebido por e-mail abre no site, não no pen drive.
- Regras clínicas e doses dos 295 modelos não foram revisadas uma a uma por médico.
