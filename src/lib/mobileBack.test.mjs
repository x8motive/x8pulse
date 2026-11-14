import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveMobileBack } from "./mobileBack.ts";

describe("phone back navigation", () => {
  it("returns to the chat list from an open chat", () => {
    assert.deepEqual(resolveMobileBack(true, 1000, null), {
      action: "return-to-chat-list",
      lastListBackAt: null,
    });
  });

  it("asks for exit confirmation on the first chat-list press", () => {
    assert.deepEqual(resolveMobileBack(false, 1000, null), {
      action: "confirm-exit",
      lastListBackAt: 1000,
    });
  });

  it("exits directly on a second chat-list press within two seconds", () => {
    assert.deepEqual(resolveMobileBack(false, 2500, 1000), {
      action: "exit",
      lastListBackAt: null,
    });
  });
});