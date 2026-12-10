import { NextResponse } from "next/server";
import { asObject, HttpError, jsonError, requiredString } from "@/lib/api/http";
import { requireSignedIntegrationRequest } from "@/lib/integrations/inbound-auth";
import { createAdminClient } from "@/lib/supabase/admin";

async function ensureIntegrationOwnsProduct(integrationKey: string, productId: string) {
  const admin = createAdminClient();
  const { data: routes, error } = await admin
    .from("integration_webhook_routes")
    .select("offer_reference")
    .eq("integration", integrationKey)
    .eq("active", true);
  if (error) throw error;
  const references = (routes ?? []).map((route) => String(route.offer_reference || "").trim()).filter(Boolean);
  if (!references.length) throw new HttpError(403, "Esta integração não pode cancelar assinaturas deste produto.");
  const { data: allowed, error: allowedError } = await admin
    .from("offers").select("id").eq("product_id", productId)
    .in("checkout_slug", references).limit(1).maybeSingle();
  if (allowedError) throw allowedError;
  if (!allowed) throw new HttpError(403, "Esta integração não pode cancelar assinaturas deste produto.");
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const { integrationKey } = await requireSignedIntegrationRequest(request, rawBody);
    let parsed: unknown;
    try { parsed = JSON.parse(rawBody); } catch { throw new HttpError(400, "JSON inválido."); }
    const body = asObject(parsed);
    const subscriptionId = requiredString(body, "subscriptionId", 80);
    const admin = createAdminClient();

    const { data: subscription, error } = await admin
      .from("subscriptions")
      .select("id,product_id,status,cancelled_at")
      .eq("id", subscriptionId).single();
    if (error || !subscription) throw error ?? new HttpError(404, "Assinatura não encontrada.");
    await ensureIntegrationOwnsProduct(integrationKey, subscription.product_id);

    if (subscription.status === "cancelled") {
      return NextResponse.json({ ok: true, changed: false, subscription: { id: subscription.id, status: "cancelled", cancelled_at: subscription.cancelled_at } });
    }

    const now = new Date().toISOString();
    const { data: cancelled, error: cancelError } = await admin
      .from("subscriptions")
      .update({ status: "cancelled", cancelled_at: now, next_due_at: null, updated_at: now })
      .eq("id", subscriptionId)
      .neq("status", "cancelled")
      .select("id,status,cancelled_at")
      .single();
    if (cancelError || !cancelled) throw cancelError ?? new Error("Não foi possível cancelar a assinatura.");

    const { error: changesError } = await admin
      .from("subscription_changes")
      .update({ status: "cancelled", updated_at: now })
      .eq("subscription_id", subscriptionId)
      .in("status", ["quoted", "awaiting_payment", "payment_approved", "scheduled", "applying"]);
    if (changesError) throw changesError;

    const { error: sessionsError } = await (admin as any)
      .from("subscription_checkout_sessions")
      .update({ status: "cancelled", updated_at: now })
      .eq("subscription_id", subscriptionId)
      .in("status", ["awaiting_payment", "scheduled"]);
    if (sessionsError) throw sessionsError;

    return NextResponse.json({ ok: true, changed: true, subscription: cancelled });
  } catch (error) {
    return jsonError(error);
  }
}
