# Revisões gerais do PinMed

## v0.128 (31/12/2026)

Revisão completa da v0.127 em computador (1440×900, 1280×720), meia tela (960×900, 900×720, 861×768, 720×900, 683×768 e modo 2 colunas `Alt+M`), celular (390×844, 360×740, 320×640 e paisagem 667×375), temas claro e escuro, além da Edge Function `pinvoice-gemini`.

### Correções e melhorias

1. **Higiene e segurança:** removido o print residual `a/l/trava.png` (407 KB sem referência). Na Edge Function `supabase/functions/pinvoice-gemini/index.ts`, CORS restrito às origens permitidas (`https://pinccitare.github.io`, `localhost` e `127.0.0.1`), validação real do tamanho do corpo em bytes (não só `Content-Length`) e timeouts (`10s` Auth / `45s` Gemini) com respostas `502`/`504`.
2. **Privacidade no bloqueio de tela:** ao bloquear (`pinmed:bloqueio`), o PinVoice encerra e descarta gravação ativa sem aviso, oculta a barra de vidro de sugestões e o calendário é fechado.
3. **Persistência e avisos:** `evolucaoModeloAtivoId` agora é sempre salvo em `hydrate()` mesmo sem customizar a lista de modelos de evolução. O aviso `"Biblioteca atualizada com novos modelos"` só aparece quando havia modelos salvos anteriormente.
4. **Computador em meia tela (`861px–1120px`):** colunas mais equilibradas (`284/280px` em `<=1024px` e `268/266px` em `<=980px`), botões compactos no rodapé do editor (`Adc. à fila` / `Imprimir`), data `31/12/2026` sem corte em `960px`, abas da biblioteca com `>=12px` e opção **Modo 2 colunas (meia tela)** no menu da engrenagem (`Alt+M`).
5. **Celular e paisagem:** áreas de toque `>=40px` no topo, pílulas de paciente, barra de ações, favoritos e links da tela de entrada; ocultados `Fila`/`Imprimir` duplicados no topo quando a barra flutuante está visível; `toast` e aviso de atualização movidos para acima da barra inferior (sem cobrir topo nem editor); modo paisagem compacto recolhendo pílulas de paciente e encurtando barras; encaixe da tela inicial sincronizado com o topo (`51px`/`100px`).
6. **Editores, janelas e tutorial:** corrigido estouro horizontal em `exame_imagem`, `sol_especializada`, `apac`, `solicitacao_cirurgia` e na janela de atalhos (`320px`); `dialog.drawer` ajustado para `100dvh`; cartão do tutorial com `max-height` rolável fora do recorte em celulares pequenos (`320×640`).
7. **Acessibilidade e contraste:** corrigido contraste no tema escuro em `.lock-link` (`#7cb3ff`) e contadores `.n` (`#8ec0ff`); `#pop-data-cal` criado na inicialização (eliminando `aria-controls` quebrado) com foco gerenciado; `aria-labelledby` e limpeza de DOM adicionados em `dlg-evo-cfg` e `dlg-pinvoice-cfg`; `role="tab"` e `aria-selected` nas abas do modo 2 colunas (renomeando `Texto` para `Evolução`).

### Fica com você

- Configurar no painel do Supabase: **URL Configuration**, **SMTP próprio** e templates de e-mail (`SUPABASE.md`).
- Se quiser usar a IA sem chave local em outros computadores: publicar `supabase/functions/pinvoice-gemini` com os secrets `GEMINI_API_KEY` e `PINVOICE_EMAILS` (e girar a chave compartilhada anteriormente no chat).
- Opcional: rodar a migration `supabase/migrations/20261223001000_create_user_data.sql` para ligar a sincronização da biblioteca entre aparelhos.
- Se usar o lançador `.exe` externo do pen drive, recompilar com o novo `index.html`.

## v0.126 (31/12/2026)

