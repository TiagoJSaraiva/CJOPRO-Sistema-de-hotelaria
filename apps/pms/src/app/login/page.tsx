import { loginAction } from "./actions";
import { PendingSubmitButton } from "../_components/PendingSubmitButton";
import { LoginErrorMessage } from "./_components/LoginErrorMessage";
import { LOGIN_SUBMIT_BUTTON_PROPS } from "./submitButtonConfig";

export const dynamic = "force-static";

function Wordmark({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className="inline-flex items-baseline gap-2">
      <span
        className={`font-bold tracking-[-0.01em] ${size === "lg" ? "text-2xl" : "text-lg"}`}
      >
        Hotelaria
      </span>
      <span className="rounded-[3px] bg-brass px-1.5 py-px text-xs font-bold text-sidebar">
        PMS
      </span>
    </span>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-paper lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <section
        aria-hidden="true"
        className="relative hidden overflow-hidden bg-sidebar p-10 text-sidebar-text lg:flex lg:flex-col lg:justify-between"
      >
        <Wordmark size="lg" />
        {/* Etiqueta de chave de quarto, o objeto mais reconhecível de uma recepção. */}
        <svg
          viewBox="0 0 220 360"
          className="pointer-events-none absolute -right-10 top-1/2 h-[26rem] -translate-y-1/2 rotate-[14deg] text-brass-light/25"
        >
          <path
            d="M40 70 L110 10 L180 70 V330 a20 20 0 0 1 -20 20 H60 a20 20 0 0 1 -20 -20 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          />
          <circle
            cx="110"
            cy="70"
            r="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          />
          <text
            x="110"
            y="230"
            textAnchor="middle"
            fill="currentColor"
            fontSize="64"
            fontWeight="700"
          >
            214
          </text>
        </svg>
        <p className="relative m-0 max-w-[30ch] text-lg leading-snug text-sidebar-text/90">
          Reservas, quartos, consumo e caixa do hotel no mesmo painel.
        </p>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[24rem]">
          <div className="mb-8 text-ink lg:hidden">
            <Wordmark />
          </div>
          <h1 className="m-0 text-[1.75rem] font-semibold leading-tight">
            Entrar no PMS
          </h1>
          <p className="mb-6 mt-2 text-ink-muted">
            Use o email e a senha da sua conta no hotel.
          </p>

          <LoginErrorMessage />

          <form action={loginAction} className="grid gap-4">
            <label className="pms-field-label">
              <span>Email</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                className="pms-field-input"
              />
            </label>

            <label className="pms-field-label">
              <span>Senha</span>
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className="pms-field-input"
              />
            </label>

            <PendingSubmitButton {...LOGIN_SUBMIT_BUTTON_PROPS}>
              Entrar
            </PendingSubmitButton>
          </form>
        </div>
      </section>
    </main>
  );
}
