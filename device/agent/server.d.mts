import type { Server } from "node:http";
export type AgentConfig = {
  dataDir: string;
  backendUrl: string;
  host: string;
  port: number;
  localToken: string;
  frontendDir: string;
  releaseRoot: string;
  currentLink: string;
  updateHosts: string[];
  allowInsecureLoopback: boolean;
  wifiInterface: string;
  hotspotInterface: string;
  hotspotAddress: string;
  displayOutput: string;
  touchDevice: string;
  labwcDir: string;
  timezone: string;
  agentVersion: string;
  setupSecretFile: string;
  nightlyRestart: boolean;
};
export type AgentHandle = {
  server: Server;
  backend: {
    stream(): Promise<void>;
    streamAbort: AbortController | null;
    retryAt: number;
  };
  close(): Promise<void>;
};
export function createAgent(
  config: AgentConfig,
  options?: {
    fetcher?: typeof fetch;
    runner?: (
      command: string,
      args: string[],
      options?: { timeoutMs?: number },
    ) => Promise<string>;
    clock?: () => number;
    background?: boolean;
  },
): Promise<AgentHandle>;
