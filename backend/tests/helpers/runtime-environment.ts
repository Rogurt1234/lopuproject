import { config } from '../../src/config.js';

export async function inRuntimeEnvironment<T>(run: () => T | Promise<T>): Promise<T> {
  const previous = config.NODE_ENV;
  config.NODE_ENV = 'development';
  try {
    return await run();
  } finally {
    config.NODE_ENV = previous;
  }
}
