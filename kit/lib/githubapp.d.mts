// Types for githubapp.mjs (the service and the web import it).
export type App = { slug: string; clientId: string };
export const DEFAULT_APP: Readonly<App>;
export function installUrl(app?: App): string;
export function appProblem(app: { slug?: unknown; clientId?: unknown } | null | undefined): string | null;
