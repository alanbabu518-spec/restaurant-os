const errorHandler = (error, req, res, next) => {
  console.error(error);

  // Handle duplicate unique values from Prisma
  if (error.code === "P2002") {
    return res.status(409).json({
      success: false,
      message: "This record already exists",
    });
  }

  // Handle invalid JSON
  if (error instanceof SyntaxError && error.status === 400) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON format",
    });
  }

  // Handle application errors
  const statusCode = error.statusCode || 500;

  return res.status(statusCode).json({
    success: false,
    message: statusCode === 500 ? "Internal server error" : error.message,
  });
};

export default errorHandler;
