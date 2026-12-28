export function luhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index--) {
    const digit = digits.charCodeAt(index) - 48;
    const value = double ? digit * 2 : digit;
    sum += value > 9 ? value - 9 : value;
    double = !double;
  }
  return sum % 10 === 0;
}

// Verhoeff multiplication and permutation tables in digit order.
const product = [
  "0123456789",
  "1234067895",
  "2340178956",
  "3401289567",
  "4012395678",
  "5987604321",
  "6598710432",
  "7659821043",
  "8765932104",
  "9876543210",
];
const permutation = [
  "0123456789",
  "1576283094",
  "5803796142",
  "8916043527",
  "9453126870",
  "4286573901",
  "2793806415",
  "7046913258",
];

export function verhoeff(digits: string): boolean {
  let result = 0;
  for (let index = 0; index < digits.length; index++) {
    const digit = digits.charCodeAt(digits.length - 1 - index) - 48;
    const permuted = Number(permutation[index % 8]?.[digit]);
    result = Number(product[result]?.[permuted]);
  }
  return result === 0;
}

export function ibanMod97(value: string): boolean {
  let remainder = 0;
  for (const char of value.slice(4) + value.slice(0, 4)) {
    const code = char.charCodeAt(0);
    remainder =
      code <= 57
        ? (remainder * 10 + code - 48) % 97
        : (remainder * 100 + code - 55) % 97;
  }
  return remainder === 1;
}
