import { describe, expect, it } from "vitest";
import { errorDigest } from "./error-digest";

describe("errorDigest", () => {
  it("lê o digest dos erros do servidor", () => {
    expect(errorDigest(Object.assign(new Error("x"), { digest: "123abc" }))).toBe("123abc");
  });

  it("devolve null sem digest, com um digest que não é texto ou com algo que não é um erro", () => {
    expect(errorDigest(new Error("x"))).toBeNull();
    expect(errorDigest(Object.assign(new Error("x"), { digest: 42 }))).toBeNull();
    expect(errorDigest({ digest: "123abc" })).toBeNull();
    expect(errorDigest("falhou")).toBeNull();
    expect(errorDigest(undefined)).toBeNull();
  });
});
