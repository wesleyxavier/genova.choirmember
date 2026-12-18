export function InitialsAvatar({ initials }: { initials: string }) {
  return (
    <span
      data-testid="avatar-initials"
      className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[#EAF4EE] text-[13px] font-bold leading-none text-[#1F6B4A] md:text-sm"
    >
      {initials}
    </span>
  );
}
