# Login com Supabase Auth

O ColaFit tem login por e-mail e senha (cadastro, entrar, sair, recuperar e trocar a senha) usando o
Supabase Auth. O login é **opcional por configuração**: sem as variáveis abaixo o app funciona como
sempre (sem tela de login, dados só no aparelho).

## 1. Variáveis de ambiente

| Variável                        | Valor                                                                                 |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | `https://<projeto>.supabase.co`                                                       |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | chave **publishable** (ou `anon`) do projeto. Aceita também `VITE_SUPABASE_ANON_KEY`. |

- Na Lovable, conectar o Supabase (ou Lovable Cloud) já preenche essas variáveis.
- Localmente, copie `.env.example` para `.env` e preencha.
- **Nunca** use a chave `service_role`/`sb_secret_…` aqui: variáveis `VITE_*` vão para o código
  público do app. O app recusa essa chave e desativa o login se a detectar.

## 2. Configuração no painel do Supabase

**Authentication → URL Configuration**

- **Site URL:** o endereço de produção (ex.: `https://colafit.exemplo.com`).
- **Redirect URLs:** adicione `https://colafit.exemplo.com/**` e, para desenvolvimento,
  `http://localhost:*/**`. Sem isso os links de confirmação e de redefinição de senha são recusados.

**Authentication → Providers → Email**

- Mantenha **Confirm email** ligado (recomendado). O app já trata os dois casos: com confirmação mostra
  "Confira seu e-mail"; sem ela entra direto.
- Em **Password**, defina o mínimo em 8 caracteres (igual ao app) e considere exigir
  "leaked password protection".

**Authentication → Email Templates**: traduza os e-mails (Confirm signup, Reset password) para
português. Os links já apontam para `/entrar` (confirmação) e `/redefinir` (nova senha).

**Authentication → Rate Limits**: mantenha os padrões; o app mostra mensagens claras para
"muitas tentativas".

## 3. Como funciona no app

| Rota         | Quem acessa              | O que faz                                                            |
| ------------ | ------------------------ | -------------------------------------------------------------------- |
| `/entrar`    | visitantes               | Entrar e criar conta. Logado, vai para `/`.                          |
| `/recuperar` | visitantes               | Pede o e-mail de redefinição (resposta igual exista ou não a conta). |
| `/redefinir` | link do e-mail ou logado | Define a nova senha. Sem sessão mostra "link inválido".              |
| `/conta`     | logados                  | Mostra o e-mail, altera a senha e sai.                               |
| demais rotas | logados                  | Sem sessão, redireciona para `/entrar?redirecionar=<rota>`.          |

Detalhes de segurança e robustez:

- Só caminhos internos são aceitos em `?redirecionar=` (bloqueia `//site.com`, `https://…` etc.).
- Mensagens de erro são traduzidas; o texto técnico do servidor nunca aparece na tela.
- Cadastro e recuperação respondem igual para e-mails existentes e inexistentes (não revela contas).
- Sair encerra só este aparelho (`signOut({ scope: "local" })`) e funciona sem internet.
- **Offline:** a sessão fica no `localStorage` (`colafit:auth`). Com o token vencido e sem rede, o app
  mantém o usuário entrando para o treino não ser bloqueado; o token é renovado quando a rede volta.
- O fluxo é o padrão (implícito) do `supabase-js`, que funciona quando o link do e-mail abre num
  navegador diferente do app instalado (PWA). O token da URL é removido da barra de endereço.
- A biblioteca do Supabase só é carregada se o login estiver configurado.

## 4. Limitações atuais (próximas etapas)

- **Treinos ligados à conta:** com o login configurado, os treinos, modelos e ciclo são espelhados no Supabase
  (tabelas com `user_id` + Row Level Security) e o aparelho esquece os dados ao sair ou ao trocar de conta.
  Veja `docs/acesso-e-dados.md`. Conflito entre dois aparelhos: vale a última alteração enviada.
- Sem login social (Google/Apple) por enquanto.
- O login protege a **navegação**; os dados na nuvem são protegidos pela RLS. A cópia local (cache) fica no
  `localStorage` enquanto a conta estiver logada: quem tem o aparelho desbloqueado pode lê-la.
