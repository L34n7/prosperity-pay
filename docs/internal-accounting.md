# Contabilidade interna — Prosperity Pay

Este módulo é exclusivo do administrador da plataforma em `/contabilidade`. É um **livro-caixa de gestão**, independente do saldo dos produtores, pagamentos, saques, comissões e das alocações do gateway. Não sincroniza bancos e não movimenta dinheiro de verdade.

## Bancos e caixas

- **Banco** representa a instituição/conta real (Inter, Mercado Pago, Sicredi).
- **Caixa** representa o responsável interno pelos valores (Leandro, CRM, Lucas, Sonia, Prosperity Pay), identificado como pessoa física ou jurídica.
- **Origem** categoriza a despesa ou receita (Cartão Inter, Internet etc.). A origem **não** é o banco de pagamento.
- Cada lançamento registra banco + caixa e opcionalmente origem. O banco agrega os saldos de todos os caixas; um caixa agrega seus saldos mantidos em vários bancos.
- A estrutura inicial sugerida cadastra três bancos e cinco caixas **sem quaisquer valores fictícios**. É possível cadastrar outros, renomear e arquivar bancos/caixas sem apagar o histórico.

## Planilha mensal e contas parceladas

A tela inicial abre a aba **Planilha de contas**. Ela funciona como uma relação mensal de contas, com uma linha por parcela, origem, banco, caixa, vencimento, valor, situação e ações para pagar/editar/excluir. A aba **Saldos por banco e caixa** mostra uma grade de bancos × caixas; clicar na célula permite cadastrar saldo inicial ou aporte para aquela combinação. A aba **Entradas e transferências** mostra os lançamentos internos sem misturá-los com a relação de despesas.

Ao registrar uma conta, **Quantidade total de parcelas** e **Parcela que está cadastrando** permitem começar no meio do parcelamento. Exemplo: parcela **2 de 5** com vencimento em novembro de 2026 insere quatro linhas: 2/5 novembro de 2026, 3/5 dezembro de 2026, 4/5 janeiro de 2027 e 5/5 fevereiro de 2027. As parcelas posteriores são criadas como pendentes, na mesma data de vencimento de cada mês (ajustada para o último dia quando necessário). O valor é considerado **por parcela**, não o valor total da compra. A primeira parcela respeita a situação selecionada. Cada linha pode ser quitada ou ajustada independentemente. O grupo é criado em uma única inserção transacional, inclusive nos meses futuros. Não são usados agendadores, jobs ou crons para gerar as demais parcelas.

No modal **Saldo inicial / aporte**, o campo **Data e hora da movimentação** é opcional. Em branco, registra o instante atual no horário de Brasília. Se for fornecido, esse instante é preservado para fins de auditoria; a competência é o mês da data informada. Outros lançamentos pagos também registram `movement_at` ao efetivar, independentemente do registro `created_at`.

Bancos e caixas podem ser **excluídos** se nunca tiverem lançamentos vinculados, respeitando as chaves estrangeiras. Se possuem histórico, a exclusão é bloqueada para proteger os saldos e o usuário deve **desativá-los**.

## Tipos de lançamento

1. **Saldo inicial / aporte**: crédito efetivo no banco e no caixa; use para registrar o dinheiro que já existe quando começar a controlar.
2. **Entrada**: receita manual efetivada (não importa vendas automaticamente).
3. **Conta / despesa**: pendente ou paga. Pendente entra em *contas a pagar*, mas não deduz o saldo; paga deduz o valor do banco e do caixa selecionados.
4. **Transferência**: debita banco/caixa de origem e credita banco/caixa de destino em um único registro. Quando o banco é o mesmo, o saldo bancário não muda.

Exemplo: Inter com R$ 1.000 atribuídos ao caixa Leandro e R$ 1.000 ao caixa CRM possui saldo bancário de R$ 2.000. Pagar Mercado Livre (R$ 300, origem Cartão Inter, caixa Leandro) e Vercel (R$ 600, origem Cartão Inter, caixa CRM) deixa R$ 700 no caixa Leandro, R$ 400 no CRM e R$ 1.100 no banco Inter. Pagar Linkspeed (R$ 100, origem Internet, caixa Leandro, banco Inter) reduz o caixa Leandro a R$ 600 e o saldo bancário a R$ 1.000.

## Competência, vencimentos e fechamento

- A contabilidade deste módulo segue **regime de caixa**. Para lançamentos efetivados, o mês é o da **data do pagamento/movimentação**. Para contas pendentes, o mês é o do **vencimento**.
- Se uma conta vencida for paga em outro mês, o lançamento é movido para o mês efetivo do pagamento, preservando o vencimento original.
- O saldo anterior transporta automaticamente o acumulado de meses anteriores. O saldo consolidado apresenta a posição ao final do mês filtrado.
- **Fechar mês** impede inclusões, alterações e exclusões no período. O banco bloqueia o fechamento se houver contas pendentes do mês. Quite ou reprograme essas contas antes de encerrar. É possível reabrir manualmente.
- A exportação CSV usa a competência selecionada e pode ser importada em uma planilha.

## Segurança e limites

