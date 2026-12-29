/**
 * Validation constants shared by the form validators.
 *
 * Runtime limits (image counts, title length, price bounds) are read from the
 * admin-configured platform settings whenever they are available; the values
 * here are documented fallbacks that mirror the backend defaults.
 */

/** Account password length (matches backend pkg/validations/password.go 6-digit numeric PIN policy) */
export const ACCOUNT_PASSWORD_LENGTH = 6;
export const MIN_PASSWORD_LENGTH = 6;

/**
 * Mobile carrier numbering ranges accepted by the platform.
 * Mirrors backend pkg/validations/phone.go — adding or enabling a carrier is a
 * one-line data change; the validation logic never needs to be edited.
 */
export interface PhoneCarrier {
  code: 'ethio_telecom' | 'safaricom';
  name: string;
  /** First digit of the 9-digit subscriber number */
  prefix: string;
  enabled: boolean;
}

export const ETHIOPIAN_CARRIERS: readonly PhoneCarrier[] = [
  { code: 'ethio_telecom', name: 'Ethio Telecom', prefix: '9', enabled: true },
  // Safaricom ships disabled until its integration is approved. Flip `enabled`
  // to true to accept 07XXXXXXXX numbers everywhere.
  { code: 'safaricom', name: 'Safaricom Ethiopia', prefix: '7', enabled: false },
];

/** Ethiopian phone number patterns (Ethio Telecom 09... / +2519... only) */
export const ETHIO_PHONE_PATTERN = /^09\d{8}$/;
export const ETHIO_PHONE_INTERNATIONAL_PATTERN = /^\+2519\d{8}$/;

/** Email validation pattern */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Base fallback validation constants */
export const MIN_PRODUCT_TITLE_LENGTH = 3;
export const MAX_PRODUCT_TITLE_LENGTH = 200;
export const MIN_PRODUCT_DESCRIPTION_LENGTH = 10;
export const MAX_PRODUCT_DESCRIPTION_LENGTH = 5000;
export const MIN_PRODUCT_PRICE = 0.01;
export const MAX_PRODUCT_PRICE = 999_999_999.99;
export const MIN_IMAGES_PER_PRODUCT = 2;

export type UserTier = 'normal' | 'gold' | 'premium' | 'ultra';

/** Fallback image quota per tier — mirrors backend constants.Default*Max */
export const TIER_MAX_IMAGES_FALLBACK: Record<UserTier, number> = {
  normal: 2,
  gold: 7,
  premium: 20,
  ultra: 35,
};

/** Fallback location quota per tier — mirrors backend constants.Default*MaxLocations */
export const TIER_MAX_LOCATIONS_FALLBACK: Record<UserTier, number> = {
  normal: 1,
  gold: 3,
  premium: 10,
  ultra: 25,
};
