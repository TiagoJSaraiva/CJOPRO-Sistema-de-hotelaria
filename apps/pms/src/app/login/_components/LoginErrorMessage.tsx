"use client";

import { AUTH_ERROR_MESSAGE, LOGIN_PAGE_ERROR_PARAM } from "@hotel/shared";
import { useSearchParams } from "next/navigation";

const errorMessages: Record<string, string> = {
  [LOGIN_PAGE_ERROR_PARAM.MISSING_FIELDS]:
    AUTH_ERROR_MESSAGE.AUTH_MISSING_FIELDS,
  [LOGIN_PAGE_ERROR_PARAM.INVALID_CREDENTIALS]:
    AUTH_ERROR_MESSAGE.AUTH_INVALID_CREDENTIALS,
  [LOGIN_PAGE_ERROR_PARAM.SESSION_TOO_LARGE]:
    "Não foi possível iniciar sua sessão. Entre em contato com o administrador para revisar seus acessos.",
};

export function LoginErrorMessage() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error");

  if (!error || !errorMessages[error]) {
    return null;
  }

  return (
    <p role="alert" className="pms-alert-error mb-5">
      {errorMessages[error]}
    </p>
  );
}
