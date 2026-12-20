-- ColaFit — dados na nuvem, por usuário.
--
-- Quatro tabelas:
--   registros_treino    um treino por data (RN-07), do dono
--   modelos_treino      modelos reutilizáveis, do dono
--   ciclo_semanal_dias  os 7 dias do ciclo semanal, do dono
--   registro_alteracoes quem mudou o quê e quando (só leitura para o usuário)
--
-- Regra de acesso (RLS): cada linha tem a coluna dona `user_id` e só o dono a enxerga ou
-- altera. Visitante (anon) não tem acesso a nada. O registro de alterações é gravado por
-- gatilho e o usuário só consegue LER as próprias linhas (sem insert/update/delete).
-- Veja docs/acesso-e-dados.md.

-- ---------------------------------------------------------------------------
-- Tabelas de dados
-- ---------------------------------------------------------------------------

create table public.registros_treino (
  user_id           uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  data              date        not null,
  id                text        not null check (char_length(id) between 1 and 100),
  grupos_musculares text[]      not null default '{}' check (cardinality(grupos_musculares) <= 9),
  foco              text        not null check (
    foco in ('geral', 'emagrecimento', 'hipertrofia', 'forca', 'resistencia', 'mobilidade', 'personalizado')
  ),
  exercicios        jsonb       not null default '[]'
    check (jsonb_typeof(exercicios) = 'array' and jsonb_array_length(exercicios) <= 100),
  observacoes       text        not null default '' check (char_length(observacoes) <= 5000),
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now(),
  primary key (user_id, data)
);

