"use client";

// Employee View: live month totals per employee + interactive profile panel.

import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Download,
  Eye,
  MoreVertical,
  Pencil,
  Plane,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserCheck,
  UserX,
  Users,
  XCircle,
  type LucideIcon,
} from "lucide-react";



// import {
//   EDITABLE_STATUSES,
//   STATUS_META,
//   daysInMonth,
//   downloadCsv,
//   fmtTime,
//   pct,
//   type AttStatus,
// } from "@/app/data/attendanceData";

import {
  EDITABLE_STATUSES,
  STATUS_META,
  daysInMonth,
  downloadCsv,
  fmtTime,
  pct,
  recentActivity,
  type AttStatus,
} from "@/app/data/attendanceData";

import { apiAllAttendanceMonth } from "@/app/data/attendanceApi";

import { EMPTY_FILTERS, useAtt, type Filters } from "./context";
import { EmptyRows } from "./DailyView";
import {
  ActivityList,
  Avatar,
  MonthPicker,
  PageHeader,
  Pagination,
  RowMenu,
  RowsPerPage,
  SearchBox,
  SelectBox,
  StatCard,
  Tabs,
  barColor,
  cx,
  shortDept,
  usePaged,
} from "./ui";
import styles from "../attendance.module.css";


// for   export



import { createPortal } from "react-dom";
import {
  FileSpreadsheet,
  FileText,
  X,
} from "lucide-react";


import {
  exportPDF,
  exportSingleEmployeePDF,
  exportExcel,
  exportWord,
  type AttendanceReportRow,
} from "@/app/(app)/dashboard/AttendanceManagement/management/_components/exportReport";

type DirectoryEmployee = {
  employeeId: string;
  firstName?: string | null;
  lastName?: string | null;
  department?: string | null;
  designation?: string | null;
  employmentType?: string | null;
  profileImage?: string | null;
};

type EmployeeDirectory = {
  success: boolean;
  count: number;
  data: DirectoryEmployee[];
};

interface ApiAttendanceRecord {
  _id: string;
  employeeId: string;
  name?: string;
  department?: string;
  designation?: string;
  employmentType?: string;
  dateKey: string;
  status: AttStatus | string;
  checkIn?: string | null;
  checkOut?: string | null;
  remarks?: string;
  photoUrl?: string;
  source?: string;
  workMinutes?: number;
  breakMinutes?: number;
}

interface ApiResponse {
  success: boolean;
  total: number;
  data: ApiAttendanceRecord[];
}

type LiveDayRecord = {
  date: string;
  status: AttStatus | null;
  checkIn: string | null;
  checkOut: string | null;
  remarks: string;
  source: string;
};

type LiveEmployee = {
  id: string;
  name: string;
  department: string;
  designation: string;
  employmentType: string;
  photoUrl: string;
  records: LiveDayRecord[];
};

type LiveEmployeeMonth = {
  records: LiveDayRecord[];
  onTime: number;
  halfDay: number;
  present: number;
  late: number;
  absent: number;
  leave: number;
  workingDays: number;
  percent: number;
};

const normalizeStatus = (status?: string | null): AttStatus | null => {
  if (!status) return null;
  const normalized = String(status)
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-");

  const allowed: AttStatus[] = [
    "present",
    "late",
    "absent",
    "leave",
    "half-day",
    "weekly-off",
    "holiday",
  ];

  return allowed.includes(normalized as AttStatus)
    ? (normalized as AttStatus)
    : null;
};

async function fetchAllMonthPages(monthStr: string): Promise<ApiAttendanceRecord[]> {
  let allRecords: ApiAttendanceRecord[] = [];
  let page = 1;
  let total = 0;

  do {
    const response = (await apiAllAttendanceMonth(
      monthStr,
      page,
      100
    )) as ApiResponse;

    if (!response.success) {
      throw new Error("Unable to fetch monthly attendance");
    }

    const pageRecords = response.data || [];
    allRecords = [...allRecords, ...pageRecords];
    total = response.total || 0;

    if (pageRecords.length === 0) break;
    page++;
  } while (allRecords.length < total);

  return allRecords;
}

const STATUS_ICON: Partial<Record<AttStatus, LucideIcon>> = {
  present: CheckCircle2,
  late: Clock3,
  absent: XCircle,
  leave: Plane,
  "half-day": Clock3,
};

