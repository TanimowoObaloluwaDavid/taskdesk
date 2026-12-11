// Addresses that are this machine or a network behind it (loopback, private, CGNAT/tailnet, link-local, multicast):
// a request the service makes for a person must not reach them (email.ts's mail servers, a custom speech address).
import net from 'node:net';

export function internalAddress(ip: string): boolean {
  const v = net.isIPv6(ip) && /^::ffff:/i.test(ip) ? ip.slice(7) : ip;
  if (net.isIPv4(v)) {
    const [a, b] = v.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || a >= 224;
  }
  const x = v.toLowerCase();
  return x === '::' || x === '::1' || /^f[cd]/.test(x) || /^fe[89ab]/.test(x) || /^ff/.test(x);
}
