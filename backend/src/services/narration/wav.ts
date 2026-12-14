const maximum = 16 * 1024 * 1024;
export function parseWav(bytes: Buffer) {
  if (
    bytes.length < 44 ||
    bytes.length > maximum ||
    bytes.toString('ascii', 0, 4) !== 'RIFF' ||
    bytes.toString('ascii', 8, 12) !== 'WAVE' ||
    bytes.readUInt32LE(4) + 8 !== bytes.length
  )
    throw new Error('INVALID_WAV');
  let format:
    | { tag: number; channels: number; rate: number; bits: number; align: number }
    | undefined;
  const data: Buffer[] = [];
  for (let at = 12; at < bytes.length; ) {
    if (at + 8 > bytes.length) throw new Error('INVALID_WAV');
    const name = bytes.toString('ascii', at, at + 4),
      size = bytes.readUInt32LE(at + 4),
      end = at + 8 + size;
    if (end > bytes.length) throw new Error('INVALID_WAV');
    if (name === 'fmt ') {
      if (format || size < 16) throw new Error('INVALID_WAV');
      format = {
        tag: bytes.readUInt16LE(at + 8),
        channels: bytes.readUInt16LE(at + 10),
        rate: bytes.readUInt32LE(at + 12),
        align: bytes.readUInt16LE(at + 20),
        bits: bytes.readUInt16LE(at + 22),
      };
      if (
        ![1, 3].includes(format.tag) ||
        ![1, 2].includes(format.channels) ||
        format.rate < 8000 ||
        format.rate > 96000 ||
        !(format.tag === 3 ? format.bits === 32 : [8, 16, 24, 32].includes(format.bits)) ||
        format.align !== (format.channels * format.bits) / 8 ||
        bytes.readUInt32LE(at + 16) !== format.rate * format.align
      )
        throw new Error('INVALID_WAV');
    }
    if (name === 'data') data.push(bytes.subarray(at + 8, end));
    at = end + (size % 2);
    if (at > bytes.length) throw new Error('INVALID_WAV');
  }
  if (!format || data.length !== 1 || !data[0]!.length || data[0]!.length % format.align)
    throw new Error('INVALID_WAV');
  const duration = data[0]!.length / (format.rate * format.align);
  if (duration > 600) throw new Error('INVALID_WAV');
  return { format, data: data[0]!, duration };
}
export function joinWav(chunks: Buffer[]) {
  if (!chunks.length) throw new Error('INVALID_WAV');
  const parsed = chunks.map(parseWav),
    first = parsed[0]!,
    data = Buffer.concat(parsed.map((p) => p.data));
  if (parsed.some((p) => JSON.stringify(p.format) !== JSON.stringify(first.format)))
    throw new Error('INCOMPATIBLE_WAV');
  const fact = first.format.tag === 3 ? 12 : 0,
    bytes = Buffer.alloc(44 + fact + data.length + (data.length % 2));
  if (bytes.length > maximum) throw new Error('INVALID_WAV');
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(first.format.tag, 20);
  bytes.writeUInt16LE(first.format.channels, 22);
  bytes.writeUInt32LE(first.format.rate, 24);
  bytes.writeUInt32LE(first.format.rate * first.format.align, 28);
  bytes.writeUInt16LE(first.format.align, 32);
  bytes.writeUInt16LE(first.format.bits, 34);
  let at = 36;
  if (fact) {
    bytes.write('fact', at);
    bytes.writeUInt32LE(4, at + 4);
    bytes.writeUInt32LE(data.length / first.format.align, at + 8);
    at += 12;
  }
  bytes.write('data', at);
  bytes.writeUInt32LE(data.length, at + 4);
  data.copy(bytes, at + 8);
  parseWav(bytes);
  return bytes;
}
export function speechChunks(text: string) {
  const result: string[] = [];
  for (const sentence of text.split(/(?<=[.!?…])\s+|\n+/u).filter(Boolean)) {
    if (sentence.length > 1000) throw new Error('TEXT_TOO_LONG');
    const previous = result.at(-1);
    if (previous && previous.length + 1 + sentence.length <= 1000)
      result[result.length - 1] = previous + ' ' + sentence;
    else result.push(sentence);
  }
  if (!result.length || text.length > 8000) throw new Error('TEXT_TOO_LONG');
  return result;
}
