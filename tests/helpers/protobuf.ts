// Hand-made protobuf wire bytes for the real-time decoder tests.

/** Base-128 varint of a non-negative integer. */
export function varint(value: number | bigint): number[] {
  let rest = BigInt(value);
  const bytes: number[] = [];
  while (rest > 0x7fn) {
    bytes.push(Number(rest & 0x7fn) | 0x80);
    rest >>= 7n;
  }
  return [...bytes, Number(rest)];
}

const tag = (field: number, wire: number) => varint(field * 8 + wire);

/** A varint field (wire type 0). */
export const uint = (field: number, value: number | bigint) => [...tag(field, 0), ...varint(value)];

/** A length-delimited field (wire type 2). */
export const chunk = (field: number, body: number[]) => [...tag(field, 2), ...varint(body.length), ...body];

/** A string field. */
export const text = (field: number, value: string) => chunk(field, [...Buffer.from(value, 'utf8')]);

/** A fixed-size field: wire type 1 (8 bytes) or 5 (4 bytes). */
export const fixed = (field: number, wire: 1 | 5) => [...tag(field, wire), ...new Array(wire === 1 ? 8 : 4).fill(0xff)];

/** FeedMessage parts: the header, one vehicle entity and its trip descriptor. */
export const header = (timestamp = 1000) => chunk(1, [...text(1, '2.0'), ...uint(3, timestamp)]);
export const entity = (vehicle: number[]) => chunk(2, [...text(1, 'e'), ...chunk(4, vehicle)]);
export const trip = (id: string) => chunk(1, text(1, id));
