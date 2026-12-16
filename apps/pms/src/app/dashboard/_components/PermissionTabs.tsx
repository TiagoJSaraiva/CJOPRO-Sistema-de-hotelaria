import Link from "next/link";
import {
  shouldRenderEntityTabs,
  type DashboardEntityTabItem,
} from "./DashboardEntityTabsLayout";

export type PermissionTabItem = DashboardEntityTabItem;

type PermissionTabsProps = {
  activeKey: string;
  items: PermissionTabItem[];
  className?: string;
};

export function PermissionTabs({
  activeKey,
  items,
  className,
}: PermissionTabsProps) {
  if (!shouldRenderEntityTabs(items)) {
    return null;
  }

  return (
    <nav
      aria-label="Seções do módulo"
      className={`pms-tabs${className ? ` ${className}` : ""}`}
    >
      {items
        .filter((item) => item.isVisible)
        .map((item) => {
          const isActive = item.key === activeKey;

          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className="pms-tab"
            >
              {item.label}
            </Link>
          );
        })}
    </nav>
  );
}
