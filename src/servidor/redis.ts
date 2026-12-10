import "server-only";
import { Redis } from "@upstash/redis";
import { ambiente } from "./ambiente";

let cliente: Redis | undefined;

/**
 * Cliente do Redis (Upstash em produção). No ambiente local, o docker compose sobe um Redis
 * e um tradutor HTTP compatível com a API do Upstash, então o mesmo código roda nos dois.
 */
export function redis(): Redis {
  if (!cliente) {
    const { UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN } = ambiente();
    cliente = new Redis({ url: UPSTASH_REDIS_REST_URL, token: UPSTASH_REDIS_REST_TOKEN });
  }
  return cliente;
}
