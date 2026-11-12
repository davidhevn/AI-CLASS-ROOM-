import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP } from "node:net";

const blocked = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  blocked.addSubnet(address, prefix);
}
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
for (const [address, prefix] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
] as const) {
  blocked.addSubnet(address, prefix, "ipv6");
}

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address);
  return (
    family === 6 &&
    globalV6.check(address, "ipv6") &&
    !blocked.check(address, "ipv6") &&
    !address.includes("%")
  );
}

const MAX_BYTES = 20 * 1024 * 1024;

export async function readPublicUrl(input: string) {
  const signal = AbortSignal.timeout(15_000);
  let url = new URL(input);
  for (let redirects = 0; redirects <= 4; redirects++) {
    const protocol = url.protocol;
    if (
      (protocol !== "https:" && protocol !== "http:") ||
      url.username ||
      url.password ||
      url.port
    ) {
      throw new Error("Only public HTTP(S) URLs on standard ports are allowed");
    }
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const family = isIP(host);
    const addresses = family
      ? [{ address: host, family }]
      : await lookup(host, { all: true });
    if (
      !addresses.length ||
      addresses.some(({ address }) => !isPublicAddress(address))
    ) {
      throw new Error("Non-public source URL");
    }
    signal.throwIfAborted();
    const target =
      addresses.find((address) => address.family === 4) ?? addresses[0];
    const request = protocol === "https:" ? httpsRequest : httpRequest;
    const result = await new Promise<
      { redirect: string } | { body: Buffer; contentType: string }
    >((resolve, reject) => {
      const req = request(
        {
          protocol,
          hostname: target.address,
          path: url.pathname + url.search,
          agent: false,
          family: target.family,
          // Connect directly to the validated IP. TLS still verifies the original hostname.
          ...(protocol === "https:" && !family ? { servername: host } : {}),
          signal,
          headers: {
            Host: url.host,
            "User-Agent": "AI-Class-Room/1.0",
            Accept: "text/html,application/xhtml+xml,application/pdf,*/*;q=0.8",
            "Accept-Encoding": "identity",
          },
        },
        (res) => {
          res.on("error", reject);
          const status = res.statusCode ?? 0;
          if (
            [301, 302, 303, 307, 308].includes(status) &&
            res.headers.location
          ) {
            resolve({ redirect: res.headers.location });
            res.destroy();
            return;
          }
          if (
            status < 200 ||
            status >= 300 ||
            Number(res.headers["content-length"]) > MAX_BYTES ||
            (res.headers["content-encoding"] &&
              res.headers["content-encoding"] !== "identity")
          ) {
            reject(new Error(`Source response rejected (${status})`));
            res.destroy();
            return;
          }
          const chunks: Buffer[] = [];
          let size = 0;
          res.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > MAX_BYTES) {
              res.destroy(new Error("Source exceeds 20 MiB"));
            } else {
              chunks.push(chunk);
            }
          });
          res.on("end", () =>
            resolve({
              body: Buffer.concat(chunks),
              contentType: res.headers["content-type"]?.toLowerCase() ?? "",
            }),
          );
        },
      );
      req.on("error", reject);
      req.end();
    });
    if (!("redirect" in result)) return result;
    url = new URL(result.redirect, url);
  }
  throw new Error("Too many source redirects");
}
