import path from "node:path";
import { fileURLToPath } from "node:url";
import { tsImport } from "tsx/esm/api";

export const root = fileURLToPath(new URL("../../",import.meta.url));
const options = { parentURL: import.meta.url, tsconfig: path.join(root,"tsconfig.app.json") };
export const {planDelivery,validateCandidate} = await tsImport("../../src/overlay/delivery/plan.ts",options);