Os dados ficam em tabelas `finance_*` com RLS e acesso apenas ao próprio usuário administrador da plataforma. As referências banco/caixa/origem são validadas por chaves estrangeiras compostas, o que impede associação a registros de outro dono. Ações de edição em mês fechado são bloqueadas por *triggers* transacionais, inclusive fora da interface.

Este é um **controle gerencial manual de saldos**, não uma integração Open Finance, não substitui demonstrações contábeis oficiais e não deve ser tratado como conciliação bancária automática.


## Fluxo de caixa projetado e cartões (novembro de 2026)

A navegação começa em **Fluxo de caixa** e inclui **Planilha de contas**, **Faturas de cartões**, **Saldos por banco e caixa** e **Entradas e transferências**. O filtro de competência continua disponível, mas a projeção sempre parte do dia real corrente, em horário de São Paulo.

### Duas camadas de dinheiro
- **Saldo real:** entradas e aportes efetivados, transferências reais entre bancos/caixas, pagamentos diretos, recebimentos previstos confirmados e pagamentos de fatura registrados.
- **Saldo projetado:** saldo real + recebimentos previstos (ainda não realizados) − contas bancárias pendentes − faturas líquidas por vencer. Mostrar projeção não registra dinheiro no banco; previsões em atraso aparecem no dia de hoje com aviso. A previsão pode ser vista por banco, por caixa e em horizontes de 15/30/60/90/120 dias.
- Alertas de insuficiência devem ser interpretados **por caixa**. Dinheiro reservado a Lucas ou Leandro não é disponível para pagamentos do CRM; para alterar titularidade, registre uma transferência real e documentada.

### Cartões não são contas bancárias

Os cartões **Inter, Mercado Pago, Carrefour, Sicredi e Bradesco** possuem cadastro e vencimento independentes (7, 9, 10, 5, 10, respectivamente). Inter e Mercado Pago são também bancos reais ativos, mas seus cartões ficam em outra entidade. Os pseudo-bancos legados dos cartões permanecem arquivados somente para integridade das referências antigas, sem aparecer como bancos reais disponíveis na grade de saldos.

Os 138 lançamentos já importados foram associados a seus respectivos cartões via `finance_entries.card_id` sem apagar dados ou gerar saídas de caixa. As compras continuam pendentes enquanto obrigações; elas não podem ser marcadas como pagas individualmente. A **fatura** agrupa compras por cartão, mês e caixa, admite créditos e débitos de ajuste, e um ou mais pagamentos parciais, que são os únicos débitos efetivos da conta bancária. É possível pagar com Inter ou Mercado Pago e escolher o caixa dono da obrigação. Um pagamento de fatura recebe token de idempotência, é protegido por competência fechada e não pode ultrapassar o saldo da fatura do caixa. Para corrigir pagamento, use **Estornar** e registre o correto; a operação original deixa de abater o banco.

A fatura de novembro do cartão Inter possui R$ 3.037,26 em compras e R$ 503,76 em créditos/abatimentos, portanto projeção líquida de R$ 2.533,50, antes de pagamentos posteriores. O extrato Bradesco estava em aberto; não presumir que o valor dos lançamentos detalhados corresponda ao total final.

**Ponto de atenção:** o caixa de todas as compras importadas ainda foi atribuído provisoriamente a *Leandro*. Ajuste compras/parcelas para CRM ou outros caixas antes de registrar pagamentos. Os ajustes de fatura também são associados a um caixa e devem acompanhar a classificação correta da obrigação. Para mudar caixa/valor/mês de compras após pagamentos de fatura, primeiro estorne os pagamentos que dependem daquele agrupamento.

### Recebimentos previstos

Cadastre **título, valor, data esperada, banco e caixa**. Na aba de fluxo, aparecem como entrada **prevista**, mas não afetam o saldo disponível. Clique **Confirmar entrada** quando o dinheiro for de fato recebido, informando data/hora reais; o registro passa a ser receita confirmada e sai da previsão. Não deve ser recadastrado também como uma entrada manual. É possível editar/cancelar previsões não realizadas e excluir registros quando o mês está aberto. Na aba **Entradas e transferências**, os recebimentos previstos já confirmados e os pagamentos efetivos das faturas entram no histórico de caixa.

### Fechamento e integridade

A competência do relatório de contas continua sendo o mês do vencimento (passivo), e a baixa bancária real pertence à data do pagamento. Uma fatura pode permanecer em aberto ao fechar um mês, pois não é caixa gasto, mas uma conta a pagar. O fechamento bloqueia alterações retroativas em compras, ajustes, previsões e pagamentos efetivados em período encerrado; pagamentos de faturas antigas continuam possíveis num mês atual aberto. Tabelas criadas/alteradas: `finance_cards`, `finance_entries.card_id`, `finance_card_payments`, `finance_card_adjustments`, `finance_expected_incomes`, com RLS de proprietário e administrador e validação de consistência em gatilhos PostgreSQL.

Não há integração automática com extratos nem envio de Pix: toda movimentação confirmada é um registro manual, a ser conciliado com o aplicativo bancário.


## Planilha editável e saídas bancárias avulsas (novembro/2026)

