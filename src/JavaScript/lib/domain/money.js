/** Money is computed in integer paise to avoid float drift, then returned as rupees. */
export const toPaise = (rupees) => Math.round(rupees * 100);
export const fromPaise = (paise) => paise / 100;
/** Round a rupee amount to the nearest paisa (half away from zero). */
export const roundRupees = (rupees) => (Math.sign(rupees) * Math.round(Math.abs(rupees) * 100 + Number.EPSILON)) / 100;
