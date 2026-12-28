import "./RecordUI.css";

export function Metrics({ items }) {
  return <div className="sa-metrics">
    {items.map(([label, count]) => (
      <div key={label}><span>{label}</span><strong>{count}</strong></div>
    ))}
  </div>;
}

export function Person({ name }) {
  if (!name) return "—";
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("");
  return <span className="sa-person"><b aria-hidden="true">{initials.toUpperCase()}</b>{name}</span>;
}

export function Status({ value }) {
  if (!value) return "—";
  return <span className="sa-status" data-state={value.toUpperCase()}>{value.replaceAll("_", " ").toLowerCase()}</span>;
}