create table public.modelos_treino (
  user_id           uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id                text        not null check (char_length(id) between 1 and 100),
  nome              text        not null check (char_length(nome) between 1 and 200),
  grupos_musculares text[]      not null default '{}' check (cardinality(grupos_musculares) <= 9),
  exercicios        jsonb       not null default '[]'
    check (jsonb_typeof(exercicios) = 'array' and jsonb_array_length(exercicios) <= 100),
  criado_em         timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.ciclo_semanal_dias (
  user_id           uuid     not null default auth.uid() references auth.users (id) on delete cascade,
  dia_semana        smallint not null check (dia_semana between 0 and 6),
  tipo              text     not null check (tipo in ('treino', 'descanso')),
  grupos_musculares text[]   not null default '{}' check (cardinality(grupos_musculares) <= 9),
  foco              text     not null check (
    foco in ('geral', 'emagrecimento', 'hipertrofia', 'forca', 'resistencia', 'mobilidade', 'personalizado')
  ),
  modelo_id         text     check (modelo_id is null or char_length(modelo_id) <= 100),
  primary key (user_id, dia_semana)
);

-- Registro de alterações: sem chave estrangeira de propósito. Ao excluir a conta o gatilho
-- ainda tenta gravar (e é silenciado por `colafit.excluindo_conta`); sem FK nada trava.
create table public.registro_alteracoes (
  id        bigint generated always as identity primary key,
  user_id   uuid        not null,
  feito_por uuid        default auth.uid(),
  tabela    text        not null,
  operacao  text        not null check (operacao in ('INSERT', 'UPDATE', 'DELETE')),
  chave     text        not null,
  resumo    text        not null,
  antes     jsonb,
  depois    jsonb,
  feito_em  timestamptz not null default now()
);

create index registro_alteracoes_dono_idx on public.registro_alteracoes (user_id, feito_em desc);

-- ---------------------------------------------------------------------------
-- Registro de alterações (gatilho)
-- ---------------------------------------------------------------------------

create or replace function public.registrar_alteracao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  linha  jsonb;
  antes  jsonb;
  depois jsonb;
  chave  text;
  resumo text;
begin
  -- Exclusão de conta: os dados somem de vez e não geram registro.
  if current_setting('colafit.excluindo_conta', true) = '1' then
    return null;
  end if;

  if tg_op = 'DELETE' then
    antes := to_jsonb(old);
    linha := antes;
  elsif tg_op = 'UPDATE' then
    antes := to_jsonb(old);
    depois := to_jsonb(new);
    -- Um "upsert" que não muda nada não é uma alteração.
    if antes = depois then
      return null;
    end if;
    linha := depois;
  else
    depois := to_jsonb(new);
    linha := depois;
  end if;

  if tg_table_name = 'registros_treino' then
    chave := linha ->> 'data';
    resumo := format(
      'Treino de %s (%s)',
      to_char((linha ->> 'data')::date, 'DD/MM/YYYY'),
      coalesce(nullif(array_to_string(array(select jsonb_array_elements_text(linha -> 'grupos_musculares')), ', '), ''), 'sem grupo')
    );
  elsif tg_table_name = 'modelos_treino' then
    chave := linha ->> 'id';
    resumo := format('Modelo "%s"', linha ->> 'nome');
  else
    chave := linha ->> 'dia_semana';
    resumo := format('Ciclo semanal, dia %s', linha ->> 'dia_semana');
  end if;

  insert into public.registro_alteracoes (user_id, tabela, operacao, chave, resumo, antes, depois)
  values ((linha ->> 'user_id')::uuid, tg_table_name, tg_op, chave, resumo, antes, depois);

  return null;
end;
$$;

revoke all on function public.registrar_alteracao() from public, anon, authenticated;

create trigger registros_treino_registro
  after insert or update or delete on public.registros_treino
  for each row execute function public.registrar_alteracao();

create trigger modelos_treino_registro
  after insert or update or delete on public.modelos_treino
  for each row execute function public.registrar_alteracao();

create trigger ciclo_semanal_dias_registro
  after insert or update or delete on public.ciclo_semanal_dias
  for each row execute function public.registrar_alteracao();

-- ---------------------------------------------------------------------------
-- Acesso (RLS): só o dono
-- ---------------------------------------------------------------------------

alter table public.registros_treino    enable row level security;
alter table public.modelos_treino      enable row level security;
alter table public.ciclo_semanal_dias  enable row level security;
alter table public.registro_alteracoes enable row level security;

-- Visitante sem login não toca em nada.
revoke all on public.registros_treino, public.modelos_treino,
              public.ciclo_semanal_dias, public.registro_alteracoes from anon;

-- Usuário logado: lê e escreve os dados; no registro, só lê.
revoke all on public.registros_treino, public.modelos_treino,
              public.ciclo_semanal_dias, public.registro_alteracoes from authenticated;
grant select, insert, update, delete on public.registros_treino   to authenticated;
grant select, insert, update, delete on public.modelos_treino     to authenticated;
grant select, insert, update, delete on public.ciclo_semanal_dias to authenticated;
grant select on public.registro_alteracoes to authenticated;

create policy "dono le os proprios treinos" on public.registros_treino
  for select to authenticated using (user_id = (select auth.uid()));
create policy "dono cria os proprios treinos" on public.registros_treino
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "dono altera os proprios treinos" on public.registros_treino
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono apaga os proprios treinos" on public.registros_treino
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "dono le os proprios modelos" on public.modelos_treino
  for select to authenticated using (user_id = (select auth.uid()));
create policy "dono cria os proprios modelos" on public.modelos_treino
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "dono altera os proprios modelos" on public.modelos_treino
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono apaga os proprios modelos" on public.modelos_treino
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "dono le o proprio ciclo" on public.ciclo_semanal_dias
  for select to authenticated using (user_id = (select auth.uid()));
create policy "dono cria o proprio ciclo" on public.ciclo_semanal_dias
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "dono altera o proprio ciclo" on public.ciclo_semanal_dias
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono apaga o proprio ciclo" on public.ciclo_semanal_dias
  for delete to authenticated using (user_id = (select auth.uid()));

-- Registro de alterações: apenas leitura das próprias linhas. Sem política de
-- insert/update/delete, ninguém (nem o dono) apaga ou edita o que foi anotado.
create policy "dono le o proprio registro" on public.registro_alteracoes
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Excluir a própria conta e todos os dados (LGPD: eliminação a pedido do titular)
-- ---------------------------------------------------------------------------

create or replace function public.excluir_minha_conta()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  dono uuid := auth.uid();
begin
  if dono is null then
    raise exception 'Não autenticado' using errcode = '28000';
  end if;

  perform set_config('colafit.excluindo_conta', '1', true);
  delete from public.registro_alteracoes where user_id = dono;
  -- As tabelas de dados saem junto (on delete cascade).
  delete from auth.users where id = dono;
end;
$$;

revoke all on function public.excluir_minha_conta() from public, anon;
grant execute on function public.excluir_minha_conta() to authenticated;
