import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  parseHeroCommand,
  readDefaultProfile,
  resolveSessionProfile,
  writeDefaultProfile,
} from "../index.js";

test("parseHeroCommand reports status when invoked bare", () => {
  assert.deepEqual(parseHeroCommand("", "concise"), { type: "status" });
});

test("parseHeroCommand parses profiles, status, list, on/off, and default", () => {
  assert.deepEqual(parseHeroCommand("thorough", "concise"), { type: "set", profile: "thorough" });
  assert.deepEqual(parseHeroCommand("status", "concise"), { type: "status" });
  assert.deepEqual(parseHeroCommand("list", "concise"), { type: "list" });
  assert.deepEqual(parseHeroCommand("off", "concise"), { type: "set", profile: "off" });
  assert.deepEqual(parseHeroCommand("on", "thorough"), { type: "set", profile: "thorough" });
  assert.deepEqual(parseHeroCommand("default thorough", "concise"), { type: "set-default", profile: "thorough" });
  assert.deepEqual(parseHeroCommand("show concise", "concise"), { type: "show", name: "concise" });
  assert.deepEqual(parseHeroCommand("show", "concise"), { type: "show", name: "" });
  assert.deepEqual(parseHeroCommand("every on", "concise"), { type: "set-every", value: true });
  assert.deepEqual(parseHeroCommand("every off", "concise"), { type: "set-every", value: false });
  assert.deepEqual(parseHeroCommand("every", "concise"), { type: "every-status" });
  assert.deepEqual(parseHeroCommand("add reviews", "concise"), { type: "manage", action: "add", name: "reviews" });
});

test("parseHeroCommand rejects an unknown profile", () => {
  assert.deepEqual(parseHeroCommand("bogus", "concise"), { type: "invalid", reason: "unknown-profile", name: "bogus" });
});

test("resolveSessionProfile prefers the latest persisted profile", () => {
  const entries = [
    { type: "custom", customType: "hero-profile", data: { profile: "concise" } },
    { type: "custom", customType: "hero-profile", data: { profile: "thorough" } },
  ];

  assert.equal(resolveSessionProfile(entries, "concise"), "thorough");
});

test("readDefaultProfile and writeDefaultProfile use the XDG config path", () => {
  const tempDir = mkdtempSync(join(tmpdir(), "hero-config-"));
  const previousXdg = process.env.XDG_CONFIG_HOME;
  const previousDefault = process.env.HERO_DEFAULT_PROFILE;
  const configPath = join(tempDir, "hero", "config.json");
  process.env.XDG_CONFIG_HOME = tempDir;
  delete process.env.HERO_DEFAULT_PROFILE;

  try {
    assert.equal(readDefaultProfile(), "concise");
    assert.equal(writeDefaultProfile("thorough"), "thorough");
    assert.equal(readDefaultProfile(), "thorough");
    assert.ok(existsSync(configPath));
    assert.deepEqual(JSON.parse(readFileSync(configPath, "utf8")), { defaultProfile: "thorough" });
  } finally {
    if (previousXdg === undefined) delete process.env.XDG_CONFIG_HOME;
    else process.env.XDG_CONFIG_HOME = previousXdg;
    if (previousDefault === undefined) delete process.env.HERO_DEFAULT_PROFILE;
    else process.env.HERO_DEFAULT_PROFILE = previousDefault;
    rmSync(tempDir, { recursive: true, force: true });
  }
});
