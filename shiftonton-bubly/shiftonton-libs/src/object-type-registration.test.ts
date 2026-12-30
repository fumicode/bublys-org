import { describe, expect, it } from "vitest";
import { getAllDragTypes, getDragType } from "@bublys-org/bubbles-ui";
import "./object-type-registration.js";
import * as viewTypes from "./ui/viewObjectTypes.js";

/** 登録し忘れた型は、掴めるのにポケットなどの受け皿が黙って弾く */
describe("画面上の「もの」の型", () => {
  it("名前を付けた型は、すべて登録されている", () => {
    const registered = getAllDragTypes();
    for (const type of Object.values(viewTypes)) expect(registered).toContain(getDragType(type));
  });
});
