import * as service from "./dashboard.service.js";

export const getDashboard = async (req, res, next) => {
  try {
    const data = await service.getDashboard(req.user.restaurantId);

    res.status(200).json({
      success: true,
      message: "Dashboard data retrieved successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};
