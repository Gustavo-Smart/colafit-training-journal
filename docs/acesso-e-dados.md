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

O arquivo está em `supabase/migrations/`. A migração foi aplicada ao Lovable Cloud: o teste de duas
contas rodou nele em 2026-12-20 e deu 10 de 10 PASSOU (`docs/testes.md`, seção 2).

## Por que assim

- **Quatro tabelas, não uma.** Três espelham as entidades que o app já tinha. A quarta, o registro, tem regra
  própria: o dono lê e ninguém edita. Descartei uma tabela única, porque misturaria dado editável com dado
  imutável.
- **Só dois papéis, visitante e dono.** O visitante não precisa de nada. O dono lê e escreve o próprio diário.
  Descartei um papel de treinador ou administrador que visse dado alheio.
- **Registro só de leitura.** Se alguém pudesse editá-lo, ele deixaria de provar o que mudou.
- **Dado mais sensível.** As observações do treino, que são texto livre e podem falar de saúde. Só o dono vê.
