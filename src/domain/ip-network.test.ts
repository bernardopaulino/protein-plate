import { describe, expect, it } from "vitest";
import { ipNetwork } from "./ip-network";

describe("ipNetwork", () => {
  it("keeps IPv4 whole, also when mapped to IPv6", () => {
    expect(ipNetwork("203.0.113.7")).toBe("203.0.113.7");
    expect(ipNetwork("::ffff:203.0.113.7")).toBe("::ffff:203.0.113.7");
  });

  it("gives every address of an IPv6 /64 the same network, however it is written", () => {
    const network = "2001:db8:0:1::/64";
    expect(ipNetwork("2001:db8:0:1:aaaa:bbbb:cccc:dddd")).toBe(network);
    expect(ipNetwork("2001:0DB8:0000:0001::1")).toBe(network);
    expect(ipNetwork("2001:db8:0:1::")).toBe(network);
    expect(ipNetwork("2001:db8:0:2::1")).not.toBe(network);
    expect(ipNetwork("::1")).toBe("0:0:0:0::/64");
  });
});
