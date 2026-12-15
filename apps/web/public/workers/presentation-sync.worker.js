const CACHE_NAME = "choirmember-presentation-v1";

self.addEventListener("message", async (event) => {
  const { type, urls } = event.data || {};
  if (type !== "SYNC_PRESENTATION" || !Array.isArray(urls)) {
    return;
  }

  let wasmAvailable = false;
  try {
    // Optional WASM module loaded only if built with wasm-pack
    const wasmModule = await import("/wasm/choirmember_audio_worker.js");
    if (typeof wasmModule.default === "function") {
      await wasmModule.default();
      wasmAvailable = true;
    }
  } catch {
    // Safe fallback when wasm-pack output is not present
    wasmAvailable = false;
  }

  const cache = await caches.open(CACHE_NAME);
  let completed = 0;

  for (const url of urls) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        await cache.put(url, response.clone());
      }
    } catch {
      // Continue syncing remaining files
    } finally {
      completed += 1;
      self.postMessage({
        type: "SYNC_PROGRESS",
        completed,
        total: urls.length,
        wasmAvailable,
      });
    }
  }

  self.postMessage({
    type: "SYNC_COMPLETE",
    completed,
    total: urls.length,
    wasmAvailable,
  });
});
