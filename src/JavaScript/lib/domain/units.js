const TABLE = {
    g: { base: "g", factor: 1 },
    kg: { base: "g", factor: 1000 },
    ml: { base: "ml", factor: 1 },
    l: { base: "ml", factor: 1000 },
    pcs: { base: "pcs", factor: 1 },
    dozen: { base: "pcs", factor: 12 },
};
export const UNITS = Object.keys(TABLE);
export function isUnit(value) {
    return value in TABLE;
}
export function areCompatible(a, b) {
    return TABLE[a].base === TABLE[b].base;
}
export function convert(quantity, from, to) {
    if (!areCompatible(from, to)) {
        throw new Error(`Cannot convert ${from} to ${to}`);
    }
    return (quantity * TABLE[from].factor) / TABLE[to].factor;
}
