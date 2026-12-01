-- Categoria Lanche para refeições prontas e lanches.
-- Alimentação permanece para compras de alimentos para casa (mercado/padaria).
-- Classificação inicial dos lançamentos existentes com trilha de auditoria.
alter table public.finance_entries
 drop constraint if exists finance_entries_category_check;

alter table public.finance_entries
 add constraint finance_entries_category_check
 check (category in (
  'alimentacao','lanche','transporte','automovel','moradia','tecnologia',
  'assinaturas','hospedagem','saude','lazer','vestuario','casa',
  'compras','marketing','impostos','taxas','servicos','educacao',
  'seguros','produto','outros'
 ));

do $lanche$
declare
 v_count integer;
begin
 -- Garante que a reclassificação pontual de títulos não sobrescreva
 -- classificações específicas de outros itens nas mesmas séries.
 perform set_config('app.finance_skip_series_cascade','1',true);
 perform set_config('app.finance_source','reclassificacao_lanche_20261201',true);

 update public.finance_entries as entry
    set category='lanche'
  where entry.owner_user_id='93d9fa3d-ac1e-4417-a91a-9e7080fc2ce7'
    and entry.kind='expense'
    and entry.category<>'lanche'
    and (
      entry.title ~* '(^|[^[:alnum:]])IFD([*[:space:]-]|$)'
      or entry.title ~* '(IFOOD|A[ÇC]A[IÍ]|LANCH|HAMB[ÚU]RG|BURGU|BURG|PIZZ|ESFIHA|PASTEL|SORVET|FAST[[:space:]-]*FOOD|RESTAURANTE|COPO DA FELICIDADE|MILK[[:space:]-]*SHAKE|HOT[[:space:]-]*DOG|SANDU[IÍ]CHE|CHURROS|DELIVERY)'
    );

 get diagnostics v_count=row_count;
 if v_count<>26 then
   raise exception 'A classificação esperava 26 contas e parcelas, mas encontrou %. Operação revertida.',v_count;
 end if;
end $lanche$;
