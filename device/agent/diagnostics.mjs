const components = new Set(["agent", "backend", "network", "display", "ota"]);
const events = new Set([
  "agent.started",
  "backend.online",
  "backend.offline",
  "display.settings",
  "ota.started",
  "ota.completed",
  "ota.failed",
  "device.action.started",
  "device.action.completed",
  "device.action.failed",
  "diagnostics.snapshot",
]);
const levels = new Set(["info", "warn", "error"]);

export class OperationalLog {
  constructor(clock = Date.now) {
    this.clock = clock;
    this.rows = [];
  }
  record(component, event, code = null, level = "info") {
    if (
      !components.has(component) ||
      !events.has(event) ||
      !levels.has(level) ||
      (code !== null &&
        (typeof code !== "string" || !/^[A-Z0-9_]{1,80}$/.test(code)))
    )
      throw new Error("Invalid operational event");
    this.rows.push({
      at: new Date(this.clock()).toISOString(),
      level,
      component,
      event,
      code,
    });
    if (this.rows.length > 200) this.rows.shift();
  }
  clear() {
    this.rows = [];
  }
  snapshot() {
    return this.rows.map((row) => ({ ...row }));
  }
}

export class Diagnostics {
  constructor(backend, state, clock = Date.now) {
    Object.assign(this, { backend, state, clock });
    this.ring = backend.operations;
    this.results = new Map();
    this.generation = null;
    this.running = null;
    backend.on("unpaired", () => this.clear());
    backend.on("paired", () => this.clear());
    backend.on("disabled", () => this.clear());
  }
  clear() {
    this.results.clear();
    this.ring.clear();
  }
  poll() {
    if (this.running) return this.running;
    this.running = this.collect()
      .catch((error) => {
        if (
          !["FEATURE_DISABLED", "FEATURE_FLAGS_UNAVAILABLE"].includes(
            error.code,
          )
        )
          throw error;
      })
      .finally(() => {
        this.running = null;
      });
    return this.running;
  }
  async collect() {
    const { deviceId, paired, generation } = this.state.value;
    if (!deviceId || !paired || !Number.isInteger(generation)) return;
    if (this.generation !== generation) {
      this.clear();
      this.generation = generation;
    }
    const body = await this.backend.json(
      `/api/v1/devices/${deviceId}/log-requests`,
    );
    if (!Array.isArray(body.requests) || body.requests.length > 100)
      throw new Error("Invalid diagnostic requests");
    const active = new Set(body.requests.map((row) => row.id));
    for (const id of this.results.keys())
      if (!active.has(id)) this.results.delete(id);
    for (const request of body.requests.slice(0, 10)) {
      if (
        !/^[A-Za-z0-9_-]{1,100}$/.test(request.id ?? "") ||
        request.deviceId !== deviceId ||
        request.generation !== generation ||
        request.status !== "pending" ||
        !Number.isFinite(Date.parse(request.expiresAt)) ||
        Date.parse(request.expiresAt) <= this.clock()
      )
        continue;
      if (
        !this.state.value.paired ||
        this.state.value.generation !== generation
      ) {
        this.clear();
        return;
      }
      if (!this.results.has(request.id)) {
        this.ring.record("agent", "diagnostics.snapshot");
        this.results.set(request.id, {
          status: "completed",
          reason: null,
          records: this.ring.snapshot(),
        });
      }
      try {
        await this.backend.json(
          `/api/v1/devices/${deviceId}/log-requests/${request.id}/result`,
          { method: "POST", body: this.results.get(request.id) },
        );
        this.results.delete(request.id);
      } catch (error) {
        if ([403, 404, 409].includes(error.status))
          this.results.delete(request.id);
        throw error;
      }
    }
  }
}
