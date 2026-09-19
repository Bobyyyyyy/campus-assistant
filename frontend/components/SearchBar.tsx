"use client";

export default function SearchBar({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="pointer-events-auto rounded-[10px] bg-white px-3.5 py-1 shadow-[0_2px_6px_rgba(0,0,0,0.15)]">
      <input
        type="text"
        placeholder="Cerca POI..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full border-none bg-transparent text-base text-zinc-900 outline-none placeholder:text-zinc-400"
      />
    </div>
  );
}
