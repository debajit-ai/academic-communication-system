import os from 'node:os';

const VIRTUAL_PATTERN = /(vethernet|wsl|hyper-v|virtual|vmware|vbox|docker|loopback|tailscale|zerotier)/i;

/**
 * Returns non-internal IPv4 LAN URLs for cross-device Wi-Fi demos,
 * prioritizing physical Wi-Fi / Ethernet adapters over virtual interfaces.
 */
export function getLanUrls(port) {
  const nets = os.networkInterfaces();
  const candidates = [];

  for (const name of Object.keys(nets)) {
    const entries = nets[name] ?? [];
    for (const net of entries) {
      const family =
        typeof net.family === 'string'
          ? net.family
          : net.family === 4
          ? 'IPv4'
          : 'IPv6';
      if (family === 'IPv4' && !net.internal && net.address) {
        const isVirtual = VIRTUAL_PATTERN.test(name);
        const isWifi = /wi-?fi|wlan|wireless/i.test(name);
        const isPrivate =
          net.address.startsWith('192.168.') ||
          net.address.startsWith('10.') ||
          /^172\.(1[6-9]|2\d|3[0-1])\./.test(net.address);

        candidates.push({
          adapter: name,
          address: net.address,
          url: `http://${net.address}:${port}`,
          rank: (isVirtual ? 10 : 0) + (isWifi ? 0 : 2) + (isPrivate ? 0 : 4),
        });
      }
    }
  }

  candidates.sort((a, b) => a.rank - b.rank);

  const seen = new Set();
  const unique = [];
  for (const c of candidates) {
    if (!seen.has(c.url)) {
      seen.add(c.url);
      unique.push(c);
    }
  }
  return unique;
}