A aba **Planilha de contas** tem botão **Habilitar edição / Concluir edição** no cabeçalho. Ao ativá-lo, cada linha de conta pode ser modificada diretamente: descrição, origem (select com "Sem origem" e atalho "+ Nova origem"), banco ou cartão, caixa, vencimento, situação da conta bancária e valor. Em cada seleção o sistema salva automaticamente; para texto, valor e data, salva ao perder foco ou pressionar Enter. A tecla Esc desfaz um texto ainda não salvo. Sinais **Salvando** e **Salvo** indicam o resultado; erro de validação mantém o dado anterior e exibe uma mensagem. A API PATCH com action=quick_entry aceita um único campo e updatedAt, verificando versão para não sobrescrever edição concorrente. Os outros campos não são regravados.

**Limitações necessárias:** número de parcela e total do grupo não são alterados na célula, pois representam o vínculo entre parcelas. Compra de cartão nunca é paga individualmente; pagamentos ficam na aba Faturas. O select de situação permite marcar despesas bancárias como pagas na data e hora atuais (com confirmação), mas o modal completo permite especificar outras datas. Meses fechados ficam somente para leitura. Cada edição de conta parcelada modifica somente uma parcela.

O lançamento **Pix enviado Durval Miranda – R$ 11,00**, já pago pelo Inter/CRM em novembro de 2026, foi reclassificado de expense para **outflow (saída bancária avulsa)**. Não pertence à planilha de contas nem à previsão de contas a pagar; aparece em **Movimentações bancárias**, preservando data, caixa, banco, valor e efeito negativo no saldo. A tela oferece botão **Saída / Pix** para outros débitos avulsos, sem criar obrigação futura. O resumo apresenta despesas pagas e saídas avulsas separadamente.


## Relatório Movimentações (novembro de 2026)

A aba antiga **Entradas e transferências** passa a se chamar **Movimentações** e apresenta o extrato de banco completo: entradas recebidas, saídas/Pix, pagamentos avulsos, transferências entre bancos/caixas, saldos iniciais/aportes, despesas bancárias pagas e pagamentos de fatura. Os dados são reunidos a partir de lançamentos bancários efetivos, registros de pagamento de fatura e recebimentos previstos que já foram confirmados. **Compras de cartão, parcelas futuras e recebimentos não confirmados não são movimentações do banco.** Cada transferência entre bancos aparece em uma só linha, com origem e destino; ao filtrar por banco/caixa o saldo assinado reflete o lado selecionado. No consolidado as transferências internas têm efeito líquido zero.

Por padrão o relatório abre nos **últimos 60 dias**, incluindo transações recentes de outubro e novembro, independentemente da competência escolhida para a planilha. Há filtros por período (últimos 30/60/90 dias, mês atual, anterior, histórico completo ou datas personalizadas), tipo (todas, apenas entradas, apenas saídas/Pix, apenas transferências, saldos/aportes, pagamentos de contas e faturas), banco, caixa e texto; resultados com 40 linhas iniciais, botão Mostrar mais e exportação CSV dos registros filtrados. A data considerada é a efetiva do lançamento, não a de criação do cadastro. Horários ausentes em extratos importados não são apresentados como horários reais.

### Conciliação das entradas de outubro

A parte de R$83,34 do Pix Jefferson Eugênio (antigo título "parte CRM") passou para o caixa **Leandro**, com título corrigido. O Pix de R$450,00 de Ministério Unido Casa de Deus também foi realocado para Leandro. Os R$266,66 de Jefferson atribuídos a Lucas permanecem com Lucas. O saldo bancário agregado não se altera: apenas a repartição por caixa foi modificada.

Outros 25 pagamentos e Pix oriundos dos extratos bancários de outubro, anteriormente registrados como despesas pagas, foram reclassificados em **outflow**. Junto ao Pix Durval Miranda, são 26 saídas avulsas que diminuem saldo bancário mas não aparecem como contas na planilha. As 138 contas/parcelas de cartões são preservadas e continuam na Planilha de contas/Faturas. Para pagamentos avulsos futuros, utilize **Movimentações > Saída / Pix**, não "Adicionar conta".

## Resumo mensal de contas por caixa (novembro/2026)

Em **Saldos por banco e caixa**, a área **Saldos e contas por caixa** mostra em cada cartão a disponibilidade bancária acumulada e, separadamente, as **contas do mês selecionado**. Cada caixa possui quantidade de contas/parcelas, **valor total líquido do mês**, **a pagar**, **já pago**, ajustes de fatura (se existirem) e o botão **Ver contas deste caixa**, que abre a Planilha de contas com o filtro daquele responsável.

Uma conta ou parcela conta uma vez no seu mês. Entradas, Pix avulsos e transferências bancárias não são contabilizados como contas. Compras de cartão são consolidadas na fatura por caixa, sem reduzir o saldo antes da quitação; créditos/abatimentos reduzem o total devido, e pagamentos de fatura apenas transferem valores de "a pagar" para "já pago", sem criar uma segunda despesa. Contas bancárias pagas são somadas em "já pago". A análise respeita a competência mensal selecionada, inclusive meses passados/futuros, e atualiza quando o usuário altera o caixa da despesa. O cálculo integra `summarizeAccounting` e reutiliza as faturas consolidadas, sem necessidade de tabelas ou migrações.

