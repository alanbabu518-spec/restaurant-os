import api from "./api.js";

export const getStaff = async () => {
  const response = await api.get("/staff");
  return response.data.data;
};

export const getStaffById = async (id) => {
  const response = await api.get(`/staff/${id}`);
  return response.data.data;
};

export const createStaff = async (staffData) => {
  const response = await api.post("/staff", staffData);
  return response.data.data;
};

export const updateStaff = async (id, staffData) => {
  const response = await api.patch(`/staff/${id}`, staffData);
  return response.data.data;
};

export const deleteStaff = async (id) => {
  const response = await api.delete(`/staff/${id}`);
  return response.data;
};
