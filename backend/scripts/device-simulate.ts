import 'dotenv/config';
import { simulatorOptions } from './lib/simulator-options.js';
import { runDeviceSimulator } from './lib/device-simulator.js';
import { SimulatorHttpError } from './lib/simulator-http.js';
const controller = new AbortController();
const stop = () => controller.abort();
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
try {
  const args = process.argv.slice(2);
  const { config } = await import('../src/config.js');
    const options = simulatorOptions(args, `http://127.0.0.1:${config.PORT}`);
    const summary = await runDeviceSimulator(options, {
      root: process.cwd(),
      origin: new URL(config.PUBLIC_APP_URL).origin,
      signal: controller.signal,
      nodeEnv: config.NODE_ENV,
      log: (message) => console.log(message),
    });
    if (summary.errors) process.exitCode = 1;
} catch (error) {
  if (!controller.signal.aborted) {
    console.error(
      error instanceof SimulatorHttpError
        ? error.message
        : 'Simulator stopped: invalid arguments or state.',
    );
    process.exitCode = 1;
  }
} finally {
  process.off('SIGINT', stop);
  process.off('SIGTERM', stop);
}
