const format = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

/** 1500 -> "₹1,500.00". The website's own copy of this setting is in client/src/constants/clinic.js. */
export const money = (amount) => format.format(amount);
