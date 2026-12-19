/** Use sample catalogue content only for local development, never for a production build. */
export function allowMockCatalogFallback(productionBuild = import.meta.env.PROD): boolean {
  return !productionBuild;
}

export function catalogFallback<T>(
  fallback: T,
  context: string,
  error: unknown,
  productionBuild = import.meta.env.PROD,
): T {
  if (productionBuild) {
    console.error(`[catalog] ${context} unavailable`);
    throw new Error("This content is temporarily unavailable.");
  }

  console.warn(`[catalog] ${context} falling back to mock data:`, error);
  return fallback;
}
