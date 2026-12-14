import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { mkdir, readFile, writeFile, rename, lstat, realpath } from 'node:fs/promises';
import { z } from 'zod';
import type { SimulatorOptions } from './simulator-options.js';
export const simulatorCredentialSchema = z.strictObject({
  deviceId: z.string().min(1).max(100),
  deviceToken: z.string().regex(/^[a-f0-9]{64}$/),
});
const stateSchema = z.strictObject({
  version: z.literal(1),
  base: z.url(),
  pair: z.null().optional(),
  devices: z.array(simulatorCredentialSchema).max(100),
});
export type SimulatorCredential = z.infer<typeof simulatorCredentialSchema>;
export class SimulatorState {
  readonly devices: SimulatorCredential[];
  private constructor(
    private readonly file: string,
    private readonly state: z.infer<typeof stateSchema>,
  ) {
    this.devices = state.devices;
  }
  static async open(root: string, options: SimulatorOptions) {
    const directory = path.resolve(root, 'var/device-simulators');
    await mkdir(directory, { recursive: true });
    if (
      path.relative(await realpath(root), await realpath(directory)).replaceAll('\\', '/') !==
      'var/device-simulators'
    )
      throw new Error('Invalid simulator state directory.');
    const id = createHash('sha256')
      .update(options.base + '\n')
      .digest('hex')
      .slice(0, 24);
    const file = path.join(directory, id + '.json');
    let state: z.infer<typeof stateSchema>;
    try {
      await regularFile(file);
      state = stateSchema.parse(JSON.parse(await readFile(file, 'utf8')));
    } catch (error) {
      if (!missing(error))
        throw new Error('Invalid simulator state; existing credentials were preserved.');
      state = { version: 1, base: options.base, devices: [] };
      if (options.count === 1) {
        const legacy = path.resolve(root, 'var/device-simulator.json');
        try {
          await regularFile(legacy);
          const value = z
            .object({ base: z.string(), deviceId: z.string(), deviceToken: z.string() })
            .parse(JSON.parse(await readFile(legacy, 'utf8')));
          if (value.base === options.base)
            state.devices.push(
              simulatorCredentialSchema.parse({
                deviceId: value.deviceId,
                deviceToken: value.deviceToken,
              }),
            );
        } catch (error) {
          if (!missing(error))
            throw new Error('Invalid legacy simulator state; existing credentials were preserved.');
        }
      }
    }
    if (state.base !== options.base)
      throw new Error('Simulator state scope mismatch.');
    if (new Set(state.devices.map((item) => item.deviceId)).size !== state.devices.length)
      throw new Error('Duplicate simulator credentials.');
    return new SimulatorState(file, state);
  }
  async save() {
    stateSchema.parse(this.state);
    const temp = this.file + '.' + randomUUID() + '.tmp';
    await writeFile(temp, JSON.stringify(this.state, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    await rename(temp, this.file);
  }
}
function missing(error: unknown) {
  return error !== null && typeof error === 'object' && 'code' in error && error.code === 'ENOENT';
}
async function regularFile(file: string) {
  const info = await lstat(file);
  if (!info.isFile() || info.isSymbolicLink()) throw new Error('Invalid simulator state file.');
}