As informações sobre contas são diferentes de **saldo bancário acumulado**: o valor total de contas representa obrigações daquele mês e não deve ser novamente abatido dos saldos já pagos. O saldo "a pagar" permanece à parte.

## Interface simplificada: planilha e relatórios fixos (novembro/2026)

A página **Contabilidade financeira** agora apresenta uma única visão, sem abas. No topo, o seletor de competência (mês) e ações para exportar contas e fechar/reabrir o mês. A **Planilha de contas** é a primeira área visível, agrupando as linhas por **caixa responsável → cartão ou banco de pagamento direto**; cada grupo mostra a quantidade e o subtotal bruto das linhas visíveis, mantendo a edição rápida da origem, caixa, cartão, descrição, valor e vencimento. O subtotal das linhas não inclui créditos de fatura; o valor líquido devido é mostrado nos resumos abaixo.

Logo depois aparecem **sempre visíveis** os cartões de **Saldo consolidado**, **Saldo anterior**, **Total de contas**, **A pagar** e **Já pago**, seguidos pelos cartões de saldos bancários e totais de contas de cada caixa, incluindo o detalhamento de cada banco. A competência escolhida determina quais contas entram nos totais. Saldos anteriores são transportados do histórico de movimentações bancárias; contas pendentes não são descontadas novamente do saldo. Créditos da fatura reduzem o total devido e não geram nova movimentação.

### Regra de fechamento do mês anterior

A API `GET /api/contabilidade?mes=AAAA-MM` também devolve `previousMonth` e `previousPeriod`, consultados com RLS. Se a competência anterior possuir status `open`, a página exibe aviso indicando que o **Saldo anterior está provisório**, pois qualquer alteração nas movimentações daquele mês recalcula automaticamente o transporte. O usuário pode **Fechar [mês anterior]** no próprio aviso, quando as validações de fechamento permitirem. Após o fechamento, os lançamentos daquela competência ficam protegidos e o saldo anterior permanece como base do mês seguinte. A planilha do mês atualmente selecionado continua acessível durante esse processo, inclusive enquanto o anterior está aberto; o usuário não é enviado automaticamente a um mês sem contas.

As funções secundárias continuam acessíveis em painéis **recolhidos**, sem alterar nem ocultar a planilha e os relatórios: **Faturas e pagamentos**, **Movimentações bancárias**, **Previsão de caixa** e **Gastos por origem**. Não houve exclusão ou alteração em lançamentos existentes nem mudança no modelo de dados.


## Revisão de layout: retorno das abas e cards fixos por caixa (novembro/2026)

A interface voltou às **abas originais** para separar Planilha mensal, Fluxo de caixa, Faturas de cartões, Saldos por banco e caixa e Movimentações. A primeira aba, selecionada ao abrir, é **Planilha mensal**. A planilha mantém as colunas e filtros anteriores, as parcelas e o botão de edição rápida, sem seções agrupadoras extras na tabela.

Em toda aba, logo abaixo dos seis cards gerais (**Saldo consolidado, Saldo anterior, Entradas no mês, Despesas pagas, Saídas avulsas e Contas a pagar**), aparecem **cards fixos para cada caixa** (CRM, Leandro, Lucas, Sonia, Prosperity Pay ou outros cadastrados), com **saldo bancário acumulado**, **total líquido de contas do mês**, **quantidade de contas**, **valor a pagar** e atalho para ver suas contas na Planilha mensal. Os dados seguem a competência mensal selecionada e respeitam ajustes de fatura e pagamentos registrados. Os cards não somem ao alternar de abas.

O transporte do saldo anterior segue o histórico de movimentações: enquanto um mês anterior estiver aberto, os saldos do mês seguinte continuam a ser recalculados com as mudanças, sem reclassificar ou excluir dados. As funcionalidades de movimentação, fatura e detalhes de saldo permanecem nas abas específicas. A API estendida de consulta do status do mês anterior permanece compatível; nenhum lançamento financeiro foi alterado durante a mudança visual.


## Movimentações independentes da competência e saldo geral (novembro/2026)

**Movimentações** passa a consultar o histórico completo de lançamentos efetivos, sem depender do seletor de mês que controla a Planilha mensal e os demais indicadores. O intervalo de datas padrão (60 dias) e os filtros de período foram removidos dessa aba: os **lançamentos mais recentes aparecem primeiro**, com **paginação numerada de 50 por página**, botões Anterior/Próxima e total de páginas. Os filtros locais de tipo, banco, caixa e pesquisa continuam disponíveis e reiniciam a paginação na página 1, sem afetar as outras abas. A exportação CSV respeita esses filtros e inclui todos os registros encontrados, não só a página visível.

O extrato agora exibe um **divisor mensal** na primeira linha de cada mês (inclusive quando a página inicia no meio de um mês). Linhas dos meses diferentes recebem **três tonalidades discretas e consistentes** em ciclo, calculadas a partir do ano/mês da movimentação; a tonalidade não muda pela paginação nem pelos filtros. Transferências continuam em um único registro, não duplicam movimentações; cartão pendente não conta como movimentação.

