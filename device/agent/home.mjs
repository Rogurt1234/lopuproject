import { executeLanHome } from "./home-lan.mjs";
export class HomeBridge {
  constructor(
    backend,
    state,
    runner,
    { execute = executeLanHome, clock = Date.now } = {},
  ) {
    Object.assign(this, { backend, state, runner, execute, clock });
    this.circuits = new Map();
    this.busy = false;
    this.pending = null;
    this.abort = null;
    this.stopped = false;
  }
  async tick() {
    if (
      this.busy ||
      this.stopped ||
      !this.state.value.paired ||
      !this.state.value.deviceId
    )
      return;
    this.busy = true;
    const epoch = this.backend.cache.epoch,
      id = this.state.value.deviceId,
      generation = this.state.value.generation;
    const valid = () =>
      !this.stopped &&
      epoch === this.backend.cache.epoch &&
      id === this.state.value.deviceId &&
      generation === this.state.value.generation &&
      this.state.value.paired;
    try {
      if (this.pending) {
        if (this.pending.epoch !== epoch) {
          this.pending = null;
          return;
        }
        const reply = await this.backend.request(
          `/api/v1/devices/${id}/home-commands/${this.pending.id}/result`,
          { method: "POST", body: this.pending.body },
        );
        if ([204, 400, 404, 409].includes(reply.status)) this.pending = null;
        return;
      }
      const claimStarted = performance.now();
      const reply = await this.backend.request(
        `/api/v1/devices/${id}/home-commands/claim`,
        { method: "POST", body: {} },
      );
      if (reply.status !== 200 || !valid()) return;
      const command = reply.body?.commands?.[0];
      if (!command || command.generation !== generation) return;
      const controller = new AbortController();
      this.abort = controller;
      const lost = () => controller.abort();
      this.backend.once("unpaired", lost);
      let body;
      const key = command.integrationId ?? "discovery",
        circuit = this.circuits.get(key) ?? { failures: 0, retryAt: 0 };
      let attempted = false;
      try {
        if (circuit.retryAt > this.clock())
          throw Object.assign(new Error("Home circuit open"), {
            code: "HOME_CIRCUIT_OPEN",
          });
        attempted = true;
        body = {
          claimToken: command.claimToken,
          success: true,
          observation: await this.execute(command, {
            runner: this.runner,
            elapsedSinceClaimMs: () => performance.now() - claimStarted,
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(45000),
            ]),
          }),
        };
        this.circuits.delete(key);
      } catch (error) {
        if (attempted) {
          circuit.failures++;
          if (circuit.failures >= 3) circuit.retryAt = this.clock() + 30000;
          this.circuits.delete(key);
          this.circuits.set(key, circuit);
          if (this.circuits.size > 100)
            this.circuits.delete(this.circuits.keys().next().value);
        }
        body = {
          claimToken: command.claimToken,
          success: false,
          errorCode: /^HOME_[A-Z_]{1,55}$/.test(error?.code)
            ? error.code
            : "HOME_PROVIDER_UNAVAILABLE",
        };
      } finally {
        this.backend.off("unpaired", lost);
        this.abort = null;
        command.secret = null;
      }
      if (!valid()) return;
      this.pending = { epoch, id: command.id, body };
      const result = await this.backend.request(
        `/api/v1/devices/${id}/home-commands/${command.id}/result`,
        { method: "POST", body },
      );
      if ([204, 400, 404, 409].includes(result.status)) this.pending = null;
    } catch {
      /* Retry only the bounded command or its credential-free result on the next poll. */
    } finally {
      this.busy = false;
    }
  }
  stop() {
    this.stopped = true;
    this.abort?.abort();
    this.pending = null;
    this.circuits.clear();
  }
}
