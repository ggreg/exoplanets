/**
 * Optional page-view counting with GoatCounter (https://www.goatcounter.com).
 *
 * Off unless the site is built with NEXT_PUBLIC_GOATCOUNTER_CODE set to the
 * GoatCounter site code (the "mysite" in mysite.goatcounter.com). GoatCounter
 * sets no cookies and stores no personal data; nothing from the investigation
 * (notes, predictions, results) is ever sent.
 */
const code = (process.env.NEXT_PUBLIC_GOATCOUNTER_CODE ?? "").trim();

export const ANALYTICS_ENABLED = /^[a-z0-9][a-z0-9-]*$/i.test(code);
export const GOATCOUNTER_ENDPOINT = ANALYTICS_ENABLED ? `https://${code}.goatcounter.com/count` : "";
export const GOATCOUNTER_SCRIPT = "https://gc.zgo.at/count.js";
