import { Day } from "@bublys-org/toki-model";
import { LeaveWallet } from "@bublys-org/hospital-shiftonton-model";
import { sortByUrgency } from "./leaveWalletOrder.js";

const today = Day.of(2026, 12, 1);
const open = (staffId: string) => LeaveWallet.open({ staffId });
const granted = (staffId: string, kind: "annual" | "compensatory", on: Day) =>
  open(staffId).grant(kind, { id: "g", amount: { days: 1 }, grantedOn: on, reason: "" });

it("不足のある人 → 消えるのが近い人 → 残りの無い人 の順", () => {
  const rows = [
    { wallet: open("none") },
    { wallet: granted("annual", "annual", Day.of(2026, 4, 1)) },
    { wallet: granted("soon", "compensatory", Day.of(2026, 10, 12)) },
    { wallet: open("short").use("compensatory", { id: "u", amount: { hours: 2 }, usedOn: today }) },
    { wallet: undefined },
  ];
  expect(sortByUrgency(rows, today).map((r) => r.wallet?.staffId)).toEqual([
    "short", "soon", "annual", "none", undefined,
  ]);
});
