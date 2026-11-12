import { expect, test } from "bun:test";
import { isPublicAddress, readPublicUrl } from "./public-url";

test("blocks special-use addresses including mapped IPv6", () => {
  for (const ip of [
    "127.0.0.1",
    "169.254.169.254",
    "100.100.100.200",
    "192.168.1.1",
    "::1",
    "::ffff:127.0.0.1",
    "fc00::1",
    "fe80::1",
    "2002:7f00:1::1",
  ]) {
    expect(isPublicAddress(ip)).toBe(false);
  }
  expect(isPublicAddress("1.1.1.1")).toBe(true);
  expect(isPublicAddress("2606:4700::1111")).toBe(true);
});

test("rejects private targets, unusual ports and credentialed URLs", async () => {
  for (const url of [
    "http://2130706433",
    "http://localhost",
    "http://[::1]",
    "https://example.com:8443",
    "https://user@example.com",
    "file:///tmp/example",
  ]) {
    await expect(readPublicUrl(url)).rejects.toThrow();
  }
});
