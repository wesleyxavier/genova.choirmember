"use client";

import React from "react";

interface BadgeProps {
  variant?: "neutral" | "success" | "warning" | "info" | "danger";
  children: React.ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<BadgeProps["variant"]>, string> = {
  neutral: "bg-slate-100 text-slate-700",
  success: "bg-emerald-100 text-emerald-800",
  warning: "bg-[#EEF0EF] text-[#4B5563]",
  info: "bg-[#EAF4EE] text-[#1F6B4A]",
  danger: "bg-rose-100 text-rose-800",
};

export function Badge({ variant = "neutral", children, className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
