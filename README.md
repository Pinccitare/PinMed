# PinMed

Aplicativo offline para gerar documentos médicos: receitas simples, controle especial,
antimicrobianos, exames laboratoriais e de imagem, encaminhamentos, atestados, requisição de
hemocomponentes (FHEMERON), pacote pré-operatório, APAC e impressos institucionais
(como os da Policlínica Oswaldo Cruz / SESAU-RO).
É um aplicativo web estático centrado em um único arquivo HTML (`index.html`), que roda
diretamente no navegador. Depois do primeiro acesso, funciona sem internet.

No ar: https://pinccitare.github.io/PinMed/

## Recursos principais

- **Documentos e formulários completos**: receitas simples, controle especial (2 vias),
  antimicrobianos (RDC 471/2021), pedidos de exames laboratoriais, montador de **exames de imagem**
  (Raio-X, Ultrassom, Tomografia, Ressonância e Outros), encaminhamentos (incluindo ficha SESAU-RO),
  atestados, **requisição de hemocomponentes (FHEMERON, 2 páginas)**, **pacote pré-operatório
  (5 folhas)**, **APAC / Tomografia** e modelos da Policlínica Oswaldo Cruz (POC).
- **Segurança clínica e alertas**: detecção de alergias (inclusive reação cruzada por classe),
  interações medicamentosas, alertas para **Gestante** e **Lactante**, duplicidade terapêutica,
  regras regulatórias de controle especial (C1/A/B) e antimicrobianos, e conferência pré-impressão.
- **Calculadora pediátrica e protocolos**: cálculo de dose por **Peso (kg)** direto no fluxo de
  prescrição, além de protocolos `[Pediatria]` e `[Urgência / PS]` com filtros rápidos.
- **Evolução que preenche o documento**: cole a evolução na tela inicial, na aba **Evolução** ou no
  próprio formulário, e o PinMed extrai nome, idade, alergias, CID, exames e conduta, sem internet.
- **Produtividade no consultório**: busca na tela inicial com resultados na hora, fila de impressão com otimização 2 por folha A4, busca multi-termo, **Desfazer/Refazer**
  (`Ctrl+Z` / `Ctrl+Shift+Z`) e atalhos de teclado.
- **Conforto visual**: **modo escuro/claro** e modo de conforto noturno do papel na tela
  (mantendo a impressão limpa em fundo branco).
- **PWA offline-first**: instalação como aplicativo no Chrome/Edge com atalhos rápidos no ícone e
  atualização segura em segundo plano (sem interromper uma consulta em andamento).

## Como usar

1. Abra `index.html` no Chrome ou no Edge.
2. Para instalar como aplicativo (PWA, opcional), sirva esta pasta por HTTP/HTTPS, por exemplo:
   ```bash
   python -m http.server 8080
   ```
   e abra `http://localhost:8080`.

As instruções completas para o usuário final estão em `LEIA-ME.txt`.

## Contas de usuário (Supabase Auth)

Desde a v0.62 o acesso é por conta: criar conta, entrar com e-mail e senha, recuperar a senha
por e-mail e definir uma nova senha pelo link recebido. O app usa a API REST do Supabase Auth
direto (sem biblioteca), então continua um único `index.html`.

- Projeto Supabase: `pinmed` (`hhtsbyckqmhionkuamqb`, região São Paulo).
- A chave no código é a **publishable** (pública por definição); a segurança vem das regras de
  acesso (RLS) no banco. Nenhuma chave secreta fica no repositório.
- Tabela `public.profiles` (nome, CRM, e-mail, criado_em, ultimo_acesso), preenchida por gatilho
  ao criar a conta, com RLS: cada usuário lê e atualiza só o próprio perfil.
- Depois do primeiro login com internet, a senha é conferida localmente (hash PBKDF2-SHA256,
  150 mil iterações) para desbloquear offline. Sem contato com o servidor por 30 dias, pede login.
- Os dados do app ficam no `localStorage` separados por conta (`pinmed_v15_<id-da-conta>`).
  Os dados antigos (`pinmed_v15`) vão para a primeira conta que entrar no aparelho.

A configuração que precisa ser feita no painel do Supabase (endereço do site e envio de e-mails)
está em [`SUPABASE.md`](SUPABASE.md).

