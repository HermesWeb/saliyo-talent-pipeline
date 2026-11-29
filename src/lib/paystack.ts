import crypto from "crypto";
import { VERIFICATION_PRICE_KOBO } from "@/lib/profile";
import { createAdminClient } from "@/lib/supabase/admin";

const PAYSTACK_BASE_URL = "https://api.paystack.co";

export type PaystackInitializeResponse = {
  status: boolean;
  message: string;
  data?: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
};

export type PaystackTransactionData = {
  id: number;
  status: string;
  reference: string;
  amount: number;
  currency: string;
  paid_at?: string | null;
  metadata?: {
    user_id?: string;
    purpose?: string;
  } | null;
  customer?: {
    email?: string;
    customer_code?: string;
  } | null;
  plan?: string | { plan_code?: string } | null;
  plan_object?: {
    plan_code?: string;
  } | null;
};

export type PaystackVerifyResponse = {
  status: boolean;
  message: string;
  data?: PaystackTransactionData;
};

export function getPaystackSecretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("PAYSTACK_SECRET_KEY is not configured.");
  }
  return key;
}

export function getPaystackPlanCode(): string | null {
  const plan = process.env.PAYSTACK_VERIFICATION_PLAN_CODE?.trim();
  return plan || null;
}

export function verifyPaystackSignature(
  rawBody: string,
  signatureHeader: string | null,
): boolean {
  if (!signatureHeader) return false;
  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) return false;

  const expectedHex = crypto
    .createHmac("sha512", secretKey)
    .update(rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const receivedBuf = Buffer.from(signatureHeader.trim(), "utf8");

  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export async function initializePaystackTransaction(params: {
  email: string;
  reference: string;
  callbackUrl: string;
  userId: string;
}): Promise<PaystackInitializeResponse> {
  const secretKey = getPaystackSecretKey();
  const planCode = getPaystackPlanCode();

  const body: Record<string, unknown> = {
    email: params.email,
    amount: VERIFICATION_PRICE_KOBO,
    currency: "NGN",
    reference: params.reference,
    callback_url: params.callbackUrl,
    metadata: {
      user_id: params.userId,
      purpose: "saliyo_verification",
    },
  };

  if (planCode) {
    body.plan = planCode;
  }

  const response = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  return (await response.json()) as PaystackInitializeResponse;
}

export async function verifyPaystackTransaction(
  reference: string,
): Promise<PaystackVerifyResponse> {
  const secretKey = getPaystackSecretKey();

  const response = await fetch(
    `${PAYSTACK_BASE_URL}/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
      cache: "no-store",
    },
  );

  return (await response.json()) as PaystackVerifyResponse;
}

export async function activateUserVerification(params: {
  userId: string;
  reference: string;
  amountMinor: number;
  currency: string;
  paidAt?: string | null;
  customerCode?: string | null;
  subscriptionCode?: string | null;
  nextPaymentDate?: string | null;
}): Promise<void> {
  const admin = createAdminClient();
  const paidIso = params.paidAt ?? new Date().toISOString();

  // Grant 31 days from payment (or 1 day past Paystack's next renewal date)
  const fallbackExpiry = new Date(
    Date.now() + 31 * 24 * 60 * 60 * 1000,
  ).toISOString();

  let verifiedUntil = fallbackExpiry;
  if (params.nextPaymentDate) {
    const parsed = new Date(params.nextPaymentDate).getTime();
    if (!Number.isNaN(parsed)) {
      verifiedUntil = new Date(parsed + 24 * 60 * 60 * 1000).toISOString();
    }
  }

  await admin.from("verification_payments").upsert(
    {
      user_id: params.userId,
      provider: "paystack",
      reference: params.reference,
      amount_minor: params.amountMinor,
      currency: params.currency || "NGN",
      status: "paid",
      paid_at: paidIso,
    },
    { onConflict: "reference" },
  );

  const { data: existingProfile } = await admin
    .from("profiles")
    .select("verified_at, paystack_customer_code, paystack_subscription_code")
    .eq("id", params.userId)
    .maybeSingle();

  const profileUpdate: Record<string, unknown> = {
    is_verified: true,
    verified_at: existingProfile?.verified_at ?? paidIso,
    verified_until: verifiedUntil,
    subscription_status: "active",
    updated_at: new Date().toISOString(),
  };

  if (params.customerCode) {
    profileUpdate.paystack_customer_code = params.customerCode;
  }
  if (params.subscriptionCode) {
    profileUpdate.paystack_subscription_code = params.subscriptionCode;
  }

  const { error: updateError } = await admin
    .from("profiles")
    .update(profileUpdate)
    .eq("id", params.userId);

  if (updateError) {
    throw new Error(`Failed to activate profile verification: ${updateError.message}`);
  }
}