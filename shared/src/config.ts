// Settings that every build shares.

export const TABLES = {
  payments: 'sa-prep-payments',
  stock: 'sa-prep-stock',
  emails: 'sa-prep-emails',
  switches: 'sa-prep-switches',
};

export const ORDER_PRICE = 40;

/** An order that nobody reviews in this time is cancelled. */
export const REVIEW_TIMEOUT_SECONDS = 5 * 60;

/** How long a fake service takes to answer. */
export const NORMAL_RESPONSE_MS = 1_000;
export const SLOW_RESPONSE_MS = 15_000;
