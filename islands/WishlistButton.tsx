import { useEffect, useState } from "preact/hooks";
import {
  isFavorite,
  subscribeWishlist,
  toggleFavorite,
} from "../lib/esmera/wishlist.ts";

export interface WishlistButtonProps {
  productId: string;
  productTitle: string;
  /** Miniatura e preço da peça no cadastro do 1º favorito. */
  productImage?: string;
  productPrice?: string | null;
}

/**
 * Coração dos cards. No primeiro toque sem cadastro, a central de favoritos
 * (FavoritesCenter) pede nome + WhatsApp e salva a peça em seguida.
 */
export default function WishlistButton(
  { productId, productTitle, productImage, productPrice }: WishlistButtonProps,
) {
  const [favorited, setFavorited] = useState(false);

  useEffect(() => {
    setFavorited(isFavorite(productId));
    return subscribeWishlist(() => setFavorited(isFavorite(productId)));
  }, [productId]);

  return (
    <button
      type="button"
      class="esv-card-wishlist"
      aria-pressed={favorited ? "true" : "false"}
      aria-label={favorited
        ? `Remover ${productTitle} dos favoritos`
        : `Adicionar ${productTitle} aos favoritos`}
      data-favorited={favorited ? "true" : "false"}
      onClick={() =>
        toggleFavorite({
          id: productId,
          title: productTitle,
          image: productImage,
          price: productPrice,
        })}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path
          d="M12 20.5 4.6 13a4.5 4.5 0 0 1 6.4-6.3l1 1 1-1a4.5 4.5 0 0 1 6.4 6.3Z"
          fill={favorited ? "currentColor" : "none"}
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  );
}
