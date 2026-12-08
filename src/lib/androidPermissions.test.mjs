import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("Android APK declares the microphone permissions needed for voice recording", async () => {
  const workflow = await readFile(new URL("../../.github/workflows/android-apk.yml", import.meta.url), "utf8");

  assert.match(workflow, /RECORD_AUDIO/);
  assert.match(workflow, /MODIFY_AUDIO_SETTINGS/);
});