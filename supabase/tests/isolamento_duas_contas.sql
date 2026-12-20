-- Teste de isolamento entre duas contas (critério 2 do relatório).
--
-- Como rodar: Supabase / Lovable Cloud → SQL Editor → cole tudo e execute.
-- Tudo roda dentro de uma transação que termina em ROLLBACK: não sobra nada no banco.
-- Cada linha "RESULTADO" deve dizer PASSOU. Se alguma disser FALHOU, a regra de acesso quebrou.

begin;

-- Duas contas de mentira (só existem dentro desta transação).
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values
  ('aaaaaaaa-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'conta-a@teste.local', '', now(), now()),
  ('bbbbbbbb-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'conta-b@teste.local', '', now(), now());

create temporary table resultados (teste text, resultado text) on commit drop;
grant all on resultados to authenticated, anon;

-- ---------------------------------------------------------------- Conta A grava
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a","role":"authenticated"}', true);

insert into public.registros_treino (data, id, grupos_musculares, foco, exercicios, observacoes)
values ('2026-12-20', 'treino-da-a', '{Peito}', 'geral', '[{"nome":"Supino","series":"3","repeticoes":"10"}]', 'observação privada da A');

insert into resultados
select 'A enxerga o próprio treino',
       case when (select count(*) from public.registros_treino) = 1 then 'PASSOU' else 'FALHOU' end;

-- ---------------------------------------------------------------- Conta B tenta ler / mexer
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b","role":"authenticated"}', true);

insert into resultados
select 'B NÃO enxerga o treino da A',
       case when (select count(*) from public.registros_treino) = 0 then 'PASSOU' else 'FALHOU' end;

insert into resultados
select 'B NÃO enxerga o registro de alterações da A',
       case when (select count(*) from public.registro_alteracoes) = 0 then 'PASSOU' else 'FALHOU' end;

-- B tenta apagar e alterar o treino da A: 0 linhas afetadas (a política esconde a linha).
do $$
declare n int;
begin
  delete from public.registros_treino where data = '2026-12-20';
  get diagnostics n = row_count;
  insert into resultados values ('B NÃO apaga o treino da A', case when n = 0 then 'PASSOU' else 'FALHOU' end);

  update public.registros_treino set observacoes = 'invadido' where data = '2026-12-20';
  get diagnostics n = row_count;
  insert into resultados values ('B NÃO altera o treino da A', case when n = 0 then 'PASSOU' else 'FALHOU' end);
end $$;

-- B tenta gravar um treino em nome da A: a política de insert barra.
do $$
begin
  begin
    insert into public.registros_treino (user_id, data, id, foco)
    values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-12-21', 'forjado', 'geral');
    insert into resultados values ('B NÃO grava em nome da A', 'FALHOU');
  exception when insufficient_privilege or check_violation then
    insert into resultados values ('B NÃO grava em nome da A', 'PASSOU');
  end;
end $$;

-- ---------------------------------------------------------------- Registro é só leitura (conta A)
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a","role":"authenticated"}', true);

insert into resultados
select 'A vê no registro a própria inclusão',
       case when (select count(*) from public.registro_alteracoes where operacao = 'INSERT') = 1 then 'PASSOU' else 'FALHOU' end;

do $$
begin
  begin
    delete from public.registro_alteracoes;
    insert into resultados values ('A NÃO apaga o registro de alterações', 'FALHOU');
  exception when insufficient_privilege then
    insert into resultados values ('A NÃO apaga o registro de alterações', 'PASSOU');
  end;
end $$;

-- Uma exclusão também fica registrada.
delete from public.registros_treino where data = '2026-12-20';
insert into resultados
select 'A exclusão ficou registrada',
       case when (select count(*) from public.registro_alteracoes where operacao = 'DELETE') = 1 then 'PASSOU' else 'FALHOU' end;

-- ---------------------------------------------------------------- Visitante sem login
reset role;
set local role anon;
do $$
begin
  begin
    perform count(*) from public.registros_treino;
    insert into resultados values ('Visitante NÃO lê treinos', 'FALHOU');
  exception when insufficient_privilege then
    insert into resultados values ('Visitante NÃO lê treinos', 'PASSOU');
  end;
end $$;

reset role;
select teste as "RESULTADO", resultado from resultados order by 1;

rollback;
