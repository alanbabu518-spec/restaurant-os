const errorHandler = (error, req, res, next) => {
  console.error(error);

  if (error.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      success: false,
      message: "Invoice file exceeds the 10 MB upload limit.",
    });
  }

  if (error.name === "MulterError") {
    return res.status(400).json({
      success: false,
      message: "Invalid invoice upload.",
    });
  }

  if (error.code === "P2002") {
    return res
      .status(409)
      .json({ success: false, message: "This record already exists" });
  }

  // Record is referenced by other data (orders, recipes, purchases...)
  if (error.code === "P2003") {
    return res.status(409).json({
      success: false,
      message:
        "This record is linked to other data and cannot be deleted or changed",
    });
  }

  if (error.code === "P2025") {
    return res
      .status(404)
      .json({ success: false, message: "Record not found" });
  }

  // Write conflict that survived the retries
  if (error.code === "P2034") {
    return res.status(409).json({
      success: false,
      message: "Another update was in progress. Please try again.",
    });
  }

  if (error instanceof SyntaxError && error.status === 400) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid JSON format" });
  }

  const statusCode = error.statusCode || 500;

  return res.status(statusCode).json({
    success: false,
    message: statusCode === 500 ? "Internal server error" : error.message,
  });
};

export default errorHandler;
