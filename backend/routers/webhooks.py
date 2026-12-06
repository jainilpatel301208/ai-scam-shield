import hmac
from typing import Any
from xml.sax.saxutils import escape

from fastapi import APIRouter, Header, HTTPException, Query, Request, Response
import httpx

from config import settings
from models.schemas import ResponseLanguage
from services.bot_formatter import (
    analyze_forwarded_content,
    build_bot_welcome_text,
    format_short_bot_reply,
)

router = APIRouter(prefix="/api/webhooks", tags=["Messaging Webhooks"])


def _parse_command_override(text: str) -> tuple[ResponseLanguage | None, str]:
    """Handle optional /hi or /en command prefixes in forwarded bot messages."""
    stripped = text.strip()
    lower = stripped.lower()
    if lower.startswith("/hi "):
        return "hi", stripped[4:].strip()
    if lower.startswith("/en "):
        return "en", stripped[4:].strip()
    return None, stripped


async def _send_telegram_reply(chat_id: int | str, text: str) -> bool:
    """Dispatch reply back via Telegram Bot API when TELEGRAM_BOT_TOKEN is configured."""
    if not settings.telegram_bot_token:
        return False
    url = f"https://api.telegram.org/bot{settings.telegram_bot_token}/sendMessage"
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(url, json={"chat_id": chat_id, "text": text})
            return resp.status_code == 200
    except httpx.HTTPError:
        return False


async def _send_whatsapp_cloud_reply(recipient_wa_id: str, text: str) -> bool:
    """Dispatch reply via Meta WhatsApp Cloud API when token & phone ID are configured."""
    if not settings.whatsapp_access_token or not settings.whatsapp_phone_number_id:
        return False
    url = f"https://graph.facebook.com/v19.0/{settings.whatsapp_phone_number_id}/messages"
    headers = {"Authorization": f"Bearer {settings.whatsapp_access_token}"}
    body = {
        "messaging_product": "whatsapp",
        "to": recipient_wa_id,
        "type": "text",
        "text": {"body": text},
    }
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(url, headers=headers, json=body)
            return 200 <= resp.status_code < 300
    except httpx.HTTPError:
        return False


@router.post("/telegram")
async def telegram_bot_webhook(
    request: Request,
    x_telegram_bot_api_secret_token: str | None = Header(default=None),
) -> dict[str, Any]:
    """Receive Telegram Update JSON for forwarded messages and return short verdict + advice."""
    if settings.telegram_webhook_secret:
        if not x_telegram_bot_api_secret_token or not hmac.compare_digest(
            x_telegram_bot_api_secret_token,
            settings.telegram_webhook_secret,
        ):
            raise HTTPException(status_code=403, detail="Invalid Telegram webhook secret token.")

    try:
        update = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid Telegram JSON payload.") from exc

    message_obj = update.get("message") or update.get("edited_message") or {}
    chat_id = (message_obj.get("chat") or {}).get("id")
    raw_text = str(message_obj.get("text") or message_obj.get("caption") or "").strip()

    if not raw_text:
        reply_text = build_bot_welcome_text("en")
        delivered = await _send_telegram_reply(chat_id, reply_text) if chat_id else False
        return {
            "ok": True,
            "chat_id": chat_id,
            "reply_text": reply_text,
            "delivered_via_telegram_api": delivered,
        }

    if raw_text.lower() in {"/start", "/help", "start", "help"}:
        reply_text = build_bot_welcome_text("en")
        delivered = await _send_telegram_reply(chat_id, reply_text) if chat_id else False
        return {
            "ok": True,
            "chat_id": chat_id,
            "reply_text": reply_text,
            "delivered_via_telegram_api": delivered,
        }

    if raw_text.lower() in {"/hi", "hindi"}:
        reply_text = build_bot_welcome_text("hi")
        delivered = await _send_telegram_reply(chat_id, reply_text) if chat_id else False
        return {
            "ok": True,
            "chat_id": chat_id,
            "reply_text": reply_text,
            "delivered_via_telegram_api": delivered,
        }

    forced_lang, clean_text = _parse_command_override(raw_text)
    analysis = await analyze_forwarded_content(clean_text, forced_language=forced_lang)
    reply_text = format_short_bot_reply(analysis)
    delivered = await _send_telegram_reply(chat_id, reply_text) if chat_id else False

    return {
        "ok": True,
        "chat_id": chat_id,
        "risk_score": analysis.final_risk_score,
        "risk_level": analysis.risk_level,
        "scam_type": analysis.scam_type,
        "reply_text": reply_text,
        "delivered_via_telegram_api": delivered,
    }


