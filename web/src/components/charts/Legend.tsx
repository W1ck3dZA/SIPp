/** Which colour is which series, shown with a line key like the marks it names. */
export function Legend({ items }: { items: { name: string; color: string }[] }) {
  return (
    <ul className="ch-legend">
      {items.map((i) => (
        <li key={i.name}>
          <i className="ch-key" style={{ background: i.color }} aria-hidden="true" />
          {i.name}
        </li>
      ))}
    </ul>
  );
}
