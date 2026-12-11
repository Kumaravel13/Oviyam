import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Guards palette drift: every colour in the client must come from the tokens in
 * `client/src/styles/app.css`, and the two places that cannot read CSS variables —
 * the `theme-color` meta tag and the HTML email template — must match a token.
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const clientSrc = path.join(root, "client/src");
const themeFile = path.join(clientSrc, "styles/app.css");
const THEME_RELATIVE = path.relative(root, themeFile);

const EXTENSIONS = new Set([".ts", ".tsx", ".css"]);
const COLOUR_LITERAL =
  /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(|\b(?:bg|text|border|ring|fill|stroke|accent|shadow)-(?:white|black)\b/;

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return walk(full);
    return EXTENSIONS.has(path.extname(entry.name)) ? [full] : [];
  });
}

const themeCss = readFileSync(themeFile, "utf8");
const tokens = new Map(
  [...themeCss.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((match) => [
    match[1],
    match[2].toLowerCase(),
  ]),
);

describe("palette", () => {
  it("keeps colour literals inside the theme file", () => {
    const offenders = walk(clientSrc)
      .filter((file) => path.relative(root, file) !== THEME_RELATIVE)
      .flatMap((file) =>
        readFileSync(file, "utf8")
          .split("\n")
          .map((line, index) => ({ file: path.relative(root, file), line: index + 1, text: line.trim() }))
          .filter((entry) => COLOUR_LITERAL.test(entry.text)),
      );
    expect(offenders).toEqual([]);
  });

  it("keeps the browser theme colour in sync with the paper token", () => {
    const html = readFileSync(path.join(root, "client/index.html"), "utf8");
    const themeColor = html.match(/<meta name="theme-color" content="(#[0-9a-fA-F]{6})"/)?.[1];
    expect(themeColor?.toLowerCase()).toBe(tokens.get("paper"));
  });

  it("only uses palette colours in the email template", () => {
    const mail = readFileSync(path.join(root, "server/src/services/mail.ts"), "utf8");
    const palette = new Set(tokens.values());
    const used = [...mail.matchAll(/#[0-9a-fA-F]{6}/g)].map((match) => match[0].toLowerCase());
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((colour) => !palette.has(colour))).toEqual([]);
  });
});
