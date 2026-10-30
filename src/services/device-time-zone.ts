import { DEFAULT_TIME_ZONE_ID } from '@/domain/auth';

/**
 * The register contract stores an IANA time zone and there is no update-profile
 * endpoint yet, so the app sends the device zone. Falls back to the product
 * default when Intl is unavailable or returns an empty value.
 */
export function getDeviceTimeZoneId(): string {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (typeof timeZone === 'string' && timeZone.trim().length > 0) {
      return timeZone;
    }
  } catch {
    // Fall through to the default below.
  }
  return DEFAULT_TIME_ZONE_ID;
}
