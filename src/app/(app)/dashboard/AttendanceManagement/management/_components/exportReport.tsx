import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx-js-style";
import {
  ImageRun, AlignmentType, BorderStyle, ShadingType, WidthType,
  Table, TableRow, TableCell, Paragraph, TextRun, Document, Packer, HeadingLevel,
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
const DAILY_COLUMNS = ["Date", "Check In", "Check Out", "Break (min)", "Worked (min)", "Status"];

const COL_NAME = 2;
const COL_DESIGNATION = 3;
const STATUS_COLUMN_INDEX = columns.length - 1;

const fileName = (period: string) =>
  `Attendance_Report_${period.replace(/[^\w-]+/g, "_")}`;

const normalizeStatusKey = (status?: string) =>
  (status || "").trim().toLowerCase().replace(/[\s_]+/g, "-");

const PRESENT_STATUSES = ["present", "approved", "completed"];
const ABSENT_STATUSES = ["absent", "rejected"];
const OFF_STATUSES = ["holiday", "weekly-off"];

// -------------------- DAY KINDS & COLORS --------------------

type DayKind = "record" | "absent" | "holiday" | "weekly-off";
type OffKind = Exclude<DayKind, "record">;

/** Same layout for every non-working / missing day, only the background changes. */
const KIND_STYLE: Record<OffKind, { label: string; title: string; bg: string; text: string }> = {
  absent: { label: "ABSENT", title: "Absent", bg: "FEE2E2", text: "DC2626" },
  holiday: { label: "HOLIDAY", title: "Holiday", bg: "EDE9FE", text: "6D28D9" },
  "weekly-off": { label: "WEEKLY OFF", title: "Weekly Off", bg: "E2E8F0", text: "64748B" },
};

const kindFromStatus = (status?: string): OffKind | null => {
  const st = normalizeStatusKey(status);
  if (ABSENT_STATUSES.includes(st)) return "absent";
  if (st === "holiday") return "holiday";
  if (st === "weekly-off") return "weekly-off";
  return null;
};

const getStatusColor = (status?: string) => {
  const value = normalizeStatusKey(status);
  const offKind = kindFromStatus(value);
  if (offKind) return { bg: KIND_STYLE[offKind].bg, text: KIND_STYLE[offKind].text };
  if (PRESENT_STATUSES.includes(value)) return { bg: "E2F5E9", text: "15803D" };
  if (value === "late") return { bg: "FEF3C7", text: "B45309" };
  if (value === "half-day") return { bg: "E0E7FF", text: "4338CA" };
  return { bg: "F3F4F6", text: "374151" };
};

const hexToRgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(0, 2), 16),
  parseInt(hex.slice(2, 4), 16),
  parseInt(hex.slice(4, 6), 16),
];

// -------------------- FORMATTERS --------------------

/** "2026-12" -> "Month December 2026" */
const formatSessionLabel = (period?: string) => {
  if (!period) return "-";
  const match = period.match(/(\d{4})-(\d{2})/);
  if (match) {
    const parsed = new Date(Number(match[1]), Number(match[2]) - 1, 1);
    if (!Number.isNaN(parsed.getTime())) {
      const monthName = parsed.toLocaleDateString("en-US", { month: "long" });
      return `Month ${monthName} ${match[1]}`;
    }
  }
  return period;
};

