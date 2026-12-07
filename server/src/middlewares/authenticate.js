import jwt from "jsonwebtoken";

const authenticate = (req, res, next) => {
  try {
    // Read access token from HTTP-only cookie
    const accessToken = req.cookies?.accessToken;

    if (!accessToken) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    // Verify access token
    const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);

    // Validate token payload
    if (!decoded.sub || !decoded.restaurantId || !decoded.role) {
      return res.status(401).json({
        success: false,
        message: "Invalid token",
      });
    }

    // Attach authenticated user to request
    req.user = {
      id: decoded.sub,
      restaurantId: decoded.restaurantId,
      role: decoded.role,
    };

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired access token",
    });
  }
};

export default authenticate;
