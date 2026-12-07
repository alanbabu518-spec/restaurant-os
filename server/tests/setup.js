import dotenv from "dotenv";

dotenv.config({
  path: ".env.test",
  override: true,
});

if (!process.env.DATABASE_URL?.includes("restaurant_os_test")) {
  throw new Error("Tests must use the restaurant_os_test database!");
}

if (!process.env.JWT_SECRET) {
  throw new Error("Test JWT_SECRET is missing!");
}
