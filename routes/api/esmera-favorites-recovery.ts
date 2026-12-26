import type { Handlers } from "$fresh/server.ts";
import { getPayloadBaseURL } from "../../lib/payload/client.ts";
import {
  isFavoritesRecoveryEnabled,
  isRecoveryCode,
  RECOVERY_RESEND_SECONDS,
  type RecoveryStartResult,
  type RecoveryVerifyResult,
} from "../../lib/esmera/favoritesRecovery.ts";

const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;
const NO_STORE = { "cache-control": "no-store" };

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

/** Só aceita pedidos vindos do próprio site. */
function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

async function callCMS(
  path: string,
  body: Record<string, unknown>,
): Promise<{ status: number; data: Record<string, unknown> } | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(new URL(path, getPayloadBaseURL()), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    return {
      status: response.status,
      data: data && typeof data === "object" ? data : {},
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Proxy da recuperação de favoritos (contrato em
 * redesign/CONTRATO-recuperar-favoritos.md).
 *
 * - { step: "start", phone }        → CMS envia o código pelo WhatsApp.
 *   Responde igual exista ou não uma lista para o número.
 * - { step: "verify", phone, code } → devolve nome e peças só com o código certo.
 */
export const handler: Handlers = {
  async POST(req) {
    if (!isFavoritesRecoveryEnabled()) {
      return json({ ok: false, error: "unavailable" }, 404);
    }
    if (!isSameOrigin(req)) {
      return json({ ok: false, error: "unavailable" }, 403);
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return json({ ok: false, error: "invalid_request" }, 400);
    }

    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    if (!PHONE_PATTERN.test(phone)) {
      return json({ ok: false, error: "invalid_request" }, 400);
    }

    if (body.step === "start") {
      const upstream = await callCMS(
        "/api/storefront/leads/recovery/start",
        { phone },
      );
      if (!upstream || upstream.status >= 500) {
        const result: RecoveryStartResult = {
          ok: false,
          error: "unavailable",
        };
        return json(result, 502);
      }
      if (upstream.status === 429) {
        const retryAfter = Number(upstream.data.retryAfter);
        const result: RecoveryStartResult = {
          ok: false,
          error: "rate_limited",
          retryAfter: Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.ceil(retryAfter)
            : 60,
        };
        return json(result, 429);
      }
      // Número com ou sem lista: a resposta é sempre a mesma.
      const resendAfter = Number(upstream.data.resendAfter);
      const result: RecoveryStartResult = {
        ok: true,
        resendAfter: Number.isFinite(resendAfter) && resendAfter > 0
          ? Math.ceil(resendAfter)
          : RECOVERY_RESEND_SECONDS,
      };
      return json(result);
    }

    if (body.step === "verify") {
      const code = typeof body.code === "string" ? body.code.trim() : "";
      if (!isRecoveryCode(code)) {
        return json({ ok: false, error: "invalid_code" }, 400);
      }
      const upstream = await callCMS(
        "/api/storefront/leads/recovery/verify",
        { phone, code },
      );
      if (!upstream || upstream.status >= 500) {
        const result: RecoveryVerifyResult = {
          ok: false,
          error: "unavailable",
        };
        return json(result, 502);
      }
      if (upstream.status !== 200) {
        const error = upstream.data.error;
        const attemptsLeft = Number(upstream.data.attemptsLeft);
        const result: RecoveryVerifyResult = {
          ok: false,
          error: error === "expired" || error === "too_many_attempts"
            ? error
            : "invalid_code",
          attemptsLeft: Number.isFinite(attemptsLeft)
            ? Math.max(0, attemptsLeft)
            : undefined,
        };
        return json(result, upstream.status === 429 ? 429 : 400);
      }
      const name = typeof upstream.data.name === "string"
        ? upstream.data.name.trim().slice(0, 80)
        : "";
      const productIds = Array.isArray(upstream.data.productIds)
        ? upstream.data.productIds.map(String).filter((id) => /^\d+$/.test(id))
          .slice(0, 40)
        : [];
      const result: RecoveryVerifyResult = { ok: true, name, productIds };
      return json(result);
    }

    return json({ ok: false, error: "invalid_request" }, 400);
  },
};
