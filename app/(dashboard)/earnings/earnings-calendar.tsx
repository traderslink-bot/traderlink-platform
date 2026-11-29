"use client";

import { useEffect, useRef, useState } from "react";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import {
  addDays, calendarDays, shiftMonth, type CalendarView, type EarningsEvent, type EarningsMonth,
} from "@/src/modules/earnings/calendar.mjs";

const views = { month: "Month", week: "Week", day: "Day" };
const sessions = { before: "Before open", during: "During market", after: "After close" };
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const earningsNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 });
const revenueNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });
const refreshMs = 120_000;
const tickerColor = (theme: Theme) => theme.palette.mode === "dark" ? "#ffb373" : "#9d4500";

type MonthState = { data?: EarningsMonth; failed?: boolean };

function earningsValue(value: number | null, formatter: Intl.NumberFormat) {
  return value === null ? "—" : formatter.format(value);
}

function EarningsTable({ events }: { events: EarningsEvent[] }) {
  return (
    <Box role="region" aria-label="Scrollable earnings results" tabIndex={0} sx={{ overflowX: "auto" }}>
      <Table size="small" aria-label="Earnings estimates and reported results" sx={{ minWidth: 570 }}>
        <TableHead>
          <TableRow>
            <TableCell>Ticker</TableCell>
            <TableCell>Timing (ET)</TableCell>
            <TableCell>Period</TableCell>
            <TableCell align="right">EPS est.</TableCell>
            <TableCell align="right">EPS actual</TableCell>
            <TableCell align="right">Revenue est.</TableCell>
            <TableCell align="right">Revenue actual</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {events.map(event => (
            <TableRow key={JSON.stringify(event)}>
              <TableCell component="th" scope="row" sx={{ fontWeight: 700, color: tickerColor }}>{event.symbol}</TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}>{event.timing ? sessions[event.timing] : "Unspecified"}</TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}>{event.quarter && event.year ? `Q${event.quarter} ${event.year}` : (event.year ?? "—")}</TableCell>
              <TableCell align="right">{earningsValue(event.epsEstimate, earningsNumber)}</TableCell>
              <TableCell align="right">{earningsValue(event.epsActual, earningsNumber)}</TableCell>
              <TableCell align="right">{earningsValue(event.revenueEstimate, revenueNumber)}</TableCell>
              <TableCell align="right">{earningsValue(event.revenueActual, revenueNumber)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

export function EarningsCalendar({ today, bounds }: {
  today: string;
  bounds: { first: string; last: string };
}) {
  const [selected, setSelected] = useState(today);
  const [view, setView] = useState<CalendarView>("month");
  const [months, setMonths] = useState<Record<string, MonthState>>({});
  const [retry, setRetry] = useState(0);
  const refreshed = useRef(new Map<string, number>());
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusOnDay = useRef(false);
  const days = calendarDays(selected, view);
  const month = selected.slice(0, 7);
  const visible = days.filter(date => (view !== "month" || date.startsWith(month)) && date >= bounds.first && date <= bounds.last);
  const visibleMonths = [...new Set(visible.map(date => date.slice(0, 7)))].join(",");

  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function load() {
      if (pending || document.visibilityState === "hidden") return;
      pending = true;
      await Promise.all(visibleMonths.split(",").filter(Boolean).map(async key => {
        if (Date.now() - (refreshed.current.get(key) ?? 0) < refreshMs) return;
        try {
          const response = await fetch(`/api/earnings?month=${key}`, { signal: controller.signal });
          if (!response.ok) throw Error("Earnings unavailable");
          const data: EarningsMonth = await response.json();
          if (controller.signal.aborted) return;
          refreshed.current.set(key, Date.now());
          setMonths(current => ({ ...current, [key]: { data } }));
        } catch {
          if (!controller.signal.aborted) setMonths(current => ({ ...current, [key]: { ...current[key], failed: true } }));
        }
      }));
      pending = false;
    }
    void load();
    const timer = window.setInterval(load, refreshMs);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [visibleMonths, retry]);

  useEffect(() => {
    if (view === "day" && focusOnDay.current) {
      focusOnDay.current = false;
      headingRef.current?.focus();
    }
  }, [view]);

  const eventsByDay = new Map<string, EarningsEvent[]>();
  const activeMonths = visibleMonths.split(",").filter(Boolean);
  for (const key of activeMonths) {
    for (const event of months[key]?.data?.events ?? []) {
      const events = eventsByDay.get(event.date);
      if (events) events.push(event);
      else eventsByDay.set(event.date, [event]);
    }
  }
  const failed = activeMonths.some(key => months[key]?.failed);
  const loading = activeMonths.some(key => !months[key]);
  const rangeStart = view === "month" ? month + "-01" : days[0];
  const rangeEnd = view === "month" ? addDays(shiftMonth(month, 1) + "-01", -1) : days[days.length - 1];
  const heading = view === "month" ? monthLabel.format(new Date(selected)) : view === "day" ? fullDate.format(new Date(selected)) :
    `${shortDate.format(new Date(rangeStart))} – ${shortDate.format(new Date(rangeEnd))}, ${rangeEnd.slice(0, 4)}`;
  const canGoBack = rangeStart > bounds.first;
  const canGoForward = rangeEnd < bounds.last;
  const clamp = (date: string) => date < bounds.first ? bounds.first : date > bounds.last ? bounds.last : date;
  function move(direction: -1 | 1) {
    const next = view === "month" ? shiftMonth(month, direction) + "-01" :
      addDays(selected, direction * (view === "week" ? 7 : 1));
    setSelected(clamp(next));
  }
  function openDay(date: string) {
    focusOnDay.current = true;
    setSelected(date);
    setView("day");
  }
  function hasCoverage(date: string) {
    const data = months[date.slice(0, 7)]?.data;
    return date >= bounds.first && date <= bounds.last && (!data || (date >= data.from && date <= data.to));
  }

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, justifyContent: "space-between", alignItems: "center" }}>
        <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, alignItems: "center" }}>
          <IconButton aria-label={`Previous ${view}`} onClick={() => move(-1)} disabled={!canGoBack}><ChevronLeftRounded /></IconButton>
          <IconButton aria-label={`Next ${view}`} onClick={() => move(1)} disabled={!canGoForward}><ChevronRightRounded /></IconButton>
          <Button variant="outlined" size="small" onClick={() => setSelected(today)}>Today</Button>
          <Typography ref={headingRef} tabIndex={-1} component="h2" variant="h6" sx={{ ml: 1 }} aria-live="polite">{heading}</Typography>
        </Stack>
        <ToggleButtonGroup aria-label="Calendar view" exclusive size="small" value={view}
          onChange={(_, value: CalendarView | null) => { if (value) setView(value); }}>
          {Object.entries(views).map(([value, label]) => <ToggleButton key={value} value={value}>{label}</ToggleButton>)}
        </ToggleButtonGroup>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        Finnhub · Eastern Time · Upcoming dates may change
      </Typography>
      {loading && <LinearProgress aria-label="Loading earnings" />}
      {failed && (
        <Alert severity="warning" action={
          <Button size="small" onClick={() => {
            for (const key of activeMonths) if (months[key]?.failed) refreshed.current.delete(key);
            setRetry(current => current + 1);
          }}>Retry</Button>
        }>
          Some earnings data is temporarily unavailable. Previously loaded results may be out of date.
        </Alert>
      )}
      {view === "month" ? (
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", borderTop: 1, borderLeft: 1, borderColor: "divider" }}>
          {weekdays.map(day => <Typography key={day} variant="caption" sx={{ textAlign: "center", py: 0.75, borderRight: 1, borderBottom: 1, borderColor: "divider" }}>{day}</Typography>)}
          {days.map(date => {
            const inMonth = date.startsWith(month);
            const covered = hasCoverage(date);
            const events = eventsByDay.get(date) ?? [];
            const symbols = [...new Set(events.map(event => event.symbol))];
            const unavailable = !months[month]?.data && months[month]?.failed;
            return (
              <Box key={date} sx={{
                minWidth: 0, minHeight: { xs: 74, sm: 102 }, borderRight: 1, borderBottom: 1, borderColor: "divider",
                bgcolor: !inMonth || !covered ? "action.hover" : date === today ? "action.selected" : "background.paper",
              }}>
                {inMonth && (
                  <Button fullWidth color="inherit" aria-current={date === today ? "date" : undefined}
                    aria-label={`${fullDate.format(new Date(date))}${!covered ? ", outside coverage" : symbols.length ? `, ${symbols.length} ${symbols.length === 1 ? "ticker" : "tickers"}` : ""}`}
                    onClick={() => openDay(date)} disabled={!covered}
                    sx={{
                      display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "flex-start",
                      minWidth: 0, minHeight: "100%", borderRadius: 0, textTransform: "none", px: { xs: 0.5, sm: 1 }, py: 0.5,
                    }}>
                    <Typography component="span" variant="body2" sx={{ fontWeight: date === today ? 800 : 500 }}>{Number(date.slice(-2))}</Typography>
                    {symbols.slice(0, 3).map(symbol => (
                      <Typography key={symbol} component="span" variant="caption" noWrap sx={{ maxWidth: "100%", color: tickerColor, fontWeight: 700 }}>{symbol}</Typography>
                    ))}
                    {symbols.length > 3 && <Typography component="span" variant="caption" noWrap sx={{ maxWidth: "100%" }}>+{symbols.length - 3}<Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}> more</Box></Typography>}
                    {(!covered || unavailable) && <Typography component="span" variant="caption" sx={{ display: { xs: "none", sm: "inline" } }}>{covered ? "Unavailable" : "Outside coverage"}</Typography>}
                  </Button>
                )}
              </Box>
            );
          })}
        </Box>
      ) : (
        <Stack spacing={1}>
          {days.map(day => {
            const data = months[day.slice(0, 7)];
            const events = eventsByDay.get(day) ?? [];
            return (
              <Box key={day} component="section" aria-label={fullDate.format(new Date(day))}
                sx={{ border: 1, borderColor: "divider", bgcolor: "background.paper" }}>
                {view === "week" && <Button color="inherit" onClick={() => openDay(day)} disabled={!hasCoverage(day)} sx={{ px: 1.5, textTransform: "none" }}>{fullDate.format(new Date(day))}</Button>}
                {events.length ? <EarningsTable events={events} /> : (
                  <Typography variant="body2" color="text.secondary" sx={{ px: 1.5, py: 1 }}>
                    {!hasCoverage(day) ? "Outside the calendar’s coverage." : data?.data ? "No earnings listed." :
                      data?.failed ? "Earnings data is unavailable." : "Loading earnings…"}
                  </Typography>
                )}
              </Box>
            );
          })}
        </Stack>
      )}
      {view === "month" && rangeStart < bounds.first &&
        <Typography variant="caption" color="text.secondary">History starts {fullDate.format(new Date(bounds.first))}.</Typography>}
    </Stack>
  );
}
