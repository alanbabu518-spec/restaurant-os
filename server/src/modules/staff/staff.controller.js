import {
  createStaff,
  getAllStaff,
  getStaffById,
  updateStaff,
  deleteStaff,
} from "./staff.service.js";

// Create staff
export const createStaffController = async (req, res, next) => {
  try {
    const staff = await createStaff({
      ...req.body,
      restaurantId: req.user.restaurantId,
      actorRole: req.user.role,
    });

    return res.status(201).json({
      success: true,
      message: "Staff member created successfully",
      data: staff,
    });
  } catch (error) {
    next(error);
  }
};

// Get all staff
export const getAllStaffController = async (req, res, next) => {
  try {
    const staff = await getAllStaff(req.user.restaurantId);

    return res.status(200).json({
      success: true,
      data: staff,
    });
  } catch (error) {
    next(error);
  }
};

// Get staff by ID
export const getStaffByIdController = async (req, res, next) => {
  try {
    const staff = await getStaffById(req.params.id, req.user.restaurantId);

    return res.status(200).json({
      success: true,
      data: staff,
    });
  } catch (error) {
    next(error);
  }
};

// Update staff
export const updateStaffController = async (req, res, next) => {
  try {
    const staff = await updateStaff(
      req.params.id,
      req.user.restaurantId,
      req.body,
      req.user.role,
    );

    return res.status(200).json({
      success: true,
      message: "Staff member updated successfully",
      data: staff,
    });
  } catch (error) {
    next(error);
  }
};

// Delete staff
export const deleteStaffController = async (req, res, next) => {
  try {
    const result = await deleteStaff(
      req.params.id,
      req.user.restaurantId,
      req.user.id,
      req.user.role,
    );

    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};
