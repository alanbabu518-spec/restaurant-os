import { getAIInsights } from "./ai.service.js";

export const getInsights = async (req, res, next) => {
  try {
    const data = await getAIInsights(req.user.restaurantId);

    res.status(200).json({
      success: true,
      message: "AI insights generated successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};
