export function MaterialChip({ label, present }: { label: string; present: boolean }) {
  return (
    <span
      data-present={present}
      className={`inline-flex items-center px-2 py-0.5 rounded-[6px] text-[12px] leading-[15px] font-semibold ${
        present ? "bg-[#EAF4EE] text-[#1F6B4A]" : "bg-[#F1F2F1] text-[#4B5563]"
      }`}
    >
      {label}
    </span>
  );
}
