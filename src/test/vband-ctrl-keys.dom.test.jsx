// @vitest-environment jsdom
// The HRS VBand USB paddle adapter and the Vail adapter (keyboard mode) send
// left / right Ctrl (KeyboardEvent.code "ControlLeft" / "ControlRight").  These
// tests drive the real keyer with those codes and assert on the live decode
// buffer ("." = dit, "-" = dah), using the same fake-timer approach as
// iambic-mode-b.dom.test.jsx.  Timing at keyWpm=20 → u=60ms.
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, within, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { gotoTab } from "./helpers.jsx";
import CWTrainer from "../../wr-cw-trainer.jsx";

afterEach(() => {
  window.localStorage.clear();
  vi.useRealTimers();
});

const kdn = (code) => new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true });
const kup = (code) => new KeyboardEvent("keyup", { code, bubbles: true, cancelable: true });

function readKeyBuffer() {
  const label = screen.getByText(/Decoded from your key/);
  const span = label.querySelector("span");
  return span ? span.textContent : "";
}

async function setupKey({ keyType = "PADDLE" } = {}) {
  window.localStorage.clear();
  const user = userEvent.setup();
  render(<CWTrainer />);
  await user.click(screen.getByText("tap to skip"));
  await gotoTab(user, "KEY");
  if (keyType !== "PADDLE") {
    const rail = screen.getByRole("complementary", { name: "Options" });
    await user.click(within(rail).getByRole("button", { name: keyType }));
  }
  await user.click(screen.getByRole("button", { name: /NEW TEXT/ }));
}

// Press `code` for `holdMs`, release, step the clock, return the peak buffer.
function pressPeak(code, holdMs) {
  let peak = "";
  const sample = () => { const b = readKeyBuffer(); if (b.length > peak.length) peak = b; };
  act(() => { window.dispatchEvent(kdn(code)); });
  sample();
  act(() => { vi.advanceTimersByTime(holdMs); });
  sample();
  act(() => { window.dispatchEvent(kup(code)); });
  sample();
  for (let i = 0; i < 24; i++) { act(() => { vi.advanceTimersByTime(30); }); sample(); }
  act(() => { vi.advanceTimersByTime(500); });
  return peak;
}

describe("VBand / Vail adapter keys (left / right Ctrl)", () => {
  it("paddle: ControlLeft is the dit lever", async () => {
    await setupKey();
    vi.useFakeTimers();
    expect(pressPeak("ControlLeft", 30)).toBe(".");
  });

  it("paddle: ControlRight is the dah lever", async () => {
    await setupKey();
    vi.useFakeTimers();
    expect(pressPeak("ControlRight", 30)).toBe("-");
  });

  it("straight key: ControlLeft keys a hand-timed element", async () => {
    await setupKey({ keyType: "STRAIGHT KEY" });
    vi.useFakeTimers();
    expect(pressPeak("ControlLeft", 60)).toBe(".");
  });

  it("straight key: ControlRight keys a hand-timed element", async () => {
    await setupKey({ keyType: "STRAIGHT KEY" });
    vi.useFakeTimers();
    expect(pressPeak("ControlRight", 180)).toBe("-");
  });
});
