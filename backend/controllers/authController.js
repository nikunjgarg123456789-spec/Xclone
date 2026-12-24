import User from "../models/User.js";
import { createPasswordRecord, verifyPassword } from "../utils/password.js";

// POST /api/auth/signup
export async function signup(req, res) {
  try {
    const {
      name,
      username,
      handle,
      password,
    } = req.body || {};

    // Validate input types
    if (
      typeof name !== "string" ||
      typeof username !== "string" ||
      typeof handle !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "All fields are required and must be valid text.",
      });
    }

    // Normalize account details
    const cleanName = name.trim();
    const cleanUsername = username.trim().toLowerCase();
    const cleanHandle = handle.trim().toLowerCase();

    // Check required fields
    if (!cleanName || !cleanUsername || !cleanHandle || !password) {
      return res.status(400).json({
        message: "All fields are required.",
      });
    }

    // Validate name
    if (cleanName.length > 50) {
      return res.status(400).json({
        message: "Name cannot exceed 50 characters.",
      });
    }

    // Validate username
    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      return res.status(400).json({
        message: "Username must contain 3-20 letters, numbers or underscores.",
      });
    }

    // Validate handle
    const normalizedHandle = cleanHandle.startsWith("@")
      ? cleanHandle
      : `@${cleanHandle}`;

    if (!/^@[a-z0-9_]{3,20}$/.test(normalizedHandle)) {
      return res.status(400).json({
        message: "Enter a valid handle.",
      });
    }

    // Validate password
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        message: "Password must contain 8-128 characters.",
      });
    }

    // Check duplicate accounts
    const existingUser = await User.findOne({
      $or: [
        { username: cleanUsername },
        { handle: normalizedHandle },
      ],
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Username or handle already exists.",
      });
    }

    // Create user
    const newUser = await User.create({
      name: cleanName,
      username: cleanUsername,
      handle: normalizedHandle,
      password: await createPasswordRecord(password),
    });

    return res.status(201).json({
      message: "Account created successfully",
      user: {
        id: newUser._id,
        name: newUser.name,
        username: newUser.username,
        handle: newUser.handle,
      },
    });

  } catch (error) {
    console.error("Signup error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Username or handle already exists.",
      });
    }

    return res.status(500).json({
      message: "Could not create account",
    });
  }
}


// POST /api/auth/login
export async function login(req, res) {
  try {
    const { username, password } = req.body || {};

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password ||
      password.length > 128
    ) {
      return res.status(400).json({
        message: "Enter a valid username and password.",
      });
    }

    // Normalize username
    const cleanUsername = username.trim().toLowerCase();

    const normalizedHandle = cleanUsername.startsWith("@")
      ? cleanUsername
      : `@${cleanUsername}`;

    // Find user by username or handle
    const user = await User.findOne({
      $or: [
        { username: cleanUsername },
        { handle: normalizedHandle },
      ],
    });

    if (!user) {
      return res.status(401).json({
        message: "Invalid username or password",
      });
    }

    // Verify password
    const isPasswordCorrect = await verifyPassword(
      password,
      user.password,
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        message: "Invalid username or password",
      });
    }

    return res.status(200).json({
      message: "Login successful",
      user: {
        id: user._id,
        name: user.name,
        username: user.username,
        handle: user.handle,
        onboarded: user.onboarded,
      },
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Could not log in",
    });
  }
}


// GET /api/auth/me
export async function getCurrentUser(req, res) {
  try {
    const userId = req.headers["x-user-id"];

    if (!userId) {
      return res.status(401).json({
        message: "User ID is required",
      });
    }

    const user = await User.findById(userId).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json({
      user,
    });
  } catch {
    res.status(400).json({
      message: "Invalid user ID",
    });
  }
}
