// 재물 엑셀 내보내기: 머리 · 줄 · 여러 줄 규격 · 빈 관리자
import { describe, expect, it, vi } from "vitest";
import ExcelJS from "exceljs";

vi.mock("server-only", () => ({}));
const { assetsWorkbook } = await import("@/server/assets-export");

describe("재물 엑셀", () => {
  it("머리와 값이 그대로 들어간다", async () => {
    const buf = await assetsWorkbook([
      { id: 1, assetNo: "DV66", name: "PC", purpose: "사무용", managerEmpNo: "E26001", managerName: "전재영", serial: "00:1A:2B", spec: "CPU i7\n메모리 32GB", createdAt: "2026-12-10T01:00:00.000Z", updatedAt: "2026-12-11T01:00:00.000Z" },
      { id: 2, assetNo: "DV67", name: "모니터", purpose: null, managerEmpNo: null, managerName: null, serial: null, spec: null, createdAt: "2026-12-10T01:00:00.000Z", updatedAt: "2026-12-10T01:00:00.000Z" },
    ]);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.getWorksheet("재물")!;
    expect(ws.getRow(1).values).toEqual([undefined, "관리번호", "품명", "용도", "관리자", "관리자 사번", "시리얼 (MAC)", "세부규격", "등록일", "수정일"]);
    expect(ws.getRow(2).getCell(1).value).toBe("DV66");
    expect(ws.getRow(2).getCell(3).value).toBe("사무용");
    expect(ws.getRow(2).getCell(4).value).toBe("전재영");
    expect(ws.getRow(2).getCell(7).value).toBe("CPU i7\n메모리 32GB");
    expect(ws.getRow(3).getCell(3).value).toBe("");
    expect(ws.getRow(3).getCell(4).value).toBe("");
    expect(ws.rowCount).toBe(3);
  });
});
