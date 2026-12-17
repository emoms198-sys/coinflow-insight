import { describe, expect, it } from "vitest";
import { chooseTranscription, extensionForMime, formatDuration, isMedianApp, microphoneErrorMessage, pickRecordingMime } from "./voice";

describe("ai voice", () => {
  it("prefers free browser text, then the allowed server fallback, then manual input", () => {
    expect(chooseTranscription({ browserText: "потратил 200", serverAllowed: true, online: true })).toBe("browser");
    expect(chooseTranscription({ browserText: "  ", serverAllowed: true, online: true })).toBe("server");
    expect(chooseTranscription({ browserText: "", serverAllowed: false, online: true })).toBe("manual");
    expect(chooseTranscription({ browserText: "", serverAllowed: true, online: false })).toBe("manual");
  });
  it("picks a recording format the device supports", () => {
    expect(pickRecordingMime((m) => m === "audio/mp4")).toBe("audio/mp4");
    expect(pickRecordingMime(() => false)).toBeUndefined();
    expect(extensionForMime("audio/mp4")).toBe("m4a");
    expect(extensionForMime("audio/webm;codecs=opus")).toBe("webm");
  });
  it("formats duration and explains microphone refusals", () => {
    expect(formatDuration(75.4)).toBe("1:15");
    expect(microphoneErrorMessage({ name: "NotAllowedError" })).toContain("Нет доступа к микрофону");
    expect(microphoneErrorMessage({ name: "NotFoundError" })).toContain("не найден");
  });
  it("recognises the Median mobile app", () => {
    expect(isMedianApp("Mozilla/5.0 (Linux; Android 14) median")).toBe(true);
    expect(isMedianApp("Mozilla/5.0 (iPhone) Safari")).toBe(false);
  });
});
