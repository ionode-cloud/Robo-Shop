/**
 * Builds the canonical SEO-friendly storefront URL for a product using its slug
 * (falling back to _id/id only if slug is missing).
 */
export function getProductPath(product) {
  if (!product) return '/products';
  if (typeof product === 'string') return `/products/${encodeURIComponent(product)}`;
  const key = product.slug || product._id || product.id;
  if (!key) return '/products';
  return `/products/${encodeURIComponent(String(key))}`;
}
