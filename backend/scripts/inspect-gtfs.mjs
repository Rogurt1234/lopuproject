import { unzipSync, strFromU8 } from 'fflate';
const response = await fetch('https://transport.tallinn.ee/data/gtfs.zip', {
  signal: AbortSignal.timeout(15000),
});
const files = unzipSync(new Uint8Array(await response.arrayBuffer()), {
  filter: (file) => file.name === 'stops.txt',
});
console.log(strFromU8(files['stops.txt']).split('\n').slice(0, 6).join('\n'));
