from fastapi import APIRouter, HTTPException, Query

from models.schemas import (
    CommunityBlocklistEntry,
    CommunityReportsFeedResponse,
    ScamReportCreateRequest,
    SubmitScamReportResponse,
)
from services.community_blocklist import (
    get_community_blocklist,
    list_anonymized_reports,
    submit_scam_report,
)

router = APIRouter(prefix="/api/reports", tags=["Community Reports"])


@router.get("", response_model=CommunityReportsFeedResponse)
async def get_community_reports_feed(
    limit: int = Query(default=30, ge=1, le=100),
) -> CommunityReportsFeedResponse:
    """Return the aggregated community blocklist and recent anonymized reports."""
    all_reports = list_anonymized_reports(limit=5000)
    blocklist = get_community_blocklist()
    return CommunityReportsFeedResponse(
        total_reports=len(all_reports),
        blocked_domains=len(blocklist),
        blocklist=blocklist,
        recent_reports=all_reports[:limit],
    )


@router.get("/blocklist", response_model=list[CommunityBlocklistEntry])
async def list_community_blocklist() -> list[CommunityBlocklistEntry]:
    """Return all domains flagged in the community scam blocklist."""
    return get_community_blocklist()


@router.post("", response_model=SubmitScamReportResponse, status_code=201)
async def create_anonymized_scam_report(
    payload: ScamReportCreateRequest,
) -> SubmitScamReportResponse:
    """Store an anonymized report (scam type, normalized domain, UTC date) only."""
    try:
        report = submit_scam_report(
            scam_type=payload.scam_type,
            domain_or_url=payload.domain,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    blocklist = get_community_blocklist()
    matching_entry = next(
        (entry for entry in blocklist if entry.domain == report.domain),
        CommunityBlocklistEntry(
            domain=report.domain,
            report_count=1,
            scam_types=[report.scam_type],
            first_reported_date=report.reported_date,
            last_reported_date=report.reported_date,
        ),
    )
    return SubmitScamReportResponse(report=report, blocklist_entry=matching_entry)
