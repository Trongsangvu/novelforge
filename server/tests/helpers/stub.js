import { mock } from "node:test";

const restores = [];

/** Replaces `target[name]` with a mock until `restoreAll()` (Prisma delegates are proxies, so mock.method cannot be used). */
export const replace = (target, name, impl) => {
  const original = target[name];
  const fn = mock.fn(impl);
  target[name] = fn;
  restores.push(() => {
    target[name] = original;
  });
  return fn;
};

export const restoreAll = () => {
  while (restores.length) restores.pop()();
};
