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
export const RESPONSE_MS = 1_000;

/** How long we wait for a slow service before giving up on the request. */
export const REQUEST_TIMEOUT_MS = 10_000;
