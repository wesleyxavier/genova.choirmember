import { describe, expect, it } from "vitest";
import { resolveStorageSelection } from "./storage-configurator.service";

describe("resolveStorageSelection", () => {
  it("blocks presentation creation when 0 providers are configured", () => {
    const state = resolveStorageSelection([]);
    expect(state).toEqual({
      canCreatePresentation: false,
      selectedProviderId: null,
      showSelector: false,
    });
  });

  it("auto-selects the only provider and hides selector when 1 provider is configured", () => {
    const state = resolveStorageSelection([
      { id: "dropbox", name: "Dropbox", configured: true },
    ]);
    expect(state).toEqual({
      canCreatePresentation: true,
      selectedProviderId: "dropbox",
      showSelector: false,
    });
  });

  it("shows selector and preserves valid selection when 2+ providers are configured", () => {
    const state = resolveStorageSelection(
      [
        { id: "dropbox", name: "Dropbox", configured: true },
        { id: "supabase", name: "Supabase", configured: true },
      ],
      "supabase"
    );
    expect(state).toEqual({
      canCreatePresentation: true,
      selectedProviderId: "supabase",
      showSelector: true,
    });
  });
});
