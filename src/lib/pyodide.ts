// Client-only Python runtime. Pyodide runs inside a Web Worker
// (public/pyodide-worker.js) so learner code can never freeze the UI.
// If code exceeds the timeout (e.g. an infinite loop) the worker is
// terminated and a fresh one is started on the next run.
//
// Public API is unchanged from the previous main-thread implementation:
//   loadPyodideOnce(), runPython(code), evalPythonExpr(expr), RunResult

const PYODIDE_VERSION = "0.26.4";
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
// Bump the query value if pyodide-worker.js changes (busts the service-worker cache).
const WORKER_URL = "/pyodide-worker.js?v=1";

/** Max time a single run/eval may execute (after the runtime has loaded). */
export const PYTHON_TIMEOUT_MS = 10_000;
/** Max characters of stdout/stderr kept per run (guards against print-flood loops). */
const MAX_OUTPUT_CHARS = 100_000;

export interface RunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  error?: string;
}

interface RunOptions {
  timeoutMs?: number;
}

type WorkerResult = { type: "result"; id: number; ok: boolean; error?: string; value?: unknown };
type WorkerOut = { type: "out"; id: number; stream: "stdout" | "stderr"; text: string };

let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let seq = 0;
let queue: Promise<unknown> = Promise.resolve();

function discardWorker(w: Worker) {
  try {
    w.terminate();
  } catch {
    /* ignore */
  }
  if (worker === w) {
    worker = null;
    ready = null;
  }
}

function spawnWorker(): Promise<void> {
  const w = new Worker(WORKER_URL);
  worker = w;
  const p = new Promise<void>((resolve, reject) => {
    const onMessage = (ev: MessageEvent) => {
      const d = ev.data as { type?: string; message?: string };
      if (d?.type === "ready") {
        w.removeEventListener("message", onMessage);
        w.removeEventListener("error", onError);
        resolve();
      } else if (d?.type === "init-error") {
        w.removeEventListener("message", onMessage);
        w.removeEventListener("error", onError);
        reject(new Error(d.message || "Failed to load Pyodide"));
      }
    };
    const onError = (ev: ErrorEvent) => {
      w.removeEventListener("message", onMessage);
      w.removeEventListener("error", onError);
      reject(new Error(ev.message || "Python worker failed to start"));
    };
    w.addEventListener("message", onMessage);
    w.addEventListener("error", onError);
    w.postMessage({ type: "init", baseUrl: PYODIDE_BASE });
  });
  ready = p;
  // If loading fails, drop the worker so the next call retries from scratch.
  p.catch(() => discardWorker(w));
  return p;
}

/** Starts (or reuses) the Python worker. Resolves when Python is ready. */
export function loadPyodideOnce(): Promise<void> {
  if (typeof window === "undefined" || typeof Worker === "undefined") {
    return Promise.reject(new Error("server"));
  }
  return ready ?? spawnWorker();
}

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const p = queue.then(job, job);
  queue = p.catch(() => undefined);
  return p;
}

type ExecOutcome =
  | { kind: "result"; result: WorkerResult; stdout: string; stderr: string }
  | { kind: "timeout"; stdout: string; stderr: string }
  | { kind: "crash"; message: string; stdout: string; stderr: string };

async function execute(
  req: { type: "run"; code: string } | { type: "eval"; expr: string },
  timeoutMs: number,
): Promise<ExecOutcome> {
  await loadPyodideOnce();
  const w = worker;
  if (!w) throw new Error("Python worker unavailable");
  const id = ++seq;
  let stdout = "";
  let stderr = "";

  return new Promise<ExecOutcome>((resolve) => {
    const cleanup = () => {
      clearTimeout(timer);
      w.removeEventListener("message", onMessage);
      w.removeEventListener("error", onError);
    };
    const timer = setTimeout(() => {
      cleanup();
      discardWorker(w); // kills the infinite loop; a fresh worker starts on next run
      resolve({ kind: "timeout", stdout, stderr });
    }, timeoutMs);

    const onMessage = (ev: MessageEvent) => {
      const d = ev.data as WorkerOut | WorkerResult;
      if (!d || (d as { id?: number }).id !== id) return;
      if (d.type === "out") {
        if (d.stream === "stdout") {
          if (stdout.length < MAX_OUTPUT_CHARS) stdout += d.text + (d.text.endsWith("\n") ? "" : "\n");
        } else if (stderr.length < MAX_OUTPUT_CHARS) {
          stderr += d.text + (d.text.endsWith("\n") ? "" : "\n");
        }
      } else if (d.type === "result") {
        cleanup();
        resolve({ kind: "result", result: d, stdout, stderr });
      }
    };
    const onError = (ev: ErrorEvent) => {
      cleanup();
      discardWorker(w);
      resolve({ kind: "crash", message: ev.message || "Python worker crashed", stdout, stderr });
    };

    w.addEventListener("message", onMessage);
    w.addEventListener("error", onError);
    w.postMessage({ ...req, id });
  });
}

function timeoutMessage(ms: number) {
  return `Execution timed out after ${Math.round(ms / 1000)} seconds. Your code may contain an infinite loop or be too slow.`;
}

export function runPython(code: string, opts: RunOptions = {}): Promise<RunResult> {
  const timeoutMs = opts.timeoutMs ?? PYTHON_TIMEOUT_MS;
  return enqueue(async () => {
    const out = await execute({ type: "run", code }, timeoutMs);
    const stdout = out.stdout.replace(/\n$/, "");
    if (out.kind === "timeout") {
      return { ok: false, stdout, stderr: out.stderr, error: timeoutMessage(timeoutMs) };
    }
    if (out.kind === "crash") {
      return { ok: false, stdout, stderr: out.stderr, error: out.message };
    }
    if (out.result.ok) return { ok: true, stdout, stderr: out.stderr };
    return { ok: false, stdout, stderr: out.stderr, error: out.result.error ?? "Python error" };
  });
}

export function evalPythonExpr(expr: string, opts: RunOptions = {}): Promise<unknown> {
  const timeoutMs = opts.timeoutMs ?? PYTHON_TIMEOUT_MS;
  return enqueue(async () => {
    const out = await execute({ type: "eval", expr }, timeoutMs);
    if (out.kind === "timeout") throw new Error(timeoutMessage(timeoutMs));
    if (out.kind === "crash") throw new Error(out.message);
    if (!out.result.ok) throw new Error(out.result.error ?? "Python error");
    return out.result.value;
  });
}
