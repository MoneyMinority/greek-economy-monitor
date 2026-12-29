/// <reference types="vite/client" />
declare module "virtual:data-summary" {
  const data: { updated: string; indicators: Record<string, import("./lib/types").Summary>; costs?: import("./lib/types").Costs; hardship?: import("./lib/types").Hardship; monitor?: import("./lib/types").Monitor };
  export default data;
}
declare module "virtual:data-files" {
  export function loadFile<T>(name: string, version: string): Promise<T>;
}
