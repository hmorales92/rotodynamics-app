import type { ReactNode } from "react";

interface NoticeProps {
  tone?: "warning" | "info" | "error";
  children: ReactNode;
}

const TONES = {
  warning: "border-amber-300 bg-amber-50 text-amber-900",
  info: "border-sky-300 bg-sky-50 text-sky-900",
  error: "border-red-300 bg-red-50 text-red-900",
};

export default function Notice({ tone = "warning", children }: NoticeProps) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-3 py-2 text-sm ${TONES[tone]}`}>
      {children}
    </div>
  );
}
