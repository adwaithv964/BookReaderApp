export type AppEnvironment = 'development' | 'staging' | 'production' | 'test';

export const APP_VERSION = '0.1.0';

export interface AppConfig {
  readonly appName: string;
  readonly appVersion: string;
  readonly environment: AppEnvironment;
}

const VALID_ENVIRONMENTS = new Set<AppEnvironment>([
  'development',
  'staging',
  'production',
  'test',
]);

function resolveEnvironment(rawValue: string | undefined): AppEnvironment {
  if (rawValue && VALID_ENVIRONMENTS.has(rawValue as AppEnvironment)) {
    return rawValue as AppEnvironment;
  }
  return import.meta.env.MODE === 'production' ? 'production' : 'development';
}

export function getAppConfig(): AppConfig {
  const rawName = import.meta.env.VITE_APP_NAME?.trim();
  return {
    appName: rawName && rawName.length > 0 ? rawName : 'e-BookReader',
    appVersion: APP_VERSION,
    environment: resolveEnvironment(import.meta.env.VITE_APP_ENV),
  };
}
