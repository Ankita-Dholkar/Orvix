
import { getAuth } from "firebase-admin/auth";
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { app } from "../config/firebase.js";


const cookieOptions = {
  httpOnly: true,
  secure: false,
  sameSite: "strict",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export const login = async (req, res) => {
  try {
    const firebaseToken = req.body?.token;

    if (typeof firebaseToken !== "string" || !firebaseToken.trim()) {
      return res.status(401).json({
        success: false,
        message: "Firebase ID token is required.",
      });
    }

    const decoded = await getAuth(app).verifyIdToken(firebaseToken);

    if (!decoded.uid || !decoded.email) {
      return res.status(401).json({
        success: false,
        message: "Invalid Firebase user information.",
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing.");
    }

    const user = await User.findOneAndUpdate(
      { firebaseUid: decoded.uid },
      {
        $set: {
          name: decoded.name || "User",
          email: decoded.email.toLowerCase(),
          profilePicture: decoded.picture || "",
        },
        $setOnInsert: {
          firebaseUid: decoded.uid,
        },
      },
      {
        returnDocument: "after",
        upsert: true,
        runValidators: true,
      }
    );

    const jwtToken = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.cookie("token", jwtToken, cookieOptions);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        profilePicture: user.profilePicture,
        credits: user.credits,
      },
    });
  } catch (error) {
    if (error.code?.startsWith?.("auth/") || error.code === "app/network-error") {
      const projectMismatch = /incorrect "(aud|iss)"/i.test(error.message);
      const unavailable = /network|ENOTFOUND|ECONN|ETIMEDOUT|key fetching/i.test(error.message)
        || ["app/network-error", "auth/internal-error", "auth/invalid-credential"].includes(error.code);
      console.error("Firebase verification failed:", error.code,
        projectMismatch ? "project mismatch" : unavailable ? "service unavailable" : "token rejected");
      if (unavailable) {
        return res.status(503).json({
          success: false,
          message: "Firebase sign-in is temporarily unavailable. Please try again.",
        });
      }
      return res.status(401).json({
        success: false,
        message: projectMismatch
          ? "Firebase project mismatch. Reload this page and sign in again."
          : "Google sign-in is invalid or expired. Please sign in again.",
      });
    }

    if (error.code === 11000) {
      console.error("Login failed on a unique index:", Object.keys(error.keyPattern ?? {}));
      return res.status(409).json({
        success: false,
        message: error.keyPattern?.email
          ? "This email is already linked to a different account. Contact support to recover it."
          : "Account registration conflict. Please try again or contact support.",
      });
    }

    console.error("Login error:", error.name, error.code);
    if (["MongoServerSelectionError", "MongooseServerSelectionError", "MongoNetworkError"].includes(error.name)) {
      return res.status(503).json({
        success: false,
        message: "Account database temporarily unavailable. Please try again.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Login failed.",
    });
  }
};

export const logOut = async (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
  });

  return res.status(200).json({
    success: true,
    message: "Logout successful.",
  });
};

export const me = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      user: {
        id: req.user._id,
        firebaseUid: req.user.firebaseUid,
        name: req.user.name,
        email: req.user.email,
        profilePicture: req.user.profilePicture,
        credits:req.user.credits
      },
    });
  } catch (error) {
    console.error("Me controller error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch user.",
    });
  }
};
