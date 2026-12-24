const format = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

/** 1500 -> "₹1,500.00". The website's own copy of this setting is in client/src/constants/clinic.js. */
export const money = (amount) => format.format(amount);

// Amounts are stored in rupees and calculated in whole paise, because 0.1 + 0.2 is not 0.3.
// toFixed clears the noise of the multiplication first: 1.005 * 100 is 100.49999999999999.
export const toPaise = (rupees) => Math.round(Number((rupees * 100).toFixed(4)));
export const toRupees = (paise) => paise / 100;
