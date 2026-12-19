import "server-only";
import ExcelJS from "exceljs";
import type { Asset } from "@/domain/types";

/** 재물 목록 → .xlsx (첫 줄 머리 고정 · 자동 필터 · 세부규격은 줄바꿈 그대로) */
export async function assetsWorkbook(assets: Asset[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "코드서버";
  wb.created = new Date();
  const ws = wb.addWorksheet("재물", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "관리번호", key: "assetNo", width: 14 },
    { header: "품명", key: "name", width: 20 },
    { header: "용도", key: "purpose", width: 14 },
    { header: "관리자", key: "managerName", width: 12 },
    { header: "관리자 사번", key: "managerEmpNo", width: 12 },
    { header: "시리얼 (MAC)", key: "serial", width: 24 },
    { header: "세부규격", key: "spec", width: 50 },
    { header: "등록일", key: "createdAt", width: 12 },
    { header: "수정일", key: "updatedAt", width: 12 },
  ];
  const day = (v: string) => String(v).slice(0, 10);
  for (const a of assets) {
    ws.addRow({
      assetNo: a.assetNo,
      name: a.name,
      purpose: a.purpose ?? "",
      managerName: a.managerName ?? "",
      managerEmpNo: a.managerEmpNo ?? "",
      serial: a.serial ?? "",
      spec: a.spec ?? "",
      createdAt: day(a.createdAt),
      updatedAt: day(a.updatedAt),
    });
  }
  const head = ws.getRow(1);
  head.font = { bold: true };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8ECF4" } };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columns.length } };
  ws.eachRow((row, n) => {
    row.alignment = { vertical: "top", wrapText: n > 1 };
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
