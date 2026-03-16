import JSZip from "jszip";
import { saveAs } from "file-saver";

const BOM = "\uFEFF";

function escapeCsv(val: string | number | boolean | null | undefined): string {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const headerLine = headers.map(escapeCsv).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsv).join(","));
  return BOM + [headerLine, ...dataLines].join("\n");
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]) {
  const csv = toCsv(headers, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  saveAs(blob, filename);
}

export async function downloadAllCsvAsZip(
  sections: { filename: string; headers: string[]; rows: (string | number | boolean | null | undefined)[][] }[]
) {
  const zip = new JSZip();
  for (const section of sections) {
    const csv = toCsv(section.headers, section.rows);
    zip.file(section.filename, csv);
  }
  const blob = await zip.generateAsync({ type: "blob" });
  saveAs(blob, `cube_export_${new Date().toISOString().split("T")[0]}.zip`);
}
