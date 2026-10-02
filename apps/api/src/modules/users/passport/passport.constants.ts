/** DIS-111: a point passport snaps to the nearest catalog city within this distance. */
export const PASSPORT_SNAP_KM = 100;

/** DIS-112: how many recent places `myPassport` lists. */
export const PASSPORT_RECENT_MAX = 5;

/** DIS-110: shorter queries return nothing. */
export const PLACE_QUERY_MIN = 2;

/** DIS-118: passport changes allowed per member per 24 h window (anti-abuse; no-ops and clears do not count). */
export const PASSPORT_CHANGES_PER_DAY = 10;
export const PASSPORT_CHANGE_WINDOW_S = 24 * 60 * 60;
