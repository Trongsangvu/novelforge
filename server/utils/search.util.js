export const buildInsensitiveSearch = (fields, query) => {
  if (!query) {
    return undefined;
  }

  return {
    OR: fields.map((field) => ({
      [field]: {
        contains: query,
        mode: "insensitive",
      },
    })),
  };
};
