import { EMAIL_PATTERN, ETHIOPIAN_CARRIERS } from '@/lib/constants/validation';

export type EthioNetwork = 'telebirr' | 'safaricom' | 'unknown';

export interface PhoneValidation {
  valid: boolean;
  normalized: string;   // always +2519XXXXXXXX
  network: EthioNetwork;
  error?: string;
}

/**
 * Detects obvious bogus, dummy, sequential, or repeated fake phone numbers.
 * Mirrors backend pkg/validations/phone.go IsBogusEthiopianPhone.
 * Examples blocked:
 *  - 912345678, 0912345678 (sequential ascending)
 *  - 987654321, 0987654321 (sequential descending)
 *  - 911111111, 922222222, 900000000 (all/mostly identical digits)
 *  - 911112222, 912121212 (repetitive block pairs or <=2 unique digits)
 */
export function isBogusPhone(subDigits: string): boolean {
  if (subDigits.length !== 9 || !/^\d{9}$/.test(subDigits)) {
    return true;
  }

  // Seeded test admin / demo adapter exemption (mirrors backend seededDemoSubscribers)
  if (subDigits === '911000000' || subDigits === '911223344') {
    return false;
  }

  // 1. Suffix digits (after the carrier prefix digit) are all identical (e.g. 911111111, 900000000)
  const suffix = subDigits.slice(1);
  if (new Set(suffix).size === 1) {
    return true;
  }

  // 2. Less than 3 unique digits total in the 9-digit number
  const uniqueDigits = new Set(subDigits);
  if (uniqueDigits.size <= 2) {
    return true;
  }

  // 3. Digit frequency: any single digit appearing 6+ times, or two digits each appearing 4+ times
  const counts: Record<string, number> = {};
  for (const ch of subDigits) {
    counts[ch] = (counts[ch] || 0) + 1;
  }
  const frequencies = Object.values(counts);
  if (frequencies.some(f => f >= 6)) {
    return true;
  }
  if (frequencies.filter(f => f >= 4).length >= 2) {
    return true;
  }

  // 4. 4 or more consecutive identical digits (e.g. 911112345)
  for (let i = 0; i <= subDigits.length - 4; i++) {
    if (
      subDigits[i] === subDigits[i + 1] &&
      subDigits[i] === subDigits[i + 2] &&
      subDigits[i] === subDigits[i + 3]
    ) {
      return true;
    }
  }

  // 5. Consecutive ascending or descending sequence of length >= 6
  let ascCount = 1;
  let descCount = 1;
  for (let i = 0; i < subDigits.length - 1; i++) {
    const diff = Number(subDigits[i + 1]) - Number(subDigits[i]);
    if (diff === 1) {
      ascCount++;
      if (ascCount >= 6) return true;
    } else {
      ascCount = 1;
    }

    if (diff === -1) {
      descCount++;
      if (descCount >= 6) return true;
    } else {
      descCount = 1;
    }
  }

  // 6. Common repetitive pairs e.g. 12121212 or 11221122
  if (subDigits.slice(1, 5) === subDigits.slice(5, 9)) {
    return true;
  }

  return false;
}

/** Finds the carrier row that owns a 9-digit subscriber number. */
function carrierFor(subDigits: string) {
  return ETHIOPIAN_CARRIERS.find(carrier => subDigits.startsWith(carrier.prefix));
}

function networkOf(code: string | undefined): EthioNetwork {
  if (code === 'ethio_telecom') return 'telebirr';
  if (code === 'safaricom') return 'safaricom';
  return 'unknown';
}

export function validateEthioPhone(raw: string): PhoneValidation {
  if (!raw || typeof raw !== 'string') {
    return {
      valid: false,
      normalized: '',
      network: 'unknown',
      error: 'Phone number is required.',
    };
  }

  const cleaned = raw.replace(/[\s\-().]/g, '');

  // Reject foreign country codes immediately
  if (cleaned.startsWith('+') && !cleaned.startsWith('+251')) {
    return {
      valid: false,
      normalized: '',
      network: 'unknown',
      error: 'Only Ethiopian phone numbers (+251...) are supported.',
    };
  }

  // Extract the 9-digit subscriber number
  let subDigits = cleaned;
  if (subDigits.startsWith('+251')) {
    subDigits = subDigits.slice(4);
  } else if (subDigits.startsWith('00251')) {
    subDigits = subDigits.slice(5);
  } else if (subDigits.startsWith('251') && subDigits.length === 12) {
    subDigits = subDigits.slice(3);
  } else if (subDigits.startsWith('0')) {
    subDigits = subDigits.slice(1);
  }

  if (!/^\d{9}$/.test(subDigits)) {
    return {
      valid: false,
      normalized: '',
      network: 'unknown',
      error: 'Enter a valid Ethiopian phone number (e.g. 0911223344 or +251911223344)',
    };
  }

  // Carrier policy is table-driven: an unknown prefix is invalid, a known but
  // disabled carrier reports "<carrier>_not_supported" (e.g. safaricom_not_supported).
  const carrier = carrierFor(subDigits);
  if (!carrier) {
    return {
      valid: false,
      normalized: '',
      network: 'unknown',
      error: 'Enter a valid Ethiopian phone number (e.g. 0911223344 or +251911223344)',
    };
  }
  if (!carrier.enabled) {
    return {
      valid: false,
      normalized: '',
      network: networkOf(carrier.code),
      error: `${carrier.name} numbers are not supported yet. Please use an Ethio Telecom number (09... or +2519...).`,
    };
  }

  if (isBogusPhone(subDigits)) {
    return {
      valid: false,
      normalized: '',
      network: networkOf(carrier.code),
      error: 'Please enter a valid active phone number. Sequential or repeated numbers are not allowed.',
    };
  }

  return { valid: true, normalized: '+251' + subDigits, network: networkOf(carrier.code) };
}

/** Quick boolean check — use validateEthioPhone for details */
export function isValidEthioPhone(phone: string): boolean {
  return validateEthioPhone(phone).valid;
}

/** Legacy alias — kept for backward compat */
export function isValidPhone(phone: string): boolean {
  return isValidEthioPhone(phone);
}

/** Format check for an email address (optional field; phone OTP is the authoritative channel). */
export function isValidEmail(email: string): boolean {
  if (!email) return false;
  return EMAIL_PATTERN.test(email.trim());
}

export function isValidPrice(price: number): boolean {
  return price > 0 && isFinite(price);
}

/** Validates that a URL is a safe image path accepted by the backend.
 *  Accepts: relative /uploads/ paths, Cloudinary URLs, and other trusted CDN prefixes.
 *  Rejects: javascript:, data: URIs, and arbitrary external URLs.
 */
export function isValidImageURL(url: string): boolean {
  if (typeof url !== 'string' || url.length < 5) return false;
  if (url.startsWith('/uploads/')) return true;
  const trustedPrefixes = [
    'https://picsum.photos/',
    'https://images.unsplash.com/',
    'https://lh3.googleusercontent.com/',
    'https://encrypted-tbn0.gstatic.com/',
    'https://res.cloudinary.com/',
  ];
  return trustedPrefixes.some(p => url.startsWith(p));
}
