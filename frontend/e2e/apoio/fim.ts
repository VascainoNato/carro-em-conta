import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { PASTA } from "./ambiente";

/** Apaga as contas que os testes criaram e os ficheiros delas. */
export default function fim() {
  execSync("npm run qa:e2e", { cwd: "../backend", stdio: "ignore" });
  rmSync(PASTA, { recursive: true, force: true });
}
