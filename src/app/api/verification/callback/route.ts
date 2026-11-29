import { NextResponse, type NextRequest } from "next/server";
import {
  activateUserVerification,
  verifyPaystackTransaction,
} from "@/lib/paystack";
import { VERIFICATION_PRICE_KOBO } from "@/lib/profile";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    request.nextUrl.origin;

  const reference =
    request.nextUrl.searchParams.get("reference") ??
    request.nextUrl.searchParams.get("trxref");

  if (!reference) {
    return NextResponse.redirect(`${origin}/profile?verified=failed`);
  }

  try {
    const verifyRes = await verifyPaystackTransaction(reference);
    const tx = verifyRes.data;

    if (
      !verifyRes.status ||
      !tx ||
      tx.status !== "success" ||
      tx.currency !== "NGN" ||
      tx.amount < VERIFICATION_PRICE_KOBO
    ) {
      const admin = createAdminClient();
      await admin
        .from("verification_payments")
        .update({ status: "failed" })
        .eq("reference", reference);

      return NextResponse.redirect(`${origin}/profile?verified=failed`);
    }

    const admin = createAdminClient();
    const { data: ledgerRow } = await admin
      .from("verification_payments")
      .select("user_id")
      .eq("reference", reference)
      .maybeSingle();

    const userId =
      (ledgerRow?.user_id as string | undefined) ?? tx.metadata?.user_id;

    if (!userId) {
      return NextResponse.redirect(`${origin}/profile?verified=failed`);
    }

    await activateUserVerification({
      userId,
      reference: tx.reference,
      amountMinor: tx.amount,
      currency: tx.currency,
      paidAt: tx.paid_at,
      customerCode: tx.customer?.customer_code ?? null,
    });

    return NextResponse.redirect(`${origin}/profile?verified=success`);
  } catch {
    return NextResponse.redirect(`${origin}/profile?verified=failed`);
  }
}