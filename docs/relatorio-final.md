# Relatório final — Faixa Marrom (aula 12)

**Sistema:** ColaFit — Diário de Treino  **Autor:** **[FALTA]**  **Dupla:** **[FALTA]**
**Link do sistema no ar:** **[FALTA: link publicado]**
**Contas de teste:** **[FALTA: e-mails das duas contas; não escreva senhas aqui]**

> Como ler este rascunho. Tudo em "Mostro" vem do projeto e foi conferido. Cada "Explico" traz as escolhas que
> o código mostra e o que provavelmente foi descartado, marcadas _(deduzi)_. **Os porquês são seus**: troque os
> `[FALTA]` pelas suas palavras. Um porquê que serve para qualquer sistema ("é mais seguro") não vale; use o
> teste do PDF (troque de sistema; se a frase continua valendo, ainda não explica o seu).
> Onde entra prova, escrevi `[COLE O PRINT]`.

---

## Critério 1 — Requisitos (aula 06)

**Mostro**
- Link da spec: **[FALTA]**. Requisitos com critério de aceite: `docs/requisitos.md` (R1 a R13).
- Telas: Início, Planejar, Treino ao vivo, Histórico, Registro de alterações, Versões, Minha conta.
- Fora desta versão: IA, treinador/compartilhamento, RPE e 1RM, login social, CSV/PDF, conflito fino entre aparelhos.

**Explico**
- Por que estas telas, e nesta ordem? **[FALTA]**
- De onde saiu cada regra com número (um treino por data, 7 dias do ciclo, limites de carga 0–1000 kg)? **[FALTA]**
- O que cortou, e por quê? Escolha que o código mostra _(deduzi)_: nada de treinador/compartilhamento. **[FALTA: o porquê]**

## Critério 2 — Banco de dados e acesso (aula 07)

**Mostro**
- Tabelas e o que cada uma guarda: `docs/acesso-e-dados.md` (4 tabelas).
- Tabela de acesso, papel por papel, com a coluna dona (`user_id`): `docs/acesso-e-dados.md`.
- Teste com duas contas: `supabase/tests/isolamento_duas_contas.sql` **[COLE O PRINT do resultado]** e
  `nuvem.test.ts › duas contas no mesmo aparelho` (passou em 2026-12-20).

**Explico**
- Por que dividiu os dados nestas tabelas? **[FALTA]**
- Por que cada papel pode fazer só isso? _(deduzi)_ Dono lê e escreve; visitante nada; ninguém edita o registro. **[FALTA: o porquê]**
- Dado mais sensível e quem vê: as **observações do treino** (texto livre, pode ter assunto de saúde); só o dono.
- Prova: **[FALTA: a sua dupla abriu algo de outra conta e foi barrada?]**

## Critério 3 — Registro, versionamento e backup (aula 08)

**Mostro**
- **Registro** — tela `/registro` com uma alteração e uma exclusão **[COLE O PRINT]**. O banco anota por gatilho
  cada criação, mudança e exclusão em treinos, modelos e ciclo, com a cópia de antes e depois.
- **Versionamento** — tela `/versoes`: `v1.0.0 faixa-marrom` (atual) e `v0.4.0 catalogo-e-cargas` (ponto de retorno).
  Marque com `git tag -a v1.0.0-faixa-marrom -m "Faixa Marrom" <commit>` **[COLE O PRINT da lista de tags]**.
- **Backup** — Histórico → Exportar gera `colafit-backup-AAAA-MM-DD.json` **[COLE O PRINT do arquivo guardado fora]**.
  O app avisa quando passam 7 dias sem backup.

**Explico**
- Quais mudanças o sistema registra, e quais ficaram de fora? Registra: criar, alterar, apagar em 3 tabelas.
  Fora _(deduzi)_: leituras, logins e trocas de senha (ficam no Auth). **[FALTA: por quê]**
- Quem vê o registro, e por quê? Só o dono, só leitura. **[FALTA: o porquê]**
- Em que momentos marca uma versão? **[FALTA]** Se quebrasse hoje, voltaria para qual? O código indica `v0.4.0` **[FALTA: confirme e diga por quê]**
- De quanto em quanto tempo copia? O app lembra a cada 7 dias **[FALTA: por quê 7]**. Onde a cópia fica e quem pode abrir? **[FALTA]**
- Lembrete honesto: a versão volta o **sistema**, não os dados; o backup volta os **dados**.

## Critério 4 — Inteligência (opcional)

