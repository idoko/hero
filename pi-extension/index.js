import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  DEFAULT_PROFILE,
  OFF,
  getDefaultProfile,
  listProfiles,
  normalizeProfile,
  parseHeroCommand,
  writeDefaultProfile,
} = require("../hooks/hero-config.js");
const { getGuidanceInstructions } = require("../hooks/hero-instructions.js");

export const readDefaultProfile = getDefaultProfile;
export { parseHeroCommand, writeDefaultProfile };

const SESSION_ENTRY = "hero-profile";

export function resolveSessionProfile(entries, fallbackProfile = DEFAULT_PROFILE) {
  const fallback = normalizeProfile(fallbackProfile) || DEFAULT_PROFILE;
  if (!Array.isArray(entries)) return fallback;

  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i];
    if (entry?.type !== "custom" || entry?.customType !== SESSION_ENTRY) continue;
    const profile = entry?.data?.profile;
    if (profile === OFF || normalizeProfile(profile)) return profile;
  }

  return fallback;
}

export default function heroExtension(pi) {
  let currentProfile = getDefaultProfile();
  let configuredDefault = currentProfile;

  const setProfile = (profile, ctx) => {
    const normalized = profile === OFF ? OFF : normalizeProfile(profile);
    if (!normalized) return;
    currentProfile = normalized;
    pi.appendEntry(SESSION_ENTRY, { profile: normalized });
    ctx?.ui?.notify?.(
      normalized === OFF ? "Hero off." : `Hero profile set to ${normalized}.`,
      "info",
    );
  };

  pi.registerCommand("hero", {
    description: "Set, report, or manage the active hero guidance profile",
    handler: async (args, ctx) => {
      const parsed = parseHeroCommand(args, configuredDefault);

      if (parsed.type === "status") {
        ctx?.ui?.notify?.(`Hero: current ${currentProfile} • default ${configuredDefault}`, "info");
        return;
      }

      if (parsed.type === "list") {
        ctx?.ui?.notify?.(`Hero profiles: ${listProfiles().join(", ") || "(none)"}`, "info");
        return;
      }

      if (parsed.type === "set") {
        setProfile(parsed.profile, ctx);
        return;
      }

      if (parsed.type === "set-default") {
        const written = writeDefaultProfile(parsed.profile);
        if (written) {
          configuredDefault = getDefaultProfile();
          const message = configuredDefault === written
            ? `Default hero profile set to ${written}.`
            : `Saved default ${written}, but env override keeps default at ${configuredDefault}.`;
          ctx?.ui?.notify?.(message, "info");
        }
        return;
      }

      if (parsed.type === "set-every" || parsed.type === "every-status") {
        // pi injects the active profile every turn already (before_agent_start),
        // so every-prompt reinforcement is always effectively on here.
        ctx?.ui?.notify?.("Hero already reinforces the active profile every turn in pi.", "info");
        return;
      }

      if (parsed.type === "show") {
        const name = parsed.name || (currentProfile !== OFF ? currentProfile : configuredDefault);
        const guidance = getGuidanceInstructions(name);
        ctx?.ui?.notify?.(guidance || `Unknown hero profile "${name}".`, "info");
        return;
      }

      if (parsed.type === "manage") {
        ctx?.ui?.notify?.(
          `To ${parsed.action} a profile, edit ~/.config/hero/profiles/${parsed.name || "<name>"}.md.`,
          "info",
        );
        return;
      }

      ctx?.ui?.notify?.(`Unknown hero profile. Available: ${listProfiles().join(", ") || "(none)"}.`, "warning");
    },
  });

  pi.on("input", async (event) => {
    if (event?.source === "extension") return;
    const text = String(event?.text || "");
    if (currentProfile !== OFF && /\b(stop hero|normal mode)\b/i.test(text)) {
      setProfile(OFF);
    }
  });

  pi.on("session_start", async (_event, ctx) => {
    const entries = ctx?.sessionManager?.getBranch?.() || ctx?.sessionManager?.getEntries?.() || [];
    configuredDefault = getDefaultProfile();
    currentProfile = resolveSessionProfile(entries, configuredDefault);
  });

  pi.on("before_agent_start", async (event) => {
    if (!currentProfile || currentProfile === OFF) return;
    const guidance = getGuidanceInstructions(currentProfile);
    if (!guidance) return;
    return { systemPrompt: `${event.systemPrompt}\n\n${guidance}` };
  });
}
