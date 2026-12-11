import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SEED_COUNTS } from "../seed/seed";

/**
 * Guards documentation drift: README and docs/ describe the demo data, and those
 * numbers must match what `npm run seed` actually creates. The source of truth is
 * `SEED_COUNTS` in server/src/seed/seed.ts, which the seed verifies against the
 * database and prints as its summary.
 */

type ClaimKind =
  | "studioProfiles"
  | "verifiedStudios"
  | "pendingStudios"
  | "bookings"
  | "albumOrders"
  | "locations";

// Counts the docs may spell out instead of writing digits, in English or Tamil.
const NUMBER_WORDS: Record<string, number> = {
  twelve: 12,
  fourteen: 14,
  இரண்டு: 2,
  ஐந்து: 5,
  எட்டு: 8,
  பன்னிரண்டு: 12,
  பதினான்கு: 14,
};

/**
 * A seed-count claim: a number (or number word), then a short qualifier, then a seeded
 * noun — "14 studio profiles", "12 verified studios", "2 pending applications",
 * "2 pending", "5 bookings", "2 album orders", "9 locations", "twelve verified
 * studios".
 *
 * The Tamil summaries follow the same rule with Tamil nouns, so a translated count
 * drifts no more freely than an English one: "14 ஸ்டுடியோக்கள்",
 * "12 சரிபார்க்கப்பட்ட ஸ்டுடியோக்கள்", "2 நிலுவையில் உள்ள ஸ்டுடியோக்கள்",
 * "5 முன்பதிவுகள்", "2 ஆல்பம் ஆர்டர்கள்", "8 இடங்கள்".
 *
 * The qualifier allows letters and combining marks (Tamil vowel signs and viramas are
 * `\p{M}`), spaces and light punctuation only: no
 * digits (so "12 verified of 14 seeded profiles" reads as the single claim "14 seeded
 * profiles"), and no pipes, slashes, backticks or em dashes (so table row numbers and
 * "Phase 1 — Twelve…" are not mistaken for counts).
 *
 * "15 booking requests a week" is a target, not a booking count, so `booking` followed
 * by "request(s)" or "rate" is skipped.
 */
const CLAIM_PATTERN =
  /(?<![\p{L}\d.])(\d{1,3}|twelve|fourteen|இரண்டு|ஐந்து|எட்டு|பன்னிரண்டு|பதினான்கு)\s+([\p{L}\p{M}\s,'’.-]{0,40}?)(studios?\b|studio\s+profiles?\b|profiles?\b|applications?\b|bookings?\b(?!\s+(?:requests?|rate)\b)|album\s+orders?\b|locations?\b|pending\b|ஸ்டுடியோக்கள்|முன்பதிவுகள்|முன்பதிவு|ஆல்பம்\s+ஆர்டர்கள்|ஆல்பம்\s+ஆர்டர்|இடங்கள்|இடம்)/giu;

interface Claim {
  file: string;
  line: number;
  text: string;
  kind: ClaimKind;
  count: number;
}

// Qualifiers in English and Tamil. A bare "12 ஸ்டுடியோக்கள்" has no qualifier and so
// reads as a total, which is how the old wrong wording would be caught.
const VERIFIED = /verified|சரிபார்க்கப்பட்ட/iu;
const PENDING = /pending|நிலுவை/iu;

function classify(qualifier: string, noun: string): ClaimKind {
  if (VERIFIED.test(qualifier)) return "verifiedStudios";
  if (PENDING.test(qualifier)) return "pendingStudios";
  if (/^booking|^முன்பதிவு/i.test(noun)) return "bookings";
  if (/^album\s+order|^ஆல்பம்/i.test(noun)) return "albumOrders";
  if (/^location|^இடங்|^இடம்/i.test(noun)) return "locations";
  if (/^pending/i.test(noun)) return "pendingStudios";
  return "studioProfiles";
}

function parseClaims(text: string, file: string): Claim[] {
  const claims: Claim[] = [];

  for (const match of text.matchAll(CLAIM_PATTERN)) {
    const [whole, rawNumber, qualifier, noun] = match;
    const index = match.index ?? 0;
    claims.push({
      file,
      line: text.slice(0, index).split("\n").length,
      text: whole.replace(/\s+/g, " ").trim(),
      kind: classify(qualifier, noun),
      count: NUMBER_WORDS[rawNumber.toLowerCase()] ?? Number(rawNumber),
    });
  }

  return claims;
}

function collectClaims(file: string): Claim[] {
  return parseClaims(readFileSync(file, "utf8"), file);
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

function markdownFiles(): string[] {
  const docs = readdirSync(path.join(repoRoot, "docs"))
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => path.join(repoRoot, "docs", name));
  return [path.join(repoRoot, "README.md"), ...docs];
}

describe("documentation seed counts", () => {
  const expected = SEED_COUNTS;

  it("matches the counts the seed creates", () => {
    const mismatches = markdownFiles()
      .flatMap(collectClaims)
      .filter((claim) => claim.count !== expected[claim.kind])
      .map(
        (claim) =>
          `${path.relative(repoRoot, claim.file)}:${claim.line} says "${claim.text}" — ` +
          `${claim.kind} would be ${claim.count}, the seed creates ${expected[claim.kind]}`,
      );

    expect(mismatches).toEqual([]);
  });

  it("reads Tamil count phrases, so a translated summary cannot drift", () => {
    const samples: [string, ClaimKind, number][] = [
      ["12 ஸ்டுடியோக்கள்", "studioProfiles", 12],
      ["12 சரிபார்க்கப்பட்ட ஸ்டுடியோக்கள்", "verifiedStudios", 12],
      ["2 நிலுவையில் உள்ள ஸ்டுடியோக்கள்", "pendingStudios", 2],
      ["5 முன்பதிவுகள்", "bookings", 5],
      ["2 ஆல்பம் ஆர்டர்கள்", "albumOrders", 2],
      ["8 இடங்கள்", "locations", 8],
      ["பன்னிரண்டு சரிபார்க்கப்பட்ட ஸ்டுடியோக்கள்", "verifiedStudios", 12],
    ];

    for (const [line, kind, count] of samples) {
      expect(parseClaims(line, "sample.md").map((claim) => [claim.kind, claim.count])).toEqual([
        [kind, count],
      ]);
    }
  });

  it("checks the Tamil summary itself, not just the English prose", () => {
    const roadmap = path.join(repoRoot, "docs", "10-pilot-roadmap.md");
    const tamil = collectClaims(roadmap).filter((claim) => /[\u0B80-\u0BFF]/.test(claim.text));
    expect(tamil.map((claim) => [claim.kind, claim.count])).toContainEqual(["verifiedStudios", 12]);
  });

  it("finds every kind of claim, so the check cannot go blind", () => {
    const kinds = new Set(markdownFiles().flatMap(collectClaims).map((claim) => claim.kind));
    expect([...kinds].sort()).toEqual([
      "albumOrders",
      "bookings",
      "locations",
      "pendingStudios",
      "studioProfiles",
      "verifiedStudios",
    ]);
  });
});
