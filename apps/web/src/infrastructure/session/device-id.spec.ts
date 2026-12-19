import { describe, expect, it } from "vitest";
import { DEVICE_ID_STORAGE_KEY } from "@/domain/constants/session.constants";
import { generateUuidV4, getOrCreateDeviceId, isUuidV4 } from "./device-id";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  };
}

describe("device id (UC-01)", () => {
  it("creates a UUID v4 when nothing is stored", () => {
    const storage = memoryStorage();
    const id = getOrCreateDeviceId(storage);

    expect(isUuidV4(id)).toBe(true);
    expect(storage.data.get(DEVICE_ID_STORAGE_KEY)).toBe(id);
  });

  it("reuses the stored id on the next opening", () => {
    const storage = memoryStorage();
    const first = getOrCreateDeviceId(storage);
    const second = getOrCreateDeviceId(storage);

    expect(second).toBe(first);
  });

  it("calls the generator only once", () => {
    const storage = memoryStorage();
    let calls = 0;
    const generate = () => {
      calls += 1;
      return generateUuidV4();
    };

    getOrCreateDeviceId(storage, generate);
    getOrCreateDeviceId(storage, generate);

    expect(calls).toBe(1);
  });

  it("replaces a stored value that is not a UUID v4", () => {
    const storage = memoryStorage({ [DEVICE_ID_STORAGE_KEY]: "not-a-uuid" });
    const id = getOrCreateDeviceId(storage);

    expect(id).not.toBe("not-a-uuid");
    expect(isUuidV4(id)).toBe(true);
  });

  it("still returns a UUID v4 when the storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };

    expect(isUuidV4(getOrCreateDeviceId(blocked))).toBe(true);
  });

  it("generates valid UUID v4 values", () => {
    for (let i = 0; i < 20; i++) expect(isUuidV4(generateUuidV4())).toBe(true);
  });
});