O indicador **Saldo anterior** foi substituído por **Saldo geral**, que **não sofre influência do filtro mensal**. O valor é calculado sempre sobre toda a movimentação realmente confirmada **até o dia atual em America/Sao_Paulo**, somando bancos e caixas e considerando transferências internas, saídas bancárias, pagamentos de faturas e receitas confirmadas. O card **Saldo consolidado** permanece baseado na competência selecionada, para comparação. A API retorna `generalBalanceCents` separadamente do resumo mensal. Para isso, o carregamento de `finance_entries` passou a percorrer o histórico completo com paginação de lotes, sem cortar registros por `competence_month`.

Nenhuma operação no banco ou reclassificação de lançamentos foi necessária nesta alteração; o ajuste é exclusivamente de consulta e interface.


## Categorias de despesas e totais por cartão — novembro/2026

A Planilha mensal ganhou uma coluna **Categoria** independente de **Origem**. Categorias são classificações de gastos (Alimentação, Transporte, Veículos, Moradia, Tecnologia, Assinaturas, Viagens e hospedagem, Saúde e bem-estar, Lazer, Vestuário, Casa e utilidades, Compras gerais, Marketing, Impostos, Taxas financeiras, Serviços, Educação, Seguros, Outros). A coluna exibe ícone e nome; no modo **Habilitar edição**, cada linha tem um seletor que salva automaticamente com controle de atualização concorrente. O modal de conta também permite escolher a categoria; novas contas recebem uma sugestão conservadora pelo título até que o usuário escolha explicitamente outra. Parcelas futuras herdam a categoria do lançamento, e sua alteração posterior é por linha (não altera parcelas vizinhas). O CSV de contas inclui Categoria e a Planilha mensal pode ser filtrada por ela.

A migração adicionou `finance_entries.category` com valor padrão `outros`, validação por CHECK e índice por proprietário, competência, caixa e categoria; mantém as RLS existentes e os gatilhos de fechamento. Classificação inicial baseada nos nomes cadastrados foi aplicada às 137 contas/parcelas existentes. Marcas inequívocas (por exemplo, iFood, Burger King, posto de combustível, Airbnb, Vercel, OpenAI, Hostinger) recebem categorias específicas; nomes obscuros permanecem em **Outros** e marketplaces genéricos em **Compras gerais** até revisão. Não foram alterados valores, parcelas, datas, bancos, caixas, pagamentos ou movimentos de saldo.

A nova aba **Categorias** oferece filtros por competência (mês) e caixa (todos ou individual), além de busca por categoria. Seus cards, com ícone próprio, cores suaves e animações respeitando `prefers-reduced-motion`, são ordenados por **maior despesa**. Cada card mostra valor, número de contas e percentual do total bruto. Os indicadores gerais exibem total líquido do mês, quantidade de contas e categorias usadas. Os créditos/ajustes da fatura ficam numa categoria técnica separada, com valor negativo quando crédito, pois não é correto atribuir um abatimento arbitrariamente a Alimentação ou Compras. Assim, o total líquido concilia com as faturas sem esconder compras por categoria. O botão **Ver contas** abre a planilha filtrada pelo caixa/categoria.

Na aba **Faturas de cartões**, perto de **Valor restante no mês**, há agora um card para cada cartão ativo (e também cartões desativados com fatura atual), em ordem decrescente de valor total. Cada card exibe **total líquido da fatura naquele mês, quantidade de compras e valor restante após pagamentos**. Uma fatura distribuída entre caixas é somada apenas uma vez por cartão. O cartão não é tratado como banco real, e as compras continuam não debitando saldo até o pagamento efetivo.


## Correção das classificações de caixas nas parcelas futuras (novembro/2026)

Em 12/11/2026, foi identificada a causa das parcelas de dezembro continuarem no caixa **Leandro** após o administrador classificar as contas de novembro: a edição de `finance_entries.box_id` atualizava apenas uma linha da planilha, embora as parcelas futuras já tivessem sido geradas/importadas. Foi aplicada a migração `20261112051138_finance_future_installment_box_sync`, que conciliou **51 parcelas futuras** usando a parcela de novembro vinculada pela mesma série, cartão, valor e total de parcelas, com sequência posterior e mês posterior; todas estavam pendentes e ainda em Leandro. Reclassificações: 5 para CRM, 20 para Lucas e 26 para Sonia. Os vínculos de séries preservam a associação mesmo se o estabelecimento mudou a descrição entre parcelas (e.g., lançamentos importados cujo título varia); nomes parecidos sem vínculo de série não são propagados.

Além da correção histórica, o trigger `finance_entries_cascade_box_trg` executa `private.finance_cascade_installment_box()` **depois da alteração de caixa** de uma parcela. Ele atualiza apenas as parcelas posteriores vinculadas à mesma compra (série, cartão, total de parcelas, valor com tolerância de um centavo, mês e numeração posteriores), pendentes, em meses abertos e que ainda possuam o caixa anterior; caixas futuros já ajustados para um valor diferente não são sobrescritos. Usa `pg_trigger_depth()` para não recursar. O trigger é executado dentro da mesma transação e respeita a proteção dos períodos contábeis. Isso se aplica tanto a edição rápida quanto ao modal completo e não depende de uma rotina do navegador.

