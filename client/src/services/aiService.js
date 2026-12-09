import api from "./api.js";

export const getAIInsights = async () => {
  const response = await api.get("/ai/insights");
  return response.data.data;
};