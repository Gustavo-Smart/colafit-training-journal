# Governança e limites (critério 6, aula 11)

## Dados pessoais que o sistema guarda

Lista também exibida em **Minha conta → Seus dados pessoais** (`src/lib/governanca.ts`).

| Dado | Onde | Para que serve | Quem vê |
| --- | --- | --- | --- |
| E-mail | Supabase Auth | Entrar e recuperar a senha | Só a pessoa |
| Senha | Supabase Auth | Provar que a conta é dela | Ninguém (só hash) |
| Treinos: datas, exercícios, cargas | `registros_treino` | É o diário | Só a pessoa |
| Observações do treino (texto livre) | `registros_treino` | Anotar como foi | Só a pessoa — **sensível** |
| Modelos e ciclo semanal | `modelos_treino`, `ciclo_semanal_dias` | Reaproveitar treinos | Só a pessoa |
| Registro de alterações | `registro_alteracoes` | Mostrar quem mudou o quê | Só a pessoa, só leitura |

Não guardamos: nome, telefone, CPF, localização, peso corporal, fotos da pessoa, dados de pagamento.
O catálogo wger recebe **apenas o termo de busca** (sem identificar a pessoa) e só lê.

**Por que cada dado:** o e-mail serve para entrar e recuperar a senha. Treinos e cargas são o produto. As
observações servem para anotar o treino e aparecem marcadas como sensíveis. O registro prova o que mudou.
Descartamos nome, telefone, peso corporal, fotos e localização: nada no diário usa isso.

## Teto de gasto

R$ 0 além do plano gratuito do Lovable ("Lovable Free, uso gratuito incluído"): o teto é o próprio plano.
Só pagamos se fizermos upgrade. Os créditos da plataforma pagam a IA que construiu o app; o sistema em si
não usa IA, e o banco de um diário tem poucas linhas por treino. O print está no relatório, critério 6.

## Regras da casa (o que o código impõe, com o teste que prova)

| # | Regra | Onde é imposta | Teste | Verificado em |
| --- | --- | --- | --- | --- |
| H1 | Cada pessoa só enxerga e altera os próprios dados | RLS na migração | `governanca.test.ts` + `isolamento_duas_contas.sql` | 2026-12-20 (vitest); SQL no banco real, 10 de 10, em 2026-12-20 |
| H2 | Visitante sem login não lê nada | `revoke ... from anon` + guarda de rota | `governanca.test.ts`, `GuardaAutenticacao.test.tsx` | 2026-12-20 |
| H3 | Registro de alterações não pode ser editado nem apagado por ninguém do app | Sem política de insert/update/delete | `governanca.test.ts` | 2026-12-20 |
| H4 | Chave secreta (`service_role`/`sb_secret_`) nunca roda no navegador | `lerConfigSupabase` recusa e desativa o login | `src/lib/auth/auth.test.ts` | 2026-12-20 |
| H5 | Senha de 8 a 72 caracteres; erro não revela se o e-mail já existe | `validacao.ts`, `erros.ts` | `src/lib/auth/auth.test.ts` | 2026-12-20 |
| H6 | Arquivo importado é entrada não confiável: validado, com limite de 5 MB | `lerBackup` | `src/lib/backup.test.ts` | 2026-12-20 |
| H7 | Dados vindos da nuvem fora do formato são descartados, não exibidos | `mapeamento.ts` | `nuvem.test.ts` | 2026-12-20 |
| H8 | Ao trocar de conta no aparelho, a cópia local da anterior some | `sincronizacao.ts` | `nuvem.test.ts › duas contas` | 2026-12-20 |
| H9 | Backup a cada 7 dias: o app avisa | `backupAtrasado` | `governanca.test.ts` | 2026-12-20 |
| H10 | A pessoa pode excluir a conta e todos os dados | `excluir_minha_conta` | Não testada na nuvem real | — |
| H11 | Só caminhos internos em `?redirecionar=` | `caminho.ts` | `src/lib/auth/auth.test.ts` | 2026-12-20 |

## Sinais da TI

Nenhum sinal apareceu. Conferimos o repositório e o histórico do git em 2026-12-20: não há chave
`service_role` nem `sb_secret_`. O `.env` versionado tem só a URL, o id do projeto e a chave publishable, que é
pública por desenho e fica protegida pela RLS.

## Pontos de atenção

- O app roda no navegador do usuário: o login protege a navegação; o que protege os dados na nuvem é a RLS.
- Os dados que ficam no aparelho (cache local) estão no `localStorage`; ao sair da conta eles são apagados
  (se tudo já subiu). Se houver alterações sem subir, elas ficam no aparelho até a pessoa entrar de novo.
