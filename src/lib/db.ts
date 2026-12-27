import { neon } from '@neondatabase/serverless';
import { getCloudflareContext } from '@opennextjs/cloudflare';

async function getDbUrl(): Promise<string> {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  try {
    const ctx = await getCloudflareContext({ async: true });
    const cfEnv = ctx?.env as Record<string, string | undefined>;
    if (cfEnv?.DATABASE_URL) {
      return cfEnv.DATABASE_URL;
    }
  } catch {
    // Fallback when running locally outside Cloudflare
  }
  throw new Error('DATABASE_URL is not set in Cloudflare Runtime Variables');
}

export async function sql(strings: TemplateStringsArray, ...values: unknown[]) {
  const dbUrl = await getDbUrl();
  const queryFn = neon(dbUrl);
  return queryFn(strings, ...values);
}
