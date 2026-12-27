export function notFound(request, response) {
  response.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Route not found",
      details: {},
      requestId: request.requestId
    }
  });
}

export function errorHandler(error, request, response, next) {
  void next;
  const status = error.status || (error.name === "ZodError" ? 400 : 500);
  const code = error.code || (status === 400 ? "VALIDATION_ERROR" : "INTERNAL_ERROR");
  response.status(status).json({
    error: {
      code,
      message: status === 500 ? "Internal server error" : error.message,
      details: error.details || (error.issues ? error.issues : {}),
      requestId: request.requestId
    }
  });
}
