import people from "../content/people.json" with { type: "json" };
import documents from "../content/samples.json" with { type: "json" };

const orders = Array.from({ length: 40 }, (_, i) => ({
  id: 5000 + i,
  created_at: new Date(Date.UTC(2026, 11, 1, 9, i * 7)).toISOString().replace(".000", ""),
  customer: { name: ["Kelly", "Lucas", "Mariana"][i % 3], state: ["CA", "NY"][i % 2] },
  items: Array.from({ length: 1 + (i % 3) }, (_, k) => ({
    sku: `A-${(i * 7 + k) % 12}`, qty: 1 + ((i + k) % 4), price: [59.9, 12.5, 230][(i + k) % 3],
  })),
  ...(i % 5 ? {} : { coupon: "WINTER10" }),
}));

export const SAMPLES = {
  people,
  "people-1000": Array.from({ length: 1000 }, (_, i) => people[i % people.length]),
  orders,
  sequence: Array.from({ length: 1000 }, (_, i) => ({ id: i + 1 })),
  ...documents,
};

/** JSON text with one short record per line. */
export function pretty(value) {
  const oneLine = (x) => JSON.stringify(x, null, 1).replace(/\n\s*/g, " ");
  if (Array.isArray(value) && value.length && JSON.stringify(value[0]).length < 160) {
    return `[\n${value.map((x) => `  ${oneLine(x)}`).join(",\n")}\n]`;
  }
  return JSON.stringify(value, null, 2);
}
