/**
 * Exact same quantity-tier pricing calculation used in app-huevos & Supabase RPC.
 */
export function calculateDiscountedPrice(basePrice, quantity, discounts = []) {
  const numericBase = Math.max(0, Number(basePrice) || 0);
  const numericQty = Number(quantity) || 0;

  if (!Array.isArray(discounts) || discounts.length === 0 || numericQty <= 0) {
    return {
      basePrice: numericBase,
      finalPrice: numericBase,
      discount: null,
      savingsPerUnit: 0,
      savingsPercent: 0,
    };
  }

  const sorted = [...discounts].sort((a, b) => Number(a.minQty || 0) - Number(b.minQty || 0));

  const applicable = sorted.find((d) => {
    const min = Number(d.minQty || 0);
    const max = d.maxQty === null || d.maxQty === undefined || d.maxQty === '' ? null : Number(d.maxQty);
    return numericQty >= min && (max === null || numericQty <= max);
  });

  if (!applicable) {
    return {
      basePrice: numericBase,
      finalPrice: numericBase,
      discount: null,
      savingsPerUnit: 0,
      savingsPercent: 0,
    };
  }

  let finalPrice = numericBase;
  if (applicable.targetPrice !== undefined && applicable.targetPrice !== null && applicable.targetPrice !== '') {
    finalPrice = Math.max(0, Number(applicable.targetPrice));
  } else if (Number(applicable.value || 0) > 0) {
    if (applicable.type === 'percent') {
      finalPrice = Math.max(0, Math.round(numericBase * (1 - Number(applicable.value) / 100) * 100) / 100);
    } else {
      finalPrice = Math.max(0, numericBase - Number(applicable.value));
    }
  }

  const savingsPerUnit = Math.max(0, Math.round((numericBase - finalPrice) * 100) / 100);
  const savingsPercent = numericBase > 0 ? Math.round((savingsPerUnit / numericBase) * 100) : 0;

  return {
    basePrice: numericBase,
    finalPrice,
    discount: applicable,
    savingsPerUnit,
    savingsPercent,
  };
}

/**
 * Returns the next better discount tier above the current quantity, if any.
 */
export function getNextDiscountTier(basePrice, quantity, discounts = []) {
  if (!Array.isArray(discounts) || discounts.length === 0) return null;
  const current = calculateDiscountedPrice(basePrice, quantity, discounts);
  const sorted = [...discounts].sort((a, b) => Number(a.minQty || 0) - Number(b.minQty || 0));

  for (const tier of sorted) {
    const min = Number(tier.minQty || 0);
    if (min > Number(quantity || 0)) {
      const target = calculateDiscountedPrice(basePrice, min, discounts);
      if (target.finalPrice < current.finalPrice) {
        return {
          minQty: min,
          needed: Math.round((min - Number(quantity || 0)) * 100) / 100,
          targetPrice: target.finalPrice,
        };
      }
    }
  }
  return null;
}

/**
 * Returns the best (lowest) unit price available for a product across all its tiers.
 */
export function getLowestTierPrice(basePrice, discounts = []) {
  const numericBase = Math.max(0, Number(basePrice) || 0);
  if (!Array.isArray(discounts) || discounts.length === 0) return numericBase;
  let lowest = numericBase;
  for (const tier of discounts) {
    const calc = calculateDiscountedPrice(numericBase, Number(tier.minQty || 1), discounts);
    if (calc.finalPrice < lowest) lowest = calc.finalPrice;
  }
  return lowest;
}

/**
 * Checks whether the product supports fractional quantities (e.g. 0.5 cajón).
 */
export function supportsFractionalQty(discounts = []) {
  if (!Array.isArray(discounts)) return false;
  return discounts.some((d) => {
    const min = Number(d.minQty || 0);
    return min > 0 && min < 1;
  });
}

export function formatCurrency(amount) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export function formatQty(value) {
  return Number(value || 0).toLocaleString('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function formatTierRange(tier) {
  const min = Number(tier.minQty || 0);
  const max = tier.maxQty === null || tier.maxQty === undefined || tier.maxQty === '' ? null : Number(tier.maxQty);
  if (min <= 0.01 && max === null) return 'Precio especial';
  if (max === null) return `${formatQty(min)}+`;
  if (min === max) return `${formatQty(min)}`;
  return `${formatQty(min)} a ${formatQty(max)}`;
}

export function getTodayArgentina() {
  try {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Argentina/Buenos_Aires',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

export function formatDateAR(dateStr) {
  if (!dateStr) return '-';
  const parts = String(dateStr).split('T')[0].split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}
