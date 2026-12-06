/**
 * agroWish Backend - Shared Input & Security Validation Helpers
 */

// RFC 5322 compliant email regex
const RFC_EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

// Bangladeshi 11-digit mobile number (01XXXXXXXXX)
const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

// Approved blood groups
const VALID_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/**
 * Normalizes a Bangladeshi phone number to 11-digit 01XXXXXXXXX format.
 * Strips spaces/hyphens and converts +8801... or 8801... prefixes to 01...
 */
function normalizeBdPhone(raw) {
  if (raw === undefined || raw === null) return '';
  let cleaned = String(raw).replace(/[\s\-()]+/g, '');
  if (cleaned.startsWith('+8801')) {
    cleaned = '0' + cleaned.slice(4);
  } else if (cleaned.startsWith('8801')) {
    cleaned = '0' + cleaned.slice(3);
  }
  return cleaned;
}

/**
 * Validates password security rules:
 * - Minimum 8 characters
 * - At least 1 digit (0-9)
 * - At least 1 special character (e.g. !@#$%^&*)
 */
function validatePasswordStrength(password) {
  const pwd = typeof password === 'string' ? password : '';
  const checks = {
    minLength: pwd.length >= 8,
    hasNumber: /[0-9]/.test(pwd),
    hasSpecial: /[^A-Za-z0-9\s]/.test(pwd)
  };

  const missing = [];
  if (!checks.minLength) missing.push('কমপক্ষে ৮ অক্ষর');
  if (!checks.hasNumber) missing.push('কমপক্ষে ১টি সংখ্যা (0-9)');
  if (!checks.hasSpecial) missing.push('কমপক্ষে ১টি বিশেষ চিহ্ন (!@#$%^&*)');

  if (missing.length > 0) {
    return {
      valid: false,
      checks,
      message: `পাসওয়ার্ড দুর্বল: এতে ${missing.join(', ')} থাকতে হবে।`
    };
  }

  return { valid: true, checks, message: '' };
}

/**
 * Returns the list of locked identifier fields based on how the user registered.
 */
function getLockedFields(registeredWith) {
  if (registeredWith === 'phone') return ['phone'];
  if (registeredWith === 'both') return ['email', 'phone'];
  return ['email'];
}

module.exports = {
  RFC_EMAIL_REGEX,
  BD_PHONE_REGEX,
  VALID_BLOOD_GROUPS,
  normalizeBdPhone,
  validatePasswordStrength,
  getLockedFields
};
