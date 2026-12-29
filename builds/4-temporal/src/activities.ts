// The steps that touch the outside world. They are the same fake services that
// every build uses, with nothing added.
export { sendConfirmation } from 'shared/email';
export { reserve } from 'shared/inventory';
export { charge, refund } from 'shared/payment';
