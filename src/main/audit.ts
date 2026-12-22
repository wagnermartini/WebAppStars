import fs from "node:fs";
import path from "node:path";
import { stateDir } from "./paths.js";

export type Outcome = "Allowed" | "Denied" | "Error";

// Single writer of the append only audit log. Never pass secrets or credentials.
export function auditWrite(action: string, outcome: Outcome, appId?: string, reason?: string): void {
  const file = path.join(stateDir(), "audit.jsonl");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const line = JSON.stringify({ time: new Date().toISOString(), action, appId, outcome, reason });
  fs.appendFileSync(file, line + "\n", { mode: 0o600 });
}
