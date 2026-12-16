"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  ACTIVE_HOTEL_GLOBAL_VALUE,
  type ActiveHotelOption,
} from "@hotel/shared";

type ActiveHotelSelectorProps = {
  options: ActiveHotelOption[];
  initialHotelId: string | null;
  onChangeAction: (formData: FormData) => Promise<void>;
};

export function ActiveHotelContext(props: ActiveHotelSelectorProps) {
  const activeLabel =
    props.options.find((option) => option.hotelId === props.initialHotelId)
      ?.label || "Hotel não definido";

  return (
    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm text-ink-muted">
      <span className="whitespace-nowrap">
        Hotel ativo:{" "}
        <strong className="font-semibold text-ink">{activeLabel}</strong>
      </span>
      {props.options.length > 1 ? <ActiveHotelSelector {...props} /> : null}
    </div>
  );
}

function toSelectValue(hotelId: string | null): string {
  return hotelId || ACTIVE_HOTEL_GLOBAL_VALUE;
}

function fromSelectValue(value: string): string | null {
  return value === ACTIVE_HOTEL_GLOBAL_VALUE ? null : value;
}

export function ActiveHotelSelector({
  options,
  initialHotelId,
  onChangeAction,
}: ActiveHotelSelectorProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [value, setValue] = useState<string>(toSelectValue(initialHotelId));

  const normalizedOptions = useMemo(
    () =>
      options.map((option) => ({
        value: toSelectValue(option.hotelId),
        label: option.label,
      })),
    [options],
  );

  const handleChange = (nextValue: string) => {
    setValue(nextValue);

    startTransition(async () => {
      const formData = new FormData();
      formData.set("hotelId", toSelectValue(fromSelectValue(nextValue)));
      await onChangeAction(formData);
      router.refresh();
    });
  };

  return (
    <label className="inline-flex items-center gap-2 text-sm text-ink-muted">
      Trocar hotel
      <select
        name="hotelId"
        value={value}
        disabled={isPending}
        onChange={(event) => handleChange(event.target.value)}
        className={`min-h-[2.25rem] min-w-[11rem] max-w-[16rem] rounded-control border border-line-strong bg-surface px-2.5 py-1.5 text-sm text-ink ${
          isPending ? "cursor-wait" : "cursor-pointer"
        }`}
      >
        {normalizedOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
