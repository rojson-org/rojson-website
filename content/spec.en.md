# ROJSON 0.5

ROJSON stores and transports data in columns, as bytes. All data that fits in JSON (RFC 8259) fits in ROJSON, and it can be implemented in any language. Anyone can write, use, publish and sell a ROJSON implementation, without asking for permission.

Files use the `.rojson` extension. A file opens in the same 0.x version that wrote it.

MUST, MUST NOT, SHOULD and MAY have the meaning given in RFC 2119.

## Differences from JSON

| Point | JSON | ROJSON |
|---|---|---|
| Field name | repeated in every object | written once per column |
| Repeated field in an object | unpredictable behavior | forbidden |
| Integer above 2^53 | may lose precision | always exact |
| Text with a lone surrogate | allowed, unpredictable result | forbidden |
| Date and time | plain text | still text for the user, transported as a number |
| Corrupted data | may go unnoticed | detected by CRC-32 |
| Opening only a part | everything must be read | fields not requested are skipped |
| Bytes (image, file) | only as base64 text, 33% larger | a type of its own, at no cost |
| NaN and infinity | do not exist | preserved |
| Several documents in one stream | by convention (JSON Lines) | stream |
| Human readable | **yes** | no; needs a tool (`rojson inspect`) |

## Data model

Null, boolean, integer, float (64-bit IEEE 754), Unicode text, bytes, list and object. The root can be any of them.

- Text MUST NOT contain a lone surrogate.
- A float can be NaN or infinite. The payload of a NaN has no meaning.
- An integer has at most 4300 characters in decimal, including the sign.
- The order of the fields of an object has no meaning and may change.
- An absent field and a null field are different things, and the difference is preserved.

All JSON within these limits comes back with the same value.

## Primitives

Fixed-width integers are little-endian.

| Name | Encoding |
|---|---|
| `varint` | unsigned LEB128, up to 10 bytes, value below 2^64 |
| `zigzag` | `varint` of `2n` if `n >= 0`, otherwise of `-2n - 1` |
| `bytes` | `varint` with the size, then the bytes |
| `uints(n)` | with `n = 0`, nothing; with `n = 1`, `varint` of the value. With `n >= 2`, 1 byte with the width `w` in bits (0, 1, 2, 4, 8, 16, 32 or 64), then `ceil(n*w/8)` bytes. Below 8 bits, the first value takes the least significant bits. Above 8, the bytes are stored in planes: the least significant byte of every value, then the next byte of every value, and so on. With `w = 0`, all values are zero |
| `bitmap(n)` | `ceil(n/8)` bytes, 1 bit per value, the first in the least significant bit |
| `ints(n)` | with `n = 0`, nothing; with `n = 1`, `zigzag` of the value. With `n >= 2`, 1 mode byte, then as described below |
| `chunks(n)` | `uints(n)` with the sizes in bytes, then all the chunks concatenated |
| `texts(n)` | `chunks(n)`, each one valid UTF-8. With `n >= 2`, the width may be replaced by `03`: then there are no sizes, and each text ends in a zero byte |
| `deflate(x)` | `varint` with the size of `x`, then `x` in raw deflate (RFC 1951), without zlib or gzip headers |

Modes of `ints(n)`, for signed 64-bit values:

- `0`, base: `zigzag` of the minimum, `uints(n)` with `value - minimum`.
- `1`, delta: `zigzag` of the first value, `zigzag` of the smallest difference, `uints(n-1)` with `difference - smallest difference`. Every difference MUST fit in a signed 64-bit integer. A regular sequence takes a few bytes, whatever its length.

## File

| Field | Content |
|---|---|
| signature | `52 4f 4a` ("ROJ") |
| version | `05`, plus `80` if the body is compressed |
| body | the root column; when compressed, `deflate(root column)` |
| CRC | CRC-32 (IEEE) of everything before it, 4 bytes |

The root column is a `column(1)`: the whole document is its only value.

## Column

`column(n)` stores `n` values:

1. 1 type byte. Plus `10`: there are nulls.
2. If there are nulls: `bitmap(n)`, 1 = null. From here on, `n` counts only the non-null values.
3. The payload of the type.

