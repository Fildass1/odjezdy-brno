// The part of the protobuf wire format that the GTFS-RT reader needs. The input comes from the network, so
// anything malformed throws.

/** A field as found on the wire: varint -> number, length-delimited -> bytes, fixed32/64 -> null (never needed). */
export type FieldValue = number | Uint8Array | null;

const MAX_FIELD = 2 ** 29 - 1;

/** Throws the error for input that is not a usable message. */
export function fail(what: string): never {
  throw new Error(`Invalid protobuf: ${what}`);
}

/** Calls `onField` for every field of one message, in wire order. */
export function readFields(buf: Uint8Array, onField: (field: number, value: FieldValue) => void): void {
  let pos = 0;

  // A value over 2^53 loses precision here; `asUint` refuses it, skipped fields do not care.
  const varint = (): number => {
    let value = 0;
    for (let scale = 1; ; scale *= 128) {
      const byte = buf[pos++] ?? fail('truncated number');
      if (scale === 2 ** 63 && byte > 1) fail('number over 64 bits');
      value += (byte & 0x7f) * scale;
      if (byte < 0x80) return value;
    }
  };

  const take = (length: number): Uint8Array => {
    if (length > buf.length - pos) fail('truncated field');
    return buf.subarray(pos, (pos += length));
  };

  const read = (wireType: number): FieldValue => {
    switch (wireType) {
      case 0:
        return varint();
      case 1:
        take(8);
        return null;
      case 2:
        return take(varint());
      case 5:
        take(4);
        return null;
      default:
        return fail(`wire type ${wireType}`);
    }
  };

  while (pos < buf.length) {
    const tag = varint();
    const field = Math.floor(tag / 8);
    if (field < 1 || field > MAX_FIELD) fail(`field number ${field}`);
    onField(field, read(tag % 8));
  }
}

/** The value of a field that must be a message, string or bytes. */
export function asBytes(value: FieldValue): Uint8Array {
  return value instanceof Uint8Array ? value : fail('expected a length-delimited field');
}

/** The value of a field that must be a non-negative whole number. */
export function asUint(value: FieldValue): number {
  return typeof value === 'number' && Number.isSafeInteger(value) ? value : fail('expected a number');
}

/**
 * The value of a field that must be an id: printable ASCII, so that no text decoder is needed on the phone.
 * Null for other content, so that one odd id does not cost the whole feed.
 */
export function asText(value: FieldValue): string | null {
  let text = '';
  for (const byte of asBytes(value)) {
    if (byte < 0x20 || byte > 0x7e) return null;
    text += String.fromCharCode(byte);
  }
  return text;
}
