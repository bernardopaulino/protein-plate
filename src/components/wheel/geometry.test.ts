import { describe, expect, it } from "vitest";
import { polar, wedgePath } from "./geometry";

describe("geometria da roda", () => {
  it("polar arredonda a 3 casas, para o SVG do servidor e do browser serem iguais", () => {
    const [x, y] = polar(12, 240);
    expect(x).toBe(-10.392);
    expect(y).toBe(6);
    for (let deg = 0; deg < 360; deg += 7.5) {
      for (const n of polar(11.5, deg)) expect(Number(n.toFixed(3))).toBe(n);
    }
  });

  it("nunca escreve -0", () => {
    expect(Object.is(polar(10, 180)[0], -0)).toBe(false);
    expect(wedgePath(0, 10, 0, 180)).not.toContain("-0 ");
  });
});
