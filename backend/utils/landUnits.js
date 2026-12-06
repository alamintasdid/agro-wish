/**
 * Bangladeshi land measurement unit conversion utilities.
 * Base unit: decimal (shotok).
 */

const LAND_UNITS = {
  decimal: 1.0,
  shotok: 1.0,
  katha: 1.65,
  bigha: 33.0,
  acre: 100.0,
  hectare: 247.1
};

function normalizeUnit(unit) {
  const key = String(unit || 'decimal').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(LAND_UNITS, key) ? key : 'decimal';
}

/**
 * Converts a land measurement from the given unit into decimals (shotok).
 */
function convertToDecimals(value, unit = 'decimal') {
  const num = parseFloat(value);
  if (isNaN(num) || num <= 0) return 0;
  const factor = LAND_UNITS[normalizeUnit(unit)];
  return parseFloat((num * factor).toFixed(2));
}

/**
 * Converts a land measurement in decimals (shotok) into the target unit.
 */
function convertFromDecimals(decimals, targetUnit = 'decimal') {
  const dec = parseFloat(decimals);
  if (isNaN(dec) || dec <= 0) return 0;
  const factor = LAND_UNITS[normalizeUnit(targetUnit)];
  return parseFloat((dec / factor).toFixed(2));
}

module.exports = {
  LAND_UNITS,
  convertToDecimals,
  convertFromDecimals
};
