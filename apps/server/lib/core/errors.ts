export type HttpStatus = 400 | 401 | 403 | 404 | 409 | 422 | 500 | 503;

/** Error yang aman ditampilkan ke client. Error lain dianggap bug dan menjadi 500 generik. */
export class AppError extends Error {
    constructor(
        readonly status: HttpStatus,
        message: string,
        readonly details?: unknown,
    ) {
        super(message);
        this.name = new.target.name;
    }
}

export class BadRequestError extends AppError {
    constructor(message = "Bad request", details?: unknown) {
        super(400, message, details);
    }
}

export class UnauthorizedError extends AppError {
    constructor(message = "Unauthorized") {
        super(401, message);
    }
}

export class NotFoundError extends AppError {
    constructor(message = "Not found") {
        super(404, message);
    }
}

export class ConflictError extends AppError {
    constructor(message = "Conflict", details?: unknown) {
        super(409, message, details);
    }
}

export class UnprocessableError extends AppError {
    constructor(message = "Unprocessable entity", details?: unknown) {
        super(422, message, details);
    }
}

export class ServiceUnavailableError extends AppError {
    constructor(message = "Service unavailable") {
        super(503, message);
    }
}
