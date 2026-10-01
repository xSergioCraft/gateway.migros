import { ScheduleView } from "./ScheduleView";

export const metadata = { title: "Schedule — Migros Corporation" };

// Public: anyone can see the schedule (signing in only unlocks "Notify me").
export default function SchedulePage() {
  return <ScheduleView />;
}
