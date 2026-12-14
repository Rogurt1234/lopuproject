import path from "node:path";
import { readJson } from "./storage.mjs";
const conflict = () =>
  Object.assign(new Error("Display ownership or runtime changed."), {
    status: 409,
    code: "OWNERSHIP_CHANGED",
  });
export class ReleaseNotes {
  constructor(config, state, backend) {
    this.config = config;
    this.state = state;
    this.backend = backend;
    this.offered = new Set();
    this.contextKey = null;
  }
  async initialize() {
    const previous = this.state.value.notesAgentVersion,
      expected =
        this.state.value.notesAcknowledgedVersion !==
          this.config.agentVersion &&
        this.state.value.update?.status === "awaiting-supervisor" &&
        this.state.value.update?.release?.version === this.config.agentVersion,
      changed =
        typeof previous === "string" && previous !== this.config.agentVersion;
    await this.state.update({
      notesAgentVersion: this.config.agentVersion,
      ...(changed || expected
        ? { notesPendingVersion: this.config.agentVersion }
        : {}),
    });
  }
  context() {
    return JSON.stringify([
      this.state.value.deviceId,
      this.state.value.generation,
      this.config.agentVersion,
    ]);
  }
  async confirmed() {
    const status = await readJson(
      path.join(this.config.dataDir, "update-status.json"),
    );
    return (
      status?.status === "healthy" &&
      status.version === this.config.agentVersion &&
      status.pendingVersion === null
    );
  }
  async read() {
    const context = this.context(),
      generation = Number.isSafeInteger(this.state.value.generation)
        ? this.state.value.generation
        : null,
      reply = (reason = null, releases = []) => ({
        releases,
        version: this.config.agentVersion,
        generation,
        available: reason === null,
        reason,
        updatedAt: new Date().toISOString(),
        stale: false,
      });
    if (context !== this.contextKey) {
      this.offered.clear();
      this.contextKey = context;
    }
    if (!this.state.value.paired || !this.state.value.deviceId || !generation)
      return reply("NOT_PAIRED");
    if (this.state.value.notesPendingVersion !== this.config.agentVersion)
      return reply();
    try {
      if (!(await this.confirmed())) return reply("UPDATE_NOT_CONFIRMED");
      const response = await this.backend.json(
        "/api/v1/devices/" +
          this.state.value.deviceId +
          "/releases?version=" +
          encodeURIComponent(this.config.agentVersion) +
          "&channel=stable",
      );
      if (context !== this.context() || response.generation !== generation)
        throw conflict();
      if (!response.available)
        return reply(
          response.reason === "FLAGS_UNAVAILABLE"
            ? "FLAGS_UNAVAILABLE"
            : "FEATURE_DISABLED",
        );
      for (const row of response.releases) {
        if (
          row.version !== this.config.agentVersion ||
          row.channel !== "stable"
        )
          throw new Error("Unexpected release version");
        this.offered.add(row.id);
      }
      return reply(null, response.releases);
    } catch (error) {
      if (context !== this.context()) throw conflict();
      if (
        error.code === "OWNERSHIP_CHANGED" ||
        error.code === "PRIVATE_CONTEXT_CHANGED"
      )
        throw error;
      return reply("OFFLINE");
    }
  }
  async acknowledge(id, generation) {
    const context = this.context();
    if (!Number.isSafeInteger(generation) || generation < 1)
      throw Object.assign(
        new Error("A valid display generation is required."),
        { status: 400, code: "VALIDATION_ERROR" },
      );
    if (
      !this.state.value.paired ||
      generation !== this.state.value.generation ||
      context !== this.contextKey
    )
      throw conflict();
    if (!this.offered.has(id))
      throw Object.assign(
        new Error("Release notes were not offered in this view."),
        { status: 404, code: "RELEASE_NOT_FOUND" },
      );
    if (!(await this.confirmed()))
      throw Object.assign(new Error("The update is not confirmed."), {
        status: 409,
        code: "RELEASE_MISMATCH",
      });
    await this.backend.json(
      "/api/v1/devices/" +
        this.state.value.deviceId +
        "/releases/" +
        encodeURIComponent(id) +
        "/seen",
      {
        method: "POST",
        body: { version: this.config.agentVersion, channel: "stable" },
      },
    );
    if (context !== this.context()) throw conflict();
    this.offered.delete(id);
    await this.state.update({
      notesPendingVersion: null,
      notesAcknowledgedVersion: this.config.agentVersion,
    });
  }
}
