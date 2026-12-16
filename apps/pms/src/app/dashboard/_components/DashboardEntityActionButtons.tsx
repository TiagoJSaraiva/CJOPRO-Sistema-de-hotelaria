"use client";

import Link from "next/link";

type DashboardEntityActionButtonsProps = {
  canRead: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  isViewing: boolean;
  isEditing: boolean;
  viewHref: string;
  editHref: string;
  deleteId: string;
  deleteAction: (payload: FormData) => void | Promise<void>;
  editDisabled?: boolean;
  editDisabledTitle?: string;
  deleteDisabled?: boolean;
  deleteDisabledTitle?: string;
  deleteLabel?: string;
};

const baseButtonClassName = "pms-button-sm";

export function DashboardEntityActionButtons({
  canRead,
  canUpdate,
  canDelete,
  isViewing,
  isEditing,
  viewHref,
  editHref,
  deleteId,
  deleteAction,
  editDisabled = false,
  editDisabledTitle,
  deleteDisabled = false,
  deleteDisabledTitle,
  deleteLabel = "Apagar dados",
}: DashboardEntityActionButtonsProps) {
  return (
    <>
      {canRead ? (
        <Link
          href={viewHref}
          scroll={false}
          aria-current={isViewing ? "true" : undefined}
          className={`${baseButtonClassName} ${
            isViewing
              ? "pms-button-secondary border-lobby bg-lobby-soft"
              : "pms-button-secondary"
          }`}
        >
          Visualizar dados
        </Link>
      ) : null}

      {canUpdate && !editDisabled ? (
        <Link
          href={editHref}
          scroll={false}
          aria-current={isEditing ? "true" : undefined}
          className={`${baseButtonClassName} ${
            isEditing
              ? "pms-button-secondary border-lobby bg-lobby-soft"
              : "pms-button-secondary"
          }`}
        >
          Editar dados
        </Link>
      ) : null}

      {canUpdate && editDisabled ? (
        <button
          type="button"
          disabled
          title={editDisabledTitle}
          className={`${baseButtonClassName} pms-button-secondary`}
        >
          Editar dados
        </button>
      ) : null}

      {canDelete && !deleteDisabled ? (
        <form action={deleteAction}>
          <input type="hidden" name="id" value={deleteId} />
          <button
            type="submit"
            className={`${baseButtonClassName} pms-button-danger`}
          >
            {deleteLabel}
          </button>
        </form>
      ) : null}

      {canDelete && deleteDisabled ? (
        <button
          type="button"
          disabled
          title={deleteDisabledTitle}
          className={`${baseButtonClassName} pms-button-danger`}
        >
          {deleteLabel}
        </button>
      ) : null}
    </>
  );
}