Após a migração, a consulta confirmou **81 parcelas futuras vinculadas e zero divergências de caixa**. Em dezembro, a distribuição das 16 contas é CRM 2 (R$48,26), Leandro 6 (R$635,10), Lucas 3 (R$348,46) e Sonia 5 (R$1.240,93). Uma alteração transacional de teste propagou corretamente as três parcelas futuras de uma compra Hostinger e foi revertida com `ROLLBACK`, confirmando que nenhum lançamento de teste foi preservado. Valores, faturas, datas, categorias, parcelas e pagamentos não foram modificados pela correção real.

## Produto, assinatura mensal e histórico auditado (novembro/2026)

Foi adicionada a categoria **Produto** à lista de classificações de despesas e ao banco (`finance_entries_category_check`), com ícone e seleção na Planilha mensal e nos formulários.

A opção **Assinatura mensal** fica disponível para despesas não parceladas. Quando habilitada, a conta passa a integrar uma série com `finance_entries.subscription_series_id` vinculada a `finance_subscriptions` (data de origem, dia de vencimento de 1 a 31 e status ativo). A edição e o salvamento da primeira conta são atômicos: um trigger cria a regra na própria transação. A leitura da Contabilidade usa `public.finance_ensure_subscriptions(p_until)`, com RLS, para materializar no mínimo os próximos 12 meses e estender automaticamente até o mês consultado (limite de 10 anos, sem criar duplicatas). O agendamento mensal respeita o dia original do vencimento, adaptado ao último dia dos meses menores (ex.: 31/01 → 28/02 → 31/03). Contas geradas ficam **pendentes** mesmo se uma mensalidade anterior foi paga. Caixa, banco/cartão, categoria, origem, título e valor são copiados do último mês existente. Cada parcela recorrente integra o mês de sua competência normalmente nas faturas e resumos; não é um pagamento bancário até ser liquidada.

Para **encerrar a assinatura**, o usuário abre uma mensalidade, desmarca a flag e salva. A regra torna-se inativa e apenas os lançamentos futuros ainda pendentes são removidos; os registros anteriores e os pagamentos permanecem, e versões excluídas são preservadas na auditoria. Reativar a opção permite retomar a geração de novos meses. Assinatura não pode ser combinada com parcelamento finito.

As **contas parceladas e as assinaturas** passaram a usar o mesmo trigger `private.finance_cascade_series_configuration`, que propaga ajustes de descrição, categoria, caixa, banco/cartão, origem, notas e valor somente para os **meses seguintes pendentes** do mesmo parcelamento/série. O mecanismo respeita alterações individuais: só substitui um campo de uma parcela posterior quando ele ainda corresponde ao valor anterior daquele campo. Meses fechados e pagamentos concluídos não são atualizados. Esse comportamento funciona também pelo modo de edição rápida da planilha.

No rodapé do modal **Editar conta** existe a opção **Aplicar ajustes no passado** (desativada por padrão). Quando marcada, a API usa a função transacional `public.finance_update_entry_with_past` para editar a conta atual e harmonizar as informações das parcelas anteriores da mesma série. Os meses fechados continuam protegidos. Para registros anteriores já pagos, a referência financeira ao banco/cartão é preservada para não reescrever artificialmente o pagamento. As datas de vencimento, o status e os pagamentos de meses anteriores também não mudam. A opção exige confirmação explícita na interface antes de salvar.

**Auditoria:** o gatilho `private.finance_entry_audit` registra INSERT, UPDATE e DELETE de `finance_entries` na tabela append-only `finance_entry_history`, incluindo ator autenticado, timestamp, transação, estado anterior e posterior em JSONB. Usuários administradores podem consultar o próprio histórico, mas não têm permissão de editar nem remover eventos; apenas o gatilho restrito escreve. Uma opção **Ver histórico de alterações** no modal consulta `GET /api/contabilidade?historico=<id>` com autorização de administrador/RLS. O histórico começa com a ativação deste mecanismo; ele não inventa versões de datas anteriores.

**Validação:** teste transacional com assinatura fictícia confirmou geração e idempotência, sucessão de classificações apenas no futuro, aplicação retroativa sob flag, auditoria preservando a categoria anterior e encerramento removendo registros futuros pendentes. Os testes foram revertidos integralmente (sem dados fictícios remanescentes).

### Proteção de faturas já quitadas

A migração adicional `20261112054948_finance_recurring_protect_paid_invoices` impede propagações automáticas para lançamentos de cartão em faturas que já tenham pagamento registrado, e impede o encerramento da assinatura de apagar esses lançamentos. A correção retroativa com a flag **Aplicar ajustes no passado** permite mudar categoria e descrição dessas compras, mas rejeita mudanças em valor, cartão ou caixa de fatura já paga. O histórico registra todas as alterações permitidas sem reescrever o pagamento anterior.

Foram executados testes transacionais (com rollback) de geração, propagação futura, edição retroativa de assinatura, edição retroativa de parcelamento, auditoria, cancelamento e acesso via papel `authenticated` com RLS: nenhuma conta, assinatura nem evento de teste permaneceu após os testes.


## Excluir movimentação diretamente do modal de edição (novembro/2026)

