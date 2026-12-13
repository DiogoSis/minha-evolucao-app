// pt-BR number formatting shared by the domain texts and the UI. Pure (tested in Node).

/** Real minus sign (U+2212), never the hyphen. */
export const MINUS = '−';

/** Locale number with fixed decimals and a real minus sign: num(-1234.5, 1) → '−1.234,5'. */
export function num(value: number, digits = 0): string {
  const text = value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return text.replace('-', MINUS);
}

/** Explicit sign for positive values: '+0,4', '−0,4', '0,0'. */
export const signedNum = (value: number, digits = 0) => (value > 0 ? '+' : '') + num(value, digits);