function TodayStatus({ status }: { status: AttStatus | null }) {
  if (!status) return <span className={styles.muted}>—</span>;
  const m = STATUS_META[status];
  const Icon = STATUS_ICON[status];
  return (
    <span className={styles.statusTag} style={{ color: m.text, background: m.soft }}>
      {Icon ? <Icon size={14} /> : <i style={{ background: m.color }} />}
      {m.label}
    </span>
  );
}

function PercentBar({ value }: { value: number }) {
  return (
    <span className={styles.pctCell}>
      <b>{value}%</b>
      <span className={styles.bar}>
        <i style={{ width: `${value}%`, background: barColor(value) }} />
      </span>
    </span>
  );
}

const STATUS_OPTIONS = EDITABLE_STATUSES.map((s) => ({
  value: s,
  label: STATUS_META[s].label,
}));

export default function EmployeeView() {
  const {
    year,
    month,
    date,
    ctx,
    filters,
    setFilters,
    isMobile,
    openMark,
    openProfile,
    selectedEmp,
    setSelectedEmp,
    notify,
  } = useAtt();

  const [directory, setDirectory] = useState<EmployeeDirectory | null>(null);
  const [apiRecords, setApiRecords] = useState<ApiAttendanceRecord[]>([]);
  const [loadedMonth, setLoadedMonth] = useState<string>("");
  const [fetchError, setFetchError] = useState<string>("");

  const [perPage, setPerPage] = useState(8);
  const [lowOnly, setLowOnly] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [mSearch, setMSearch] = useState(false);
  const [showAllDepts, setShowAllDepts] = useState(false);

  const selectedMonth = `${year}-${String(month + 1).padStart(2, "0")}`;
  const loading = loadedMonth !== selectedMonth && !fetchError;

  // "Today" means the selected date when looking at an older month.
  const refDate = date;
  const isToday = refDate === ctx.today;

  // 1. Fetch monthly attendance records
  useEffect(() => {
    let ignore = false;

    fetchAllMonthPages(selectedMonth)
      .then((records) => {
        if (!ignore) {
          setApiRecords(records);
          setFetchError("");
          setLoadedMonth(selectedMonth);
        }
      })
      .catch((error: unknown) => {
        if (!ignore) {
          setApiRecords([]);
          setFetchError(
            error instanceof Error
              ? error.message
              : "Unable to fetch monthly attendance"
          );
          setLoadedMonth(selectedMonth);
        }
      });

    return () => {
      ignore = true;
    };
  }, [selectedMonth]);

  // 2. Fetch full employee directory
  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/getAllEmployee", {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Employee request failed (${response.status}).`);
        }
        return (await response.json()) as EmployeeDirectory;
      })
      .then((result) => {
        if (!controller.signal.aborted && result.success && Array.isArray(result.data)) {
          setDirectory(result);
        }
      })
      .catch(() => {
        // Directory is supplementary; fallback to attendance record details
      });

    return () => controller.abort();
  }, []);

  // All date keys in the selected month
  const monthKeys = useMemo(() => {
    return Array.from({ length: daysInMonth(year, month) }, (_, i) => {
      const day = String(i + 1).padStart(2, "0");
      return `${selectedMonth}-${day}`;
    });
  }, [year, month, selectedMonth]);

  // 3. Merge Employee Directory + Monthly API Records
  const employees = useMemo<LiveEmployee[]>(() => {
    const map = new Map<string, LiveEmployee>();

    const makeBlankRecords = (): LiveDayRecord[] =>
      monthKeys.map((dk) => ({
        date: dk,
        status: null,
        checkIn: null,
        checkOut: null,
        remarks: "",
        source: "",
      }));

    // Seed from directory first so employees with 0 logs still appear
    directory?.data?.forEach((emp) => {
      if (!emp.employeeId) return;
      const fullName = [emp.firstName, emp.lastName].filter(Boolean).join(" ");
      map.set(emp.employeeId, {
        id: emp.employeeId,
        name: fullName || emp.employeeId,
        department: emp.department || "",
        designation: emp.designation || "",
        employmentType: emp.employmentType || "Full-time",
        photoUrl: emp.profileImage || "",
        records: makeBlankRecords(),
      });
    });

    // Populate daily records from API
    for (const record of apiRecords) {
      const id = record.employeeId;
      if (!id) continue;

      if (!map.has(id)) {
        map.set(id, {
          id,
          name: record.name || id,
          department: record.department || "",
          designation: record.designation || "",
          employmentType: record.employmentType || "Full-time",
          photoUrl: record.photoUrl || "",
          records: makeBlankRecords(),
        });
      }

      const employee = map.get(id)!;
      if (record.name && employee.name === id) employee.name = record.name;
      if (record.department && !employee.department) employee.department = record.department;
      if (record.designation && !employee.designation) employee.designation = record.designation;
      if (record.photoUrl && !employee.photoUrl) employee.photoUrl = record.photoUrl;

      const dayIndex = Number(record.dateKey.slice(8, 10)) - 1;
      if (dayIndex >= 0 && dayIndex < employee.records.length) {
        employee.records[dayIndex] = {
          date: record.dateKey,
          status: normalizeStatus(record.status),
          checkIn: record.checkIn || null,
          checkOut: record.checkOut || null,
          remarks: record.remarks || "",
          source: record.source || "",
        };
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: "base" })
    );
  }, [directory, apiRecords, monthKeys]);

  const departments = useMemo(
    () => [...new Set(employees.map((e) => e.department).filter(Boolean))],
    [employees]
  );

  // Helper to get a specific employee's record on refDate
  const getDayRecord = useMemo(() => {
    return (emp: LiveEmployee, targetDate: string): LiveDayRecord => {
      return (
        emp.records.find((r) => r.date === targetDate) ?? {
          date: targetDate,
          status: null,
          checkIn: null,
          checkOut: null,
          remarks: "",
          source: "",
        }
      );
    };
  }, []);

  // 4. Calculate monthly totals per employee
  // const monthStats = useMemo(() => {
  //   const m = new Map<string, LiveEmployeeMonth>();

  //   employees.forEach((emp) => {
  //     const count = (st: AttStatus) =>
  //       emp.records.filter((r) => r.status === st).length;

  //     const onTime = count("present");
  //     const halfDay = count("half-day");
  //     const late = count("late");
  //     const absent = count("absent");
  //     const leave = count("leave");
  //     const present = onTime + halfDay;

  //     const workingDays = emp.records.filter(
  //       (r) => r.status && r.status !== "weekly-off" && r.status !== "holiday"
  //     ).length;

  //     const attended = present + late;
  //     const percent = workingDays > 0 ? pct(attended, workingDays) : 0;

  //     m.set(emp.id, {
  //       records: emp.records,
  //       onTime,
  //       halfDay,
  //       present,
  //       late,
  //       absent,
  //       leave,
  //       workingDays,
  //       percent,
  //     });
  //   });

  //   return m;
  // }, [employees]);

  // 4. Calculate monthly totals per employee
  const monthStats = useMemo(() => {
    const m = new Map<string, LiveEmployeeMonth>();

    employees.forEach((emp) => {
      // Consider days up to today for the active month, or all days for past months
      const elapsedRecords = emp.records.filter((r) => r.date <= ctx.today);

      const count = (st: AttStatus) =>
        elapsedRecords.filter((r) => r.status === st).length;

      const onTime = count("present");
      const halfDay = count("half-day");
      const late = count("late");
      const absent = count("absent");
      const leave = count("leave");
      const present = onTime + halfDay;

      // Total working days = all elapsed days in the month excluding weekly-off & holiday
      const workingDays = elapsedRecords.filter(
        (r) => r.status !== "weekly-off" && r.status !== "holiday"
      ).length;

      // Attendance % = (Present + Late) / Total Working Days
      const attended = present + late;
      const percent = workingDays > 0 ? pct(attended, workingDays) : 0;

      m.set(emp.id, {
        records: emp.records,
        onTime,
        halfDay,
        present,
        late,
        absent,
        leave,
        workingDays,
        percent,
      });
    });

    return m;
  }, [employees, ctx.today]);

  // 5. Filter rows
  const rows = useMemo(() => {
    const search = filters.q.trim().toLowerCase();

    return employees.filter((e) => {
      if (filters.dept && e.department !== filters.dept) return false;
      if (filters.type && e.employmentType !== filters.type) return false;

      if (filters.status) {
        const dayRec = getDayRecord(e, refDate);
        if (dayRec.status !== filters.status) return false;
      }

      if (search) {
        const match =
          e.name.toLowerCase().includes(search) ||
          e.id.toLowerCase().includes(search) ||
          e.department.toLowerCase().includes(search);
        if (!match) return false;
      }

      if (lowOnly && (monthStats.get(e.id)?.percent ?? 100) >= 80) {
        return false;
      }

      return true;
    });
  }, [employees, filters, refDate, getDayRecord, lowOnly, monthStats]);

  const paged = usePaged(
    rows,
    perPage,
    `${JSON.stringify(filters)}|${lowOnly}|${year}-${month}`
  );

  // Active employee for right-hand profile panel
  const activeEmp =
    selectedEmp && employees.some((e) => e.id === selectedEmp)
      ? selectedEmp
      : (rows[0]?.id ?? employees[0]?.id ?? null);

  // 6. Top Summary Cards for refDate (Today / Selected Date)
  const s = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;

    employees.forEach((e) => {
      const st = getDayRecord(e, refDate).status;
      if (st === "present" || st === "half-day") present++;
      else if (st === "absent") absent++;
      else if (st === "late") late++;
      else if (st === "leave") leave++;
    });

    return {
      total: directory?.count ?? employees.length,
      present,
      absent,
      late,
      leave,
    };
  }, [employees, directory, getDayRecord, refDate]);

  const when = isToday ? "Today" : "";

  const stats = (
    <section className={cx(styles.stats, isMobile ? styles.stats4 : styles.stats5)}>
      <StatCard
        icon={Users}
        color="#4f6bed"
        soft="#e8ecfd"
        label="Total Employees"
        value={s.total}
        sub={
          !isMobile ? (
            <span className={styles.subUp}>{departments.length} departments</span>
          ) : undefined
        }
      />
      <StatCard
        icon={UserCheck}
        color="#22a55b"
        soft="#e3f6ea"
        label={`Present ${when}`.trim()}
        value={s.present}
        badge={
          isMobile
            ? { text: `${pct(s.present, s.total)}%`, color: "#15803d", soft: "#e3f6ea" }
            : undefined
        }
        sub={
          !isMobile ? (
            <span className={styles.subPill} style={{ color: "#15803d", background: "#e3f6ea" }}>
              {pct(s.present, s.total)}% of total
            </span>
          ) : undefined
        }
      />
      <StatCard
        icon={UserX}
        color="#ef4444"
        soft="#fde8e8"
        label={`Absent ${when}`.trim()}
        value={s.absent}
        badge={
          isMobile
            ? { text: `${pct(s.absent, s.total)}%`, color: "#dc2626", soft: "#fde8e8" }
            : undefined
        }
        sub={
          !isMobile ? (
            <span className={styles.subPill} style={{ color: "#dc2626", background: "#fde8e8" }}>
              {pct(s.absent, s.total)}% of total
            </span>
          ) : undefined
        }
      />
      <StatCard
        icon={CalendarClock}
        color="#e0a526"
        soft="#fef3dc"
        label={`Late ${when}`.trim()}
        value={s.late}
        badge={
          isMobile
            ? { text: `${pct(s.late, s.total)}%`, color: "#b7791f", soft: "#fef3dc" }
            : undefined
        }
        sub={
          !isMobile ? (
            <span className={styles.subPill} style={{ color: "#b7791f", background: "#fef3dc" }}>
              {pct(s.late, s.total)}% of total
            </span>
          ) : undefined
        }
      />
      {!isMobile && (
        <StatCard
          icon={Plane}
          color="#6366f1"
          soft="#e9e8fd"
          label={`On Leave ${when}`.trim()}
          value={s.leave}
          sub={
            <span className={styles.subPill} style={{ color: "#4f46e5", background: "#e9e8fd" }}>
              {pct(s.leave, s.total)}% of total
            </span>
          }
        />
      )}
    </section>
  );

  const reset = () => {
    setFilters(EMPTY_FILTERS);
    setLowOnly(false);
  };

  const exportSummary = () => {
    const header = [
      "Employee ID",
      "Name",
      "Department",
      "Employment Type",
      "Selected Date Status",
      "Present",
      "Absent",
      "Late",
      "Half Day",
      "On Leave",
      "Attendance %",
    ];
    const body = rows.map((e) => {
      const m = monthStats.get(e.id)!;
      const r = getDayRecord(e, refDate);
      return [
        e.id,
        e.name,
        e.department,
        e.employmentType,
        r.status ? STATUS_META[r.status].label : "",
        m.onTime,
        m.absent,
        m.late,
        m.halfDay,
        m.leave,
        m.percent,
      ];
    });
    downloadCsv(`attendance-employees-${selectedMonth}.csv`, [header, ...body]);
    notify("Employee attendance exported.");
  };

  const exportOne = (e: LiveEmployee) => {
    const m = monthStats.get(e.id)!;
    const body = m.records
      .filter((r) => r.status)
      .map((r) => [
        r.date,
        STATUS_META[r.status!].label,
        fmtTime(r.checkIn),
        fmtTime(r.checkOut),
        r.remarks,
      ]);
    downloadCsv(`attendance-${e.id}-${selectedMonth}.csv`, [
      ["Date", "Status", "Check In", "Check Out", "Remarks"],
      ...body,
    ]);
  };

  // const menu = (e: LiveEmployee) => [
  //   {
  //     label: "View details",
  //     icon: Eye,
  //     onClick: () => (isMobile ? openProfile(e.id) : setSelectedEmp(e.id)),
  //   },
  //   // {
  //   //   label: "Mark / Update",
  //   //   icon: Pencil,
  //   //   onClick: () => openMark({ ids: [e.id] }),
  //   // },
  //   // {
  //   //   label: "Full attendance",
  //   //   icon: CalendarClock,
  //   //   onClick: () => openProfile(e.id),
  //   // },
  //   {
  //     label: "Download Pdf",
  //     icon: Download,
  //     onClick: () => exportOne(e),
  //   },
  //     {
  //     label: "Download Excel",
  //     icon: Download,
  //     onClick: () => exportOne(e),
  //   },
  // ];

  // Build Recent Activity items for the selected employee profile card
  // const buildActivityItems = (emp: LiveEmployee) => {
  //   return emp.records
  //     .filter((r) => r.status)
  //     .slice()
  //     .reverse()
  //     .slice(0, 5)
  //     .map((r) => {
  //       const meta = STATUS_META[r.status!];
  //       const timeRange =
  //         r.checkIn || r.checkOut
  //           ? ` · ${fmtTime(r.checkIn)} – ${fmtTime(r.checkOut)}`
  //           : "";
  //       return {
  //         id: `${emp.id}-${r.date}`,
  //         title: `${meta.label}${timeRange}`,
  //         sub: r.date,
  //         color: meta.color,
  //         soft: meta.soft,
  //       };
  //     });
  // };

  // Build Recent Activity items for the selected employee profile card


