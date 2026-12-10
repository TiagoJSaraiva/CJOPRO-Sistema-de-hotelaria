export function resolveBackendConfiguration(
  directory?: string,
  environment?: Record<string, string | undefined>,
): Record<string, string | undefined>;
export function backendConfigurationErrors(
  configured: Record<string, string | undefined>,
): string[];
export const DEV_SERVICES: readonly {
  readonly name: string;
  readonly port: number;
  readonly readiness: string;
}[];
export function bookingEngineEnvironment(
  backendConfigured: Record<string, string | undefined>,
  environment?: Record<string, string | undefined>,
): Record<string, string | undefined>;
