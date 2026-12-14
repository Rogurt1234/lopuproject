/** Builds portal/index.html and portal/csp.txt into `outDir` (see build-portal.mjs). */
export function buildPortal(root: string, outDir: string): Promise<{ bytes: number; csp: string }>;
