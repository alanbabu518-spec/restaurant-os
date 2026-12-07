import { ROLE_PERMISSIONS } from "../config/rolePermissions.js";

const authorizePermission = (permission) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const allowedRoles = ROLE_PERMISSIONS[permission];

    if (!allowedRoles) {
      return res.status(500).json({
        success: false,
        message: "Permission configuration not found",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Access denied: insufficient permissions",
      });
    }

    next();
  };
};

export default authorizePermission;
