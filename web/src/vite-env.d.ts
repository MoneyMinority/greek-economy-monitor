/// <reference types="vite/client" />
declare module "virtual:data-summary" {
  const data: { updated: string; indicators: Record<string, import("./lib/types").Summary>; costs?: import("./lib/types").Costs };
  export default data;
}
declare module "virtual:data-files" {
  export function loadFile<T>(name: string, version: string): Promise<T>;
}
