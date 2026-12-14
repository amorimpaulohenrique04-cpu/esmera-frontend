import { useEffect, useRef, useState } from "preact/hooks";
import {
  formatPhoneMask,
  normalizePhone,
  readWishlistIds,
  writeProfile,
  writeWishlistIds,
} from "../../lib/esmera/wishlist.ts";
import {
  maskPhoneForDisplay,
  RECOVERY_CODE_LENGTH,
  type RecoveryStartResult,
  type RecoveryVerifyResult,
} from "../../lib/esmera/favoritesRecovery.ts";

type Step = "closed" | "phone" | "code";

async function post<T>(body: Record<string, unknown>): Promise<T | null> {
  try {
    const response = await fetch("/api/esmera-favorites-recovery", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return await response.json() as T;
  } catch {
    return null;
  }
}

/**
 * "Já salvou peças antes?" no estado vazio de /favoritos. Usado só dentro da
 * ilha FavoritesPage. Etapas: número → código de 4 dígitos no WhatsApp →
 * seleção restaurada neste aparelho.
 */
export default function FavoritesRecovery(
  { onRecovered }: { onRecovered: (name: string, count: number) => void },
) {
  const [step, setStep] = useState<Step>("closed");
  const [phone, setPhone] = useState("");
  const [e164, setE164] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const phoneRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = globalThis.setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => globalThis.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    const target = step === "phone"
      ? phoneRef
      : step === "code"
      ? codeRef
      : null;
    target?.current?.focus({ preventScroll: true });
  }, [step]);

  const sendCode = async (number: string) => {
    setBusy(true);
    setError("");
    const result = await post<RecoveryStartResult>({
      step: "start",
      phone: number,
    });
    setBusy(false);
    if (result?.ok) {
      setE164(number);
      setCode("");
      setCooldown(result.resendAfter);
      setStep("code");
      return;
    }
    if (result && result.error === "rate_limited") {
      setCooldown(result.retryAfter);
      setError("Muitas tentativas. Aguarde um pouco para pedir outro código.");
      return;
    }
    setError("Não foi possível enviar o código agora. Tente de novo.");
  };

  const submitPhone = (event: Event) => {
    event.preventDefault();
    const number = normalizePhone(phoneRef.current?.value ?? phone);
    if (!number) {
      setError("Informe um WhatsApp válido com DDD.");
      phoneRef.current?.focus();
      return;
    }
    void sendCode(number);
  };

  const verify = async (value: string) => {
    if (busy || value.length !== RECOVERY_CODE_LENGTH) return;
    setBusy(true);
    setError("");
    const result = await post<RecoveryVerifyResult>({
      step: "verify",
      phone: e164,
      code: value,
    });
    setBusy(false);
    if (result?.ok) {
      const merged = [...new Set([...result.productIds, ...readWishlistIds()])];
      writeWishlistIds(merged);
      if (result.name.length >= 2) {
        writeProfile({ name: result.name, phone: e164 });
      }
      globalThis.dispatchEvent(
        new CustomEvent("esmera:wishlist-sync", {
          detail: { id: "*", favorited: true },
        }),
      );
      onRecovered(result.name, merged.length);
      return;
    }
    setCode("");
    codeRef.current?.focus();
    if (!result || result.error === "unavailable") {
      setError("Não foi possível conferir o código agora. Tente de novo.");
    } else if (result.error === "expired") {
      setError("Este código expirou. Peça um novo.");
    } else if (result.error === "too_many_attempts") {
      setError("Muitas tentativas. Peça um novo código.");
    } else {
      setError(
        typeof result.attemptsLeft === "number"
          ? `Código incorreto. ${
            result.attemptsLeft === 1
              ? "Resta 1 tentativa."
              : `Restam ${result.attemptsLeft} tentativas.`
          }`
          : "Código incorreto. Confira a mensagem no WhatsApp.",
      );
    }
  };

  if (step === "closed") {
    return (
      <p class="esm-recover-lead">
        Já salvou peças antes?{" "}
        <button type="button" onClick={() => setStep("phone")}>
          Informe seu WhatsApp para recuperar sua seleção.
        </button>
      </p>
    );
  }

  if (step === "phone") {
    return (
      <form class="esm-recover" onSubmit={submitPhone} noValidate>
        <p class="esm-recover-title">Recuperar minha seleção</p>
        <p class="esm-recover-desc">
          Enviaremos um código de {RECOVERY_CODE_LENGTH}{" "}
          dígitos no seu WhatsApp para confirmar que o número é seu.
        </p>
        <div class="esm-recover-row">
          <label class="esm-recover-field">
            <span class="esm-recover-label">WhatsApp</span>
            <input
              ref={phoneRef}
              type="tel"
              name="phone"
              inputMode="tel"
              autocomplete="tel"
              maxLength={15}
              value={phone}
              placeholder="(87) 99999-9999"
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? "esm-recover-error" : undefined}
              onInput={(event) => {
                const masked = formatPhoneMask(event.currentTarget.value);
                event.currentTarget.value = masked;
                setPhone(masked);
                if (error) setError("");
              }}
            />
          </label>
          <button
            type="submit"
            class="esm-recover-submit"
            disabled={busy || cooldown > 0}
          >
            {busy
              ? "Enviando…"
              : cooldown > 0
              ? `Aguarde ${cooldown}s`
              : "Enviar código"}
          </button>
        </div>
        {error && (
          <p id="esm-recover-error" class="esm-recover-error" role="alert">
            {error}
          </p>
        )}
        <button
          type="button"
          class="esm-recover-link"
          onClick={() => {
            setStep("closed");
            setError("");
          }}
        >
          Cancelar
        </button>
      </form>
    );
  }

  return (
    <form
      class="esm-recover"
      onSubmit={(event) => {
        event.preventDefault();
        void verify(codeRef.current?.value ?? code);
      }}
      noValidate
    >
      <p class="esm-recover-title">Digite o código</p>
      <p class="esm-recover-desc" aria-live="polite">
        Se houver uma seleção ligada a{" "}
        {maskPhoneForDisplay(e164)}, você receberá um código de{" "}
        {RECOVERY_CODE_LENGTH} dígitos no WhatsApp.
      </p>
      <div class="esm-recover-row">
        <label class="esm-recover-field">
          <span class="esm-recover-label">Código</span>
          <input
            ref={codeRef}
            class="esm-recover-code tabular"
            type="text"
            name="code"
            inputMode="numeric"
            autocomplete="one-time-code"
            pattern="[0-9]*"
            maxLength={RECOVERY_CODE_LENGTH}
            value={code}
            placeholder={"•".repeat(RECOVERY_CODE_LENGTH)}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={error ? "esm-recover-error" : undefined}
            onInput={(event) => {
              const digits = event.currentTarget.value.replace(/\D/g, "")
                .slice(0, RECOVERY_CODE_LENGTH);
              event.currentTarget.value = digits;
              setCode(digits);
              if (error) setError("");
              if (digits.length === RECOVERY_CODE_LENGTH) void verify(digits);
            }}
          />
        </label>
        <button type="submit" class="esm-recover-submit" disabled={busy}>
          {busy ? "Conferindo…" : "Confirmar"}
        </button>
      </div>
      {error && (
        <p id="esm-recover-error" class="esm-recover-error" role="alert">
          {error}
        </p>
      )}
      <p class="esm-recover-actions">
        <button
          type="button"
          class="esm-recover-link"
          disabled={busy || cooldown > 0}
          onClick={() => void sendCode(e164)}
        >
          {cooldown > 0 ? `Reenviar em ${cooldown}s` : "Reenviar código"}
        </button>
        <button
          type="button"
          class="esm-recover-link"
          onClick={() => {
            setStep("phone");
            setError("");
          }}
        >
          Trocar número
        </button>
      </p>
    </form>
  );
}