## Uso em pen drive (opcional)

- **Modo direto (esta pasta)**: basta copiar esta pasta estática para o pen drive e abrir
  `index.html` no Chrome ou no Edge (os dados ficam salvos no navegador do computador em uso;
  use **Configurações > Backup e restauração** para levar seus modelos entre máquinas).
- **Empacotador executável (`PinMed.exe`, externo)**: existe a possibilidade de distribuir o
  PinMed embrulhado em um lançador opcional em Go (`PinMed.exe`), que serve o app localmente em
  `127.0.0.1` em modo aplicativo e armazena os dados ao lado do executável. Esse empacotador é um
  projeto/distribuição externa e **não** faz parte desta pasta web estática.

## Estrutura

| Arquivo | Função |
|---|---|
| `index.html` | O aplicativo completo (HTML, CSS e JavaScript) |
| `sw.js` | Service Worker offline-first (Stale-While-Revalidate e atualização controlada) |
| `manifest.json` | Manifesto PWA (instalação, ícones e atalhos rápidos) |
| `icon.svg` | Ícone vetorial principal |
| `icon-192.png` | Ícone PNG 192×192 |
| `icon-512.png` | Ícone PNG 512×512 |
| `icon-maskable-512.png` | Ícone PNG 512×512 full-bleed em zona segura (maskable para Android/Windows/ChromeOS) |
| `LEIA-ME.txt` | Manual completo do usuário final (médicos e prescritores) |
| `SUPABASE.md` | Configuração do Supabase: endereço do site, SMTP e modelos de e-mail |
| `REVISAO.md` | Revisões gerais: o que foi testado e corrigido |
| `AGENTS.md` | Regras para quem (pessoa ou IA) altera o código |
| `tools/checar.mjs` | Conferência obrigatória antes de publicar |
| `tools/testar.py` | Teste das telas e da impressão de todos os modelos em um navegador real |
| `tools/validar-meds.mjs` | Validação do catálogo e da base ANVISA |
| `.github/workflows/conferir.yml` | Roda a conferência a cada envio ao GitHub |
| `supabase/functions/pinvoice-gemini/` | Função opcional que liga o PinVoice (beta) ao Gemini |
| `supabase/migrations/` | SQL da tabela de perfis, do gatilho de cadastro e da sincronização opcional |
| `README.md` | Documentação técnica do projeto |

## Publicar uma versão nova

Sempre que atualizar o `index.html` ou algum recurso estático, aumente o mesmo número em dois
lugares: `brand-ver` no `index.html` (ex.: `v0.126 beta`) e `CACHE = 'pinmed-v126'` no `sw.js`.
Depois rode a conferência; ela precisa terminar com "Tudo certo para publicar":

```bash
node tools/checar.mjs
```

As cópias instaladas baixam a versão nova em segundo plano e exibem o aviso de atualização sem
interromper uma consulta em andamento.

## Publicar no Git

```bash
git remote add origin <url-do-repositorio>
git branch -M main
git push -u origin main
```

## Privacidade

| Dado | Onde fica |
|---|---|
| Paciente, alergias, evolução, documentos da consulta e fila | Só na memória do aparelho; some ao iniciar nova consulta ou fechar o app |
| Modelos, locais, prescritor e preferências | No navegador do aparelho (`localStorage`), separados por conta |
| Nome, CRM, e-mail, senha (criptografada) e último acesso | Na conta, no Supabase |

- **Modelos salvos** não guardam dados do paciente: ao salvar, o app apaga CNS, nome da mãe, nascimento,
  prontuário, telefone, endereço, resultados e troca o nome por `{paciente}`.
- **Sincronização** (desligada hoje): se a tabela `user_data` for criada no Supabase, modelos, locais,
  prescritor e preferências passam a acompanhar a conta em outros aparelhos. Pacientes nunca são enviados.
- **PinVoice e Melhorar com IA** (beta, só para contas autorizadas): quando o médico aciona, o texto ou
  o áudio da evolução é enviado ao Gemini, do Google. É o único caminho em que conteúdo clínico sai do
  aparelho. Os demais usuários não veem esses botões.
