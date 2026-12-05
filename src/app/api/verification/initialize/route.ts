import { NextResponse, type NextRequest } from "next/server";
import { initializePaystackTransaction } from "@/lib/paystack";
import { isProfileVerified, VERIFICATION_PRICE_KOBO } from "@/lib/profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    if (process.env.NEXT_PUBLIC_PAYSTACK_ENABLED !== "true") {
      return NextResponse.json(
        {
          error:
            "Verification billing is opening soon. Checkout is temporarily paused while we finalize our payment setup.",
        },
        { status: 503 },
      );
    }

    if (
      !process.env.PAYSTACK_SECRET_KEY?.trim() ||
      !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    ) {
      return NextResponse.json(
        {
          error:
            "Verification billing is not configured yet. Add PAYSTACK_SECRET_KEY and SUPABASE_SERVICE_ROLE_KEY to your environment variables.",
        },
        { status: 503 },
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email) {
      return NextResponse.json(
        { error: "Please sign in with an email address to get verified." },
        { status: 401 },
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, is_verified, verified_until")
      .eq("id", user.id)
      .maybeSingle();

    if (isProfileVerified(profile)) {
      return NextResponse.json(
        { error: "Your account is already verified." },
        { status: 400 },
      );
    }

    const reference = `SAL_VER_${user.id.replace(/-/g, "").slice(0, 12)}_${Date.now()}`;
    const origin =
      process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
      request.nextUrl.origin;
    const callbackUrl = `${origin}/api/verification/callback`;

    const admin = createAdminClient();
    const { error: insertError } = await admin
      .from("verification_payments")
      .insert({
        user_id: user.id,
        provider: "paystack",
        reference,
        amount_minor: VERIFICATION_PRICE_KOBO,
        currency: "NGN",
        status: "pending",
      });

    if (insertError) {
      return NextResponse.json(
        { error: `Could not create payment record: ${insertError.message}` },
        { status: 500 },
      );
    }

    const paystackRes = await initializePaystackTransaction({
      email: user.email,
      reference,
      callbackUrl,
      userId: user.id,
    });

    if (!paystackRes.status || !paystackRes.data?.authorization_url) {
      await admin
        .from("verification_payments")
        .update({ status: "failed" })
        .eq("reference", reference);

      return NextResponse.json(
        {
          error:
            paystackRes.message ||
            "Paystack could not initialize checkout. Please try again.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      authorizationUrl: paystackRes.data.authorization_url,
      reference: paystackRes.data.reference,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Could not start verification checkout.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}