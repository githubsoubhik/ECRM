"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  PenLine,
  Plane,
  RotateCcw,
  SlidersHorizontal,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";

import {
  STATUS_META,
  WEEKDAYS_SHORT,
  daysInMonth,
  fmtTime,
  fromKey,
  pct,
  type AttStatus,
} from "@/app/data/attendanceData";

import {
  EMPTY_FILTERS,
  useAtt,
  type Filters,
} from "./context";

import { EmptyRows } from "./DailyView";
import {
  AttendanceSummaryCard,
  LegendRow,
  MiniCalendar,
  PromoCard,
  QuickActions,
} from "./Sidebar";
import {
  Avatar,
  MonthPicker,
  PageHeader,
  Pagination,
  RowsPerPage,
  SearchBox,
  SelectBox,
  StatCard,
  Tabs,
  cx,
  shortDept,
  usePaged,
} from "./ui";

import { apiAllAttendanceMonth } from "@/app/data/attendanceApi";
import styles from "../attendance.module.css";

type DirectoryEmployee = {
  employeeId: string;
  firstName?: string | null;
  lastName?: string | null;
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
  dateKey: string;
  status: AttStatus | string;
  checkIn?: string | null;
  checkOut?: string | null;
  photoUrl?: string;
  source?: string;
  workMinutes?: number;
  breaks?: {
    start: string;
    end?: string | null;
  }[];
  breakMinutes?: number;
}

interface ApiResponse {
  success: boolean;
  total: number;
  data: ApiAttendanceRecord[];
}

const normalizeStatus = (status?: string): AttStatus | null => {
  const normalized = String(status || "")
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

const formatTimeIST = (value?: string | null) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
};

const formatBreakDetails = (
  breaks: ApiAttendanceRecord["breaks"] = []
) => {
  if (!breaks?.length) return "-";

  return breaks
    .map(
      (item) =>
        `${formatTimeIST(item.start)} - ${
          item.end ? formatTimeIST(item.end) : "Ongoing"
        }`
    )
    .join(", ");
};

const calculateBreakMinutes = (
  breaks: ApiAttendanceRecord["breaks"] = []
) => {
  return breaks.reduce((total, item) => {
    if (!item.start || !item.end) return total;

    const start = new Date(item.start).getTime();
    const end = new Date(item.end).getTime();

    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
      return total;
    }

    return total + Math.round((end - start) / 60000);
  }, 0);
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