Revisão da v0.124 em computador (1440×900), celular (390×844) e tema escuro. A tela inicial também
foi vista em tablet (820×1180) e celular pequeno (320×640).

### O que foi testado

| Área | Como | Resultado |
|---|---|---|
| Impressão | 311 modelos em 9 locais de atendimento (2.799 montagens) e PDF A4 real de cada tipo | Nenhuma folha cortada ou sobrando |
| Sincronização | Servidor simulado com dois aparelhos, 12 situações (aparelho novo, edição ao mesmo tempo, exclusão, sessão vencida) | Nenhum modelo perdido |
| Contas | Entrar, senha errada, bloquear, desbloquear sem internet, editar dados, sair, cadastrar | Tudo funcionando |
| Fluxos | Evolução para encaminhamento e APAC, alergia, fila, impressão, nova consulta, tutorial, 13 tipos | Tudo funcionando |
| Acessibilidade | axe-core (WCAG 2.2 A/AA) em 24 telas × 3 modos + entrada | De 30 pontos críticos ou sérios para nenhum |
| Carregamento | Computador e celular simulado 4x mais lento, sem contar a rede | Conteúdo principal em menos de 1 s, sem deslocamento de layout |

### Problemas graves corrigidos

1. **Folha extra em toda impressão** (desde a v0.110): um resto de código no fim do arquivo saía impresso.
2. **Edições do médico apagadas** a cada atualização da biblioteca, com favoritos e uso. Agora a versão
   editada continua como "(minha versão)".
3. **Sincronização** (ainda desligada no servidor): em um aparelho novo, a biblioteca padrão apagaria a
   que estava na nuvem.
4. **Modelo salvo com dados do paciente** (CNS, nome da mãe, prontuário...), que apareceriam no próximo
   atendimento.
5. **Tela bloqueada** deixava visível uma janela aberta, e o teclado alcançava o app por trás.
6. **IA beta** aceitava quem digitasse o nome da conta autorizada no cadastro (função ainda não publicada).
7. **Termo de Recusa** saía cortado em 1 folha; agora sai em 3, numeradas. Pedidos com mais de 6 exames
   tinham numeração repetida e nomes cortados.
8. **Modelos de evolução** não eram gravados: sumiam ao recarregar.

### Melhorias

- Tela inicial com busca imediata, sem botões repetidos nem "Continuar" de documento que ninguém abriu.
- Entrada com apresentação do app; "Minha conta" para corrigir nome e CRM.
- Formulários longos preenchidos com a evolução por um botão no próprio editor.
- Primeiros passos para quem começa e tutorial de 8 telas (eram 16).
- Letras e botões maiores, avisos que ficam na tela o tempo de ler, botão "Nova consulta" com nome.
- Conferência automática antes de publicar (`tools/checar.mjs`) e teste de telas (`tools/testar.py`).

### Fica para vocês decidirem

- Doses e condutas dos modelos não foram revisadas por médico nesta revisão.
- Ligar a sincronização e a IA muda o que sai do aparelho: ver `SUPABASE.md`, itens 4 e 5.
- A versão .exe do pen drive não foi gerada de novo.

## v0.62 (15/12/2026)

Revisão de UX, UI, usabilidade, impressão e acessibilidade feita sobre a v0.61 do GitHub,
com o app rodando num navegador real (Chromium), em computador (1440×900), celular (390×844)
e tema escuro.

### O que foi testado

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

### Correções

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

### Ficou de fora

- O envio real de e-mails (confirmação e nova senha) depende do SMTP próprio no Supabase
  (ver `SUPABASE.md`). O fluxo foi testado com links equivalentes aos do e-mail.
- A versão .exe do pen drive não foi recompilada nem testada com as contas. Ela usa o mesmo
  `index.html`; o link de nova senha recebido por e-mail abre no site, não no pen drive.
- Regras clínicas e doses dos 295 modelos não foram revisadas uma a uma por médico.
