const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const plain = new Intl.NumberFormat("en-US");

export const DASH = "–";
export const money = (cents: number | null) => (cents === null ? DASH : whole.format(cents / 100));
export const cents = (value: number | null) => (value === null ? DASH : exact.format(value / 100));
export const number = (n: number | null) => (n === null ? DASH : plain.format(n));
export const times = (n: number | null) => (n === null ? DASH : `${n >= 10 || n === 0 ? n.toFixed(0) : n.toFixed(1)}×`);
export const some = (n: number, one: string, many = `${one}s`) => `${plain.format(n)} ${n === 1 ? one : many}`;
export const list = (items: string[]) => new Intl.ListFormat("en-US").format(items);
