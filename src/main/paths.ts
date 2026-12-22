import os from "node:os";
import path from "node:path";

// All locations follow the XDG base directory specification.
export function configDir(): string {
  return path.join(process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), ".config"), "WebAppStars");
}
export function dataHome(): string {
  return process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share");
}
export function stateDir(): string {
  return path.join(process.env.XDG_STATE_HOME ?? path.join(os.homedir(), ".local", "state"), "WebAppStars");
}
