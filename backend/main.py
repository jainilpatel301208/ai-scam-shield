from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import settings
from routers.analyze import router as analyze_router
from routers.reports import router as reports_router
from routers.webhooks import router as webhooks_router
from utils.security import rate_limiter, verify_constant_time_secret

app = FastAPI(
    title=settings.app_name,
    description="Detect, Explain & Prevent Digital Scams",
    version="0.1.0",
)

extra_origins = [
    origin.strip().rstrip("/")
    for origin in settings.cors_allowed_origins.split(",")
    if origin.strip()
]
allowed_origins = sorted({settings.frontend_url.rstrip("/"), "http://127.0.0.1:5173", *extra_origins})

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=settings.cors_allow_extension_regex or None,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=[
        "Content-Type",
        "Authorization",
        "X-API-Key",
        "X-Telegram-Bot-Api-Secret-Token",
    ],
)


@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next):
    """Apply API key verification, sliding-window rate limits, and security headers."""
    path = request.url.path

    if request.method == "OPTIONS" or path == "/health":
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        return response

    # Optional API key protection for /api/* routes (webhooks use their own provider tokens)
    if settings.app_api_key and path.startswith("/api/") and not path.startswith("/api/webhooks/"):
        auth_header = request.headers.get("authorization") or ""
        bearer_token = (
            auth_header[7:].strip() if auth_header.lower().startswith("bearer ") else None
        )
        provided_key = request.headers.get("x-api-key") or bearer_token
        if not verify_constant_time_secret(provided_key, settings.app_api_key):
            return JSONResponse(
                status_code=401,
                content={"detail": "Invalid or missing API key."},
            )

    rate_limit_headers: dict[str, str] = {}
    if settings.rate_limit_enabled and path.startswith("/api/"):
        client_host = request.client.host if request.client else "unknown"
        is_analyze = path.startswith("/api/analyze/")
        bucket = f"{client_host}:{'analyze' if is_analyze else 'general'}"
        limit = (
            settings.rate_limit_analyze_requests
            if is_analyze
            else settings.rate_limit_requests
        )
        allowed, remaining, retry_after = rate_limiter.check_and_consume(
            key=bucket,
            limit=limit,
            window_seconds=settings.rate_limit_window_seconds,
        )
        rate_limit_headers = {
            "X-RateLimit-Limit": str(limit),
            "X-RateLimit-Remaining": str(remaining),
        }
        if not allowed:
            return JSONResponse(
                status_code=429,
                content={"detail": "Rate limit exceeded. Please retry shortly."},
                headers={"Retry-After": str(retry_after), **rate_limit_headers},
            )

    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    if path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    for header_name, header_val in rate_limit_headers.items():
        response.headers[header_name] = header_val
    return response


app.include_router(analyze_router)
app.include_router(reports_router)
app.include_router(webhooks_router)


@app.get("/health", tags=["Health"])
async def health_check() -> dict[str, str]:
    """Minimal liveness check for local setup verification."""
    return {"status": "ok", "service": settings.app_name}