const [modalEmp, setModalEmp] = useState<LiveEmployee | null>(null);

  const menu = (e: LiveEmployee) => [
    {
      label: "View details",
      icon: Eye,
      onClick: () => {
        setSelectedEmp(e.id);
        setModalEmp(e);
      },
    },
    {
      label: "Download PDF",
      icon: FileText,
      onClick: () => void handleEmployeeExport(e, "pdf"),
    },
    {
      label: "Download Excel",
      icon: FileSpreadsheet,
      onClick: () => void handleEmployeeExport(e, "excel"),
    },
    {
      label: "Download Word (.docx)",
      icon: Download,
      onClick: () => void handleEmployeeExport(e, "word"),
    },
  ];

  const buildActivityItems = (emp: LiveEmployee) => {
    return emp.records
      .filter((r) => r.status)
      .slice()
      .reverse()
      .slice(0, 5)
      .map((r) => {
        const meta = STATUS_META[r.status!];
        const timeRange =
          r.checkIn || r.checkOut
            ? ` · ${fmtTime(r.checkIn)} – ${fmtTime(r.checkOut)}`
            : "";

        return {
          id: `${emp.id}-${r.date}`,
          date: r.date, // Required by ActivityList -> fromKey(item.date)
          status: r.status!,
          label: `${meta.label}${timeRange}`,
          title: `${meta.label}${timeRange}`,
          sub: r.date,
          remarks: r.remarks,
          checkIn: r.checkIn,
          checkOut: r.checkOut,
          color: meta.color,
          soft: meta.soft,
        };
      });
  };


  // Convert a single employee's monthly records into AttendanceReportRow[]
  const buildEmployeeReportRows = (emp: LiveEmployee): AttendanceReportRow[] => {
    const rawEmpRecords = apiRecords.filter((r) => r.employeeId === emp.id);

    // If API records exist for this employee, preserve exact break/work minutes
    if (rawEmpRecords.length > 0) {
      return rawEmpRecords.map((r) => ({
        employeeId: emp.id,
        name: emp.name,
        department: emp.department,
        designation: emp.designation,
        dateKey: r.dateKey,
        checkIn: r.checkIn || null,
        checkOut: r.checkOut || null,
        status: r.status || "-",
        breakMinutes: r.breakMinutes ?? 0,
        workMinutes: r.workMinutes ?? 0,
      }));
    }

    // Fallback to merged monthly records
    return emp.records
      .filter((r) => r.status)
      .map((r) => ({
        employeeId: emp.id,
        name: emp.name,
        department: emp.department,
        designation: emp.designation,
        dateKey: r.date,
        checkIn: r.checkIn,
        checkOut: r.checkOut,
        status: r.status || "-",
        breakMinutes: 0,
        workMinutes: 0,
      }));
  };

  const handleEmployeeExport = async (
    emp: LiveEmployee,
    format: "pdf" | "excel" | "word"
  ) => {
    const reportRows = buildEmployeeReportRows(emp);
    if (!reportRows.length) {
      notify(`No attendance records found for ${emp.name} in ${selectedMonth}.`);
      return;
    }

    const periodLabel = `${emp.name}_${emp.id}_${selectedMonth}`;

    try {
      if (format === "pdf") {
        await exportPDF(reportRows, periodLabel);
      } else if (format === "excel") {
        exportExcel(reportRows, periodLabel);
      } else if (format === "word") {
        await exportWord(reportRows, periodLabel);
      }
      notify(`${emp.name}'s ${format.toUpperCase()} report downloaded.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Export failed.");
    }
  };

  /* ---------------- Mobile ---------------- */
  if (isMobile) {
    const deptCounts = departments.map((d) => ({
      d,
      n: employees.filter((e) => e.department === d).length,
    }));
    const chips = showAllDepts ? deptCounts : deptCounts.slice(0, 3);

    return (
      <div className={styles.main}>
        <PageHeader
          crumb="Employee View"
          subtitle="View individual employee attendance and detailed records"
        />
        <Tabs />
        <div className={styles.mToolbar}>
          <MonthPicker />
          <button
            className={cx(styles.outlineBtn, showMore && styles.outlineOn)}
            onClick={() => setShowMore((v) => !v)}
          >
            <SlidersHorizontal size={16} /> Filters
          </button>
          <button
            className={cx(styles.outlineBtn, styles.iconOnly, mSearch && styles.outlineOn)}
            onClick={() => setMSearch((v) => !v)}
            aria-label="Search"
          >
            <Search size={17} />
          </button>
        </div>
        {showMore && (
          <div className={styles.moreFilters}>
            <SelectBox
              value={filters.type}
              onChange={(v) => setFilters({ ...filters, type: v })}
              options={["Full-time", "Part-time", "Contract", "Intern"]}
              allLabel="All Types"
            />
            <SelectBox
              value={filters.status}
              onChange={(v) => setFilters({ ...filters, status: v })}
              options={STATUS_OPTIONS}
              allLabel="All Status"
            />
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={lowOnly}
                onChange={(e) => setLowOnly(e.target.checked)}
              />{" "}
              Below 80% attendance
            </label>
            <button className={styles.linkBtn} onClick={reset}>
              <RotateCcw size={13} /> Reset
            </button>
          </div>
        )}
        {stats}
        <div className={styles.chipRow}>
          <button
            className={cx(!filters.dept && styles.chipOn)}
            onClick={() => setFilters({ ...filters, dept: "" })}
          >
            All ({employees.length})
          </button>
          {chips.map(({ d, n }) => (
            <button
              key={d}
              className={cx(filters.dept === d && styles.chipOn)}
              onClick={() => setFilters({ ...filters, dept: filters.dept === d ? "" : d })}
            >
              {shortDept(d)} ({n})
            </button>
          ))}
          {deptCounts.length > 3 && (
            <button onClick={() => setShowAllDepts((v) => !v)}>
              {showAllDepts ? "Less" : "More"}{" "}
              <ChevronDown
                size={14}
                style={{ transform: showAllDepts ? "rotate(180deg)" : undefined }}
              />
            </button>
          )}
        </div>
        {(mSearch || filters.q) && (
          <SearchBox
            value={filters.q}
            onChange={(v) => setFilters({ ...filters, q: v })}
            placeholder="Search employees by name, ID, or department..."
          />
        )}
        {loading && <p>Loading employee attendance...</p>}
        {fetchError && <p className="text-red-500">{fetchError}</p>}
        <div className={styles.mEmpList}>
          {paged.rows.map((e) => {
            const m = monthStats.get(e.id)!;
            const r = getDayRecord(e, refDate);
            return (
              <div key={e.id} className={styles.mEmpRow}>
                <button className={styles.mEmpTop} onClick={() => openProfile(e.id)}>
                  <Avatar name={e.name} photoUrl={e.photoUrl} size={44} />
                  <span>
                    <b>{e.name}</b>
                    <small>
                      {e.id} | {shortDept(e.department)}
                    </small>
                  </span>
                </button>
                <TodayStatus status={r.status} />
                <RowMenu
                  label={`Actions for ${e.name}`}
                  icon={<MoreVertical size={17} />}
                  items={menu(e)}
                />
                <div className={styles.mEmpStats}>
                  <span>
                    <b>{m.present}</b>
                    <small>Present</small>
                  </span>
                  <span>
                    <b>{m.absent}</b>
                    <small>Absent</small>
                  </span>
                  <span>
                    <b>{m.late}</b>
                    <small>Late</small>
                  </span>
                  <span>
                    <b>{m.leave}</b>
                    <small>On Leave</small>
                  </span>
                  <span>
                    <b>{m.percent}%</b>
                    <small>Attendance</small>
                  </span>
                </div>
              </div>
            );
          })}
          {!rows.length && !loading && <EmptyRows onReset={reset} />}
        </div>
        <div className={styles.tableFoot}>
          <span>
            Showing {paged.from} to {paged.to} of {paged.total} employees
          </span>
          <Pagination
            page={paged.page}
            pages={paged.pages}
            onPage={paged.setPage}
            compact
          />
        </div>
      </div>
    );
  }

  /* ---------------- Desktop ---------------- */
  const sel = employees.find((e) => e.id === activeEmp) ?? null;
  const selStats = sel ? monthStats.get(sel.id)! : null;
  const selToday = sel ? getDayRecord(sel, refDate) : null;

  return (
    <>
      <PageHeader
        crumb="Employee View"
        subtitle="View individual employee attendance and detailed records"
        actions={
          <>
            <MonthPicker />
            <button className={styles.primaryBtn} onClick={exportSummary}>
              <Download size={18} /> Export Attendance
            </button>
          </>
        }
      />
      <div className={styles.layout}>
        <div className={styles.main}>
          <Tabs />
          {stats}
          <div className={cx(styles.filters, styles.empFilters)}>
            <SelectBox
              value={filters.dept}
              onChange={(v) => setFilters({ ...filters, dept: v })}
              options={departments}
              allLabel="All Departments"
            />
            <SelectBox
              value={filters.type}
              onChange={(v) => setFilters({ ...filters, type: v })}
              options={["Full-time", "Part-time", "Contract", "Intern"]}
              allLabel="All Employment Types"
            />
            <SelectBox
              value={filters.status}
              onChange={(v) => setFilters({ ...filters, status: v })}
              options={STATUS_OPTIONS}
              allLabel="All Status"
            />
            <SearchBox
              value={filters.q}
              onChange={(v) => setFilters({ ...filters, q: v })}
              placeholder="Search employees..."
            />
            <button
              className={cx(styles.outlineBtn, lowOnly && styles.outlineOn)}
              onClick={() => setLowOnly((v) => !v)}
              title="Show employees below 80% attendance"
            >
              <SlidersHorizontal size={16} /> {lowOnly ? "Below 80%" : "Filter"}
            </button>
            <button className={styles.outlineBtn} onClick={reset}>
              <RotateCcw size={16} /> Reset
            </button>
          </div>

          {loading && <p>Loading employee attendance...</p>}
          {fetchError && <p className="text-red-500">{fetchError}</p>}

          <div className={cx(styles.card, styles.tableCard)}>
            <div className={styles.tableScroll}>
              <table className={cx(styles.table, styles.empTable)}>
                <thead>
                  <tr>
                    <th rowSpan={2} className={styles.cNum}>
                      #
                    </th>
                    <th rowSpan={2}>Employee</th>
                    <th rowSpan={2}>Department</th>
                    <th rowSpan={2}>Employment Type</th>
                    <th rowSpan={2}>{isToday ? "Today's Status" : "Status"}</th>
                    <th colSpan={4} className={styles.groupHead}>
                      This Month
                    </th>
                    <th rowSpan={2}>Attendance %</th>
                    <th rowSpan={2} className={styles.cActions}>
                      Actions
                    </th>
                  </tr>
                  <tr className={styles.subHeadRow}>
                    <th>Present</th>
                    <th>Absent</th>
                    <th>Late</th>
                    <th>On Leave</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.rows.map((e, i) => {
                    const m = monthStats.get(e.id)!;
                    const r = getDayRecord(e, refDate);

                    //console.log("monthly view --------------------------->",  paged );
                    return (
                      <tr
                        key={e.id}
                        className={cx(styles.clickRow, activeEmp === e.id && styles.rowOn)}
                        onClick={() => setSelectedEmp(e.id)}
                      >
                        <td className={styles.cNum}>{paged.from + i}</td>
                        <td>
                          <span className={styles.person}>
                            <Avatar name={e.name} photoUrl={e.photoUrl} size={34} />
                            <span>
                              <b>{e.name}</b>
                              <small>{e.id}</small>
                            </span>
                          </span>
                        </td>
                        <td>{shortDept(e.department)}</td>
                        <td>{e.employmentType}</td>
                        <td>
                          <TodayStatus status={r.status} />
                        </td>
                        <td className={styles.num}>{m.present}</td>
                        <td className={styles.num}>{m.absent}</td>
                        <td className={styles.num}>{m.late}</td>
                        <td className={styles.num}>{m.leave}</td>
                        <td>
                          <PercentBar value={m.percent} />
                        </td>
                        <td className={styles.cActions} onClick={(ev) => ev.stopPropagation()}>
                          <RowMenu
                            label={`Actions for ${e.name}`}
                            icon={<MoreVertical size={17} />}
                            items={menu(e)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!rows.length && !loading && <EmptyRows onReset={reset} />}
            </div>
          </div>
          <div className={styles.tableFoot}>
            <span>
              Showing {paged.from} to {paged.to} of {paged.total} employees
            </span>
            <div className={styles.footRight}>
              <Pagination
                page={paged.page}
                pages={paged.pages}
                onPage={paged.setPage}
              />
              <RowsPerPage value={perPage} onChange={setPerPage} />
            </div>
          </div>
        </div>

        <aside className={styles.aside}>
          {sel && selStats && selToday && (
            <section className={cx(styles.card, styles.profileCard)}>
              <div className={styles.profileTop}>
                <Avatar name={sel.name} photoUrl={sel.photoUrl} size={64} />
                <div>
                  <strong>{sel.name}</strong>
                  <small>{sel.id}</small>
                  <small>
                    {shortDept(sel.department)} <span className={styles.sep}>|</span>{" "}
                    {sel.employmentType}
                  </small>
                </div>
              </div>
              <div className={styles.profileStatus}>
                <TodayStatus status={selToday.status} />
                {isToday && selToday.status && (
                  <span className={styles.muted}>Today</span>
                )}
              </div>
              <div className={styles.miniStats}>
                {(
                  [
                    ["present", selStats.present, "Present", UserCheck],
                    ["absent", selStats.absent, "Absent", XCircle],
                    ["late", selStats.late, "Late", Clock3],
                    ["leave", selStats.leave, "On Leave", Plane],
                  ] as [AttStatus, number, string, LucideIcon][]
                ).map(([k, v, l, Icon]) => (
                  <div key={l} style={{ background: STATUS_META[k].soft }}>
                    <Icon size={16} color={STATUS_META[k].color} />
                    <strong>{v}</strong>
                    <span>{l}</span>
                  </div>
                ))}
              </div>
              <div className={styles.percentRow}>
                <span>
                  <b>{selStats.percent}%</b> Monthly Attendance
                </span>
                <div className={styles.bar}>
                  <i
                    style={{
                      width: `${selStats.percent}%`,
                      background: barColor(selStats.percent),
                    }}
                  />
                </div>
              </div>
              <button
                className={styles.primaryBtn}
                onClick={() => openProfile(sel.id)}
              >
                View Full Attendance
              </button>
              <div className={styles.activityHead}>
                <strong>Recent Activity</strong>
                <button
                  className={styles.linkBtn}
                  onClick={() => openProfile(sel.id)}
                >
                  View All
                </button>
              </div>
              <ActivityList items={recentActivity(sel as any, ctx, 5)} />
            </section>
          )}
        </aside>
      </div>

      
    </>
  );
}