Na aba **Movimentações**, ao editar um lançamento bancário (saldo inicial, entrada, saída/Pix ou transferência), o rodapé do modal agora exibe o botão vermelho **Excluir movimentação**. Um painel de confirmação mostra a descrição, explica que a exclusão é permanente na tabela operacional e solicita um segundo clique **Sim, excluir definitivamente**. O botão Salvar fica indisponível enquanto a confirmação estiver aberta; a exclusão descarta edições não salvas.

A interface usa DELETE /api/contabilidade com ação "movement" e ID do lançamento. O endpoint autentica o administrador e aplica DELETE físico em finance_entries com filtros por proprietário, ID e tipo diferente de despesa. Contas, parcelas, assinaturas e seus vencimentos não podem ser apagados por esta ação. As proteções existentes para meses fechados permanecem; pagamentos de cartão e recebimentos confirmados mantidos em tabelas específicas não são removidos por essa opção. Ao confirmar, a lista e os saldos são recarregados sem a linha excluída. O histórico de auditoria imutável do banco pode registrar a exclusão, sem manter a linha operacional ativa.


## Faturas de cartões agrupadas por caixa e legibilidade (novembro/2026)

A aba **Faturas de cartões** mantém os totais gerais e os totais por cartão, mas agora divide a lista das faturas em grupos por **caixa responsável** (CRM, Leandro, Lucas, Sonia e outros cadastrados), ordenados alfabeticamente. Cada seção indica o nome do caixa, a quantidade de faturas e o total ainda a pagar desse grupo, sem somar em duplicidade faturas de outros caixas. Dentro do grupo as faturas preservam a ordem de vencimento, incluindo faturas anteriores vencidas. Cada card recebe um badge **Caixa: [nome]**, além do badge de situação.

Para tornar as informações legíveis, a data/competência, o vencimento, a quantidade de compras, o total bruto das compras, os ajustes, o valor líquido e os valores pagos passaram a ser exibidos como campos explícitos, com fonte maior e contraste melhor. O valor a pagar permanece destacado. Os textos de rodapé dos cartões-resumo e a indicação do banco pagador também ficaram maiores. A interface se adapta a telas pequenas, colocando o valor à esquerda abaixo dos detalhes quando necessário.

Nenhuma regra de pagamento, cálculo de faturas, vínculo de cartões ou saldo foi alterada por esta reorganização visual.


## Identificação do banco de origem do saldo líquido por caixa (novembro/2026)

A seção **Saldos por banco e caixa → Distribuição do dinheiro** deixa explícita a diferença entre o saldo de cada combinação instituição/caixa e o saldo líquido de um responsável. Um saldo negativo na matriz aparece em tom de alerta com o rótulo **Déficit**, e não é apresentado como valor disponível. O rodapé foi renomeado para **Saldo líquido por caixa**, com aviso **Entre bancos** quando o resultado compensa um saldo positivo numa instituição e um saldo negativo em outra.

Abaixo da matriz, os caixas com saldos positivos e negativos em bancos distintos apresentam **Conciliação por banco → Onde está o saldo de cada caixa?**. Cada cartão mostra as instituições com valores assinados, o saldo líquido do caixa e o valor deficitário que está sendo compensado. Esse resultado é apenas uma diferença contábil, **não identifica automaticamente a instituição em que o valor líquido está depositado**. O usuário pode revisar o banco selecionado em pagamentos ou os saldos registrados para reconciliar a realidade. Não se criam transferências ou entradas fictícias, nem se altera saldo automaticamente.

Exemplo real de novembro/2026: Leandro tem Inter +R$ 931,13 e Mercado Pago -R$ 786,39, que resultam em líquido R$ 144,74. O negativo corresponde a saída atribuída ao Mercado Pago sem saldo suficiente alocado ao caixa naquele banco. Os cálculos e saldos históricos não foram alterados; a mudança é de legibilidade e conciliação, incluindo telas pequenas.


## Máscara monetária, pagamentos diretos no extrato e fechamento mensal (novembro/2026)

Todos os campos financeiros de entrada de valores da Contabilidade (lançamento de conta, entrada, saldo inicial, saída/Pix, transferência, edição rápida de contas, recebimento previsto, pagamento de fatura e ajuste de cartão) usam **máscara de moeda em reais**. O componente `MoneyInput` transforma os dígitos digitados como em uma calculadora: `1` → `0,01`, `1234` → `12,34`, `121809` → `1.218,09`. Campos de contagem de parcelas, dias de vencimento e fechamento continuam numéricos normais. A validação converte a string pt-BR diretamente em centavos inteiros, sem operações de ponto flutuante sobre o texto formatado. Colagens de valores brasileiros são aceitas; todos os campos são editáveis no celular com teclado numérico.

Pagamentos de contas sem cartão na **Planilha mensal** continuam usando a mesma linha de `finance_entries` com `kind='expense'`, `status='paid'` e `settled_on`; a rotina `collectBankMovements` representa esse lançamento como `bill_payment` na aba **Movimentações**, sem criar outra transação e sem descontar o saldo duas vezes. A planilha agora oferece o botão **Ver movimentação** em cada conta paga por banco, abrindo diretamente o registro correspondente em Movimentações, com opção de **Mostrar todas**. O painel explica que essa é a mesma saída financeira, não um pagamento extra. Os três pagamentos de banco verificados em produção foram Link Speed Internet (Lucas, R$ 50), Link Speed Internet (Leandro, R$ 50) e Tim (Leandro, R$ 46,25), todos no Inter em 10/11/2026. Não houve inserção, duplicação nem alteração de dados para esse caso.