export default function MonthlyView() {
  const {
    year,
    month,
    setMonth,
    date,
    setDate,
    ctx,
    filters,
    setFilters,
    isMobile,
    openMark,
    openProfile,
  } = useAtt();

  const [directory, setDirectory] = useState<EmployeeDirectory | null>(null);
  const [draft, setDraft] = useState<Filters>(filters);
  const [perPage, setPerPage] = useState(8);
  const [showFilters, setShowFilters] = useState(false);

  // Live API data
  const [apiRecords, setApiRecords] = useState<ApiAttendanceRecord[]>([]);
  const [loadedMonth, setLoadedMonth] = useState<string>("");
  const [fetchError, setFetchError] = useState("");

  const selectedMonth = `${year}-${String(month + 1).padStart(2, "0")}`;
  const loading = loadedMonth !== selectedMonth && !fetchError;

  // Fetch all pages for the selected month (no synchronous setState inside effect)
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

  // Employee directory lookup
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
        // Directory is supplementary; fallback to attendance record names if unavailable
      });

    return () => controller.abort();
  }, []);

  // Convert fetched monthly API records into export format
  const attendanceReportData = useMemo(
    () =>
      apiRecords.map((record) => ({
        employeeId: record.employeeId,
        name: record.name || record.employeeId,
        department: record.department || "",
        designation: record.designation || "",
        dateKey: record.dateKey,
        checkIn: record.checkIn || null,
        checkOut: record.checkOut || null,
        status: record.status || "-",
        breaks: formatBreakDetails(record.breaks),
        breakMinutes:
          record.breakMinutes ?? calculateBreakMinutes(record.breaks),
        workMinutes: record.workMinutes ?? 0,
      })),
    [apiRecords]
  );

  // All calendar dates in selected month
  const keys = useMemo(() => {
    return Array.from({ length: daysInMonth(year, month) }, (_, index) => {
      const day = String(index + 1).padStart(2, "0");
      return `${selectedMonth}-${day}`;
    });
  }, [year, month, selectedMonth]);

  const size = isMobile ? 7 : 15;
  const todayIdx = keys.indexOf(ctx.today);
  const selIdx = keys.indexOf(date);
  const focus = selIdx >= 0 ? selIdx : todayIdx >= 0 ? todayIdx : 0;
  const defaultStart = isMobile
    ? Math.floor(focus / 7) * 7
    : focus >= 15
      ? 15
      : 0;

  const windowKey = `${year}-${month}|${date}|${isMobile}`;

  const [nav, setNav] = useState<{
    key: string;
    start: number;
  } | null>(null);

  const start = nav && nav.key === windowKey ? nav.start : defaultStart;

  const windowKeys = keys.slice(start, start + size);
  const canPrev = start > 0;
  const canNext = start + size < keys.length;

  const shiftWindow = (dir: 1 | -1) => {
    if (dir === -1 && !canPrev) {
      const d = new Date(year, month - 1, 1);
      setMonth(d.getFullYear(), d.getMonth());
      return;
    }

    if (dir === 1 && !canNext) {
      const d = new Date(year, month + 1, 1);
      if (d <= fromKey(ctx.today)) {
        setMonth(d.getFullYear(), d.getMonth());
      }
      return;
    }

    setNav({
      key: windowKey,
      start: Math.max(0, Math.min(keys.length - 1, start + dir * size)),
    });
  };

  // Map directory info by employeeId for name/avatar fallback
  const directoryMap = useMemo(() => {
    const map = new Map<string, DirectoryEmployee>();
    directory?.data?.forEach((emp) => {
      if (emp.employeeId) map.set(emp.employeeId, emp);
    });
    return map;
  }, [directory]);

  // Group API records by employee and date
  const employees = useMemo(() => {
    const map = new Map<string, any>();

    for (const record of apiRecords) {
      const id = record.employeeId;
      const dirEmp = directoryMap.get(id);
      const fullName = dirEmp
        ? [dirEmp.firstName, dirEmp.lastName].filter(Boolean).join(" ")
        : "";

      if (!map.has(id)) {
        map.set(id, {
          id,
          name: record.name || fullName || id,
          department: record.department || "",
          designation: record.designation || "",
          photoUrl: record.photoUrl || dirEmp?.profileImage || "",
          employmentType: "",
          records: Array.from({ length: keys.length }, () => ({
            status: "",
            checkIn: null,
            checkOut: null,
            source: "",
          })),
        });
      }

      const employee = map.get(id);
      const dayIndex = Number(record.dateKey.slice(8, 10)) - 1;

      if (dayIndex < 0 || dayIndex >= keys.length) continue;

      employee.records[dayIndex] = {
        ...record,
        status: normalizeStatus(record.status),
        checkIn: record.checkIn || null,
        checkOut: record.checkOut || null,
      };
    }

    return Array.from(map.values());
  }, [apiRecords, keys, directoryMap]);

  const departments = useMemo(
    () => [...new Set(employees.map((e) => e.department).filter(Boolean))],
    [employees]
  );

  const rows = useMemo(() => {
    const search = filters.q.trim().toLowerCase();

    return employees.filter((e) => {
      const departmentMatch = !filters.dept || e.department === filters.dept;
      const searchMatch =
        !search ||
        e.name.toLowerCase().includes(search) ||
        e.id.toLowerCase().includes(search);

      return departmentMatch && searchMatch;
    });
  }, [employees, filters]);

  // Monthly totals derived from fetched records
  const monthStats = useMemo(() => {
    return new Map(
      rows.map((employee) => {
        const records = employee.records;

        const count = (status: string) =>
          records.filter((r: any) => r.status === status).length;

        const present = count("present") + count("half-day");
        const late = count("late");
        const absent = count("absent");
        const leave = count("leave");

        const workingDays = records.filter(
          (r: any) =>
            r.status && r.status !== "weekly-off" && r.status !== "holiday"
        ).length;

        return [
          employee.id,
          {
            records,
            present,
            attendedDays: present + late,
            workingDays,
            absent,
            late,
            leave,
          },
        ];
      })
    );
  }, [rows]);

  const paged = usePaged(
    rows,
    perPage,
    `${year}-${month}|${JSON.stringify(filters)}`
  );

  const total = rows.length;

  // Average status counts & accurate percentages based on working days
  const avg = useMemo(() => {
    if (!total) {
      return {
        present: 0,
        absent: 0,
        late: 0,
        leave: 0,
        workingDays: 0,
      };
    }

    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;
    let workingDays = 0;

    monthStats.forEach((st) => {
      present += st.present;
      absent += st.absent;
      late += st.late;
      leave += st.leave;
      workingDays += st.workingDays;
    });

    return {
      present: Number((present / total).toFixed(1)),
      absent: Number((absent / total).toFixed(1)),
      late: Number((late / total).toFixed(1)),
      leave: Number((leave / total).toFixed(1)),
      workingDays: Number((workingDays / total).toFixed(1)),
    };
  }, [monthStats, total]);

  const reset = () => {
    setFilters(EMPTY_FILTERS);
    setDraft(EMPTY_FILTERS);
  };

  const rangeLabel = windowKeys.length
    ? `${fromKey(windowKeys[0]).getDate()}–${fromKey(
        windowKeys[windowKeys.length - 1]
      ).getDate()}`
    : "";

  const stats = (
    <section className={cx(styles.stats, styles.stats5)}>
      <StatCard
        icon={Users}
        color="#22a55b"
        soft="#e3f6ea"
        label="Total Employees"
        value={directory?.count ?? total}
      />

      <StatCard
        icon={UserCheck}
        color="#22a55b"
        soft="#e3f6ea"
        label="Present (Avg.)"
        value={avg.present}
        badge={{
          text: `${pct(avg.present, avg.workingDays)}%`,
          color: "#15803d",
          soft: "#e3f6ea",
        }}
      />

      <StatCard
        icon={UserX}
        color="#ef4444"
        soft="#fde8e8"
        label="Absent (Avg.)"
        value={avg.absent}
        badge={{
          text: `${pct(avg.absent, avg.workingDays)}%`,
          color: "#dc2626",
          soft: "#fde8e8",
        }}
      />

      <StatCard
        icon={CalendarClock}
        color="#e0a526"
        soft="#fef3dc"
        label="Late (Avg.)"
        value={avg.late}
        badge={{
          text: `${pct(avg.late, avg.workingDays)}%`,
          color: "#b7791f",
          soft: "#fef3dc",
        }}
      />

      <StatCard
        icon={Plane}
        color="#6366f1"
        soft="#e9e8fd"
        label="On Leave (Avg.)"
        value={avg.leave}
        badge={{
          text: `${pct(avg.leave, avg.workingDays)}%`,
          color: "#4f46e5",
          soft: "#e9e8fd",
        }}
      />
    </section>
  );

  const grid = (
    <div className={cx(styles.card, styles.registerCard)}>
      <div className={styles.tableScroll}>
        <table className={cx(styles.table, styles.register)}>
          <thead>
            <tr>
              {!isMobile && <th className={styles.cNum}>#</th>}
              <th className={styles.cEmp}>Employee</th>
              {windowKeys.map((k) => {
                const d = fromKey(k);
                return (
                  <th
                    key={k}
                    className={cx(
                      styles.cDay,
                      k === ctx.today && styles.cToday,
                      k === date && styles.cSel
                    )}
                  >
                    <button
                      onClick={() => k <= ctx.today && setDate(k)}
                      disabled={k > ctx.today}
                    >
                      <b>{d.getDate()}</b>
                      <small>{WEEKDAYS_SHORT[d.getDay()]}</small>
                    </button>
                  </th>
                );
              })}
              {!isMobile && <th className={styles.cTotal}>Total</th>}
            </tr>
          </thead>
          <tbody>
            {paged.rows.map((e, i) => {
              const st = monthStats.get(e.id)!;
              return (
                <tr key={e.id}>
                  {!isMobile && <td className={styles.cNum}>{paged.from + i}</td>}
                  <td className={styles.cEmp}>
                    <button
                      className={styles.person}
                      onClick={() => openProfile(e.id)}
                    >
                      <Avatar
                        name={e.name}
                        photoUrl={e.photoUrl}
                        size={isMobile ? 30 : 34}
                      />
                      <span>
                        <b>{e.name}</b>
                        <small>{shortDept(e.department)}</small>
                      </span>
                    </button>
                  </td>
                  {windowKeys.map((k) => {
                    const r = st.records[fromKey(k).getDate() - 1];
                    const normalizedStatus = normalizeStatus(r.status);
                    const m = normalizedStatus
                      ? STATUS_META[normalizedStatus]
                      : null;

                    return (
                      <td
                        key={k}
                        className={cx(
                          styles.cDay,
                          k === ctx.today && styles.cToday
                        )}
                      >
                        {m ? (
                          <button
                            className={cx(
                              styles.cellChip,
                              r.source === "manual" && styles.cellEdited
                            )}
                            style={{ color: m.text, background: m.soft }}
                            onClick={() => openMark({ ids: [e.id], date: k })}
                            title={`${e.name} · ${fromKey(k).toDateString()} · ${
                              m.label
                            }${
                              r.checkIn
                                ? ` (${fmtTime(r.checkIn)}–${fmtTime(r.checkOut)})`
                                : ""
                            }`}
                          >
                            {isMobile && r.status === "weekly-off" ? "W" : m.short}
                          </button>
                        ) : (
                          <span className={styles.cellEmpty} />
                        )}
                      </td>
                    );
                  })}
                  {!isMobile && (
                    <td className={styles.cTotal}>
                      <b>{st.attendedDays}</b>/{st.workingDays}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && <EmptyRows onReset={reset} />}
      </div>
    </div>
  );

  return (
    <>
      <PageHeader
        crumb="Monthly View"
        subtitle="View, track and manage monthly attendance of all employees"
        actions={
          <>
            {!isMobile ? (
              <MonthPicker withArrows />
            ) : (
              <MonthPicker variant="short" />
            )}
            {!isMobile && (
              <button
                className={styles.primaryBtn}
                onClick={() => openMark({ ids: rows.map((e) => e.id) })}
              >
                <PenLine size={17} /> Bulk Update
              </button>
            )}
          </>
        }
      />
      <div className={styles.layout}>
        <div className={styles.main}>
          <Tabs />

          {stats}

          {!isMobile ? (
            <div className={cx(styles.filters, styles.monthlyFilters)}>
              <SelectBox
                value={draft.dept}
                onChange={(v) => setDraft({ ...draft, dept: v })}
                options={departments}
                allLabel="All Departments"
              />
              <SelectBox
                value={draft.type}
                onChange={(v) => setDraft({ ...draft, type: v })}
                options={["Full-time", "Part-time", "Contract", "Intern"]}
                allLabel="All Employment Types"
              />
              <SearchBox
                value={filters.q}
                onChange={(v) => setFilters({ ...filters, q: v })}
                placeholder="Search employee..."
              />
              <button
                className={styles.darkBtn}
                onClick={() =>
                  setFilters({ ...filters, dept: draft.dept, type: draft.type })
                }
              >
                Apply
              </button>
              <button className={styles.outlineBtn} onClick={reset}>
                <RotateCcw size={16} /> Reset
              </button>
            </div>
          ) : (
            <>
              <div className={styles.mToolbar}>
                <SearchBox
                  value={filters.q}
                  onChange={(v) => setFilters({ ...filters, q: v })}
                  placeholder="Search employees..."
                />
                <button
                  className={cx(
                    styles.outlineBtn,
                    showFilters && styles.outlineOn
                  )}
                  onClick={() => setShowFilters((v) => !v)}
                >
                  <SlidersHorizontal size={16} /> Filters
                </button>
                <button
                  className={styles.darkBtn}
                  onClick={() => openMark({ ids: rows.map((e) => e.id) })}
                >
                  <PenLine size={15} /> Bulk Update
                </button>
              </div>
              {showFilters && (
                <div className={styles.moreFilters}>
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
                    allLabel="All Types"
                  />
                </div>
              )}
            </>
          )}

          <div className={styles.legendBar}>
            <LegendRow boxed={!isMobile} withWeeklyOff />
            {!isMobile && (
              <div className={styles.windowNav}>
                <span>
                  Days {rangeLabel} of {daysInMonth(year, month)}
                </span>
                <button
                  className={styles.iconBtn}
                  onClick={() => shiftWindow(-1)}
                  aria-label="Previous days"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  className={styles.iconBtn}
                  onClick={() => shiftWindow(1)}
                  aria-label="Next days"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>

          {isMobile && (
            <div className={styles.mMonthNav}>
              <button
                className={styles.iconBtn}
                onClick={() => shiftWindow(-1)}
                aria-label="Previous week"
              >
                <ChevronLeft size={17} />
              </button>
              <strong>
                {fromKey(keys[0]).toLocaleString("en-US", { month: "long" })}{" "}
                {year}
              </strong>
              <button
                className={styles.iconBtn}
                onClick={() => shiftWindow(1)}
                aria-label="Next week"
              >
                <ChevronRight size={17} />
              </button>
              <span className={styles.flexSpacer} />
              <button
                className={styles.softBtn}
                onClick={() => {
                  const t = fromKey(ctx.today);
                  setMonth(t.getFullYear(), t.getMonth());
                  setDate(ctx.today);
                }}
              >
                Today
              </button>
              <MonthPicker variant="icon" />
            </div>
          )}

          {loading && <p>Loading monthly attendance...</p>}

          {fetchError && <p className="text-red-500">{fetchError}</p>}

          {grid}

          <div className={styles.tableFoot}>
            <span>
              Showing {paged.from} to {paged.to} of {paged.total} employees
            </span>
            <div className={styles.footRight}>
              <Pagination
                page={paged.page}
                pages={paged.pages}
                onPage={paged.setPage}
                compact={isMobile}
              />
              {!isMobile && (
                <RowsPerPage value={perPage} onChange={setPerPage} />
              )}
            </div>
          </div>

          {isMobile && <PromoCard variant="banner" />}
        </div>

        {!isMobile && (
          <aside className={styles.aside}>
            <MiniCalendar />
            <AttendanceSummaryCard />
            <QuickActions
              variant="monthly"
              reportData={attendanceReportData}
              period={selectedMonth}
            />
            <PromoCard variant="monthly" />
          </aside>
        )}
      </div>
    </>
  );
}