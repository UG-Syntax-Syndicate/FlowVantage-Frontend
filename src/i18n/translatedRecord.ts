import i18n from '.'

/**
 * A label map whose values are translated on every read, so module-level
 * constants such as `MOVEMENT_KIND_LABELS[kind]` follow the current UI
 * language without each consumer calling `t()` itself.
 */
export function translatedRecord<K extends string>(keys: Record<K, string>): Readonly<Record<K, string>> {
  const record = {} as Record<K, string>
  for (const name of Object.keys(keys) as K[]) {
    Object.defineProperty(record, name, { enumerable: true, get: () => i18n.t(keys[name] as string) })
  }
  return record
}
