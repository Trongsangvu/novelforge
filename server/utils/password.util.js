import argon2 from "argon2";

// Argon2id with the OWASP baseline settings.
const options = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export const hashPassword = (password) => argon2.hash(password, options);

export const verifyPassword = async (hash, password) => {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false; // malformed stored hash
  }
};

// Used when the email does not exist, so the response takes as long as a real check.
let dummyHash;
export const verifyDummyPassword = async (password) => {
  dummyHash ??= hashPassword("dummy-password");
  await verifyPassword(await dummyHash, password);
};
