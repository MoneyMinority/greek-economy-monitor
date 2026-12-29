/// <reference types="vite/client" />
declare module "virtual:data-summary" {
  const data: { updated: string; indicators: Record<string, import("./lib/types").Summary> };
  export default data;
}
