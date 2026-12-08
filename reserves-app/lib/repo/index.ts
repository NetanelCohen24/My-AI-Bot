import type { Repository } from "./types";
import { DemoRepository } from "./demoRepo";
import { SupabaseRepository } from "./supabaseRepo";

export function supabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function createRepository(): Repository {
  if (supabaseConfigured()) {
    return new SupabaseRepository(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
    );
  }
  return new DemoRepository();
}

export type { Repository };
export { DemoRepository };
