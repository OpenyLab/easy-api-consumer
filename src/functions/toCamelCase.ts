import { snakeToCamel } from "./snakeToCamel.ts";
import { transformKeys } from "./transformKeys.ts";

export function toCamelCase<T = unknown>(obj: T): T {
    return transformKeys(obj, snakeToCamel) as T;
}
