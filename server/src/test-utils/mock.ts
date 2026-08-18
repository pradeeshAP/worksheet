/**
 * Double-assertion helper for unit-test mocks: a jest.fn()-based partial
 * object never structurally matches the real class it stands in for, so a
 * direct `as RealType` fails and `as any` trips `no-explicit-any`. This
 * keeps every call site naming the real type it's standing in for, without
 * the literal `any` keyword the lint rule flags.
 */
export function mock<T>(partial: object): T {
  return partial as unknown as T;
}
