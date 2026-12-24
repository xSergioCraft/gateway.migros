"use client";

import { useEffect, useState } from "react";
import { timeOptions } from "@/lib/userSettings";

export function useCountdown(targetIso) {
  const [text, setText] = useState("");
  useEffect(() => {
    if (!targetIso) { setText(""); return; }
    function tick() {
      const diff = new Date(targetIso).getTime() - Date.now();
      if (diff <= 0) { setText("00:00:00"); return; }
      const totalSeconds = Math.floor(diff / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      const pad = (n) => String(n).padStart(2, "0");
      setText((days > 0 ? days + "d " : "") + `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`);
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetIso]);
  return text;
}

export function toLocalDatetimeInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const TYPE_LABEL = {
  training: "Training",
  shift: "Shift",
  event: "Event",
  promotional_shift: "Promotional Shift",
};

export const SESSION_STATUS_LABEL = {
  scheduled: "SCHEDULED",
  in_progress: "IN PROGRESS",
  delayed: "DELAYED",
  completed: "COMPLETED",
  cancelled: "CANCELLED",
};

export const TYPE_COLOR = {
  training: "#D9539B",
  shift: "#C4483C",
  event: "#2F8F6C",
  promotional_shift: "#B9822A",
};

export function formatWhen(s, settings) {
  const d = new Date(s.startsAt);
  const tz = timeOptions(settings);
  const dateStr = d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", ...(tz.timeZone && { timeZone: tz.timeZone }) });
  const timeStr = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", ...tz });
  if (s.status === "scheduled") {
    if (s.minutesUntilStart < 60) return `${dateStr}, ${timeStr} · in ${Math.max(s.minutesUntilStart, 0)}m`;
    if (s.minutesUntilStart < 60 * 24) return `${dateStr}, ${timeStr} · in ${Math.round(s.minutesUntilStart / 60)}h`;
    return `${dateStr}, ${timeStr}`;
  }
  return `${dateStr}, ${timeStr}`;
}

const AVATAR_COLORS = ["#1B2A4A", "#B9822A", "#2F8F6C", "#7A4FB5", "#C4483C", "#2E6E9E"];

function avatarColor(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function Avatar({ username, size = 22 }) {
  const initial = (username || "?")[0]?.toUpperCase() || "?";
  return (
    <span
      className="avatar-bubble"
      style={{ width: size, height: size, fontSize: size * 0.46, background: avatarColor(username || "") }}
      title={"@" + username}
    >
      {initial}
    </span>
  );
}

export function HostRow({ hostUsername, coHosts }) {
  return (
    <div className="host-row">
      <span className="host-chip"><Avatar username={hostUsername} size={18} />@{hostUsername}</span>
      {(coHosts || []).map((c) => (
        <span className="cohost-chip" key={c}><Avatar username={c} size={18} />@{c}</span>
      ))}
    </div>
  );
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function RichText({ text }) {
  const parts = String(text || "").split(/(\*\*.+?\*\*|__.+?__|\*.+?\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("__") && part.endsWith("__")) {
      return <u key={index}>{part.slice(2, -2)}</u>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// Groups a posting's questions into pages. If the questions carry an explicit
// `page` number (set manually, or imported from a Google Form), that grouping
// is respected exactly - including preserving the original page count. Older
// postings created before this existed have no `page` field, so they fall
// back to the previous behavior of pairing questions two-by-two.
export function questionsToPages(questions) {
  if (!questions || questions.length === 0) return [];
  const hasPages = questions.some((q) => q.page != null);
  if (!hasPages) return chunk(questions, 2);
  const maxPage = Math.max(...questions.map((q) => q.page || 1));
  const pages = [];
  for (let p = 1; p <= maxPage; p++) {
    pages.push(questions.filter((q) => (q.page || 1) === p));
  }
  return pages.filter((p) => p.length > 0);
}
