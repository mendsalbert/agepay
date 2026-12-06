/** Convert a CCD decimal string or number into microCCD. At most 6 decimal places. */
export function ccdToMicro(amount: number | string): bigint {
  const text = typeof amount === "number" ? amount.toString() : amount.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(text)) {
    throw new Error("CCD amount must be a positive number with at most 6 decimal places");
  }
  if (text === "0" || /^0\.0*$/.test(text)) {
    throw new Error("CCD amount must be greater than zero");
  }
  const [whole, frac = ""] = text.split(".");
  return BigInt(whole) * BigInt(1000000) + BigInt((frac + "000000").slice(0, 6));
}

export function formatMicroCcd(micro: bigint): string {
  const negative = micro < 0n;
  const abs = negative ? -micro : micro;
  const scale = BigInt(1000000);
  const whole = abs / scale;
  const frac = (abs % scale).toString().padStart(6, "0").replace(/0+$/, "");
  const body = frac.length > 0 ? `${whole}.${frac}` : whole.toString();
  return negative ? `-${body}` : body;
}

export function paymentMemo(paymentId: string): string {
  const memo = `agepay:${paymentId}`;
  if (Buffer.byteLength(memo) > 256) {
    throw new Error("Payment memo exceeds the Concordium 256-byte limit");
  }
  return memo;
}

export function memoMatches(observedHex: string, expectedText: string): boolean {
  const expectedHex = Buffer.from(expectedText, "utf8").toString("hex").toLowerCase();
  const normalized = observedHex.replace(/^0x/, "").toLowerCase();
  if (normalized === expectedHex) return true;
  if (normalized.length > 4 && normalized.slice(4) === expectedHex) return true;
  return false;
}
