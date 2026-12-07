import { useEffect, useState } from "react";
import api from "./services/api";

function App() {
  const [message, setMessage] = useState("Connecting...");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await api.get("/health");
        setMessage(response.data.message);
      } catch (error) {
        setMessage("Backend connection failed!");
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    checkBackend();
  }, []);

  return (
    <div>
      <h1>RestaurantOS</h1>
      <h2>AI Powered Restaurant Management Platform</h2>

      <p>{loading ? "Checking backend..." : message}</p>
    </div>
  );
}

export default App;