| Type | Name | Payload |
|---|---|---|
| `00` | null | empty; all values are null |
| `01` | int | `ints(n)` |
| `02` | float | `n` 64-bit values, in planes as in `uints` |
| `03` | decimal | 1 scale byte `e` (0 to 9), `ints(n)` with magnitude below 2^53. Value = integer / 10^e, as a 64-bit division |
| `04` | text | `texts(n)` |
| `05` | dictionary | `varint` q (up to `n`), 1 type byte, the payload of that type with the q distinct values, `uints(n)` with the indexes. The type can only be `01`, `02`, `03`, `04`, `0a`, `0b`, `0c` or `0e`, without flags |
| `06` | bool | `bitmap(n)` |
| `07` | list | `uints(n)` with the lengths, `column(sum of the lengths)` with the items in sequence |
| `08` | object | with `n = 1`, a record. Otherwise, `varint` with the number of fields, then the fields |
| `09` | mixed | `varint` q (up to `n`), `uints(n)` with the column number of each value, then q columns |
| `0a` | big int | `texts(n)` in decimal, without leading zeros. For integers beyond 64 bits |
| `0b` | date | see below |
| `0c` | UUID | 16 bytes per value. The reader gets the text `8-4-4-4-12` in lowercase hexadecimal |
| `0d` | map | objects whose keys are data, see below |
| `0e` | bytes | `chunks(n)` |
| `0f` | records | only with `n >= 2`: n records in sequence |

**Object field**, with `n` other than 1:

1. `bytes` with the name.
2. The type byte of the column of values, plus:
   - `20`, if there are objects without this field;
   - `40`, if the size of the rest follows;
   - `80`, if the rest is compressed. Requires `40`.
3. With `40`: `varint` with the size of the rest in bytes. It allows skipping the field without reading it.
4. The rest, which with `80` is in `deflate`: with `20`, `bitmap(n)` (1 = absent); then what remains of the column, which stores only the present values.

A field MUST NOT be compressed if it is already inside compressed content. A writer SHOULD set `40` in fields of 64 bytes or more, unless the whole body goes into a single deflate: there the size saves no work and hinders compression. For the same reason, there it SHOULD use zero-terminated texts, if none contains a zero byte and they average 6 bytes or more. A large document SHOULD keep the sizes, so that readers can skip fields.

**Record:** a single object, without the sizes that a one-value column does not need. For each field, the name in UTF-8 and then a byte below `20`, which ends the name:

| Byte | What follows |
|---|---|
| `00` to `0e` | the payload of that type, with `n = 1`. Exception: text (`04`) runs up to the first zero byte, without a size |
| `10` to `1e` | the type is the byte minus `10`. `varint` with the size of the rest, then the normal payload of the type |
| `0f` | 1 type byte (`00` to `0e`), `varint` with the size of the rest, then the payload in `deflate` |
| `1f` | end of the record; no name before it |

Text that contains a zero byte MUST use the form with a size. An object with a field name that contains a character below U+0020 does not fit in a record: use a map. A writer SHOULD set a size in fields of 1024 bytes or more, with the same exception as above.

**Date:** text in the form `YYYY-MM-DD`, with optional time and offset, from 0001 to 9999. The reader gets the identical text.

1. 1 layout byte: `0` date only, `1` seconds, `2` milliseconds, `3` microseconds. Plus `4`: the separator is a space instead of `T` (not valid for `0`). Plus `8`: the fraction is omitted when it is zero (valid only for `2` and `3`).
2. `bytes` with the offset shared by all values: empty, `Z` or `+HH:MM`/`-HH:MM`. Empty in layout `0`.
3. `ints(n)`: days, seconds, milliseconds or microseconds since 1970-01-01, in the local time written in the text.

**Map:** the same meaning as an object, for when there are too many keys to give each one a column, as in `{"u123": {...}, "u456": {...}}`.

1. `uints(n)` with the number of fields of each object.
2. The names, in sequence: 1 type byte, without flags (`04`, `05` with texts, `0b` or `0c`), and its payload.
3. `column(total number of fields)` with the values, one level below.

A writer MUST use a map when there are more than 32 distinct fields and distinct fields x objects > 8 x total number of fields. Without that, size and time grow quadratically. It SHOULD also use one when there are more than 32, the total number of fields is below 4 x distinct fields and all values have the same type.

**Records:** for a few objects with almost nothing in common, where a column per field would only add bitmaps of absent values.

The choice among the other types is up to the writer, as long as the values come back the same.

## Stream

Several documents in one file or connection, written and read little by little: a log, a large export, a response that arrives in parts.

1. `52 4f 4a 53` ("ROJS").
2. Zero or more blocks, up to the end of the stream: `varint` with the size and a complete ROJSON file whose root is a list of records.

The content is the concatenation of the lists. To append records, write another block at the end. A reader MUST reject a stream that ends in the middle of a block and MUST limit the size of a block before allocating memory.

## Sending by hash

Optional. Byte contents that the receiver already has, such as images, travel only as a hash. The format does not change: the message is an ordinary document, an object with these fields:

