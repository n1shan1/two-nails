"use client";

import { useMemo } from "react";
import { dayIn } from "@/lib/days";
import { buildReport, span } from "@/lib/report";
import { now } from "@/lib/workspace";
import { useWorkspace } from "./use-workspace";

export function useReport(weeks = 13) {
  const { ws } = useWorkspace();
  return useMemo(() => { const today = dayIn(now(ws), ws.zone); return buildReport(ws, { ...span(ws, today, weeks), today }); }, [ws, weeks]);
}
