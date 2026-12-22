// Sites such as Google refuse to sign in from an embedded "Electron" browser. A web app window should look like
// the Chrome it is built on, so the Electron and app name tokens are removed from the user agent.
export function cleanUserAgent(ua: string): string {
  return ua.replace(/\s+Electron\/\S+/i, "").replace(/\s+webappstars[\w.-]*\/\S+/i, "").trim();
}