| Field | Content |
|---|---|
| `rojson-blobs` | integer `1`, the version of this scheme |
| `doc` | the document, with each bytes value replaced by: `00` and the content itself; or `01` and its SHA-256, 32 bytes |
| `blobs` | list of complete contents, in any order. May be absent |

1. The sender sends `doc`. If it knows what the receiver lacks, it puts those contents in `blobs`.
2. The receiver computes the SHA-256 of each item of `blobs` and stores the item under that hash. Then it replaces the hashes in `doc` with the stored contents. Items that `doc` does not use MAY be discarded.
3. If any is missing, it asks for the hashes in lowercase hexadecimal. The answer is a message with only `blobs`, without `doc`.

The receiver MUST compute the hash from the content, and MUST NOT accept a hash that it was told. The sender MUST check that whoever asks has access to the content: knowing the hash is not permission. How the request travels is up to the application.

## Readers

- MUST accept every file that conforms to this specification, within their limits.
- MUST reject everything else with a handled error: invalid signature, version, CRC, type, mode, width, index or UTF-8; truncated or trailing content; repeated field; field size that does not match; value outside the limits in "Data model".
- MUST reject more than 128 levels. The root is level 0; list, object, map and mixed put their content one level below.
- MUST limit the opened size and the total number of values: a few bytes can declare a huge content. See "Limits".
- MUST NOT round integers silently. In JavaScript, an integer beyond 2^53 - 1 becomes a `BigInt`.
- MAY open only some fields. In that case, the skipped content is not validated beyond the CRC.

Languages that separate integer from float MUST preserve the difference: `01` and `0a` are integers; `02` and `03` are floats. In JavaScript, `1.0` written again becomes the integer `1`.

A reader MUST return dates and UUIDs as text by default, and MAY offer an option to convert them to types of the language.

## Limits

Constant columns take zero bytes per value. For this reason, a reader MUST limit what it opens by the size of what it received, and MUST count each item before allocating memory for it.

| Limit | Default, with `n` = bytes received |
|---|---|
| values | the smaller of 50,000,000 and 262,144 + 8 × `n` |
| opened bytes | the smaller of 1 GiB and 16 MiB + 64 × `n` |

- The total number of values adds up those of every column. An absent field counts 1/8. In a list of objects, each declared field counts 1 more, even if the list has zero objects.
- In a stream, `n` is the size of each block.
- The caller MAY set other limits. An implementation MAY have a lower default.
- Very repetitive data can exceed the default: one million equal values fit in a few bytes. Whoever expects that sets a higher limit.
- A dictionary item used many times MUST be shared, or each copy MUST count towards the total bytes.
- A field name longer than 64 bytes also counts towards the total bytes: in a list of two or more objects, the size of the name times the number of objects in the list; in maps, the size of the name at each use.
- When converting text to an integer, the limit of 4,300 digits MUST be checked first.

## Security

The CRC detects accidents, not tampering: for that, use a digital signature or TLS. The format contains no executable code. In languages with prototypes, a field called `__proto__` MUST become an ordinary field.

## Identification

Extension `.rojson`. HTTP media type, not yet registered with IANA: `application/vnd.rojson`.

## Conformance

`conformance.json` has the cases that every implementation MUST pass:

- `valid`: reading `hex` (hexadecimal) gives the same data as the text in `json`. So does writing it and reading it again. What JSON lacks is marked: `{"$bytes": hexadecimal}` and `{"$float": "NaN", "inf" or "-inf"}`.
- `invalid`: reading `hex` fails with a handled error.

| Language | Location | Requirements |
|---|---|---|
| Python, library | `packages/python/` (`import rojson`) | compiled core from `packages/rust/` |
| Python, reference | `spec/rojson_ref.py` | standard library only; slow, for study and tests |
| JavaScript | `packages/javascript/` | no dependencies; uses `node:zlib` in Node.js and its own inflater in the browser |
| PHP | `packages/php/` | PHP 8.1 with `zlib`; no dependencies |
| PHP, extension | `packages/php-ext/` | PHP 8.1; core in Rust |
| Java | `packages/java/` | Java 17; no dependencies |
| .NET | `packages/dotnet/` | .NET 8; no dependencies, with its own inflater |
| Go | `packages/go/` | Go 1.23; standard library only |
| Ruby | `packages/ruby/` | Ruby 3.2; no dependencies |
| Dart | `packages/dart/` | Dart 3.3; no dependencies, with its own inflater |
| Swift | `packages/swift/` | Swift 5.9; uses the system `zlib` |
| C and C++ | `packages/c/` | C11 or C++17, with `zlib` |
| Rust | `packages/rust/` | `flate2`, `libdeflater`, `crc32fast` and `foldhash`; no `unsafe` of its own |