**Fechamento do mês:** o botão `Fechar mês` está na barra superior do período. A validação antes do fechamento alerta se houver contas de débito direto ainda pendentes na competência. A proteção é realizada transacionalmente pela função `private.finance_period_guard`, que impede fechamento caso existam despesas pendentes sem cartão. Ao fechar, `finance_periods.status='closed'` e `closed_at` é preenchido. `private.finance_entry_guard` proíbe inserir, editar ou apagar entradas, contas, saídas e transferências cuja competência seja o mês fechado, inclusive ajustes retroativos que atinjam aquele mês. Pagamentos de fatura são protegidos pela **data efetiva de pagamento**: se o pagamento ocorrer em um mês fechado, a guarda `private.finance_card_payment_guard` o proíbe, ainda que a fatura seja de outra competência. O saldo acumulado não é zerado e passa aos próximos meses; fechar novembro não fecha setembro/outubro/dezembro automaticamente. O botão se torna `Reabrir mês` e reabilita as alterações. Fechar não representa conciliação com banco nem exige quitar todas as faturas de cartão; a guarda atual verifica apenas despesas pendentes de pagamento direto. Novembro de 2026 tinha 0 despesas diretas pendentes na verificação, embora houvesse 59 compras de cartão pendentes compondo faturas.

Nenhum mês foi fechado automaticamente e nenhum lançamento financeiro foi criado ou removido por estas mudanças de UX.


## Destaque azul temporário dos registros da Planilha mensal (novembro/2026)

Na aba **Planilha mensal**, qualquer linha de conta pode ser marcada visualmente com um clique em sua área não interativa; o segundo clique desmarca. O destaque usa fundo azul e uma faixa azul mais clara à esquerda, permanecendo legível tanto no modo normal quanto em edição rápida. Botões, inputs, selects e links são ignorados para que pagar, editar, excluir ou selecionar campos não altere acidentalmente a marcação. Também é possível marcar/desmarcar a linha focada usando Enter ou Espaço.

O estado está armazenado apenas no useState do componente de Contabilidade, em um Set de IDs de contas. Assim, as marcações permanecem ao alternar entre as abas, ao filtrar e mudar o mês, e durante recarregamentos de dados na própria tela após salvar ações. A lista oferece um contador e um botão **Limpar marcações**. Ao recarregar a página inteira ou abrir uma nova sessão, o estado recomeça vazio, sem localStorage, cookies, sessão ou gravação no Supabase. A seleção é estritamente visual e não altera os cálculos, saldos, status ou registros financeiros.


## Categoria Lanche e separação de Alimentação — dezembro/2026

A nova categoria **Lanche** é independente de **Alimentação**. Alimentação passa a representar compras de alimentos para casa, como supermercados, mercados, hortifrutis e padarias. Lanche representa pedidos de iFood (prefixo IFD, tanto com asterisco quanto espaço), açaí, hambúrguer, burguer, pizza, esfiha, pastel, sorvete, lanchonete, fast-food, sanduíches e refeições prontas. O classificador em `src/lib/accounting/categories.ts` normaliza acentos e dá prioridade a Lanche sobre Alimentação, inclusive para novas despesas.

Migração `20261201030550_finance_lanche_category_backfill.sql`: adiciona a chave `lanche` ao CHECK `finance_entries_category_check` e reclassifica contas existentes cujo nome corresponde a um dos padrões. A atualização foi aplicada a todos os meses e caixas (26 despesas de 18 descrições), com `app.finance_skip_series_cascade=1` para impedir que séries relacionadas mudem itens diferentes indevidamente e `app.finance_source=reclassificacao_lanche_20261201` para rastreabilidade da edição no histórico `finance_entry_history`. Não há meses fechados no momento dessa migração.

Descrições alteradas (quantidade por descrição): B1 *BURGUINHO (1), B91*BETINHO LANCHES (1), Blessed Burg (1), BURGER KING (3), Burger King App (4), Burguer King (1), IFD 57231209 2 Açai (1), IFD 57231209 Açai (1), IFD 64528689 Copo da felicidade (1), IFD*60084640 KEVINI GR (1), IFD*CONITO FAST FOOD L (1), IFD*CRISTALIA SORVETES (1), IFD*KIFAK ESFIHAS ARTE (1), IFD*SUA PIZZA BAR REST (1), PIZZARIA GUARANI (1), Pizzaria Napolis (3), SoPastel (2), Sorveteria Contagem (1).

Totais depois da atualização: **Lanche: 26 registros, R$ 1.285,79**; **Alimentação: 6 registros, R$ 295,18** (Supermercado BH 4 registros; Jose Pereira (Padaria) 2 registros). O ajuste não muda valores, datas, caixas, cartões, bancos ou situação de pagamento; é apenas classificação de categoria. A nova categoria aparece na Planilha mensal, nos seletores de edição, filtros e na aba Categorias com ícone de sanduíche.
