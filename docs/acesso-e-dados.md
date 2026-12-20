# Banco de dados e acesso (critério 2, aula 07)

Fonte: `supabase/migrations/20261220120000_colafit_nuvem.sql`. Teste das duas contas:
`supabase/tests/isolamento_duas_contas.sql`. Checagem automática da migração: `src/lib/governanca.test.ts`.

## Tabelas

| Tabela | O que guarda | Chave | Coluna dona |
| --- | --- | --- | --- |
| `registros_treino` | Um treino por data: grupos, foco, exercícios (com cargas), observações | `(user_id, data)` | `user_id` |
| `modelos_treino` | Modelos reutilizáveis (só o plano, sem cargas) | `(user_id, id)` | `user_id` |
| `ciclo_semanal_dias` | Os 7 dias do ciclo semanal | `(user_id, dia_semana)` | `user_id` |
| `registro_alteracoes` | Quem mudou o quê e quando, com cópia de antes e depois | `id` | `user_id` |

As contas (e-mail e senha) ficam no Supabase Auth (`auth.users`); as tabelas acima ligam a ela com
`on delete cascade`.

## Tabela de acesso

Dono = a conta cujo `auth.uid()` é igual à coluna `user_id` da linha. A regra vale no banco (RLS):
esconder um botão na tela não é a proteção.

| Papel | `registros_treino` | `modelos_treino` | `ciclo_semanal_dias` | `registro_alteracoes` |
| --- | --- | --- | --- | --- |
| Visitante (sem login, `anon`) | nada | nada | nada | nada |
| Usuário logado, dono da linha | ler, criar, alterar, apagar | ler, criar, alterar, apagar | ler, criar, alterar, apagar | **só ler** |
| Usuário logado, linha de outra conta | nada (a linha não aparece) | nada | nada | nada |
| Gatilho do banco (`registrar_alteracao`) | — | — | — | grava (única forma de escrever) |
| Painel / chave de servidor | fora do app; a chave de servidor **nunca** vai para o navegador (o app recusa `service_role`) | | | |

Outras travas: limites de tamanho por coluna (`check`), `user_id` com `default auth.uid()` e política de
`insert` que exige `user_id = auth.uid()` (ninguém grava em nome de outra conta), função
`excluir_minha_conta` liberada só para quem está logado.

## Dado mais sensível

As **observações do treino** (texto livre: pode ter dor, lesão, assunto de saúde) e a cópia de antes e
depois no registro de alterações. Quem vê: só o dono.

## Teste com duas contas

1. No SQL Editor do Supabase/Lovable Cloud, cole `supabase/tests/isolamento_duas_contas.sql` e rode. Tudo
   acontece numa transação que termina em `ROLLBACK`. Cada linha deve dizer `PASSOU`.
2. Pelo app: entre com a conta A, registre um treino; saia; entre com a conta B. B não vê o treino de A
   nem no calendário, nem no histórico, nem no registro de alterações.
3. No aparelho, o teste automatizado `nuvem.test.ts › duas contas no mesmo aparelho` cobre a troca de
   conta sem vazamento.

## Aplicar a migração

O arquivo está em `supabase/migrations/`. Ele só vale depois de aplicado ao banco: no Lovable Cloud, abra
o projeto e confirme a migração pendente (ou rode o arquivo no SQL Editor). **[FALTA: confirmar que foi
aplicada e colar o print das tabelas]**.

## Por que assim — as escolhas são suas

> **[FALTA]** Por que dividiu os dados nestas tabelas? Por que cada papel pode fazer só isso? Qual é o dado
> mais sensível e quem pode vê-lo?
>
> Escolhas que o código mostra _(deduzi)_, para você confirmar o porquê de cada uma:
>
> - `registro_alteracoes` é só leitura até para o dono. O que você descartou: deixar o dono apagar o próprio registro?
> - Chave de `registros_treino` é `(user_id, data)`, não um `id`. Descartou o quê?
> - Só existem dois papéis na prática (visitante e dono). Descartou ter "treinador" ou "admin" vendo dados de outros?
