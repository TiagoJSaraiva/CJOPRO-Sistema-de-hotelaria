import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PERMISSIONS, OPERATIONAL_PENDING_PERMISSIONS } from "@hotel/shared";
import type { ReactNode } from "react";
import { getUserFromSession } from "../../lib/auth";
import {
  getActiveHotelCookieValue,
  listActiveHotelOptions,
  resolveActiveHotelForUser,
} from "../../lib/activeHotel";
import { logoutAction, setActiveHotelAction } from "./actions";
import { ActiveHotelContext } from "./_components/ActiveHotelSelector";
import { DashboardShell } from "./_components/DashboardShell";
import {
  buildNavigation,
  SIDEBAR_COLLAPSED,
  SIDEBAR_COOKIE,
} from "./_components/navigation";
import { HotelTimeZoneProvider } from "./_components/HotelTimeZone";
import { resolveHotelTimeZone } from "../../lib/hotelClock";
import { getRoomsAccess } from "./rooms/access";
import { getMaintenanceAccess } from "./maintenance/access";
import { getMaintenanceNotificationSummary } from "../../lib/adminApi";

const NAME_CONNECTORS = new Set(["da", "de", "do", "das", "dos", "e"]);

function formatUserDisplayName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length <= 2) {
    return name;
  }

  const firstName = parts[0];
  const lastName = parts[parts.length - 1];
  const middleNames = parts
    .slice(1, -1)
    .filter((part) => !NAME_CONNECTORS.has(part.toLowerCase()));

  if (!middleNames.length) {
    return `${firstName} ${lastName}`;
  }

  const abbreviatedMiddle = middleNames
    .map((part) => `${part.charAt(0).toUpperCase()}.`)
    .join(" ");
  return `${firstName} ${abbreviatedMiddle} ${lastName}`;
}

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getUserFromSession();

  if (!user) {
    redirect("/login");
  }

  const roomsAccess = getRoomsAccess(user);
  const maintenanceAccess = getMaintenanceAccess(user);

  const moduleEntryAccess: Record<string, boolean> = {
    "/dashboard/hotels":
      user.permissions.includes(PERMISSIONS.HOTEL_READ) ||
      user.permissions.includes(PERMISSIONS.HOTEL_CREATE),
    "/dashboard/rooms": roomsAccess.canRead || roomsAccess.canCreate,
    "/dashboard/customers":
      user.permissions.includes(PERMISSIONS.CUSTOMER_READ) ||
      user.permissions.includes(PERMISSIONS.CUSTOMER_CREATE),
    "/dashboard/reservations": user.permissions.includes(
      PERMISSIONS.RESERVATIONS_CALENDAR_ACCESS,
    ),
    "/dashboard/transactions":
      user.permissions.includes(PERMISSIONS.TRANSACTION_READ) ||
      user.permissions.includes(PERMISSIONS.TRANSACTION_CREATE),
    "/dashboard/products":
      user.permissions.includes(PERMISSIONS.PRODUCT_READ) ||
      user.permissions.includes(PERMISSIONS.PRODUCT_CREATE),
    "/dashboard/consumption":
      user.permissions.includes(PERMISSIONS.CONSUMPTION_POST) ||
      user.permissions.includes(PERMISSIONS.CONSUMPTION_READ) ||
      user.permissions.includes(PERMISSIONS.CONSUMPTION_SETTINGS_MANAGE) ||
      user.permissions.includes(PERMISSIONS.COMMERCIAL_PARTNERS_READ) ||
      user.permissions.includes(PERMISSIONS.CONSUMPTION_ANALYTICS_READ) ||
      user.permissions.includes(PERMISSIONS.PARTNER_SETTLEMENTS_READ) ||
      user.permissions.includes(PERMISSIONS.PARTNER_SETTLEMENTS_PREPARE) ||
      user.permissions.includes(PERMISSIONS.PARTNER_SETTLEMENTS_APPROVE) ||
      user.permissions.includes(PERMISSIONS.PARTNER_SETTLEMENTS_SETTLE) ||
      user.permissions.includes(PERMISSIONS.PARTNER_DISPUTES_MANAGE),
    "/dashboard/inventory":
      user.permissions.includes(PERMISSIONS.INVENTORY_READ) ||
      user.permissions.includes(PERMISSIONS.INVENTORY_SETTINGS_MANAGE) ||
      user.permissions.includes(PERMISSIONS.INVENTORY_MOVEMENTS_POST) ||
      user.permissions.includes(PERMISSIONS.INVENTORY_COUNTS_PERFORM) ||
      user.permissions.includes(PERMISSIONS.INVENTORY_LOTS_MANAGE) ||
      user.permissions.includes(PERMISSIONS.MINIBAR_COMPOSITIONS_MANAGE) ||
      user.permissions.includes(PERMISSIONS.MINIBAR_REPLENISHMENT_EXECUTE),
    "/dashboard/procurement": user.permissions.includes(
      PERMISSIONS.PROCUREMENT_READ,
    ),
    "/dashboard/organizations": user.permissions.includes(
      PERMISSIONS.BUSINESS_ORGANIZATIONS_READ,
    ),
    "/dashboard/cash": user.permissions.includes(
      PERMISSIONS.CASH_MANAGEMENT_READ,
    ),
    "/dashboard/seasons":
      user.permissions.includes(PERMISSIONS.SEASON_READ) ||
      user.permissions.includes(PERMISSIONS.SEASON_CREATE),
    "/dashboard/season-room-rates":
      user.permissions.includes(PERMISSIONS.SEASON_ROOM_RATE_READ) ||
      user.permissions.includes(PERMISSIONS.SEASON_ROOM_RATE_CREATE),
    "/dashboard/users":
      user.permissions.includes(PERMISSIONS.USER_READ) ||
      user.permissions.includes(PERMISSIONS.USER_CREATE),
    "/dashboard/roles":
      user.permissions.includes(PERMISSIONS.ROLE_READ) ||
      user.permissions.includes(PERMISSIONS.ROLE_CREATE),
    "/dashboard/permissions":
      user.permissions.includes(PERMISSIONS.PERMISSION_READ) ||
      user.permissions.includes(PERMISSIONS.PERMISSION_CREATE),
    "/dashboard/maintenance": maintenanceAccess.canEnter,
    "/dashboard/governance": user.permissions.includes(
      PERMISSIONS.GOVERNANCE_READ,
    ),
    "/dashboard/training":
      process.env.LOCAL_TRAINING_ENABLED === "true" &&
      user.permissions.includes(PERMISSIONS.TRAINING_ENVIRONMENT_MANAGE),
  };

  const navigation = buildNavigation({
    ...moduleEntryAccess,
    "/dashboard": true,
    "/dashboard/pending": OPERATIONAL_PENDING_PERMISSIONS.some((permission) =>
      user.permissions.includes(permission),
    ),
  });
  const userDisplayName = formatUserDisplayName(user.name);
  const activeHotelOptions = listActiveHotelOptions(user);
  const preferredHotelId = await getActiveHotelCookieValue();
  const activeHotelId = resolveActiveHotelForUser(user, preferredHotelId);
  const hotelTimeZone = await resolveHotelTimeZone(activeHotelId);
  const maintenanceNotifications =
    maintenanceAccess.canEnter && activeHotelId
      ? await getMaintenanceNotificationSummary().catch(() => ({ unread: 0 }))
      : { unread: 0 };
  const cookieStore = await cookies();
  const sidebarCollapsed =
    cookieStore.get(SIDEBAR_COOKIE)?.value === SIDEBAR_COLLAPSED;
  const unreadAlerts = maintenanceNotifications.unread;

  return (
    <DashboardShell
      navigation={navigation}
      initialCollapsed={sidebarCollapsed}
      headerContent={
        <>
          {maintenanceAccess.canEnter ? (
            <Link
              href="/dashboard/maintenance/notifications"
              aria-label={`Notificações de manutenção: ${unreadAlerts} não lidas`}
              className="pms-button-quiet gap-1.5 px-2.5"
            >
              Alertas
              {unreadAlerts ? (
                <span className="inline-flex min-w-[1.375rem] justify-center rounded-full bg-danger px-1.5 text-xs font-bold leading-[1.375rem] text-white">
                  {unreadAlerts}
                </span>
              ) : null}
            </Link>
          ) : null}
          <ActiveHotelContext
            options={activeHotelOptions}
            initialHotelId={activeHotelId}
            onChangeAction={setActiveHotelAction}
          />
          <div className="flex items-center gap-1 border-l border-line pl-3">
            <span className="max-w-[11rem] truncate whitespace-nowrap px-1 font-medium">
              {userDisplayName}
            </span>
            <form action={logoutAction}>
              <button type="submit" className="pms-button-quiet px-2.5">
                Sair
              </button>
            </form>
          </div>
        </>
      }
    >
      <HotelTimeZoneProvider timeZone={hotelTimeZone}>
        {children}
      </HotelTimeZoneProvider>
    </DashboardShell>
  );
}
