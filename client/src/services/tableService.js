import api from "./api.js";

// Get all tables
export const getTables = async () => {
  const response = await api.get("/tables");
  return response.data.data;
};

// Get table by ID
export const getTableById = async (id) => {
  const response = await api.get(`/tables/${id}`);
  return response.data.data;
};

// Create table
export const createTable = async (tableData) => {
  const response = await api.post("/tables", tableData);
  return response.data;
};

// Update table
export const updateTable = async (id, tableData) => {
  const response = await api.patch(`/tables/${id}`, tableData);
  return response.data;
};

// Delete table
export const deleteTable = async (id) => {
  const response = await api.delete(`/tables/${id}`);
  return response.data;
};
