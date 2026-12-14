/**
 * Recuperar a seleção de favoritos pelo WhatsApp, com código de 4 dígitos.
 *
 * O envio do código e a conferência acontecem no CMS (ver
 * redesign/CONTRATO-recuperar-favoritos.md). O site só repassa os pedidos e
 * nunca revela, antes do código certo, se um número tem lista ou nome.
 *
 * Fica desligado até o CMS publicar as rotas: ESMERA_FAVORITES_RECOVERY=1.
 */

export const RECOVERY_CODE_LENGTH = 4;
export const RECOVERY_RESEND_SECONDS = 30;

export type RecoveryStartResult =
  | { ok: true; resendAfter: number }
  | { ok: false; error: "rate_limited"; retryAfter: number }
  | { ok: false; error: "unavailable" };

export type RecoveryVerifyResult =
  | { ok: true; name: string; productIds: string[] }
  | {
    ok: false;
    error: "invalid_code" | "expired" | "too_many_attempts" | "unavailable";
    attemptsLeft?: number;
  };

export function isFavoritesRecoveryEnabled(): boolean {
  try {
    return Deno.env.get("ESMERA_FAVORITES_RECOVERY") === "1";
  } catch {
    return false;
  }
}

export function isRecoveryCode(value: string): boolean {
  return new RegExp(`^\\d{${RECOVERY_CODE_LENGTH}}$`).test(value);
}

/** "+5587999998888" → "(87) •••••-8888", para confirmar sem expor o número. */
export function maskPhoneForDisplay(e164: string): string {
  const digits = e164.replace(/\D/g, "").replace(/^55/, "");
  if (digits.length < 10) return "seu WhatsApp";
  return `(${digits.slice(0, 2)}) •••••-${digits.slice(-4)}`;
}
