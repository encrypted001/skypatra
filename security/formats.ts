export function ipv4(value: string): boolean {
  const parts = value.split(".");
  return (
    parts.length === 4 &&
    parts.every(
      (part) => /^(?:0|[1-9][0-9]{0,2})$/.test(part) && Number(part) <= 255,
    )
  );
}

export function ipv6(input: string): boolean {
  let value = input;
  if (value.includes(".")) {
    const colon = value.lastIndexOf(":");
    if (colon < 0 || !ipv4(value.slice(colon + 1))) return false;
    value = `${value.slice(0, colon)}:0:0`;
  }
  const chunks = value.split("::");
  const segmentCount = chunks.flatMap((part) => (part ? part.split(":") : []));
  if (!segmentCount.every((part) => /^[a-f0-9]{1,4}$/i.test(part)))
    return false;
  if (chunks.length === 2) return segmentCount.length < 8;
  return chunks.length === 1 && segmentCount.length === 8;
}

export function jwt(value: string): boolean {
  const [header, claims, signature] = value.split(".");
  if (!header || !claims || !signature || signature.length % 4 === 1)
    return false;
  try {
    const decode = (part: string): unknown => {
      const bytes = Uint8Array.from(
        atob(part.replace(/-/g, "+").replace(/_/g, "/")),
        (char) => char.charCodeAt(0),
      );
      return JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(bytes),
      );
    };
    const decodedHeader = decode(header);
    const decodedClaims = decode(claims);
    return (
      decodedHeader !== null &&
      typeof decodedHeader === "object" &&
      !Array.isArray(decodedHeader) &&
      "alg" in decodedHeader &&
      typeof decodedHeader.alg === "string" &&
      decodedHeader.alg.length > 0 &&
      decodedClaims !== null &&
      typeof decodedClaims === "object" &&
      !Array.isArray(decodedClaims)
    );
  } catch {
    return false;
  }
}

export function digitsOnly(value: string) {
  return value.replace(/[^0-9]/g, "");
}
