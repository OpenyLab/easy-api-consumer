import { camelToSnake } from "./camelToSnake.ts";
import { transformKeys } from "./transformKeys.ts";

export function toSnakeCase<T = unknown>(obj: T): T {
    return transformKeys(obj, camelToSnake) as T;
}