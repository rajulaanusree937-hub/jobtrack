export const STATUSES = [
  { value: 'wishlist', label: 'Wishlist' },
  { value: 'applied', label: 'Applied' },
  { value: 'interviewing', label: 'Interviewing' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
];

export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.value, s.label]));

// Single source of truth for the default list order (used by the dashboard and the Clear filters button).
export const DEFAULT_SORT = '-createdAt';

export const SORT_OPTIONS = [
  { value: DEFAULT_SORT, label: 'Newest first' },
  { value: 'createdAt', label: 'Oldest first' },
  { value: '-appliedDate', label: 'Applied (recent)' },
  { value: 'company', label: 'Company A–Z' },
];

export const PAGE_SIZE = 10;
