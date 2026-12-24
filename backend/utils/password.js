import crypto from "crypto";

// Generate password hash
export const hashPassword = (password, salt) => {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) return reject(error);

      resolve(derivedKey.toString("hex"));
    });
  });
};

// Stored passwords look like "<salt>:<hash>".
export const createPasswordRecord = async (password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const hashedPassword = await hashPassword(password, salt);

  return `${salt}:${hashedPassword}`;
};

export const verifyPassword = async (password, storedPassword) => {
  if (
    typeof password !== "string" ||
    typeof storedPassword !== "string"
  ) {
    return false;
  }

  const parts = storedPassword.split(":");

  if (parts.length !== 2) {
    return false;
  }

  const [salt, originalHash] = parts;

  // Validate the expected salt and hash formats
  if (
    !/^[a-f0-9]{32}$/i.test(salt) ||
    !/^[a-f0-9]{128}$/i.test(originalHash)
  ) {
    return false;
  }

  const hashedPassword = await hashPassword(password, salt);

  const storedBuffer = Buffer.from(originalHash, "hex");
  const hashedBuffer = Buffer.from(hashedPassword, "hex");

  if (storedBuffer.length !== hashedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(hashedBuffer, storedBuffer);
};
