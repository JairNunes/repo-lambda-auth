import { isValidCpf, sanitizeCpf } from "../src/services/cpf-validator";

describe("cpf-validator", () => {
  describe("sanitizeCpf", () => {
    it("remove pontos, traços e espaços", () => {
      expect(sanitizeCpf("123.456.789-09")).toBe("12345678909");
      expect(sanitizeCpf("123 456 789 09")).toBe("12345678909");
    });
  });

  describe("isValidCpf", () => {
    it.each([
      ["11144477735", true],
      ["111.444.777-35", true],
      ["12345678909", true],
    ])("valid: %s", (input, expected) => {
      expect(isValidCpf(input)).toBe(expected);
    });

    it.each([
      ["11111111111", false],
      ["00000000000", false],
      ["12345678900", false],
      ["123", false],
      ["", false],
      [null, false],
      [undefined, false],
    ])("invalid: %s", (input, expected) => {
      expect(isValidCpf(input as string | null | undefined)).toBe(expected);
    });
  });
});
