import jwt from "jsonwebtoken";

const authenticate = (req, res, next) => {
  try {
    const accessToken = req.cookies?.accessToken;

    if (!accessToken) {
      return res
        .status(401)
        .json({ success: false, message: "Authentication required" });
    }

    const decoded = jwt.verify(accessToken, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (!decoded.sub || !decoded.restaurantId || !decoded.role) {
      return res.status(401).json({ success: false, message: "Invalid token" });
    }

    req.user = {
      id: decoded.sub,
      restaurantId: decoded.restaurantId,
      role: decoded.role,
    };

    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired access token",
    });
  }
};

export default authenticate;
