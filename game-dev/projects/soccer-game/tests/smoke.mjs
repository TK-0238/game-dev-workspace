import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const game = fs.readFileSync(path.join(root, "game.js"), "utf8");

// Parse the complete script without executing browser APIs.
assert.doesNotThrow(() => new Function(game), "game.js must parse as valid JavaScript");

const requiredIds = [
  "gameCanvas",
  "playerScore",
  "cpuScore",
  "clock",
  "staminaFill",
  "staminaText",
  "statusText",
  "banner",
  "bannerTitle",
  "bannerHint",
  "soundButton"
];

for (const id of requiredIds) {
  assert.match(html, new RegExp(`id=["']${id}["']`), `index.html is missing #${id}`);
  assert.match(game, new RegExp(`getElementById\\(["']${id}["']\\)`), `game.js is missing binding for #${id}`);
}

const featureMarkers = [
  "choosePassTarget",
  "performPass",
  "performShot",
  "tryTackle",
  "updateOutfieldAI",
  "updateKeeper",
  "pollGamepad",
  "passesCompleted",
  "possession",
  "shotCharge"
];

for (const marker of featureMarkers) {
  assert.ok(game.includes(marker), `game.js is missing expected feature marker: ${marker}`);
}

for (const playerId of ["BGK", "B2", "B3", "B4", "B5", "RGK", "R2", "R3", "R4", "R5"]) {
  assert.ok(game.includes(`id: "${playerId}"`), `team configuration is missing ${playerId}`);
}

assert.match(html, /02:00/, "HUD clock should match the 120 second match length");
assert.ok(game.includes("const MATCH_SECONDS = 120"), "game match length should be 120 seconds");
assert.ok(game.includes("No hidden") || game.includes("隠し補正なし") || game.includes("rubber"), "fair-play principle should remain visible in the game core");

console.log("NEON STRIKER smoke checks passed.");
