import { asBytes, asText, asUint, fail, type FieldValue, readFields } from '@/realtime/pb';

import { chunk, fixed, uint, varint } from '../helpers/protobuf';

function read(bytes: number[]): [number, FieldValue][] {
  const fields: [number, FieldValue][] = [];
  readFields(Uint8Array.from(bytes), (field, value) => fields.push([field, value]));
  return fields;
}

it('reads varints above 2^31 (timestamps) and large field numbers', () => {
  expect(read([...uint(3, 4_000_000_000), ...uint(1000, 0)])).toEqual([
    [3, 4_000_000_000],
    [1000, 0],
  ]);
});

it('passes over every wire type, including 10-byte negative numbers', () => {
  const fields = read([
    ...uint(9, 2n ** 64n - 5n),
    ...fixed(10, 1),
    ...chunk(11, [1, 2, 3]),
    ...fixed(12, 5),
    ...uint(1, 7),
  ]);
  expect(fields.map(([field]) => field)).toEqual([9, 10, 11, 12, 1]);
  expect(fields[4]).toEqual([1, 7]);
});

it.each([
  ['a tag without a value', [0x08]],
  ['a varint cut in the middle', [0x08, 0x80]],
  ['a length past the end', [0x12, 0x05, 0x01]],
  ['a cut fixed64', fixed(1, 1).slice(0, -1)],
  ['a cut fixed32', fixed(1, 5).slice(0, -1)],
  ['a varint over 64 bits', [0x08, ...new Array(9).fill(0xff), 0x02]],
  ['an endless varint', [0x08, ...new Array(20).fill(0x80)]],
  ['field number 0', [0x00, 0x00]],
  ['a field number over the protobuf limit', [...varint(2 ** 29 * 8), 0]],
  ['a group start', [0x0b]],
  ['a group end', [0x0c]],
  ['wire type 6', [0x0e]],
  ['wire type 7', [0x0f]],
])('throws on %s', (_, bytes) => {
  expect(() => read(bytes)).toThrow('protobuf');
});

it('returns typed values and refuses the wrong type', () => {
  const bytes = Uint8Array.from([0x55, 0x31]);
  expect(asBytes(bytes)).toBe(bytes);
  expect(asText(bytes)).toBe('U1');
  expect(asUint(5)).toBe(5);
  expect(() => asBytes(5)).toThrow('protobuf');
  expect(() => asText(null)).toThrow('protobuf');
  expect(() => asUint(bytes)).toThrow('protobuf');
});

it('refuses numbers it cannot hold exactly', () => {
  const [[, huge] = []] = read(uint(1, 2n ** 60n));
  expect(() => asUint(huge!)).toThrow('protobuf');
});

it('gives null for text that is not printable ASCII', () => {
  expect(asText(Uint8Array.from(Buffer.from('č', 'utf8')))).toBeNull();
  expect(asText(Uint8Array.from([0x31, 0]))).toBeNull();
});

it('fails with one common prefix', () => {
  expect(() => fail('x')).toThrow('Invalid protobuf: x');
});
