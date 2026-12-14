import type { EsmeraObject, EsmeraVariant } from "../payload/types.ts";
import {
  createFramePersonalization,
  type FramePersonalization,
  framePhraseOptions,
  maxFrameTextLength,
  reconcileFramePersonalization,
} from "./framePersonalization.ts";

export interface QuickBuyDraft {
  quantity: number;
  variant?: EsmeraVariant;
  personalization: FramePersonalization;
  preset: string;
  custom: string;
}

export function createQuickBuyDraft(product: EsmeraObject): QuickBuyDraft {
  const variant = product.variants.find((item) => !item.disabled);
  return {
    quantity: 1,
    variant,
    personalization: createFramePersonalization(product, variant),
    preset: "",
    custom: "",
  };
}

export function changeQuickBuyMode(
  draft: QuickBuyDraft,
  mode: FramePersonalization["mode"],
): QuickBuyDraft {
  return {
    ...draft,
    personalization: { ...draft.personalization, mode, text: draft[mode] },
  };
}

export function changeQuickBuyText(
  draft: QuickBuyDraft,
  text: string,
): QuickBuyDraft {
  const mode = draft.personalization.mode;
  return {
    ...draft,
    [mode]: text,
    personalization: { ...draft.personalization, text },
  };
}

export function changeQuickBuyVariant(
  product: EsmeraObject,
  draft: QuickBuyDraft,
  variant: EsmeraVariant | undefined,
): QuickBuyDraft {
  const personalization = reconcileFramePersonalization(
    product,
    variant,
    draft.personalization,
  );
  const preset =
    framePhraseOptions(personalization.size).includes(draft.preset as never)
      ? draft.preset
      : "";
  const custom = draft.custom.slice(
    0,
    maxFrameTextLength(personalization.size),
  );
  return {
    ...draft,
    variant,
    preset,
    custom,
    personalization: {
      ...personalization,
      text: personalization.mode === "custom" ? custom : preset,
    },
  };
}

export function productDimensions(product: EsmeraObject): string {
  return product.attributes.find((item) => /dimens|medidas/i.test(item.label))
    ?.value ||
    product.description?.match(/Medidas:\s*([^\.]+)/i)?.[1]?.trim() ||
    (product.physicalSpecs?.widthMm && product.physicalSpecs.heightMm
      ? `${product.physicalSpecs.widthMm / 10} × ${
        product.physicalSpecs.heightMm / 10
      } cm`
      : "");
}

export function requestCartAdd(
  product: EsmeraObject,
  draft: QuickBuyDraft,
  personalization?: FramePersonalization,
): boolean {
  let accepted = false;
  globalThis.dispatchEvent(
    new CustomEvent("esmera:add-to-enquiry", {
      detail: {
        product,
        quantity: draft.quantity,
        variant: draft.variant,
        personalization,
        deferOpen: true,
        onAdded: () => {
          accepted = true;
        },
      },
    }),
  );
  return accepted;
}
