# Configuração do Supabase (contas do PinMed)

O código e o banco já estão prontos. Faltam três ajustes no painel do Supabase que só podem ser
feitos por quem é dono da conta. Leva uns 10 minutos.

Painel do projeto: https://supabase.com/dashboard/project/hhtsbyckqmhionkuamqb

## 1. Endereço do site (obrigatório para os links de e-mail)

Authentication > URL Configuration

- **Site URL**: `https://pinccitare.github.io/PinMed/`
- **Redirect URLs**, adicione:
  - `https://pinccitare.github.io/PinMed/**`
  - `http://localhost:8080/**` (para testar no computador, opcional)

Sem isso, o link de "Esqueci minha senha" e o de confirmação de cadastro abrem em
`localhost:3000`, que não existe.

## 2. Servidor de e-mail próprio (obrigatório para usuários reais)

O e-mail que vem de fábrica no Supabase só entrega para os e-mails da sua equipe no Supabase e
manda poucas mensagens por hora. Para os médicos receberem confirmação de cadastro e recuperação
de senha, ligue um SMTP próprio.

Jeito mais rápido, com uma conta Gmail:

1. Na conta Google que vai enviar os e-mails, ative a verificação em duas etapas.
2. Crie uma **senha de app** em https://myaccount.google.com/apppasswords (nome: PinMed).
3. No Supabase: Authentication > Emails > SMTP Settings > Enable custom SMTP:
   - Sender email: o Gmail usado
   - Sender name: `PinMed`
   - Host: `smtp.gmail.com`
   - Port: `465`
   - Username: o Gmail usado
   - Password: a senha de app (16 letras, sem espaços)
4. Em Authentication > Rate Limits, suba "Rate limit for sending emails" para pelo menos 30 por hora.

O Gmail aceita até cerca de 500 e-mails por dia. Quando o número de médicos crescer, troque por
um serviço de e-mail transacional (Resend, Brevo ou Amazon SES) com domínio próprio.

**Plano B, se precisar liberar cadastros hoje antes do SMTP:** Authentication > Sign In / Providers >
Email > desligue "Confirm email". As contas passam a entrar direto, sem confirmar o e-mail.
A recuperação de senha continua precisando do SMTP.

## 3. Textos dos e-mails em português

Authentication > Emails > Templates. Cole os textos abaixo.

### Confirm signup

Assunto: `Confirme seu cadastro no PinMed`

```html
<h2>Bem-vindo ao PinMed</h2>
<p>Olá! Para ativar sua conta, confirme seu e-mail no botão abaixo.</p>
<p><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:12px 22px;background:#0062fe;color:#fff;border-radius:10px;text-decoration:none;font-weight:600">Confirmar meu e-mail</a></p>
<p>Se você não criou uma conta no PinMed, ignore esta mensagem.</p>
```

### Reset password

Assunto: `Crie uma senha nova no PinMed`

```html
<h2>Senha nova do PinMed</h2>
<p>Recebemos um pedido para trocar a senha da sua conta. O link vale por 1 hora.</p>
<p><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:12px 22px;background:#0062fe;color:#fff;border-radius:10px;text-decoration:none;font-weight:600">Criar senha nova</a></p>
<p>Se não foi você, ignore esta mensagem. Sua senha continua a mesma.</p>
```

## Ver quem se cadastrou

Authentication > Users mostra todas as contas. A tabela `profiles` (Table Editor) mostra nome,
CRM, data do cadastro e do último acesso.

## O que o app já faz

- Criar conta (nome, CRM opcional, e-mail, senha de 8+ caracteres com letras e números).
- Confirmar o e-mail pelo link e já entrar.
- Entrar, sair da conta e trocar a senha.
- Esqueci minha senha: link por e-mail que abre a tela "Nova senha" no próprio PinMed.
- Link vencido ou já usado: mostra o aviso e oferece pedir outro.
- Desbloquear a tela sem internet depois do primeiro login.
- Mensagens de erro em português para senha errada, e-mail não confirmado, conta já existente,
  excesso de tentativas e falta de internet.
