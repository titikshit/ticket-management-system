export function formatPrice(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function dateChip(value: string): { day: string; month: string } {
  const date = new Date(value);

  return {
    day: String(date.getDate()).padStart(2, "0"),
    month: date.toLocaleString("en-US", { month: "short" }).toUpperCase(),
  };
}

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function hasStarted(value: string): boolean {
  return new Date(value).getTime() <= Date.now();
}

const GRADIENTS: Record<string, string> = {
  concert: "linear-gradient(150deg, #2b1a12 0%, #7c2d12 55%, #c2410c 100%)",
  conference: "linear-gradient(150deg, #111827 0%, #1f2937 55%, #4b5563 100%)",
  sports: "linear-gradient(150deg, #0f2417 0%, #14532d 55%, #166534 100%)",
  theatre: "linear-gradient(150deg, #1f1024 0%, #4c1d95 55%, #6d28d9 100%)",
};

export function categoryGradient(category: string): string {
  return GRADIENTS[category.toLowerCase()] ?? "linear-gradient(150deg, #111111 0%, #3f3f46 100%)";
}

export function withPreset(preset: "all" | "weekend" | "month"): { from?: string; to?: string } {
  const now = new Date();

  if (preset === "all") return {};

  if (preset === "weekend") {
    const day = now.getDay();
    const daysUntilFriday = (5 - day + 7) % 7;
    const friday = new Date(now.getTime() + daysUntilFriday * 86_400_000);
    const sunday = new Date(friday.getTime() + 2 * 86_400_000);
    friday.setHours(0, 0, 0, 0);
    sunday.setHours(23, 59, 59, 999);

    return { from: friday.toISOString(), to: sunday.toISOString() };
  }

  const end = new Date(now.getTime() + 30 * 86_400_000);
  return { from: now.toISOString(), to: end.toISOString() };
}
