/* Code Quest Academy — Pyodide Web Worker (classic script, loaded from /public).
 *
 * Runs ALL Python off the UI thread. The main thread (src/lib/pyodide.ts) can
 * terminate this worker at any time, which is how infinite loops are stopped.
 *
 * Protocol (main -> worker):
 *   { type: "init", baseUrl }              load Pyodide from baseUrl
 *   { type: "run",  id, code }             run code (stdout/stderr streamed back)
 *   { type: "eval", id, expr }             evaluate an expression, return JSON-safe value
 * Protocol (worker -> main):
 *   { type: "ready" } | { type: "init-error", message }
 *   { type: "out", id, stream: "stdout"|"stderr", text }
 *   { type: "result", id, ok, error?, value? }
 */
let pyodide = null;
let initPromise = null;
let currentId = null;

function post(msg) {
  self.postMessage(msg);
}

function init(baseUrl) {
  if (!initPromise) {
    initPromise = (async () => {
      importScripts(baseUrl + "pyodide.js");
      const py = await self.loadPyodide({ indexURL: baseUrl });
      py.setStdout({
        batched: (m) => post({ type: "out", id: currentId, stream: "stdout", text: m }),
      });
      py.setStderr({
        batched: (m) => post({ type: "out", id: currentId, stream: "stderr", text: m }),
      });
      pyodide = py;
    })();
  }
  return initPromise;
}

function errMessage(e) {
  return e && e.message ? String(e.message) : String(e);
}

function toPlain(v) {
  if (v && typeof v === "object" && typeof v.toJs === "function") {
    try {
      const js = v.toJs({ dict_converter: Object.fromEntries });
      if (typeof v.destroy === "function") v.destroy();
      return js;
    } catch (e) {
      if (typeof v.destroy === "function") {
        try { v.destroy(); } catch (_) { /* ignore */ }
      }
      return undefined;
    }
  }
  return v;
}

self.onmessage = async (event) => {
  const msg = event.data || {};
  if (msg.type === "init") {
    try {
      await init(msg.baseUrl);
      post({ type: "ready" });
    } catch (e) {
      post({ type: "init-error", message: errMessage(e) });
    }
    return;
  }

  if (!pyodide) {
    post({ type: "result", id: msg.id, ok: false, error: "Python runtime is not ready" });
    return;
  }

  currentId = msg.id;
  if (msg.type === "run") {
    try {
      await pyodide.runPythonAsync(msg.code);
      post({ type: "result", id: msg.id, ok: true });
    } catch (e) {
      post({ type: "result", id: msg.id, ok: false, error: errMessage(e) });
    }
  } else if (msg.type === "eval") {
    try {
      const v = await pyodide.runPythonAsync(msg.expr);
      post({ type: "result", id: msg.id, ok: true, value: toPlain(v) });
    } catch (e) {
      post({ type: "result", id: msg.id, ok: false, error: errMessage(e) });
    }
  }
};
