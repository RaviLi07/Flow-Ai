import Decimal from "decimal.js";

export function toDecimal(value: string | number | Decimal | null | undefined): Decimal {
  if (value === null || value === undefined || value === "") {
    return new Decimal(0);
  }
  return new Decimal(value);
}

export function roundMoney(value: string | number | Decimal): string {
  return toDecimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function sumMoney(values: Array<string | number | Decimal>): string {
  const total = values.reduce<Decimal>((acc, v) => acc.plus(toDecimal(v)), new Decimal(0));
  return roundMoney(total);
}

export function multiplyMoney(qty: string | number, unitPrice: string | number): string {
  return roundMoney(toDecimal(qty).times(toDecimal(unitPrice)));
}

export function percentDiff(actual: string | number, expected: string | number): number {
  const exp = toDecimal(expected);
  if (exp.isZero()) {
    return toDecimal(actual).isZero() ? 0 : 100;
  }
  return toDecimal(actual).minus(exp).abs().dividedBy(exp).times(100).toDecimalPlaces(2).toNumber();
}
