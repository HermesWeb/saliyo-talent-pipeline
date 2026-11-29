import { NextResponse, type NextRequest } from "next/server";
import {
  activateUserVerification,
  verifyPaystackSignature,
} from "@/lib/paystack";
import { VERIFICATION_PRICE_KOBO } from "@/lib/profile";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

type PaystackWebhookPayload = {
  event?: string;
  data?: {
    reference?: string;
    amount?: number;
    currency?: string;
    paid_at?: string | null;
    subscription_code?: string;
    next_payment_date?: string | null;
    metadata?: {
      user_id?: string;
      purpose?: string;
    } | null;
    customer?: {
      email?: string;
      customer_code?: string;
    } | null;
  };
};

async function resolveUserId(
  reference?: string,
  metadataUserId?: string,
  customerCode?: string,
): Promise<string | null> {
  const admin = createAdminClient();

  if (reference) {
    const { data: paymentRow } = await admin
      .from("verification_payments")
      .select("user_id")
      .eq("reference", reference)
      .maybeSingle();
    if (paymentRow?.user_id) return paymentRow.user_id as string;
  }

  if (metadataUserId) return metadataUserId;

  if (customerCode) {
    const { data: profileRow } = await admin
      .from("profiles")
      .select("id")
      .eq("paystack_customer_code", customerCode)
      .maybeSingle();
    if (profileRow?.id) return profileRow.id as string;
  }

  return null;
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!verifyPaystackSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: PaystackWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as PaystackWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const event = payload.event ?? "";
  const data = payload.data ?? {};
  const customerCode = data.customer?.customer_code;
  const admin = createAdminClient();

  try {
    if (event === "charge.success") {
      const amount = data.amount ?? 0;
      const currency = data.currency ?? "NGN";
      const reference = data.reference;

      if (reference && currency === "NGN" && amount >= VERIFICATION_PRICE_KOBO) {
        const userId = await resolveUserId(
          reference,
          data.metadata?.user_id,
          customerCode,
        );

        if (userId) {
          await activateUserVerification({
            userId,
            reference,
            amountMinor: amount,
            currency,
            paidAt: data.paid_at,
            customerCode: customerCode ?? null,
            subscriptionCode: data.subscription_code ?? null,
            nextPaymentDate: data.next_payment_date ?? null,
          });
        }
      }
    } else if (event === "subscription.create" && customerCode) {
      const userId = await resolveUserId(
        undefined,
        data.metadata?.user_id,
        customerCode,
      );

      if (userId) {
        const update: Record<string, unknown> = {
          subscription_status: "active",
          paystack_customer_code: customerCode,
          updated_at: new Date().toISOString(),
        };

        if (data.subscription_code) {
          update.paystack_subscription_code = data.subscription_code;
        }
        if (data.next_payment_date) {
          const parsed = new Date(data.next_payment_date).getTime();
          if (!Number.isNaN(parsed)) {
            update.verified_until = new Date(
              parsed + 24 * 60 * 60 * 1000,
            ).toISOString();
          }
        }

        await admin.from("profiles").update(update).eq("id", userId);
      }
    } else if (event === "invoice.payment_failed" && customerCode) {
      await admin
        .from("profiles")
        .update({
          subscription_status: "attention",
          updated_at: new Date().toISOString(),
        })
        .eq("paystack_customer_code", customerCode);
    } else if (event === "subscription.not_renew" && customerCode) {
      await admin
        .from("profiles")
        .update({
          subscription_status: "non_renewing",
          updated_at: new Date().toISOString(),
        })
        .eq("paystack_customer_code", customerCode);
    } else if (event === "subscription.disable" && customerCode) {
      await admin
        .from("profiles")
        .update({
          subscription_status: "cancelled",
          updated_at: new Date().toISOString(),
        })
        .eq("paystack_customer_code", customerCode);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook error";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}