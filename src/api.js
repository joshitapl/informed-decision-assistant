// Remove credentials retained by older prototype versions; never read or save them.
export function readSettings() {
  try {
    sessionStorage.removeItem("ida-llm");
  } catch {
    /* Storage is optional. */
  }
  return {};
}
export function writeSettings() {
  readSettings();
}
const pending = new Set();
export function cancelRequests() {
  for (const controller of pending) controller.abort();
  pending.clear();
}
export async function call(path, options = {}) {
  const controller = new AbortController();
  pending.add(controller);
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch("/api" + path, {
      ...options,
      signal: controller.signal,
      cache: "no-store",
    });
    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(
        "API unavailable. Check that the application services are running and retry.",
      );
    }
    if (!response.ok)
      throw new Error(
        typeof data.detail === "string"
          ? data.detail
          : "Please check the submitted values.",
      );
    return data;
  } finally {
    clearTimeout(timer);
    pending.delete(controller);
  }
}
