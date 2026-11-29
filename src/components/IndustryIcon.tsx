"use client";

import {
  Bot,
  Car,
  Cpu,
  Factory,
  Plane,
  ShieldCheck,
  Stethoscope,
  Wind,
  Wrench,
  Zap,
} from "lucide-react";

const ICON_MAP = {
  Stethoscope,
  Plane,
  Bot,
  Factory,
  Car,
  Wind,
  Wrench,
  Cpu,
  Zap,
  ShieldCheck,
};

export function IndustryIcon({
  name,
  className = "h-4 w-4",
  style,
}: {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const Icon = ICON_MAP[name as keyof typeof ICON_MAP] || Cpu;
  return <Icon className={className} style={style} />;
}
