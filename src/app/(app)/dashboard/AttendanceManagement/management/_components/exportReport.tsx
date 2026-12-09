import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx-js-style";
import {
  ImageRun, AlignmentType, BorderStyle, ShadingType, WidthType,
  Table, TableRow, TableCell, Paragraph, Document, Packer, HeadingLevel,
} from "docx";
import { saveAs } from "file-saver";

export type AttendanceReportRow = {
  employeeId: string;
  name?: string;
  department?: string;
  designation?: string;
  dateKey: string;
  checkIn?: string | null;
  checkOut?: string | null;
  status?: string;
  breakMinutes?: number;
  workMinutes?: number;
};

const columns = [
  "Date", "Employee ID", "Employee", "Designation", "Department",
  "Check In", "Check Out", "Break (min)", "Worked (min)", "Status",
];

const COL_DATE = 0;
const COL_EMP_ID = 1;
const COL_NAME = 2;
const COL_DESIGNATION = 3;
const STATUS_COLUMN_INDEX = columns.length - 1;

const fileName = (period: string) =>
  `Attendance_Report_${period.replace(/[^\w-]+/g, "_")}`;

const getStatusColor = (status?: string) => {
  const value = (status || "").toLowerCase().trim();
  if (["present", "approved", "completed"].includes(value))
    return { bg: "E2F5E9", text: "15803D" };
  if (["absent", "rejected"].includes(value))
    return { bg: "FEE2E2", text: "DC2626" };
  if (value === "late") return { bg: "FEF3C7", text: "B45309" };
  return { bg: "F3F4F6", text: "374151" };
};

const hexToRgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(0, 2), 16),
  parseInt(hex.slice(2, 4), 16),
  parseInt(hex.slice(4, 6), 16),
];

/** Formats YYYY-MM-DD (or ISO string) into "1st Dec", "2nd Dec", "3rd Dec" (no year) */
const formatOrdinalDate = (dateStr?: string) => {
  if (!dateStr) return "-";
  const cleanDate = dateStr.split("T")[0];
  const parts = cleanDate.split("-");
  let parsed: Date;

  if (parts.length === 3) {
    parsed = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  } else {
    parsed = new Date(dateStr);
  }

  if (Number.isNaN(parsed.getTime())) return dateStr;

  const day = parsed.getDate();
  const month = parsed.toLocaleDateString("en-US", { month: "short" });

  const getSuffix = (d: number) => {
    if (d > 3 && d < 21) return "th";
    switch (d % 10) {
      case 1: return "st";
      case 2: return "nd";
      case 3: return "rd";
      default: return "th";
    }
  };

  return `${day}${getSuffix(day)} ${month}`;
};

const formatTime = (value?: string | null) => {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
};

