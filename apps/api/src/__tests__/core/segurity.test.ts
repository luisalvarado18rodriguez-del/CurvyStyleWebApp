import { describe, it, expect } from "bun:test";
import {
  generarContrasena,
  esFacilDeDecir,
  generarContrasenaFacilDeDecir,
} from "../../core/segurity/password";

describe("generarContrasena", () => {
  it("returns a string of the requested length, never under 8", () => {
    expect(generarContrasena(8)).toHaveLength(8);
    expect(generarContrasena(16)).toHaveLength(16);
    expect(generarContrasena(1)).toHaveLength(8);
  });

  it("does not use Math.random", () => {
    const original = Math.random;
    Math.random = () => {
      throw new Error("Math.random no debe usarse");
    };
    try {
      expect(generarContrasena(12)).toHaveLength(12);
    } finally {
      Math.random = original;
    }
  });

  it("only uses characters from the allowed set", () => {
    const allowed = /^[a-zA-Z0-9!@#$%^&*]+$/;
    for (let i = 0; i < 20; i++) {
      expect(generarContrasena(12)).toMatch(allowed);
    }
  });
});

describe("esFacilDeDecir", () => {
  it("returns true for a string with both vowels and consonants", () => {
    expect(esFacilDeDecir("HelloWorld")).toBe(true);
  });

  it("returns false for a string with only vowels", () => {
    expect(esFacilDeDecir("AEIOU")).toBe(false);
  });

  it("returns false for a string with only consonants", () => {
    expect(esFacilDeDecir("bcdfghjkl")).toBe(false);
  });
});

describe("generarContrasenaFacilDeDecir", () => {
  it("returns a string of the requested length", () => {
    expect(generarContrasenaFacilDeDecir(12)).toHaveLength(12);
  });

  it("always returns a password that passes esFacilDeDecir", () => {
    for (let i = 0; i < 10; i++) {
      expect(esFacilDeDecir(generarContrasenaFacilDeDecir(10))).toBe(true);
    }
  });
});
