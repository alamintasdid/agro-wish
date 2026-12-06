/**
 * Calculates organic nutrient equivalents (Urea, TSP, MoP) and fertilizer cost savings
 * from farm livestock, poultry, crop residues, and organic materials (BARC guidelines).
 */

const FERTILIZER_PRICES_BDT = {
  urea: 27,
  tsp: 27,
  mop: 20
};

// Nutrient yield (kg per season) per unit of farm resource
const RESOURCE_NUTRIENT_TABLE = {
  livestock: { organicKgPerUnit: 600, ureaPerUnit: 6.5, tspPerUnit: 3.2, mopPerUnit: 4.5 },
  poultry: { organicKgPerUnit: 12, ureaPerUnit: 0.35, tspPerUnit: 0.25, mopPerUnit: 0.18 },
  crop_residue: { organicKgPerUnit: 0.6, ureaPerUnit: 0.012, tspPerUnit: 0.005, mopPerUnit: 0.018 },
  organic_material: { organicKgPerUnit: 1.0, ureaPerUnit: 0.025, tspPerUnit: 0.015, mopPerUnit: 0.02 }
};

/**
 * Estimates seasonal chemical fertilizer replacement and BDT savings from recorded resources.
 */
function calculateResourceNutrientEquivalents(resources = [], landSize = 1) {
  let ureaKg = 0;
  let tspKg = 0;
  let mopKg = 0;
  let totalOrganicKg = 0;
  const breakdown = [];

  for (const res of resources) {
    const type = String(res.resource_type || '').trim();
    const spec = RESOURCE_NUTRIENT_TABLE[type];
    if (!spec) continue;

    const qty = Math.max(0, parseFloat(res.quantity) || 1);
    const organic = qty * spec.organicKgPerUnit;
    const u = qty * spec.ureaPerUnit;
    const t = qty * spec.tspPerUnit;
    const m = qty * spec.mopPerUnit;

    totalOrganicKg += organic;
    ureaKg += u;
    tspKg += t;
    mopKg += m;

    breakdown.push({
      resource_type: type,
      resource_name: res.resource_name || type,
      quantity: qty,
      organic_compost_kg: Math.round(organic),
      urea_kg_saved: parseFloat(u.toFixed(1)),
      tsp_kg_saved: parseFloat(t.toFixed(1)),
      mop_kg_saved: parseFloat(m.toFixed(1))
    });
  }

  // Cap seasonal savings proportionally to cultivated land size
  const landCapBdt = Math.max(1, parseFloat(landSize) || 1) * 90;
  const rawSavings =
    ureaKg * FERTILIZER_PRICES_BDT.urea +
    tspKg * FERTILIZER_PRICES_BDT.tsp +
    mopKg * FERTILIZER_PRICES_BDT.mop;
  const totalSavingsBdt = Math.round(Math.min(rawSavings, landCapBdt));

  return {
    urea_kg_saved: parseFloat(ureaKg.toFixed(1)),
    tsp_kg_saved: parseFloat(tspKg.toFixed(1)),
    mop_kg_saved: parseFloat(mopKg.toFixed(1)),
    total_organic_kg: Math.round(totalOrganicKg),
    total_savings_bdt: totalSavingsBdt,
    breakdown
  };
}

module.exports = {
  calculateResourceNutrientEquivalents
};
