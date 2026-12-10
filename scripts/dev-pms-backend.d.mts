export function resolveBackendConfiguration(
  directory?: string,
  environment?: Record<string, string | undefined>,
): Record<string, string | undefined>;
export function backendConfigurationErrors(
  configured: Record<string, string | undefined>,
): string[];
