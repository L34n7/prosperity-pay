import type {
  PaymentReportCommission,
  PaymentReportOrder,
  PaymentReportPayment,
} from "@/components/payments-view";
import { createAdminClient } from "@/lib/supabase/admin";

const PAGE_SIZE = 400;
const BATCH_SIZE = 120;
const REVENUE_ENTRY_TYPES = ["sale_credit", "gateway_fee", "refund", "chargeback", "adjustment"] as const;

type Options = {
  userId: string;
  isPlatformAdmin: boolean;
  startAt: string;
  endAt: string;
};

export type CashPaymentList = {
  orders: PaymentReportOrder[];
  payments: PaymentReportPayment[];
  outgoingCommissions: PaymentReportCommission[];
  outgoingPartnerTypes: Record<string, string>;
  revenueCents: number;
};

function batches<T>(values: T[], size = BATCH_SIZE) {
  const result: T[][] = [];
  for (let i = 0; i < values.length; i += size) {
    result.push(values.slice(i, i + size));
  }
  return result;
}

function cents(value: number | null | undefined) {
  return Number(value ?? 0);
}

/**
 * Mirrors get_sales_cash_control_range_totals: approved payments paid inside
 * the selected Sao Paulo time interval, one latest payment per order,
 * excluding hidden tests, and restricted to the authenticated producer
 * unless this is the platform administrator.
 */
