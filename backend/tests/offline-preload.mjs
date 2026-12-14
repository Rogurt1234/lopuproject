import net from 'node:net';
const connect = net.Socket.prototype.connect;
// Test-only outage injection: no public socket may connect to a real provider.
net.Socket.prototype.connect = function (...args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host =
    typeof first === 'object' && first !== null ? (first.host ?? first.hostname) : args[1];
  if (typeof host === 'string' && !['127.0.0.1', '::1', 'localhost'].includes(host)) {
    process.send?.({ type: 'blocked-upstream', host });
    queueMicrotask(() =>
      this.destroy(Object.assign(new Error('Test provider is offline'), { code: 'ECONNREFUSED' })),
    );
    return this;
  }
  return Reflect.apply(connect, this, args);
};