async function loadCompanyLogo(): Promise<string | null> {
  try {
    const response = await fetch("/logo.png");
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function loadLogoBytes(): Promise<Uint8Array | null> {
  try {
    const response = await fetch("/logo.png");
    if (!response.ok) return null;
    return new Uint8Array(await response.arrayBuffer());
  } catch (error) {
    console.error("Logo loading failed:", error);
    return null;
  }
}

/** Employee-wise sort; show employee details once per employee and formatted date once per day. */
function getGroupedRows(data: AttendanceReportRow[]) {
  const sorted = [...data].sort((a, b) => {
    const employeeCompare = (a.employeeId || "").localeCompare(
      b.employeeId || "", undefined, { numeric: true, sensitivity: "base" }
    );
    if (employeeCompare !== 0) return employeeCompare;
    return (a.dateKey || "").localeCompare(b.dateKey || "");
  });

  const result: (string | number)[][] = [];
  let previousEmployeeId: string | null = null;
  let previousDateKey: string | null = null;

  sorted.forEach((item, index) => {
    const employeeId = item.employeeId || "";
    const dateKey = item.dateKey || "";
    const isNewEmployee = employeeId !== previousEmployeeId;
    const isNewDate = isNewEmployee || dateKey !== previousDateKey;

    result.push([
      isNewDate ? formatOrdinalDate(dateKey) : "",
      isNewEmployee ? employeeId : "",
      isNewEmployee ? item.name || "" : "",
      isNewEmployee ? item.designation || "" : "",
      isNewEmployee ? item.department || "" : "",
      formatTime(item.checkIn),
      formatTime(item.checkOut),
      item.breakMinutes ?? 0,
      item.workMinutes ?? 0,
      item.status || "-",
    ]);

    const next = sorted[index + 1];
    if (next && next.employeeId !== employeeId) {
      result.push(Array(columns.length).fill(""));
    }

    previousEmployeeId = employeeId;
    previousDateKey = dateKey;
  });

  return result;
}

function getPdfRows(data: AttendanceReportRow[]) {
  return getGroupedRows(data).map((row) => {
    if (row.every((value) => value === "")) {
      return [{
        content: "",
        colSpan: columns.length,
        styles: {
          fillColor: [241, 245, 249],
          minCellHeight: 4,
          lineWidth: 0,
          cellPadding: 0,
        },
      }];
    }
    return row;
  });
}

// -------------------- PDF --------------------

export async function exportPDF(data: AttendanceReportRow[], period: string) {
  if (!Array.isArray(data)) throw new Error("Attendance data must be an array.");

  const pdf = new jsPDF("landscape");
  const logo = await loadCompanyLogo();
  const pageWidth = pdf.internal.pageSize.width;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(19);
  pdf.setTextColor(18, 60, 51);
  pdf.text("Attendance Report", 14, 16);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  pdf.setTextColor(100, 110, 120);
  pdf.text(`Period: ${period}`, 14, 24);
  pdf.text(`Total Records: ${data.length}`, 14, 30);

  if (logo) pdf.addImage(logo, "PNG", pageWidth - 78, 5, 64, 25);
  pdf.setDrawColor(203, 213, 225);
  pdf.line(14, 35, pageWidth - 14, 35);

  autoTable(pdf, {
    head: [columns],
    body: getPdfRows(data) as any,
    startY: 40,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: { top: 3.5, right: 3, bottom: 3.5, left: 3 },
      textColor: [45, 55, 72],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      valign: "middle",
    },
    headStyles: {
      fillColor: [18, 60, 51],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
      halign: "center",
      cellPadding: 4,
    },
    columnStyles: {
      [COL_DATE]: { halign: "center", fontStyle: "bold", textColor: [71, 85, 105], cellWidth: 22 },
      [COL_EMP_ID]: { halign: "center", cellWidth: 24 },
      [COL_NAME]: { halign: "left", cellWidth: 38 },
      [COL_DESIGNATION]: { halign: "left", cellWidth: 34 },
      5: { halign: "center" },
      6: { halign: "center" },
      7: { halign: "center" },
      8: { halign: "center" },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14, bottom: 15 },
    didParseCell: (hookData) => {
      if (hookData.section !== "body") return;
      const rawRow = hookData.row.raw as any[];
      const isSeparator =
        rawRow.length === 1 && rawRow[0]?.colSpan === columns.length;

      if (isSeparator) {
        hookData.cell.styles.fillColor = [241, 245, 249];
        hookData.cell.styles.lineWidth = 0;
        hookData.cell.styles.minCellHeight = 4;
        hookData.cell.styles.cellPadding = 0;
        return;
      }

      if (hookData.column.index === COL_NAME && hookData.cell.raw) {
        hookData.cell.styles.fontStyle = "bold";
        hookData.cell.styles.textColor = [15, 81, 50];
        hookData.cell.styles.fontSize = 9;
      }

      if (hookData.column.index === COL_DESIGNATION && hookData.cell.raw) {
        hookData.cell.styles.fontStyle = "bold";
        hookData.cell.styles.textColor = [30, 64, 175];
      }

      if (hookData.column.index === STATUS_COLUMN_INDEX) {
        const colors = getStatusColor(String(hookData.cell.raw ?? ""));
        hookData.cell.styles.fillColor = hexToRgb(colors.bg);
        hookData.cell.styles.textColor = hexToRgb(colors.text);
        hookData.cell.styles.fontStyle = "bold";
        hookData.cell.styles.halign = "center";
      }
    },
  });

  pdf.save(`${fileName(period)}.pdf`);
}

// -------------------- EXCEL (MULTI-HEADER MATRIX + SUMMARY + BREAK ALERTS) --------------------

export function exportExcel(data: AttendanceReportRow[], period: string) {
  if (!Array.isArray(data)) throw new Error("Attendance data must be an array.");

  // 1. Extract sorted unique dates
  const uniqueDateKeys = Array.from(
    new Set(data.map((item) => item.dateKey).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  // 2. Group records by Employee ID -> DateKey & calculate totals
  type EmployeeGroup = {
    employeeId: string;
    name: string;
    designation: string;
    department: string;
    presentDays: number;
    lateDays: number;
    absentDays: number;
    recordsByDate: Record<string, AttendanceReportRow>;
  };

  const employeeMap = new Map<string, EmployeeGroup>();

  data.forEach((row) => {
    const id = row.employeeId || "Unknown";
    if (!employeeMap.has(id)) {
      employeeMap.set(id, {
        employeeId: id,
        name: row.name || "-",
        designation: row.designation || "-",
        department: row.department || "-",
        presentDays: 0,
        lateDays: 0,
        absentDays: 0,
        recordsByDate: {},
      });
    }
    const emp = employeeMap.get(id)!;
    if (row.name) emp.name = row.name;
    if (row.designation) emp.designation = row.designation;
    if (row.department) emp.department = row.department;

    const statusLower = (row.status || "").toLowerCase().trim();
    if (["present", "approved", "completed"].includes(statusLower)) {
      emp.presentDays += 1;
    } else if (statusLower === "late") {
      emp.lateDays += 1;
    } else if (["absent", "rejected"].includes(statusLower)) {
      emp.absentDays += 1;
    }

    if (row.dateKey) {
      emp.recordsByDate[row.dateKey] = row;
    }
  });

  const sortedEmployees = Array.from(employeeMap.values()).sort((a, b) =>
    a.employeeId.localeCompare(b.employeeId, undefined, { numeric: true, sensitivity: "base" })
  );

  // 3. Build Multi-Row Headers
  // Static columns (7 cols): Employee Info + Summary Totals right after Department
  const staticHeaders = [
    "Employee ID",
    "Employee Name",
    "Designation",
    "Department",
    "Present Days",
    "Late Days",
    "Absent Days",
  ];
  const STATIC_COUNT = staticHeaders.length; // 7

  // Each Date spans 5 columns: Check In, Check Out, Break (min), Worked (min), Status
  const subHeadersPerDate = [
    "Check In",
    "Check Out",
    "Break (min)",
    "Worked (min)",
    "Status",
  ];
  const COLS_PER_DATE = subHeadersPerDate.length; // 5

  const topHeaderRow: string[] = [...staticHeaders];
  const subHeaderRow: string[] = Array(STATIC_COUNT).fill("");

  uniqueDateKeys.forEach((dk) => {
    const label = formatOrdinalDate(dk);
    topHeaderRow.push(label, "", "", "", "");
    subHeaderRow.push(...subHeadersPerDate);
  });

  const totalCols = Math.max(topHeaderRow.length, 8);

  // 4. Build Data Rows with a blank separator row after every employee
  type SheetEntry =
    | { type: "employee"; values: (string | number)[] }
    | { type: "spacer" };

  const sheetEntries: SheetEntry[] = [];

  sortedEmployees.forEach((emp, empIdx) => {
    const row: (string | number)[] = [
      emp.employeeId,
      emp.name,
      emp.designation,
      emp.department,
      emp.presentDays,
      emp.lateDays,
      emp.absentDays,
    ];

    uniqueDateKeys.forEach((dk) => {
      const rec = emp.recordsByDate[dk];
      if (rec) {
        row.push(
          formatTime(rec.checkIn),
          formatTime(rec.checkOut),
          rec.breakMinutes ?? 0,
          rec.workMinutes ?? 0,
          rec.status || "-"
        );
      } else {
        row.push("-", "-", "-", "-", "-");
      }
    });

    sheetEntries.push({ type: "employee", values: row });

    // Add gap row after every employee (except after the very last employee)
    if (empIdx < sortedEmployees.length - 1) {
      sheetEntries.push({ type: "spacer" });
    }
  });

  // 5. Create Worksheet
  const sheetData: (string | number)[][] = [
    ["OFFICIAL ATTENDANCE REPORT"],
    [`Period: ${period}   |   Total Employees: ${sortedEmployees.length}   |   Total Records: ${data.length}`],
    [],
    topHeaderRow, // Row index 3
    subHeaderRow, // Row index 4
    ...sheetEntries.map((entry) =>
      entry.type === "employee" ? entry.values : Array(topHeaderRow.length).fill("")
    ),
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);

  // 6. Configure Merges
  const merges: XLSX.Range[] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } },
  ];

  // Vertically merge static & summary headers across Row 3 & Row 4
  for (let c = 0; c < STATIC_COUNT; c++) {
    merges.push({ s: { r: 3, c }, e: { r: 4, c } });
  }

  // Horizontally merge each Date header across 5 columns in Row 3
  uniqueDateKeys.forEach((_, idx) => {
    const startCol = STATIC_COUNT + idx * COLS_PER_DATE;
    const endCol = startCol + COLS_PER_DATE - 1;
    merges.push({ s: { r: 3, c: startCol }, e: { r: 3, c: endCol } });
  });

  // 7. Column Widths & Row Heights
  const colWidths: XLSX.ColInfo[] = [
    { wch: 14 }, // Employee ID
    { wch: 24 }, // Employee Name
    { wch: 22 }, // Designation
    { wch: 18 }, // Department
    { wch: 14 }, // Present Days
    { wch: 12 }, // Late Days
    { wch: 13 }, // Absent Days
  ];
  uniqueDateKeys.forEach(() => {
    colWidths.push(
      { wch: 12 }, // Check In
      { wch: 12 }, // Check Out
      { wch: 13 }, // Break (min)
      { wch: 13 }, // Worked (min)
      { wch: 13 }  // Status
    );
  });
  worksheet["!cols"] = colWidths;

  worksheet["!rows"] = [
    { hpt: 32 }, // Title
    { hpt: 22 }, // Subtitle
    { hpt: 10 }, // Spacer
    { hpt: 26 }, // Date Group Header
    { hpt: 24 }, // Sub Header
  ];

  // 8. Official Styling
  const thinBorder = { style: "thin", color: { rgb: "CBD5E1" } };
  const medDarkBorder = { style: "medium", color: { rgb: "123C33" } };

  if (worksheet["A1"]) {
    worksheet["A1"].s = {
      font: { bold: true, sz: 16, color: { rgb: "123C33" } },
      alignment: { horizontal: "left", vertical: "center" },
    };
  }
  if (worksheet["A2"]) {
    worksheet["A2"].s = {
      font: { sz: 10, italic: true, color: { rgb: "475569" } },
      alignment: { horizontal: "left", vertical: "center" },
    };
  }

  // Style Headers (Rows 3 & 4)
  for (let c = 0; c < topHeaderRow.length; c++) {
    const isStaticCol = c < STATIC_COUNT;
    const isSummaryCol = c >= 4 && c < STATIC_COUNT;
    const dateBlockIndex = isStaticCol ? -1 : Math.floor((c - STATIC_COUNT) / COLS_PER_DATE);
    const isBlockStart = !isStaticCol && (c - STATIC_COUNT) % COLS_PER_DATE === 0;
    const isBlockEnd = !isStaticCol && (c - STATIC_COUNT) % COLS_PER_DATE === COLS_PER_DATE - 1;

    const primaryHeaderBg = isSummaryCol
      ? "0F4C5C" // Distinct deep slate-teal for summary columns
      : isStaticCol
        ? "123C33"
        : dateBlockIndex % 2 === 0
          ? "164E63" // Deep Teal-Blue
          : "1E3A8A"; // Deep Royal Navy

    const subHeaderBg = isStaticCol
      ? primaryHeaderBg
      : dateBlockIndex % 2 === 0
        ? "E0F2FE"
        : "EEF2FF";

    const subHeaderText = isStaticCol ? "FFFFFF" : "0F172A";

    const cellR3 = XLSX.utils.encode_cell({ r: 3, c });
    worksheet[cellR3] ??= { v: "", t: "s" };
    worksheet[cellR3].s = {
      fill: { fgColor: { rgb: primaryHeaderBg } },
      font: { bold: true, sz: 10.5, color: { rgb: "FFFFFF" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: {
        top: medDarkBorder,
        bottom: thinBorder,
        left: isBlockStart || c === 0 || c === 4 ? medDarkBorder : thinBorder,
        right: isBlockEnd || c === STATIC_COUNT - 1 ? medDarkBorder : thinBorder,
      },
    };

    const cellR4 = XLSX.utils.encode_cell({ r: 4, c });
    worksheet[cellR4] ??= { v: "", t: "s" };
    worksheet[cellR4].s = {
      fill: { fgColor: { rgb: subHeaderBg } },
      font: { bold: true, sz: 9.5, color: { rgb: subHeaderText } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: {
        top: thinBorder,
        bottom: medDarkBorder,
        left: isBlockStart || c === 0 || c === 4 ? medDarkBorder : thinBorder,
        right: isBlockEnd || c === STATIC_COUNT - 1 ? medDarkBorder : thinBorder,
      },
    };
  }

  // Style Employee Rows & Spacer Rows
  let employeeRowCounter = 0;

  sheetEntries.forEach((entry, idx) => {
    const sheetRow = idx + 5;

    if (entry.type === "spacer") {
      worksheet["!rows"]![sheetRow] = { hpt: 9 };
      if (topHeaderRow.length > 1) {
        merges.push({
          s: { r: sheetRow, c: 0 },
          e: { r: sheetRow, c: topHeaderRow.length - 1 },
        });
      }
      const spacerAddr = XLSX.utils.encode_cell({ r: sheetRow, c: 0 });
      worksheet[spacerAddr] = {
        v: "",
        t: "s",
        s: {
          fill: { fgColor: { rgb: "F1F5F9" } },
          border: {
            top: thinBorder,
            bottom: thinBorder,
          },
        },
      };
      return;
    }

    worksheet["!rows"]![sheetRow] = { hpt: 24 };
    const baseRowBg = employeeRowCounter % 2 === 0 ? "FFFFFF" : "F8FAFC";
    employeeRowCounter += 1;

    entry.values.forEach((val, c) => {
      const cellAddr = XLSX.utils.encode_cell({ r: sheetRow, c });
      worksheet[cellAddr] ??= {
        v: val,
        t: typeof val === "number" ? "n" : "s",
      };

      const isStaticCol = c < STATIC_COUNT;
      const offsetInDate = c - STATIC_COUNT;
      const colInDateBlock = offsetInDate % COLS_PER_DATE;
      const isBlockStart = !isStaticCol && colInDateBlock === 0;
      const isBlockEnd = !isStaticCol && colInDateBlock === COLS_PER_DATE - 1;
      const isBreakCol = !isStaticCol && colInDateBlock === 2;
      const isStatusCol = !isStaticCol && colInDateBlock === 4;

      let cellBg = baseRowBg;
      let textColor = "1E293B";
      let isBold = false;
      const hAlign: "left" | "center" = c === 1 || c === 2 || c === 3 ? "left" : "center";

      if (c === 1) {
        // Employee Name
        textColor = "0F5132";
        isBold = true;
      } else if (c === 2) {
        // Designation
        textColor = "1E40AF";
        isBold = true;
      } else if (c === 4) {
        // Present Days Summary
        cellBg = "ECFDF5";
        textColor = "15803D";
        isBold = true;
      } else if (c === 5) {
        // Late Days Summary
        cellBg = "FFFBEB";
        textColor = "B45309";
        isBold = true;
      } else if (c === 6) {
        // Absent Days Summary
        cellBg = "FEF2F2";
        textColor = "DC2626";
        isBold = true;
      } else if (isBreakCol && typeof val === "number" && val > 30) {
        // Break > 30 mins highlighted in red
        cellBg = "FEE2E2";
        textColor = "DC2626";
        isBold = true;
      } else if (isStatusCol && val !== "-") {
        // Status badge
        const statusColors = getStatusColor(String(val));
        cellBg = statusColors.bg;
        textColor = statusColors.text;
        isBold = true;
      }

      worksheet[cellAddr].s = {
        fill: { fgColor: { rgb: cellBg } },
        font: { sz: 10, bold: isBold, color: { rgb: textColor } },
        alignment: { horizontal: hAlign, vertical: "center" },
        border: {
          top: thinBorder,
          bottom: thinBorder,
          left: isBlockStart || c === 0 || c === 4 ? medDarkBorder : thinBorder,
          right: isBlockEnd || c === STATIC_COUNT - 1 ? medDarkBorder : thinBorder,
        },
      };
    });
  });

  worksheet["!merges"] = merges;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance");
  XLSX.writeFile(workbook, `${fileName(period)}.xlsx`);
}

// -------------------- WORD --------------------

export async function exportWord(data: AttendanceReportRow[], period: string) {
  if (!Array.isArray(data)) throw new Error("Attendance data must be an array.");

  const logo = await loadLogoBytes();
  const rows = getGroupedRows(data);

  const noBorders = {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  };

  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      insideHorizontal: noBorders.top, insideVertical: noBorders.left,
      top: noBorders.top, bottom: noBorders.bottom,
      left: noBorders.left, right: noBorders.right,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 70, type: WidthType.PERCENTAGE },
            borders: noBorders,
            children: [
              new Paragraph({
                text: "Attendance Report",
                heading: HeadingLevel.HEADING_1,
                spacing: { after: 100 },
              }),
              new Paragraph(`Period: ${period}`),
              new Paragraph(`Total Records: ${data.length}`),
            ],
          }),
          new TableCell({
            width: { size: 30, type: WidthType.PERCENTAGE },
            borders: noBorders,
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: logo ? [
                  new ImageRun({
                    data: logo,
                    type: "png",
                    transformation: { width: 180, height: 65 },
                  }),
                ] : [],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const tableRows = [
    new TableRow({
      tableHeader: true,
      children: columns.map((heading) => new TableCell({
        shading: { type: ShadingType.CLEAR, fill: "123C33" },
        verticalAlign: "center",
        children: [new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [{
            text: heading,
            options: { weight: "bold", textColor  : "FFFFFF", "font-size": 16 },
          }],
        })],
      })),
    }),

    ...rows.map((row) => {
      if (row.every((value) => value === "")) {
        return new TableRow({
          height: { value: 100, rule: "atLeast" },
          children: [new TableCell({
            columnSpan: columns.length,
            shading: { type: ShadingType.CLEAR, fill: "F1F5F9" },
            borders: noBorders,
            children: [new Paragraph({
              text: "", spacing: { before: 0, after: 0 },
            })],
          })],
        });
      }

      return new TableRow({
        children: row.map((value, colIndex) => {
          const isStatus = colIndex === STATUS_COLUMN_INDEX;
          const isName = colIndex === COL_NAME;
          const isDesignation = colIndex === COL_DESIGNATION;
          const colors = getStatusColor(isStatus ? String(value ?? "") : undefined);

          const textColor = isStatus
            ? colors.text
            : isName
              ? "0F5132"
              : isDesignation
                ? "1E40AF"
                : "2D3748";

          return new TableCell({
            shading: isStatus
              ? { type: ShadingType.CLEAR, fill: colors.bg }
              : undefined,
            borders: {
              top: noBorders.top,
              bottom: {
                style: BorderStyle.SINGLE, size: 2, color: "DCE2E6",
              },
              left: noBorders.left,
              right: noBorders.right,
            },
            verticalAlign: "center",
            children: [new Paragraph({
              alignment: isName || isDesignation ? AlignmentType.LEFT : AlignmentType.CENTER,
              spacing: { before: 80, after: 80 },
              children: [{
                text: String(value ?? ""),
                options: {
              
                  textColor: textColor,
                  weight: isStatus || isName || isDesignation ? "bold" : undefined  ,
                },
              }],
            })],
          });
        }),
      });
    }),
  ];

  const attendanceTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: tableRows,
  });

  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: { orientation: "landscape" },
          margin: { top: 600, bottom: 600, left: 500, right: 500 },
        },
      },
      children: [
        headerTable,
        new Paragraph({
          text: "",
          border: {
            bottom: {
              style: BorderStyle.SINGLE, size: 6, color: "DCE2E6",
            },
          },
          spacing: { after: 200 },
        }),
        attendanceTable,
      ],
    }],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${fileName(period)}.docx`);
}