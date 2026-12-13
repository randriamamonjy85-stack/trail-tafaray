import type { ReactNode } from "react";

const aliases: Record<string, string> = {
  MG: "MDG", FR: "FRA", RE: "REU", MU: "MUS", ZA: "ZAF",
  IT: "ITA", GB: "GBR", UK: "GBR", US: "USA", CA: "CAN",
  DE: "DEU", CH: "CHE", BE: "BEL",
};

function bandesVerticales(colors: string[]) {
  return colors.map((color, i) => <rect key={color} x={i * 10} width="10" height="20" fill={color} />);
}

function bandesHorizontales(colors: string[]) {
  return colors.map((color, i) => <rect key={color} y={i * 20 / colors.length} width="30" height={20 / colors.length} fill={color} />);
}

function dessin(code: string): ReactNode {
  switch (code) {
    case "MDG": return <><rect width="30" height="20" fill="#fff" /><rect x="10" width="20" height="10" fill="#fc3d32" /><rect x="10" y="10" width="20" height="10" fill="#007e3a" /></>;
    case "FRA": case "REU": return bandesVerticales(["#002395", "#fff", "#ed2939"]);
    case "ITA": return bandesVerticales(["#009246", "#fff", "#ce2b37"]);
    case "BEL": return bandesVerticales(["#000", "#fae042", "#ed2939"]);
    case "DEU": return bandesHorizontales(["#000", "#d00", "#ffce00"]);
    case "MUS": return bandesHorizontales(["#ea2839", "#1a206d", "#ffd500", "#00a551"]);
    case "CHE": return <><rect width="30" height="20" fill="#d52b1e" /><path d="M13 3h4v5h5v4h-5v5h-4v-5H8V8h5z" fill="#fff" /></>;
    case "CAN": return <><rect width="30" height="20" fill="#fff" /><path d="M0 0h7v20H0zm23 0h7v20h-7z" fill="#d80621" /><path d="m15 2 1.6 3.4 1.2-.8-.3 2.6 2.5-.6-1.1 2.2 1.6.4-3.8 3.2.3 1.4-1.5-.3.1 3.5h-1.2l.1-3.5-1.5.3.3-1.4-3.8-3.2 1.6-.4-1.1-2.2 2.5.6-.3-2.6 1.2.8z" fill="#d80621" /></>;
    case "GBR": return <><rect width="30" height="20" fill="#012169" /><path d="M0 0l30 20M30 0 0 20" stroke="#fff" strokeWidth="4" /><path d="M0 0l30 20M30 0 0 20" stroke="#c8102e" strokeWidth="2" /><path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6" /><path d="M15 0v20M0 10h30" stroke="#c8102e" strokeWidth="3" /></>;
    case "USA": return <><rect width="30" height="20" fill="#fff" />{Array.from({ length: 7 }, (_, i) => <rect key={i} y={i * 40 / 13} width="30" height={20 / 13} fill="#b22234" />)}<rect width="12" height={140 / 13} fill="#3c3b6e" />{Array.from({ length: 9 }, (_, row) => Array.from({ length: row % 2 ? 5 : 6 }, (_, col) => <path key={`${row}-${col}`} transform={`translate(${1 + (row % 2 ? .9 : 0) + col * 1.8} ${.9 + row * 1.1})`} d="M0-.45.1-.14h.33l-.27.2.1.31L0 .18l-.26.19.1-.31-.27-.2h.33z" fill="#fff" />))}</>;
    case "ZAF": return <><rect width="30" height="10" fill="#de3831" /><rect y="10" width="30" height="10" fill="#002395" /><path d="M0 0l13 8h17v4H13L0 20z" fill="#fff" /><path d="M0 0l12 8.5h18v3H12L0 20z" fill="#007a4d" /><path d="M0 2v16l10-8z" fill="#ffb612" /><path d="M0 4v12l7.5-6z" fill="#000" /></>;
    default: return null;
  }
}

export default function Drapeau({ nationalite }: { nationalite: string }) {
  const code = nationalite.trim().toUpperCase() || "MDG";
  const flag = dessin(aliases[code] ?? code);
  return <span title={code} aria-label={`Nationalité : ${code}`} role="img" className="inline-flex items-center justify-center">
    {flag
      ? <svg aria-hidden="true" viewBox="0 0 30 20" className="h-4 w-6 rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.15)]">{flag}</svg>
      : <span aria-hidden="true" className="rounded border border-stone-300 px-1 text-[10px] font-semibold text-stone-600">{code}</span>}
  </span>;
}
