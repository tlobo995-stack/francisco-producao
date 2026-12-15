export function Icone({ nome }: { nome: "panela" | "perda" | "contagem" | "consulta" | "ajustes" | "voltar" | "entrar" }) {
  const comum = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (nome === "voltar") {
    return (
      <svg {...comum}>
        <path d="M15 6 9 12l6 6" />
      </svg>
    );
  }
  if (nome === "panela") {
    return (
      <svg {...comum}>
        <path d="M6 10h12v6a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" />
        <path d="M8 10V8a4 4 0 0 1 8 0v2" />
        <path d="M4 12h2M18 12h2" />
      </svg>
    );
  }
  if (nome === "perda") {
    return (
      <svg {...comum}>
        <path d="M12 4 3.5 19h17z" />
        <path d="M12 9v5" />
        <path d="M12 16.5h.01" />
      </svg>
    );
  }
  if (nome === "contagem") {
    return (
      <svg {...comum}>
        <path d="M8 4h8v16H8z" />
        <path d="M10 8h4M10 12h4M10 16h2" />
      </svg>
    );
  }
  if (nome === "consulta") {
    return (
      <svg {...comum}>
        <circle cx="11" cy="11" r="6" />
        <path d="m16 16 4 4" />
      </svg>
    );
  }
  if (nome === "entrar") {
    return (
      <svg {...comum}>
        <rect x="5" y="10" width="14" height="10" rx="2" />
        <path d="M8 10V8a4 4 0 0 1 8 0v2" />
      </svg>
    );
  }
  return (
    <svg {...comum}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
    </svg>
  );
}
