import {
  createTable,
  getAllTables,
  getTableById,
  updateTable,
  deleteTable,
} from "./tables.service.js";

// CREATE TABLE
export const createTableController = async (req, res, next) => {
  try {
    const table = await createTable({
      ...req.body,
      restaurantId: req.user.restaurantId,
    });

    res.status(201).json({
      success: true,
      message: "Table created successfully",
      data: table,
    });
  } catch (error) {
    next(error);
  }
};

// GET ALL TABLES
export const getAllTablesController = async (req, res, next) => {
  try {
    const tables = await getAllTables(req.user.restaurantId);

    res.status(200).json({
      success: true,
      data: tables,
    });
  } catch (error) {
    next(error);
  }
};

// GET TABLE BY ID
export const getTableByIdController = async (req, res, next) => {
  try {
    const table = await getTableById(req.params.id, req.user.restaurantId);

    res.status(200).json({
      success: true,
      data: table,
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE TABLE
export const updateTableController = async (req, res, next) => {
  try {
    const table = await updateTable(
      req.params.id,
      req.user.restaurantId,
      req.body,
    );

    res.status(200).json({
      success: true,
      message: "Table updated successfully",
      data: table,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE TABLE
export const deleteTableController = async (req, res, next) => {
  try {
    const result = await deleteTable(req.params.id, req.user.restaurantId);

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};