**Não implementei IA — caminho 1: justificar** _(rascunho; confirme que é isso)_

- Onde poderia entrar: sugerir o treino do dia ou resumir as observações. **[FALTA]**
- Por que não vale a pena _(deduzi)_: o sistema é formulário e catálogo: grupos, séries, repetições e cargas são
  números e listas. A sugestão já é uma regra determinística (`sugestoes.ts`: biblioteca 6×9 e alocação por peso).
  **[FALTA: seu motivo, com suas palavras]**
- O que faz o trabalho no lugar: regras puras em `src/lib/dominio/`. Dão sempre o mesmo resultado e custam zero.

## Critério 5 — Integrações (opcional)

**Mostro**
- Mapa: **API wger** (catálogo de exercícios, somente leitura, sem chave), na folha "Buscar no catálogo wger" do editor de treino.
  Documentada no README (seção "Catálogo de exercícios").
- Print da busca funcionando **[COLE O PRINT]**.
- Tabela do teste: `src/lib/wger/*.test.ts` (config, cliente, catálogo, foto) passaram em 2026-12-20.

| Cenário | Resultado esperado | Resultado |
| --- | --- | --- |
| wger responde | Lista em português com foto e músculos | **[FALTA: print]** |
| wger fora do ar, cache existe | Usa o cache vencido como reserva | `cliente.test.ts` passou |
| wger fora do ar, sem cache | A folha mostra o erro; o editor segue funcionando | **[FALTA: confirmar na tela]** |
| Sem internet | Aviso de offline; o app continua | **[FALTA: confirmar na tela]** |

**Explico**
- Por que este serviço, e não outro? **[FALTA]**
- Por que API (leitura pública), e não webhook ou MCP? _(deduzi)_ Só ler um catálogo; nada a notificar. **[FALTA: o porquê]**
- O que faz quando o serviço não responde? O app usa o cache local (válido por 7 dias, com reserva vencida) e o resto não depende dele.

## Critério 6 — Governança e limites (aula 11)

**Mostro**
- Dados pessoais que o sistema guarda: `docs/regras-da-casa.md` e a tela **Minha conta → Seus dados pessoais**.
- Print do teto de gasto ligado: **[COLE O PRINT]** (valor: **[FALTA]**).
- Regras da casa, com teste e data: `docs/regras-da-casa.md` (H1 a H11).

**Explico**
- Por que o sistema precisa de cada dado pessoal? **[FALTA]** Algum dado você escolheu não guardar? **[FALTA]**
- Por que esse valor de teto? **[FALTA]**
- Algum sinal da TI apareceu? O que fez? **[FALTA]**

## Critério 7 — Testes

**Mostro** — `docs/testes.md`
- Automatizados do código: 901 testes antes e 951 depois, todos passando em 2026-12-20.
- Os da dupla: **[FALTA: preencher a tabela da seção 3]**
- Claude no Chrome e bateria da aula 11: **[FALTA: preencher a seção 4]**
- O SQL de duas contas ainda **[FALTA rodar]**.

**Explico** — para cada falha: o que aconteceu, o que mudou, e o resultado do teste repetido. **[FALTA: depende dos testes reais]**

## Critério 8 — Sistema no ar

**Mostro**
- Link: **[FALTA]**. Duas contas de teste: **[FALTA]** (com uma conta só, quem corrige não veria o isolamento).
- Tarefa principal do começo ao fim: (1) criar conta e entrar; (2) Planejar → registrar treino do dia; (3) Treino
  ao vivo → anotar carga e repetições por série; (4) Histórico → ver o treino, exportar backup; (5) Registro →
  ver a criação e uma exclusão; (6) Sair e entrar com a outra conta: não vê nada da primeira.
- Condições que valem mais que a nota: o link abre; nada exposto sem login (guarda de rota + RLS) e nenhuma
  chave secreta na página (o app recusa `service_role`).

**Explico**
- Por que estas duas contas de teste? **[FALTA]**

---

## Pendências antes de entregar

1. Aplicar a migração `supabase/migrations/20261220120000_colafit_nuvem.sql` ao banco (Lovable Cloud) e rodar o SQL de duas contas.
2. Publicar o app e conferir o fluxo com duas contas reais.
3. Ligar o teto de gasto no painel da plataforma e tirar o print.
4. Fazer o teste da dupla e a bateria da aula 11; preencher `docs/testes.md`.
5. Marcar a versão no git (`git tag -a ...`) e tirar os prints.
6. Escrever os porquês (`[FALTA]`) com as suas palavras.