export async function getCashPaymentList({
  userId,
  isPlatformAdmin,
  startAt,
  endAt,
}: Options): Promise<CashPaymentList> {
  const admin = createAdminClient();

  const rawPayments: PaymentReportPayment[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const base = admin
      .from("payments")
      .select(
        "id,order_id,status,external_payment_id,external_reference,gross_amount_cents,provider_fee_amount_cents,created_at,paid_at,raw_provider_data,payment_transactions(transaction_type,status,occurred_at,created_at),orders!inner(producer_id)",
      )
      .eq("status", "approved")
      .not("paid_at", "is", null)
      .gte("paid_at", startAt)
      .lt("paid_at", endAt);

    const scoped = isPlatformAdmin
      ? base
      : base.eq("orders.producer_id", userId);

    const { data, error } = await scoped
      .order("paid_at", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) throw error;
    for (const payment of data ?? []) {
      const raw = payment.raw_provider_data;
      if (raw && typeof raw === "object" && !Array.isArray(raw)
        && raw.prosperity_hidden_test === true) continue;
      const { orders: _linkedOrder, ...row } = payment;
      rawPayments.push(row);
    }
    if (!data || data.length < PAGE_SIZE) break;
  }

  const seenOrders = new Set<string>();
  const payments = rawPayments.filter((payment) => {
    if (seenOrders.has(payment.order_id)) return false;
    seenOrders.add(payment.order_id);
    return true;
  });
  if (!payments.length) {
    return {
      orders: [],
      payments: [],
      outgoingCommissions: [],
      outgoingPartnerTypes: {},
      revenueCents: 0,
    };
  }

  const paymentIds = payments.map((payment) => payment.id);
  const orderIds = payments.map((payment) => payment.order_id);
  const rawOrders: Array<{
    id: string;
    producer_id: string;
    status: string;
    product_id: string;
    offer_id: string;
    customer_id: string;
    settlement_model: string;
    created_at: string;
    paid_at: string | null;
    products: { name: string } | null;
    offers: { name: string } | null;
    financial_snapshots: PaymentReportOrder["financial_snapshots"];
  }> = [];

  for (const batch of batches(orderIds)) {
    const { data, error } = await admin
      .from("orders")
      .select(
        "id,producer_id,status,product_id,offer_id,customer_id,settlement_model,created_at,paid_at,products(name),offers!orders_offer_id_fkey(name),financial_snapshots(prosperity_fee_amount_cents,affiliate_amount_cents,coproducer_amount_cents,producer_amount_cents)",
      )
      .in("id", batch);
    if (error) throw error;
    rawOrders.push(...(data ?? []));
  }

  if (rawOrders.length !== orderIds.length) {
    throw new Error("Não foi possível localizar todos os pedidos do controle de caixa.");
  }

  const orderById = new Map(rawOrders.map((order) => [order.id, order]));
  const customerById = new Map<string, { name: string | null; email: string }>();
  const customerIds = [...new Set(rawOrders.map((order) => order.customer_id).filter(Boolean))];
  for (const batch of batches(customerIds)) {
    const { data, error } = await admin
      .from("customers")
      .select("id,name,email")
      .in("id", batch);
    if (error) throw error;
    for (const customer of data ?? []) {
      customerById.set(customer.id, {
        name: customer.name,
        email: customer.email.endsWith(".invalid") ? "" : customer.email,
      });
    }
  }

  const producerIds = [...new Set(rawOrders.map((order) => order.producer_id))];
  const accountOwner = new Map<string, string>();
  for (const batch of batches(producerIds)) {
    const { data, error } = await admin.from("ledger_accounts")
      .select("id,user_id")
      .in("user_id", batch)
      .eq("account_type", "user_balance");
    if (error) throw error;
    for (const account of data ?? []) {
      if (account.user_id) accountOwner.set(account.id, account.user_id);
    }
  }

  const ledgerByOrder = new Map<string, { netCents: number; hasSaleCredit: boolean }>();
  const accountIds = [...accountOwner.keys()];
  if (accountIds.length) {
    for (const batch of batches(orderIds)) {
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const { data, error } = await admin.from("ledger_entries")
          .select("order_id,account_id,entry_type,amount_cents")
          .in("order_id", batch)
          .in("account_id", accountIds)
          .eq("status", "posted")
          .in("entry_type", [...REVENUE_ENTRY_TYPES])
          .order("created_at", { ascending: true })
          .range(offset, offset + PAGE_SIZE - 1);
        if (error) throw error;
        for (const entry of data ?? []) {
          if (!entry.order_id || !entry.account_id) continue;
          const order = orderById.get(entry.order_id);
          if (!order || accountOwner.get(entry.account_id) !== order.producer_id) continue;

          const total = ledgerByOrder.get(entry.order_id) ?? {
            netCents: 0, hasSaleCredit: false,
          };
          total.netCents += cents(entry.amount_cents);
          if (entry.entry_type === "sale_credit") total.hasSaleCredit = true;
          ledgerByOrder.set(entry.order_id, total);
        }
        if (!data || data.length < PAGE_SIZE) break;
      }
    }
  }

  const orders: PaymentReportOrder[] = [];
  let revenueCents = 0;
  for (const payment of payments) {
    const order = orderById.get(payment.order_id);
    if (!order) throw new Error("Pagamento sem pedido correspondente.");
    const ledger = ledgerByOrder.get(order.id);
    const revenue = ledger?.hasSaleCredit
      ? ledger.netCents
      : cents(order.financial_snapshots?.producer_amount_cents) -
        cents(payment.provider_fee_amount_cents);
    revenueCents += revenue;
    orders.push({
      ...order,
      customers: customerById.get(order.customer_id) ?? null,
      producer_net_cents: ledger?.hasSaleCredit ? ledger.netCents : null,
      cash_revenue_cents: revenue,
    });
  }

  const commissionRows: Array<{
    payment_id: string;
    beneficiary_user_id: string;
    commission_type: string;
    status: string;
    amount_cents: number;
  }> = [];
  for (const batch of batches(paymentIds)) {
    const { data, error } = await admin.from("commissions")
      .select("payment_id,beneficiary_user_id,commission_type,status,amount_cents")
      .in("payment_id", batch);
    if (error) throw error;
    commissionRows.push(...(data ?? []));
  }

  const outgoingCommissions: PaymentReportCommission[] = commissionRows.map(
    ({ payment_id, commission_type, status, amount_cents }) => ({
      payment_id, commission_type, status, amount_cents,
    }),
  );
  const outgoingPartnerTypes: Record<string, string> = {};

  const attributionMemberIds = new Map<string, string>();
  for (const batch of batches(orderIds)) {
    const { data, error } = await admin.from("affiliate_attributions")
      .select("order_id,affiliate_membership_id")
      .in("order_id", batch);
    if (error) throw error;
    for (const attribution of data ?? []) {
      if (attribution.order_id && attribution.affiliate_membership_id) {
        attributionMemberIds.set(attribution.order_id, attribution.affiliate_membership_id);
      }
    }
  }

  const beneficiaryIds = [...new Set(commissionRows
    .filter((commission) =>
      commission.status !== "reversed" && commission.status !== "cancelled" &&
      ["affiliate", "accredited"].includes(commission.commission_type))
    .map((commission) => commission.beneficiary_user_id))];

  const membershipIds = [...new Set(attributionMemberIds.values())];
  const memberships: Array<{
    id: string;
    user_id: string;
    program_id: string;
    partner_type: string;
    status: string;
  }> = [];
  for (const batch of batches(membershipIds)) {
    const { data, error } = await admin.from("affiliate_memberships")
      .select("id,user_id,program_id,partner_type,status")
      .in("id", batch);
    if (error) throw error;
    memberships.push(...(data ?? []));
  }
  for (const batch of batches(beneficiaryIds)) {
    const { data, error } = await admin.from("affiliate_memberships")
      .select("id,user_id,program_id,partner_type,status")
      .in("user_id", batch);
    if (error) throw error;
    memberships.push(...(data ?? []));
  }

  const programs = new Map<string, string>();
  const programIds = [...new Set(memberships.map((m) => m.program_id))];
  for (const batch of batches(programIds)) {
    const { data, error } = await admin.from("affiliate_programs")
      .select("id,product_id").in("id", batch);
    if (error) throw error;
    for (const program of data ?? []) programs.set(program.id, program.product_id);
  }

  const memberById = new Map(memberships.map((m) => [m.id, m]));
  for (const [orderId, membershipId] of attributionMemberIds) {
    outgoingPartnerTypes[orderId] = memberById.get(membershipId)?.partner_type ?? "affiliate";
  }

  const paymentToOrder = new Map(payments.map((p) => [p.id, p.order_id]));
  for (const commission of commissionRows) {
    if (commission.status === "reversed" || commission.status === "cancelled") continue;
    if (!["affiliate", "accredited"].includes(commission.commission_type)) continue;
    const orderId = paymentToOrder.get(commission.payment_id);
    if (!orderId) continue;
    if (commission.commission_type === "accredited") {
      outgoingPartnerTypes[orderId] = "accredited";
      continue;
    }
    if (outgoingPartnerTypes[orderId]) continue;
    const order = orderById.get(orderId);
    const matching = memberships.find((m) =>
      m.user_id === commission.beneficiary_user_id &&
      programs.get(m.program_id) === order?.product_id);
    outgoingPartnerTypes[orderId] = matching?.partner_type ?? "affiliate";
  }

  return { orders, payments, outgoingCommissions, outgoingPartnerTypes, revenueCents };
}
