import type { ClassEntity } from "../../types/class.types";
import { formatDate } from "../../utils/format";

export function ClassStatusBadge({ status, openingDate }: Pick<ClassEntity, "status" | "openingDate">) {
  const [tone, label] = {
    ACTIVE: ["success", "Đang mở"],
    UPCOMING: ["warning", "Chuẩn bị khai giảng"],
    CLOSED: ["danger", "Đã đóng"],
  }[status];
  return (
    <span className={`status-badge status-badge--${tone}`}>
      {label}{status === "UPCOMING" && openingDate && ` · ${formatDate(openingDate)}`}
    </span>
  );
}
