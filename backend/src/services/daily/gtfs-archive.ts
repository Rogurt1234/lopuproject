import yauzl, { type ZipFile, type Entry } from 'yauzl';
import { parse } from 'csv-parse';
import { z } from 'zod';
export type GtfsRow = Record<string, string>;
export async function gtfsArchive(bytes: Buffer) {
  const zip = await new Promise<ZipFile>((resolve, reject) =>
    yauzl.fromBuffer(
      bytes,
      { lazyEntries: true, autoClose: false, validateEntrySizes: true },
      (error, value) =>
        error ? reject(error) : value ? resolve(value) : reject(new Error('Invalid ZIP')),
    ),
  );
  const entries = new Map<string, Entry>();
  try {
    await new Promise<void>((resolve, reject) => {
      zip.on('error', reject);
      zip.on('entry', (entry: Entry) => {
        if (entries.has(entry.fileName)) {
          reject(new Error('Duplicate ZIP entry'));
          return;
        }
        entries.set(entry.fileName, entry);
        zip.readEntry();
      });
      zip.once('end', resolve);
      zip.readEntry();
    });
  } catch (error) {
    zip.close();
    throw error;
  }
  return {
    has: (name: string) => entries.has(name),
    async *rows(name: string): AsyncGenerator<GtfsRow> {
      const entry = entries.get(name);
      if (!entry || entry.uncompressedSize > 250_000_000)
        throw new Error('Missing/oversized GTFS ' + name);
      const stream = await new Promise<NodeJS.ReadableStream>((resolve, reject) =>
        zip.openReadStream(entry, (error, stream) =>
          error
            ? reject(error)
            : stream
              ? resolve(stream)
              : reject(new Error('Missing ZIP stream')),
        ),
      );
      const parser = stream.pipe(
        parse({ columns: true, bom: true, skip_empty_lines: true, max_record_size: 100_000 }),
      );
      stream.on('error', (error: Error) => parser.destroy(error));
      for await (const row of parser) yield z.record(z.string(), z.string()).parse(row);
    },
    close: () => zip.close(),
  };
}