/** YYYY-MM-DD (or ISO) -> "1st Dec" */
const formatOrdinalDate = (dateStr?: string) => {
  if (!dateStr) return "-";
  const parts = dateStr.split("T")[0].split("-");
  const parsed =
    parts.length === 3
      ? new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
      : new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;

  const day = parsed.getDate();
  const month = parsed.toLocaleDateString("en-US", { month: "short" });
  const suffix =
    day > 3 && day < 21 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[day % 10] || "th";
  return `${day}${suffix} ${month}`;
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

// -------------------- FULL-MONTH CALENDAR --------------------

const pad = (n: number) => String(n).padStart(2, "0");
const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const keyToDate = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const normDate = (s?: string) => (s || "").split("T")[0];
const todayKey = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/**
 * Every calendar day of the report period, so days with no data are still listed.
 * - "2026-12"                         -> whole month
 * - "2026-12-01 to 2026-12-15"        -> that range
 * - single "2026-12-10"               -> that day
 * - anything else                     -> min..max date found in the data
 * Future days are not included (they must not be marked Absent).
 */
function buildDateKeys(data: AttendanceReportRow[], period: string): string[] {
  const dataKeys = data.map((r) => normDate(r.dateKey)).filter(Boolean);
  let start: string | undefined;
  let end: string | undefined;

  const full = period.match(/\d{4}-\d{2}-\d{2}/g);
  if (full && full.length >= 2) {
    [start, end] = [full[0], full[1]].sort();
  } else if (full && full.length === 1) {
    start = end = full[0];
  } else {
    const ym = period.match(/(\d{4})-(\d{2})/);
    if (ym) {
      const y = Number(ym[1]);
      const m = Number(ym[2]);
      start = `${y}-${pad(m)}-01`;
      end = toKey(new Date(y, m, 0));
    } else if (dataKeys.length) {
      const sorted = [...dataKeys].sort();
      start = sorted[0];
      end = sorted[sorted.length - 1];
    }
  }

  const keys = new Set<string>(dataKeys);
  if (start && end) {
    const today = todayKey();
    const last = end > today ? today : end;
    for (let d = keyToDate(start); toKey(d) <= last; d.setDate(d.getDate() + 1)) {
      keys.add(toKey(d));
    }
  }
  return Array.from(keys).sort();
}

/** A date counts as a company holiday if any employee row carries the "holiday" status. */
function buildHolidaySet(data: AttendanceReportRow[]) {
  const set = new Set<string>();
  data.forEach((r) => {
    if (normalizeStatusKey(r.status) === "holiday") set.add(normDate(r.dateKey));
  });
  return set;
}

type DayEntry = { dateKey: string; kind: DayKind; rec?: AttendanceReportRow };

function buildCalendar(
  rows: AttendanceReportRow[],
  dateKeys: string[],
  holidays: Set<string>
): DayEntry[] {
  const byDate = new Map<string, AttendanceReportRow>();
  rows.forEach((r) => byDate.set(normDate(r.dateKey), r));

  return dateKeys.map((dateKey) => {
    const rec = byDate.get(dateKey);
    const st = normalizeStatusKey(rec?.status);
    const attended =
      !!rec &&
      (!!rec.checkIn || (!!st && !OFF_STATUSES.includes(st) && !ABSENT_STATUSES.includes(st)));

    if (attended) return { dateKey, kind: "record" as const, rec };
    if (st === "holiday" || holidays.has(dateKey)) return { dateKey, kind: "holiday" as const };
    if (st === "weekly-off" || keyToDate(dateKey).getDay() === 0)
      return { dateKey, kind: "weekly-off" as const };
    return { dateKey, kind: "absent" as const };
  });
}

function summarize(entries: DayEntry[]) {
  let workingDays = 0, present = 0, late = 0, halfDay = 0, absent = 0;
  let holiday = 0, weeklyOff = 0, totalWorkMins = 0;

  entries.forEach((e) => {
    if (e.kind === "holiday") { holiday++; return; }
    if (e.kind === "weekly-off") { weeklyOff++; return; }
    workingDays++;
    if (e.kind === "absent") { absent++; return; }

    const st = normalizeStatusKey(e.rec?.status);
    if (st === "late") late++;
    else if (st === "half-day") halfDay++;
    else if (PRESENT_STATUSES.includes(st) || e.rec?.checkIn) present++;
    totalWorkMins += e.rec?.workMinutes ?? 0;
  });

  return { workingDays, present, late, halfDay, absent, holiday, weeklyOff, totalWorkMins };
}

type EmployeeGroup = {
  employeeId: string;
  name: string;
  designation: string;
  department: string;
  rows: AttendanceReportRow[];
};

function groupByEmployee(data: AttendanceReportRow[]): EmployeeGroup[] {
  const map = new Map<string, EmployeeGroup>();
  data.forEach((item) => {
    const id = item.employeeId || "Unknown";
    if (!map.has(id)) {
      map.set(id, { employeeId: id, name: "-", designation: "-", department: "-", rows: [] });
    }
    const g = map.get(id)!;
    if (item.name) g.name = item.name;
    if (item.designation) g.designation = item.designation;
    if (item.department) g.department = item.department;
    g.rows.push(item);
  });
  return Array.from(map.values()).sort((a, b) =>
    a.employeeId.localeCompare(b.employeeId, undefined, { numeric: true, sensitivity: "base" })
  );
}

// -------------------- LOGO --------------------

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

// -------------------- PDF SHARED PIECES --------------------

/** Table body: normal rows, plus one merged full-width row for Absent / Holiday / Weekly Off. */
function pdfBodyRows(entries: DayEntry[]): any[] {
  return entries.map((e) => {
    if (e.kind !== "record") {
      // Same 6 columns as a normal row: date in Date, "-" in the time/minute columns,
      // and the label in the Status column. Only the row background differs.
      const s = KIND_STYLE[e.kind];
      const styles = {
        fillColor: hexToRgb(s.bg),
        textColor: hexToRgb(s.text),
        fontStyle: "bold",
        halign: "center",
      };
      return [
        formatOrdinalDate(e.dateKey),
        "-",
        "-",
        "-",
        "-",
        s.title,
      ].map((content) => ({ content, styles }));
    }
    const r = e.rec!;
    return [
      formatOrdinalDate(e.dateKey),
      formatTime(r.checkIn),
      formatTime(r.checkOut),
      r.breakMinutes ?? 0,
      r.workMinutes ?? 0,
      r.status || "-",
    ];
  });
}

function styleBodyCell(hookData: any) {
  if (hookData.section !== "body") return;
  // Absent / Holiday / Weekly Off cells are objects that already carry their own styles
  if (typeof hookData.cell.raw === "object" && hookData.cell.raw !== null) return;

  if (hookData.column.index === 3) {
    const mins = Number(hookData.cell.raw ?? 0);
    if (mins > 30) {
      hookData.cell.styles.fillColor = [254, 226, 226];
      hookData.cell.styles.textColor = [220, 38, 38];
      hookData.cell.styles.fontStyle = "bold";
    }
  }

  if (hookData.column.index === 5) {
    const colors = getStatusColor(String(hookData.cell.raw ?? ""));
    hookData.cell.styles.fillColor = hexToRgb(colors.bg);
    hookData.cell.styles.textColor = hexToRgb(colors.text);
    hookData.cell.styles.fontStyle = "bold";
  }
}

const tableBase = (fontSize: number, cellPadding: number) => ({
  theme: "grid" as const,
  styles: {
    font: "helvetica",
    fontSize,
    cellPadding,
    textColor: [45, 55, 72] as [number, number, number],
    lineColor: [226, 232, 240] as [number, number, number],
    lineWidth: 0.2,
    halign: "center" as const,
    valign: "middle" as const,
  },
  headStyles: {
    fillColor: [18, 60, 51] as [number, number, number],
    textColor: [255, 255, 255] as [number, number, number],
    fontStyle: "bold" as const,
    fontSize,
    cellPadding: cellPadding + 0.7,
  },
  columnStyles: { 0: { fontStyle: "bold" as const, textColor: [51, 65, 85] as [number, number, number] } },
  alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
  didParseCell: styleBodyCell,
});

// -------------------- PDF (ALL EMPLOYEES) --------------------

export async function exportPDF(data: AttendanceReportRow[], period: string) {
  if (!Array.isArray(data)) throw new Error("Attendance data must be an array.");

  const pdf = new jsPDF("portrait");
  const logo = await loadCompanyLogo();
  const pageWidth = pdf.internal.pageSize.width;
  const pageHeight = pdf.internal.pageSize.height;
  const sessionLabel = formatSessionLabel(period);

  const dateKeys = buildDateKeys(data, period);
  const holidays = buildHolidaySet(data);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.setTextColor(18, 60, 51);
  pdf.text("Attendance Report", 14, 15);

  pdf.setFontSize(10);
  pdf.setTextColor(15, 81, 50);
  pdf.text(`SESSION: ${sessionLabel}`, 14, 21.5);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(100, 110, 120);
  pdf.text(`Total Days: ${dateKeys.length}   |   Total Records: ${data.length}`, 14, 27);

  if (logo) pdf.addImage(logo, "PNG", pageWidth - 68, 6, 54, 20);
  pdf.setDrawColor(203, 213, 225);
  pdf.line(14, 31, pageWidth - 14, 31);

  const groups = groupByEmployee(data);
  let currentY = 37;

  groups.forEach((group, groupIndex) => {
    if (currentY + 60 > pageHeight - 15) {
      pdf.addPage();
      currentY = 16;
    }

    const boxHeight = 16;
    pdf.setFillColor(240, 253, 244);
    pdf.setDrawColor(187, 247, 208);
    pdf.roundedRect(14, currentY, pageWidth - 28, boxHeight, 2.5, 2.5, "FD");
    pdf.setFillColor(18, 60, 51);
    pdf.rect(14, currentY, 3, boxHeight, "F");

    const xId = 21, xName = 56, xDesig = 115, xDept = 158;

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(100, 116, 139);
    pdf.text("EMPLOYEE ID", xId, currentY + 5.5);
    pdf.text("EMPLOYEE NAME", xName, currentY + 5.5);
    pdf.text("DESIGNATION", xDesig, currentY + 5.5);
    pdf.text("DEPARTMENT", xDept, currentY + 5.5);

    pdf.setFontSize(9.5);
    pdf.setTextColor(51, 65, 85);
    pdf.text(group.employeeId, xId, currentY + 12);
    pdf.setTextColor(15, 81, 50);
    pdf.text(group.name.toUpperCase(), xName, currentY + 12);
    pdf.setTextColor(30, 64, 175);
    pdf.text(group.designation, xDesig, currentY + 12);
    pdf.setTextColor(109, 40, 217);
    pdf.text(group.department, xDept, currentY + 12);

    const entries = buildCalendar(group.rows, dateKeys, holidays);
    const s = summarize(entries);

    autoTable(pdf, {
      ...tableBase(8.5, 2.4),
      head: [DAILY_COLUMNS],
      body: pdfBodyRows(entries),
      foot: [[
        {
          content: `Total Working Day: ${s.workingDays}   |   Total Present: ${s.present}   |   Total Late: ${s.late}   |   Total Half Day: ${s.halfDay}   |   Total Absent: ${s.absent}`,
          colSpan: DAILY_COLUMNS.length,
          styles: {
            fillColor: [241, 245, 249],
            textColor: [18, 60, 51],
            fontStyle: "bold",
            fontSize: 8.5,
            halign: "center",
            cellPadding: 3.5,
          },
        },
      ]],
      showFoot: "lastPage",
      startY: currentY + boxHeight + 2,
      margin: { left: 14, right: 14, bottom: 15 },
    });

    const finalY = (pdf as any).lastAutoTable?.finalY ?? currentY + 35;
    currentY = finalY + (groupIndex < groups.length - 1 ? 8 : 0);
  });

  pdf.save(`${fileName(period)}.pdf`);
}

// -------------------- PDF (SINGLE EMPLOYEE) --------------------

export async function exportSingleEmployeePDF(
  data: AttendanceReportRow[],
  period: string,
  employeeMeta?: {
    employeeId: string;
    name?: string;
    designation?: string;
    department?: string;
  }
) {
  if (!Array.isArray(data)) throw new Error("Attendance data must be an array.");

  const pdf = new jsPDF("portrait");
  const logo = await loadCompanyLogo();
  const pageWidth = pdf.internal.pageSize.width;
  const pageHeight = pdf.internal.pageSize.height;

  const first = data[0];
  const empId = employeeMeta?.employeeId || first?.employeeId || "-";
  const empName = employeeMeta?.name || first?.name || "-";
  const empDesignation = employeeMeta?.designation || first?.designation || "-";
  const empDepartment = employeeMeta?.department || first?.department || "-";

  const dateKeys = buildDateKeys(data, period);
  const entries = buildCalendar(data, dateKeys, buildHolidaySet(data));
  const s = summarize(entries);
  const sessionLabel = formatSessionLabel(period);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.setTextColor(18, 60, 51);
  pdf.text("Employee Attendance Report", 14, 15);

  pdf.setFontSize(10);
  pdf.setTextColor(15, 81, 50);
  pdf.text(`SESSION: ${sessionLabel}`, 14, 21.5);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(100, 110, 120);
  pdf.text(
    `Total Days: ${entries.length}   |   Working Days: ${s.workingDays}   |   Holiday / Weekly Off: ${s.holiday + s.weeklyOff}`,
    14,
    27
  );

  if (logo) pdf.addImage(logo, "PNG", pageWidth - 68, 6, 54, 20);

  const cardY = 31;
  const cardH = 30;
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(203, 213, 225);
  pdf.roundedRect(14, cardY, pageWidth - 28, cardH, 3, 3, "FD");
  pdf.setFillColor(18, 60, 51);
  pdf.rect(14, cardY, 3, cardH, "F");

  const col1X = 22, col2X = 68, col3X = 128, col4X = 166;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text("EMPLOYEE ID", col1X, cardY + 7);
  pdf.text("EMPLOYEE NAME", col2X, cardY + 7);
  pdf.text("DESIGNATION", col3X, cardY + 7);
  pdf.text("DEPARTMENT", col4X, cardY + 7);

  pdf.setFontSize(10.5);
  pdf.setTextColor(30, 41, 59);
  pdf.text(String(empId), col1X, cardY + 14);
  pdf.setTextColor(15, 81, 50);
  pdf.text(String(empName).toUpperCase(), col2X, cardY + 14);
  pdf.setTextColor(30, 64, 175);
  pdf.text(String(empDesignation), col3X, cardY + 14);
  pdf.setTextColor(109, 40, 217);
  pdf.text(String(empDepartment), col4X, cardY + 14);

  pdf.setDrawColor(226, 232, 240);
  pdf.line(20, cardY + 18, pageWidth - 20, cardY + 18);

  const totalHrs = `${Math.floor(s.totalWorkMins / 60)}h ${s.totalWorkMins % 60}m`;
  pdf.setFontSize(8.5);
  pdf.setTextColor(18, 60, 51);
  pdf.text(`Working Days: ${s.workingDays}`, col1X, cardY + 25.5);
  pdf.setTextColor(21, 128, 61);
  pdf.text(`Present: ${s.present}`, col2X, cardY + 25.5);
  pdf.setTextColor(220, 38, 38);
  pdf.text(`Absent: ${s.absent}`, col3X, cardY + 25.5);
  pdf.setTextColor(30, 41, 59);
  pdf.text(`Worked: ${totalHrs}`, col4X, cardY + 25.5);

  autoTable(pdf, {
    ...tableBase(8.5, 2.4),
    head: [DAILY_COLUMNS],
    body: pdfBodyRows(entries),
    startY: cardY + cardH + 5,
    margin: { left: 14, right: 14, bottom: 14 },
  });

  let summaryY = ((pdf as any).lastAutoTable?.finalY ?? 120) + 6;
  const summaryBoxH = 20;
  if (summaryY + summaryBoxH > pageHeight - 10) {
    pdf.addPage();
    summaryY = 16;
  }

  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(203, 213, 225);
  pdf.roundedRect(14, summaryY, pageWidth - 28, summaryBoxH, 2.5, 2.5, "FD");

  const summaryItems: { label: string; value: string; color: [number, number, number] }[] = [
    { label: "TOTAL WORKING DAY", value: String(s.workingDays), color: [18, 60, 51] },
    { label: "TOTAL PRESENT", value: String(s.present), color: [21, 128, 61] },
    { label: "TOTAL LATE", value: String(s.late), color: [180, 83, 9] },
    { label: "TOTAL HALF DAY", value: String(s.halfDay), color: [67, 56, 202] },
    { label: "TOTAL ABSENT", value: String(s.absent), color: [220, 38, 38] },
  ];

  const colW = (pageWidth - 28) / summaryItems.length;
  summaryItems.forEach((item, idx) => {
    const centerX = 14 + colW * idx + colW / 2;
    if (idx > 0) {
      pdf.setDrawColor(226, 232, 240);
      pdf.line(14 + colW * idx, summaryY + 3, 14 + colW * idx, summaryY + summaryBoxH - 3);
    }
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(100, 116, 139);
    pdf.text(item.label, centerX, summaryY + 7, { align: "center" });
    pdf.setFontSize(11.5);
    pdf.setTextColor(...item.color);
    pdf.text(item.value, centerX, summaryY + 15.5, { align: "center" });
  });

  pdf.save(`${fileName(`${empName}_${empId}_${period}`)}.pdf`);
}

// -------------------- EXCEL --------------------

export function exportExcel(data: AttendanceReportRow[], period: string) {
  if (!Array.isArray(data)) throw new Error("Attendance data must be an array.");

  const sessionLabel = formatSessionLabel(period);
  const dateKeys = buildDateKeys(data, period);
  const holidays = buildHolidaySet(data);
  const groups = groupByEmployee(data);

  const staticHeaders = [
    "Employee ID", "Employee Name", "Designation", "Department",
    "Total Working Day", "Total Present", "Total Late", "Total Half Day", "Total Absent",
  ];
  const STATIC_COUNT = staticHeaders.length;
  const subHeadersPerDate = ["Check In", "Check Out", "Break (min)", "Worked (min)", "Status"];
  const COLS_PER_DATE = subHeadersPerDate.length;

  const topHeaderRow: string[] = [...staticHeaders];
  const subHeaderRow: string[] = Array(STATIC_COUNT).fill("");
  dateKeys.forEach((dk) => {
    topHeaderRow.push(formatOrdinalDate(dk), "", "", "", "");
    subHeaderRow.push(...subHeadersPerDate);
  });
  const totalCols = Math.max(topHeaderRow.length, 10);

  // One row per employee, one 5-column block per calendar day
  const employeeRows: (string | number)[][] = groups.map((g) => {
    const entries = buildCalendar(g.rows, dateKeys, holidays);
    const s = summarize(entries);
    const row: (string | number)[] = [
      g.employeeId, g.name, g.designation, g.department,
      s.workingDays, s.present, s.late, s.halfDay, s.absent,
    ];

    entries.forEach((e) => {
      if (e.kind === "record") {
        const r = e.rec!;
        row.push(
          formatTime(r.checkIn),
          formatTime(r.checkOut),
          r.breakMinutes ?? 0,
          r.workMinutes ?? 0,
          r.status || "-"
        );
      } else {
        row.push("-", "-", "-", "-", KIND_STYLE[e.kind].title);
      }
    });
    return row;
  });

  const sheetData: (string | number)[][] = [
    ["OFFICIAL ATTENDANCE REPORT"],
    [`SESSION: ${sessionLabel}   |   Total Employees: ${groups.length}   |   Total Days: ${dateKeys.length}`],
    [],
    topHeaderRow,
    subHeaderRow,
    ...employeeRows,
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);

  const merges: XLSX.Range[] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } },
  ];
  for (let c = 0; c < STATIC_COUNT; c++) merges.push({ s: { r: 3, c }, e: { r: 4, c } });
  dateKeys.forEach((_, idx) => {
    const startCol = STATIC_COUNT + idx * COLS_PER_DATE;
    merges.push({ s: { r: 3, c: startCol }, e: { r: 3, c: startCol + COLS_PER_DATE - 1 } });
  });
  worksheet["!merges"] = merges;

  const colWidths: XLSX.ColInfo[] = [
    { wch: 14 }, { wch: 24 }, { wch: 22 }, { wch: 18 },
    { wch: 18 }, { wch: 14 }, { wch: 13 }, { wch: 15 }, { wch: 14 },
  ];
  dateKeys.forEach(() =>
    colWidths.push({ wch: 12 }, { wch: 12 }, { wch: 13 }, { wch: 13 }, { wch: 13 })
  );
  worksheet["!cols"] = colWidths;
  worksheet["!rows"] = [{ hpt: 32 }, { hpt: 22 }, { hpt: 10 }, { hpt: 26 }, { hpt: 24 }];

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
      font: { sz: 10.5, bold: true, color: { rgb: "0F5132" } },
      alignment: { horizontal: "left", vertical: "center" },
    };
  }

  for (let c = 0; c < topHeaderRow.length; c++) {
    const isStaticCol = c < STATIC_COUNT;
    const isSummaryCol = c >= 4 && c < STATIC_COUNT;
    const dateBlockIndex = isStaticCol ? -1 : Math.floor((c - STATIC_COUNT) / COLS_PER_DATE);
    const isBlockStart = !isStaticCol && (c - STATIC_COUNT) % COLS_PER_DATE === 0;
    const isBlockEnd = !isStaticCol && (c - STATIC_COUNT) % COLS_PER_DATE === COLS_PER_DATE - 1;

    const primaryHeaderBg = isSummaryCol
      ? "0F4C5C"
      : isStaticCol
        ? "123C33"
        : dateBlockIndex % 2 === 0 ? "164E63" : "1E3A8A";
    const subHeaderBg = isStaticCol
      ? primaryHeaderBg
      : dateBlockIndex % 2 === 0 ? "E0F2FE" : "EEF2FF";
    const subHeaderText = isStaticCol ? "FFFFFF" : "0F172A";

    const border = (top: any, bottom: any) => ({
      top,
      bottom,
      left: isBlockStart || c === 0 || c === 4 ? medDarkBorder : thinBorder,
      right: isBlockEnd || c === STATIC_COUNT - 1 ? medDarkBorder : thinBorder,
    });

    const cellR3 = XLSX.utils.encode_cell({ r: 3, c });
    worksheet[cellR3] ??= { v: "", t: "s" };
    worksheet[cellR3].s = {
      fill: { fgColor: { rgb: primaryHeaderBg } },
      font: { bold: true, sz: 10.5, color: { rgb: "FFFFFF" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: border(medDarkBorder, thinBorder),
    };

    const cellR4 = XLSX.utils.encode_cell({ r: 4, c });
    worksheet[cellR4] ??= { v: "", t: "s" };
    worksheet[cellR4].s = {
      fill: { fgColor: { rgb: subHeaderBg } },
      font: { bold: true, sz: 9.5, color: { rgb: subHeaderText } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: border(thinBorder, medDarkBorder),
    };
  }

  employeeRows.forEach((row, rIdx) => {
    const sheetRow = rIdx + 5;
    worksheet["!rows"]![sheetRow] = { hpt: 25 };
    const baseRowBg = rIdx % 2 === 0 ? "FFFFFF" : "F8FAFC";

    row.forEach((val, c) => {
      const cellAddr = XLSX.utils.encode_cell({ r: sheetRow, c });
      worksheet[cellAddr] ??= { v: val, t: typeof val === "number" ? "n" : "s" };

      const isStaticCol = c < STATIC_COUNT;
      const offsetInDate = c - STATIC_COUNT;
      const dateIdx = isStaticCol ? -1 : Math.floor(offsetInDate / COLS_PER_DATE);
      const colInBlock = offsetInDate % COLS_PER_DATE;
      const isBlockStart = !isStaticCol && colInBlock === 0;
      const isBlockEnd = !isStaticCol && colInBlock === COLS_PER_DATE - 1;
      const isBreakCol = !isStaticCol && colInBlock === 2;
      const isStatusCol = !isStaticCol && colInBlock === 4;

      // Absent / Holiday / Weekly Off: the whole day block gets that background
      const blockKind = isStaticCol
        ? null
        : kindFromStatus(String(row[STATIC_COUNT + dateIdx * COLS_PER_DATE + 4] ?? ""));

      let cellBg = baseRowBg;
      let textColor = "1E293B";
      let isBold = false;
      const hAlign: "left" | "center" = c === 1 || c === 2 || c === 3 ? "left" : "center";

      if (c === 1) { textColor = "0F5132"; isBold = true; }
      else if (c === 2) { textColor = "1E40AF"; isBold = true; }
      else if (c === 4) { cellBg = "F0FDF4"; textColor = "123C33"; isBold = true; }
      else if (c === 5) { cellBg = "ECFDF5"; textColor = "15803D"; isBold = true; }
      else if (c === 6) { cellBg = "FFFBEB"; textColor = "B45309"; isBold = true; }
      else if (c === 7) { cellBg = "EEF2FF"; textColor = "4338CA"; isBold = true; }
      else if (c === 8) { cellBg = "FEF2F2"; textColor = "DC2626"; isBold = true; }
      else if (blockKind) {
        cellBg = KIND_STYLE[blockKind].bg;
        textColor = KIND_STYLE[blockKind].text;
        isBold = isStatusCol;
      } else if (isBreakCol && typeof val === "number" && val > 30) {
        cellBg = "FEE2E2"; textColor = "DC2626"; isBold = true;
      } else if (isStatusCol && val !== "-") {
        const sc = getStatusColor(String(val));
        cellBg = sc.bg; textColor = sc.text; isBold = true;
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

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance");
  XLSX.writeFile(workbook, `${fileName(period)}.xlsx`);
}

// -------------------- WORD --------------------

type WordRow = { cells: (string | number)[]; kind: DayKind | "spacer" };

function getWordRows(data: AttendanceReportRow[], period: string): WordRow[] {
  const dateKeys = buildDateKeys(data, period);
  const holidays = buildHolidaySet(data);
  const groups = groupByEmployee(data);
  const out: WordRow[] = [];

  groups.forEach((g, gi) => {
    buildCalendar(g.rows, dateKeys, holidays).forEach((e, i) => {
      const r = e.rec;
      const isRecord = e.kind === "record" && !!r;
      out.push({
        kind: e.kind,
        cells: [
          formatOrdinalDate(e.dateKey),
          i === 0 ? g.employeeId : "",
          i === 0 ? g.name : "",
          i === 0 ? g.designation : "",
          i === 0 ? g.department : "",
          isRecord ? formatTime(r!.checkIn) : "-",
          isRecord ? formatTime(r!.checkOut) : "-",
          isRecord ? r!.breakMinutes ?? 0 : "-",
          isRecord ? r!.workMinutes ?? 0 : "-",
          isRecord ? r!.status || "-" : KIND_STYLE[e.kind as OffKind].title,
        ],
      });
    });
    if (gi < groups.length - 1) out.push({ kind: "spacer", cells: Array(columns.length).fill("") });
  });

  return out;
}

export async function exportWord(data: AttendanceReportRow[], period: string) {
  if (!Array.isArray(data)) throw new Error("Attendance data must be an array.");

  const logo = await loadLogoBytes();
  const rows = getWordRows(data, period);
  const sessionLabel = formatSessionLabel(period);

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
              new Paragraph(`SESSION: ${sessionLabel}`),
              new Paragraph(`Total Records: ${data.length}`),
            ],
          }),
          new TableCell({
            width: { size: 30, type: WidthType.PERCENTAGE },
            borders: noBorders,
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: logo
                  ? [new ImageRun({ data: logo, type: "png", transformation: { width: 180, height: 65 } })]
                  : [],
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
      children: columns.map(
        (heading) =>
          new TableCell({
            shading: { type: ShadingType.CLEAR, fill: "123C33" },
            verticalAlign: "center",
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: heading, bold: true, color: "FFFFFF", size: 16 })],
              }),
            ],
          })
      ),
    }),

    ...rows.map((row) => {
      if (row.kind === "spacer") {
        return new TableRow({
          height: { value: 100, rule: "atLeast" },
          children: [
            new TableCell({
              columnSpan: columns.length,
              shading: { type: ShadingType.CLEAR, fill: "F1F5F9" },
              borders: noBorders,
              children: [new Paragraph({ text: "", spacing: { before: 0, after: 0 } })],
            }),
          ],
        });
      }

      const offStyle = row.kind !== "record" ? KIND_STYLE[row.kind] : null;

      return new TableRow({
        children: row.cells.map((value, colIndex) => {
          const isStatus = colIndex === STATUS_COLUMN_INDEX;
          const isName = colIndex === COL_NAME;
          const isDesignation = colIndex === COL_DESIGNATION;
          const colors = getStatusColor(isStatus ? String(value ?? "") : undefined);

          const textColor = offStyle
            ? offStyle.text
            : isStatus
              ? colors.text
              : isName ? "0F5132" : isDesignation ? "1E40AF" : "2D3748";

          const fill = offStyle ? offStyle.bg : isStatus ? colors.bg : undefined;

          return new TableCell({
            shading: fill ? { type: ShadingType.CLEAR, fill } : undefined,
            borders: {
              top: noBorders.top,
              bottom: { style: BorderStyle.SINGLE, size: 2, color: "DCE2E6" },
              left: noBorders.left,
              right: noBorders.right,
            },
            verticalAlign: "center",
            children: [
              new Paragraph({
                alignment: isName || isDesignation ? AlignmentType.LEFT : AlignmentType.CENTER,
                spacing: { before: 80, after: 80 },
                children: [
                  new TextRun({
                    text: String(value ?? ""),
                    size: 16,
                    color: textColor,
                    bold: !!offStyle || isStatus || isName || isDesignation,
                  }),
                ],
              }),
            ],
          });
        }),
      });
    }),
  ];

  const doc = new Document({
    sections: [
      {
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
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "DCE2E6" } },
            spacing: { after: 200 },
          }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: tableRows }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${fileName(period)}.docx`);
}