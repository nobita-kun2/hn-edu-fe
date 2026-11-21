import { useId, type ReactNode, type TableHTMLAttributes } from "react";

interface DataTableProps extends TableHTMLAttributes<HTMLTableElement> {
  caption: ReactNode;
}

export function DataTable({ caption, children, ...props }: DataTableProps) {
  const id = useId();
  return (
    <div className="accessible-table-scroll" tabIndex={0} role="region" aria-labelledby={id}>
      <table {...props}>
        <caption id={id} className="visually-hidden">{caption}</caption>
        {children}
      </table>
    </div>
  );
}
