import type { Position } from "../contracts";

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const invisible =
  /[\u00ad\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/gu;
const substitutions: Record<string, string> = {
  а: "a",
  е: "e",
  о: "o",
  р: "p",
  с: "c",
  х: "x",
  і: "i",
  ѕ: "s",
  у: "y",
  α: "a",
  ο: "o",
  ρ: "p",
  ι: "i",
};
const compatibility = /[\u2100-\u214f\uff01-\uff5e\u{1d400}-\u{1d7ff}]/u;

export function normalizePrompt(text: string) {
  const ascii = !/\P{ASCII}/u.test(text);
  if (ascii && !/[\t\r\v\f]|\s{2}/u.test(text)) {
    return {
      value: text.toLowerCase(),
      limited: false,
      position: (start: number, end: number): Position => ({ start, end }),
      altered: () => false,
    };
  }
  const capacity = text.length * (ascii ? 1 : 4);
  const starts = new Uint32Array(capacity);
  const ends = new Uint32Array(capacity);
  const alterations = new Uint8Array(capacity);
  const units: string[] = [];
  let hiddenStart: number | undefined;
  let limited = false;

  function appendUnit(
    char: string,
    start: number,
    end: number,
    altered: boolean,
  ) {
    const whitespace = /\s/u.test(char);
    const lineBreak = /[\n\r\u2028\u2029]/u.test(char);
    const previous = units.length - 1;
    if (whitespace && (units[previous] === " " || units[previous] === "\n")) {
      ends[previous] = end;
      if (lineBreak && units[previous] === " ") units[previous] = "\n";
      if (altered) alterations[previous] = 1;
      return;
    }
    if (units.length >= capacity) {
      limited = true;
      return;
    }
    const offset = units.length;
    starts[offset] = start;
    ends[offset] = end;
    alterations[offset] = Number(altered);
    units.push(whitespace ? (lineBreak ? "\n" : " ") : char);
  }

  function append(segment: string, index: number) {
    const visible = segment.replace(invisible, "");
    if (!visible) {
      hiddenStart ??= index;
      return;
    }
    const end = index + segment.length;
    const start = hiddenStart ?? index;
    const normalized = visible.normalize("NFKC").toLowerCase();
    const mapped = normalized.replace(
      /[аеорсхіѕуαορι]/gu,
      (char) => substitutions[char]!,
    );
    const altered =
      visible !== segment ||
      hiddenStart !== undefined ||
      mapped !== normalized ||
      compatibility.test(visible);
    hiddenStart = undefined;
    for (let i = 0; i < mapped.length && !limited; i++)
      appendUnit(mapped[i]!, start, end, altered);
  }

  function appendAscii(part: string, offset: number) {
    const lower = part.toLowerCase();
    for (let index = 0; index < lower.length && !limited; index++) {
      const start = hiddenStart ?? offset + index;
      appendUnit(
        lower[index]!,
        start,
        offset + index + 1,
        hiddenStart !== undefined,
      );
      hiddenStart = undefined;
    }
  }

  if (ascii) {
    appendAscii(text, 0);
  } else {
    // A line feed ends a grapheme cluster, including CRLF. Work line by line
    // so a single non-ASCII line does not force segmentation of an ASCII document.
    for (let offset = 0; offset < text.length && !limited;) {
      const newline = text.indexOf("\n", offset);
      const end = newline === -1 ? text.length : newline + 1;
      const line = text.slice(offset, end);
      if (
        /^[\u2100-\u214f\ufb00-\ufdff\ufe70-\ufefc\uff01-\uff5e]+$/u.test(line)
      ) {
        // Independent compatibility characters can be normalized without
        // grapheme iteration, stopping as soon as the output budget fills.
        for (let i = 0; i < line.length && !limited; i++)
          append(line[i]!, offset + i);
      } else if (!/\P{ASCII}/u.test(line)) {
        appendAscii(line, offset);
      } else {
        for (const { segment, index } of segmenter.segment(line)) {
          append(segment, offset + index);
          if (limited) break;
        }
      }
      offset = end;
    }
  }
  if (hiddenStart !== undefined && units.length) {
    ends[units.length - 1] = text.length;
    alterations[units.length - 1] = 1;
  }
  return {
    value: units.join(""),
    limited,
    position(start: number, end: number): Position {
      return { start: starts[start]!, end: ends[end - 1]! };
    },
    altered(start: number, end: number) {
      return alterations.subarray(start, end).includes(1);
    },
  };
}

const decoder = new TextDecoder("utf-8", { fatal: true });
export function* encodedBlocks(text: string) {
  let count = 0;
  for (const match of text.matchAll(
    /\bbase64:[ \t]{0,8}([a-z0-9+/]{16,1024}={0,2})(?![a-z0-9+/=])/gi,
  )) {
    if (++count > 16) return;
    const data = match[1]!;
    if (data.length % 4 !== 0) continue;
    try {
      const value = decoder.decode(
        Uint8Array.from(atob(data), (char) => char.charCodeAt(0)),
      );
      if (/\p{Cc}/u.test(value.replace(/[\t\r\n]/g, ""))) continue;
      yield { value, start: match.index, end: match.index + match[0].length };
    } catch {
      // Invalid encoding is untrusted text, with no error details propagated.
    }
  }
}