@router.get("/whatsapp")
async def verify_whatsapp_webhook(
    hub_mode: str = Query(default="", alias="hub.mode"),
    hub_verify_token: str = Query(default="", alias="hub.verify_token"),
    hub_challenge: str = Query(default="", alias="hub.challenge"),
) -> Response:
    """Handle Meta WhatsApp Cloud API GET verification challenge."""
    if hub_mode == "subscribe" and hmac.compare_digest(
        hub_verify_token, settings.whatsapp_verify_token
    ):
        return Response(content=hub_challenge, media_type="text/plain", status_code=200)
    raise HTTPException(status_code=403, detail="WhatsApp webhook verification failed.")


@router.post("/whatsapp")
async def whatsapp_bot_webhook(request: Request):
    """Receive forwarded messages from Twilio WhatsApp (form/TwiML) or Meta Cloud API (JSON)."""
    content_type = (request.headers.get("content-type") or "").lower()

    if "application/x-www-form-urlencoded" in content_type or "multipart/form-data" in content_type:
        form_data = await request.form()
        raw_text = str(form_data.get("Body") or "").strip()
        if not raw_text:
            reply_text = build_bot_welcome_text("en")
        elif raw_text.lower() in {"hi", "hello", "start", "help", "/start", "/help"}:
            reply_text = build_bot_welcome_text("en")
        else:
            forced_lang, clean_text = _parse_command_override(raw_text)
            analysis = await analyze_forwarded_content(clean_text, forced_language=forced_lang)
            reply_text = format_short_bot_reply(analysis)

        twiml = f'<?xml version="1.0" encoding="UTF-8"?><Response><Message>{escape(reply_text)}</Message></Response>'
        return Response(content=twiml, media_type="application/xml", status_code=200)

    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Unsupported WhatsApp webhook payload.") from exc

    # Support either Meta WhatsApp Cloud API envelope or direct { "message": "...", "from": "..." } JSON
    extracted_text = str(payload.get("message") or payload.get("Body") or "").strip()
    sender_id = str(payload.get("from") or "")

    if not extracted_text:
        for entry in payload.get("entry") or []:
            for change in entry.get("changes") or []:
                value = change.get("value") or {}
                messages = value.get("messages") or []
                if messages:
                    first_msg = messages[0]
                    sender_id = str(first_msg.get("from") or sender_id)
                    extracted_text = str((first_msg.get("text") or {}).get("body") or "").strip()
                    break
            if extracted_text:
                break

    if not extracted_text:
        reply_text = build_bot_welcome_text("en")
        return {
            "ok": True,
            "from": sender_id,
            "reply_text": reply_text,
            "delivered_via_whatsapp_api": False,
        }

    forced_lang, clean_text = _parse_command_override(extracted_text)
    analysis = await analyze_forwarded_content(clean_text, forced_language=forced_lang)
    reply_text = format_short_bot_reply(analysis)
    delivered = await _send_whatsapp_cloud_reply(sender_id, reply_text) if sender_id else False

    return {
        "ok": True,
        "from": sender_id,
        "risk_score": analysis.final_risk_score,
        "risk_level": analysis.risk_level,
        "scam_type": analysis.scam_type,
        "reply_text": reply_text,
        "delivered_via_whatsapp_api": delivered,
    }
