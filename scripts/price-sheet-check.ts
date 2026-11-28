import { CATALOG, quote } from '../src/lib/checkout-catalog';
const sheet: Record<string, number[]> = {
  "Rene's Custom Adventure – Half Day": [495.00,587.81,680.63,773.44,866.25],
  'Half Day Reef Fishing': [495.00,587.81,680.63,773.44,866.25],
  'Full Day Reef Fishing': [742.50,835.31,928.13,1020.94,1113.75],
  'Half Day Deep Sea Fishing': [742.50,835.31,928.13,1020.94,1113.75],
  'Full Day Deep Sea Fishing': [1113.75,1206.56,1299.38,1392.19,1485.00],
  'Half Day Secret Beach Escape': [495.00,587.81,680.63,773.44,866.25],
  'Full Day Secret Beach Escape': [742.50,835.31,928.13,1020.94,1113.75],
  'Private Sunset Cruise': [495.00,587.81,680.63,773.44,866.25],
  "Rene's Custom Adventure – Full Day (BBQ Included)": [835.31,928.13,1020.94,1113.75,1206.56],
};
let bad = 0;
for (const [item, want] of Object.entries(sheet)) {
  want.forEach((w, i) => {
    const extra = i; const lines = [{ name: item, quantity: 1, amount: CATALOG[item].amount, boat: true }];
    if (extra) lines.push({ name: 'Additional Guest', quantity: extra, amount: CATALOG['Additional Guest'].amount, boat: CATALOG['Additional Guest'].boat });
    const q = quote(lines); const cash = (q.total - q.cardFee) / 100;
    if (Math.abs(cash - w) > 0.011) { bad++; console.log('MISMATCH', item, 4 + extra, 'guests: ours', cash.toFixed(2), 'sheet', w.toFixed(2)); }
  });
}
console.log(bad ? `${bad} mismatches` : 'ALL 45 price-sheet totals match (cash/Venmo, no BBQ-extra)');
const m = quote([{ name: 'x', quantity: 1, amount: 90000, boat: true }, { name: 's', quantity: 4, amount: 1500, boat: false }]);
console.log('Matt check (deep sea full + 4 snorkel): cash', (m.total - m.cardFee) / 100, 'card', m.total / 100);